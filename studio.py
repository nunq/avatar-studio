import json
import os
import platform
import subprocess
import sys
import time
import webbrowser
from dataclasses import dataclass
from pathlib import Path
from tempfile import NamedTemporaryFile
from urllib.error import URLError
from urllib.request import ProxyHandler, build_opener

KIT = Path(__file__).resolve().parent
RUNTIME = KIT / "runtime"
WINDOWS = platform.system() == "Windows"
COMFY = RUNTIME / "windows" / "ComfyUI" if WINDOWS else RUNTIME / "ComfyUI"
ROOT = COMFY / "models"
FLUX_REPO = "black-forest-labs/flux-3-image-klein-comfy"
FLUX_REVISION = "09192d1abae1e57e1a2fcbc5b701cd1d9e2abd51"
ADDRESS = "http://127.0.0.1:8189"
LOCAL_HTTP = build_opener(ProxyHandler({}))
VAE = {"vae/flux2-vae.safetensors": 336_211_292}


@dataclass(frozen=True)
class ModelSource:
    repo: str
    revision: str
    weights: dict[str, int]
    subfolder: str | None = None
    gated: bool = False


flux3_weights = VAE | ({
    "diffusion_models/flux3-image-klein-int8-convrot.safetensors": 5_827_874_779,
    "text_encoders/qwen3vl_4b_int8_convrot.safetensors": 4_858_559_240,
} if WINDOWS else {
    "diffusion_models/flux3-image-klein-bf16.safetensors": 11_097_404_512,
    "text_encoders/qwen3vl_4b_bf16.safetensors": 8_875_719_408,
})
flux2_split_weights = VAE | ({
    "text_encoders/qwen_3_4b_fp4_flux2.safetensors": 3_848_213_998,
} if WINDOWS else {
    "diffusion_models/flux-2-klein-4b.safetensors": 7_751_105_712,
    "text_encoders/qwen_3_4b.safetensors": 8_044_982_048,
})
flux2_sources = (
    ModelSource("Comfy-Org/Flux-2-Klein-4B", "5b3abca5c0dc1ecd4eaf3340868d09063fc1c965",
                flux2_split_weights, subfolder="split_files"),
)
if WINDOWS:
    flux2_sources = (
        ModelSource("black-forest-labs/FLUX.2-klein-4b-fp8", "5b4408e59397a4a37ccb46afe426d8ed86379441",
                    {"diffusion_models/flux-2-klein-4b-fp8.safetensors": 4_070_624_520}, subfolder=""),
        *flux2_sources,
    )
MODELS = {
    "flux3": (ModelSource(FLUX_REPO, FLUX_REVISION, flux3_weights, gated=True),),
    "flux2": flux2_sources,
}


def studio_is_running():
    try:
        with LOCAL_HTTP.open(ADDRESS + "/studio.txt", timeout=1) as response:
            return response.read(64).strip() == b"avatar-image-studio"
    except (OSError, URLError):
        return False


def select_device(force_cpu=False):
    if force_cpu:
        return "CPU"

    device, probe = ("CUDA", "torch.cuda") if WINDOWS else ("MPS", "torch.backends.mps")
    try:
        result = subprocess.run(
            [sys.executable, "-s", "-c", f"import torch; print(int({probe}.is_available()))"],
            check=True, stdout=subprocess.PIPE, text=True, timeout=60,
        )
    except (OSError, subprocess.SubprocessError) as error:
        sys.exit(f"Could not check PyTorch for {device}. {error}")
    return device if result.stdout.strip() == "1" else "CPU"


def start_studio(force_cpu=False):
    if studio_is_running():
        if force_cpu:
            sys.exit("Close the running Avatar Studio window before starting in CPU mode.")
        webbrowser.open(ADDRESS)
        return
    models = installed_models()
    if not models:
        sys.exit("No complete model is installed. Run setup before opening Avatar Studio.")

    device = select_device(force_cpu)
    output = KIT / "Images"
    for folder in (output, RUNTIME / "input", RUNTIME / "temp", RUNTIME / "user"):
        folder.mkdir(parents=True, exist_ok=True)
    user_dir = RUNTIME / "user" / "default"
    user_dir.mkdir(exist_ok=True)
    with NamedTemporaryFile(mode="w", encoding="utf-8", dir=user_dir, delete=False) as config:
        json.dump(models, config)
    Path(config.name).replace(user_dir / "avatar-models.json")
    environment = dict(
        os.environ, HF_HUB_OFFLINE="1", TRANSFORMERS_OFFLINE="1",
        PYTORCH_ENABLE_MPS_FALLBACK="1", PYTHONDONTWRITEBYTECODE="1",
    )
    args = [
        sys.executable, "-s", str(COMFY / "main.py"), "--listen", "127.0.0.1", "--port", "8189",
        "--offline", "--disable-all-custom-nodes", "--disable-metadata",
        "--front-end-root", str(KIT / "web"), "--output-directory", str(output),
        "--input-directory", str(RUNTIME / "input"), "--temp-directory", str(RUNTIME / "temp"),
        "--user-directory", str(RUNTIME / "user"),
    ]
    if device == "CPU":
        args.append("--cpu")
    elif device == "MPS":
        args.append("--lowvram")

    log_path = RUNTIME / "studio.log"
    print(f"Starting Avatar Studio on {device}...", flush=True)
    with log_path.open("w", encoding="utf-8") as log:
        server = subprocess.Popen(args, cwd=COMFY, env=environment, stdout=log, stderr=subprocess.STDOUT)
        try:
            deadline = time.monotonic() + 120
            while server.poll() is None and time.monotonic() < deadline:
                if studio_is_running():
                    webbrowser.open(ADDRESS)
                    print(f"Avatar Studio is open at {ADDRESS}. Close this window when you are finished.", flush=True)
                    if server.wait() == 0:
                        return
                    break
                time.sleep(0.5)
        except KeyboardInterrupt:
            return
        finally:
            if server.poll() is None:
                server.terminate()
                try:
                    server.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    server.kill()
                    server.wait()
    sys.exit(f"Avatar Studio stopped. See {log_path} for details.")


def missing_weights(weights):
    return [name for name, size in weights.items()
            if not (ROOT / name).is_file() or (ROOT / name).stat().st_size != size]


def installed_models():
    available = {}
    for model, sources in MODELS.items():
        if any(missing_weights(source.weights) for source in sources):
            continue
        available[model] = dict(weight.split("/", 1) for source in sources for weight in source.weights)
    return available


def download_weights(source):
    from huggingface_hub import get_token, hf_hub_download, login
    from huggingface_hub.errors import GatedRepoError, HfHubHTTPError

    files = missing_weights(source.weights)
    if source.gated:
        files += [name for name in ("LICENSE.md", "NOTICE.md") if not (ROOT / name).is_file()]
    if not files:
        return
    token = get_token()
    if source.gated and not token:
        print(f"Accept the terms at https://huggingface.co/{source.repo} and use a Hugging Face read token.")
        login(add_to_git_credential=False)
        token = get_token()
    for name in files:
        print(f"Downloading {Path(name).name}", flush=True)
        remote_name, local_dir = name, ROOT
        if source.subfolder is not None:
            remote_name = f"{source.subfolder}/{name}" if source.subfolder else Path(name).name
            local_dir = ROOT / ".downloads"
        try:
            local = Path(hf_hub_download(source.repo, remote_name, revision=source.revision,
                                         local_dir=local_dir, token=token or source.gated))
        except GatedRepoError:
            sys.exit(f"Review and accept the model terms at https://huggingface.co/{source.repo}, then rerun setup.")
        except HfHubHTTPError as exc:
            sys.exit(f"Model download failed ({exc.response.status_code}). Check your Hugging Face read access and retry setup.")
        if name in source.weights and local.stat().st_size != source.weights[name]:
            sys.exit(f"{name} has an unexpected size. Check the download before running the studio.")
        final = ROOT / name
        if local != final:
            final.parent.mkdir(parents=True, exist_ok=True)
            local.replace(final)


def main():
    command = sys.argv[1:]
    if command == ["start", "--check-device"]:
        print(f"Avatar Studio would use {select_device()}.")
        return

    if command in (["start"], ["start", "--cpu"]):
        start_studio(force_cpu="--cpu" in command)
    elif command in (["download"], ["download", "flux"], ["download", "flux3"],
                     ["download", "flux2"], ["download", "both"]):
        selection = command[1] if len(command) == 2 else "flux3"
        if selection == "flux":
            selection = "flux3"
        selected = ("flux2", "flux3") if selection == "both" else (selection,)
        for model in selected:
            for source in MODELS[model]:
                download_weights(source)
    else:
        sys.exit("Use studio.py start [--cpu | --check-device] or studio.py download [flux2 | flux3 | both].")


if __name__ == "__main__":
    os.environ.setdefault("HF_HUB_DISABLE_XET", "1")
    os.environ.setdefault("HF_HUB_DISABLE_TELEMETRY", "1")
    main()
