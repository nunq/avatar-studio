# 👤 Avatar Studio

Portable, local avatar portrait generator powered by ComfyUI and Black Forest Labs FLUX Klein models. Runs offline once set up, with a minimal browser UI designed for everyday use.

<p align="center">
  <img src="docs/screenshot.jpg" alt="Avatar Studio screenshot" width="100%">
</p>

## Features

- **Local offline generation** with **FLUX 3 Image Klein** (higher quality) or **FLUX.2 Klein 4B** (faster, public download)
- **Native aspect ratios**: Portrait (`512 × 896`), Square (`768 × 768`), and Landscape (`896 × 512`)
- **Seed control** with a randomizer, plain-language help toggle, and per-image seed display
- **Example prompts modal** with built-in realistic preview thumbnails and one-click fill for prompt, seed, and shape
- **Persistent history** that reloads saved portraits and restores their prompt, seed, model, and shape
- **Live progress bar & collapsible raw logs**
- **Automatic hardware fallback**: CUDA on Windows (or CPU fallback), MPS on Apple silicon Macs (or CPU fallback)
- **Header link** to the official [Black Forest Labs FLUX 3 Image Klein Space](https://huggingface.co/spaces/black-forest-labs/flux-3-image-klein) to try the online prompt upsampler

## Generate an avatar

1. Double-click **Open Avatar Studio** (or run `bash start.sh` on macOS). Leave its window open while you work.
2. Describe the person (or click **See examples** to start from a template), optionally set a seed, choose an installed model and shape, and click **Generate avatar**.
3. Click **Download PNG** or find the saved file in the **Images** folder.
4. Close the launcher window when you are finished.

**History** reloads your saved portraits when you reopen the studio. Click a thumbnail to open the image and restore its prompt, seed, model, and shape when available. Portraits are saved in **Images**, and prompt history is stored locally in `runtime/user/default`.

Open **Raw logs** at the bottom to inspect recent ComfyUI output.

## Windows setup

Targets **Windows 11 x64**. Uses NVIDIA CUDA when available and falls back to CPU otherwise (CPU mode uses system RAM and is significantly slower).

| Model | Windows download | Notes |
|---|---:|---|
| FLUX.2 Klein 4B | About 8.3 GB | Smaller checkpoint, 4 sampling steps. Public download without a Hugging Face account. [Model card](https://huggingface.co/black-forest-labs/FLUX.2-klein-4b-fp8) |
| FLUX 3 Image Klein | About 11 GB | Higher quality, 16 sampling steps. Requires accepting terms on Hugging Face. [Model announcement](https://bfl.ai/blog/flux-3-image-klein) |

1. Clone or extract this repository to a writable folder.
2. If you want FLUX 3, accept the terms on the [official model page](https://huggingface.co/black-forest-labs/flux-3-image-klein-comfy) and have a [Hugging Face read token](https://huggingface.co/settings/tokens) ready.
3. Double-click **Setup Avatar Studio.cmd** and choose **FLUX.2 Klein 4B**, **FLUX 3 Image Klein**, or **Both**. Setup installs ComfyUI Portable and downloads the missing weights. You can rerun setup later to resume a download or add the other model.
4. Double-click **Open Avatar Studio.cmd**.

### Distribute a prepared Windows folder

Run **Setup Avatar Studio.cmd** once in a fresh folder on a Windows PC, select the models you want to share, then zip the entire prepared folder (including `runtime/windows`). Recipients can extract it and double-click **Open Avatar Studio.cmd** without running setup or signing in to Hugging Face. Keep Hugging Face credentials on the setup machine and review the [FLUX Kommunity License](https://huggingface.co/black-forest-labs/flux-3-image-klein-comfy/blob/main/LICENSE.md) before redistributing weights.

## macOS setup (Apple silicon)

Requires an Apple silicon Mac (`arm64`) and [uv](https://docs.astral.sh/uv/getting-started/installation/).

```bash
# Choose one:
bash setup.sh flux2   # FLUX.2 Klein 4B (~16 GB)
bash setup.sh flux3   # FLUX 3 Image Klein (~20 GB, requires HF token)
bash setup.sh both    # Both models
```

Launch Avatar Studio:

```bash
bash start.sh                 # Uses Apple MPS when available
bash start.sh --cpu           # Forces CPU mode
bash start.sh --check-device  # Prints detected backend
```

## Notes

- The local server listens on `127.0.0.1:8189` with `--offline --disable-all-custom-nodes --disable-metadata` (prompts and seeds are not embedded in exported PNG files).
- Both platforms share the same browser frontend (`web/`), ComfyUI version (`v0.47.0`), and workflows. Windows uses the portable runtime with quantized weights, while macOS uses a local Python runtime with BF16 weights.
