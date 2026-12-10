#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"
if [[ ! -x runtime/python/bin/python3 || ! -f runtime/packages/.installed ]]; then
    echo "Run setup.sh before opening Avatar Studio."
    exit 1
fi

export PYTHONPATH="$PWD/runtime/packages" PYTHONNOUSERSITE=1
exec runtime/python/bin/python3 studio.py start "$@"
