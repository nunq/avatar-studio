#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"
kit="$PWD"
runtime="$kit/runtime"
version=0.47.0
python_version=3.13.15

if [[ "$(uname -s):$(uname -m)" != Darwin:arm64 ]]; then
    echo "This kit is for Apple silicon Macs."
    exit 1
fi

mkdir -p "$runtime" "$kit/Images"
if [[ ! -x "$runtime/python/bin/python3" || ! -f "$runtime/packages/.installed" || ! -f "$runtime/ComfyUI/main.py" ]]; then
    export PATH="$HOME/.local/bin:/opt/homebrew/bin:$PATH"
    if ! command -v uv >/dev/null; then
        echo "Install uv from https://docs.astral.sh/uv/getting-started/installation/ and rerun setup."
        exit 1
    fi

    staging="$(mktemp -d "$runtime/install.XXXXXX")"
    trap 'rm -rf "$staging"' EXIT

    if [[ ! -f "$runtime/ComfyUI/main.py" ]]; then
        curl --fail --location --retry 2 --output "$staging/comfy.tar.gz" \
            "https://codeload.github.com/Comfy-Org/ComfyUI/tar.gz/refs/tags/v$version"
        tar -xzf "$staging/comfy.tar.gz" -C "$staging"
        mv "$staging/ComfyUI-$version" "$runtime/ComfyUI"
    fi

    if [[ ! -x "$runtime/python/bin/python3" ]]; then
        UV_PYTHON_INSTALL_DIR="$staging/python" uv python install "$python_version" --no-bin
        mv "$staging/python/cpython-$python_version-macos-aarch64-none" "$runtime/python"
    fi

    if [[ ! -f "$runtime/packages/.installed" ]]; then
        uv pip install --python "$runtime/python/bin/python3" --target "$staging/packages" \
            --link-mode copy -r "$runtime/ComfyUI/requirements.txt" huggingface-hub
        touch "$staging/packages/.installed"
        mv "$staging/packages" "$runtime/packages"
    fi
fi

if [[ ! -d "Open Avatar Studio.app" ]]; then
    osacompile -o "Open Avatar Studio.app" "$kit/open-studio.applescript"
fi

export PYTHONPATH="$runtime/packages" PYTHONNOUSERSITE=1
"$runtime/python/bin/python3" "$kit/studio.py" download "$@"
echo "Setup complete. In Finder, double-click Open Avatar Studio."
