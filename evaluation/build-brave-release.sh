#!/usr/bin/env bash
set -euo pipefail

if [[ $# != 2 ]]; then
  echo "使い方: bash $0 /path/to/src /path/to/chromium-155.0.8059.85.patch" >&2
  exit 1
fi

src=$(realpath "$1")
patch=$(realpath "$2")
webp_patch=$(realpath "$(dirname "$0")/skp-webp-quality.patch")
image_patch=$(realpath "$(dirname "$0")/skp-image-quality.patch")
measure_patch=$(realpath "$(dirname "$0")/skp-measure-quality.patch")
background_patch=$(realpath "$(dirname "$0")/skp-background-images.patch")
cd "$src"
if [[ $(node -p "require('./brave/package.json').version") != 1.97.59 ]] ||
   [[ $(node -p "require('./brave/package.json').config.projects.chrome.tag") != 155.0.8059.85 ]]; then
  echo "Brave 1.97.59 / Chromium 155.0.8059.85 の checkout が必要です" >&2
  exit 1
fi
command -v pnpm >/dev/null

# getSKP のパッチを初回だけ適用する。再ビルド時は適用済みの差分を確認する。
if ! git apply --reverse --check "$background_patch" 2>/dev/null &&
   ! git apply --reverse --check "$measure_patch" 2>/dev/null &&
   ! git apply --reverse --check "$image_patch" 2>/dev/null &&
   ! git apply --reverse --check "$webp_patch" 2>/dev/null; then
  if ! git apply --reverse --check "$patch" 2>/dev/null; then
    sha256sum --check <<'EOF'
5da192f4eff6ec07e75ea5acd833ef4b12d2d9a43e18c710cbb0cae80173099f  content/renderer/gpu_benchmarking_extension.cc
EOF
    git apply --check "$patch"
    git apply "$patch"
  fi
  if grep -q 'SkWebpEncoder' content/renderer/gpu_benchmarking_extension.cc; then
    git apply "$webp_patch"
  fi
fi
if grep -q 'SkWebpEncoder' content/renderer/gpu_benchmarking_extension.cc &&
   ! git apply --reverse --check "$background_patch" 2>/dev/null; then
  if ! git apply --reverse --check "$measure_patch" 2>/dev/null; then
    if ! git apply --reverse --check "$image_patch" 2>/dev/null; then
      git apply "$image_patch"
    fi
    git apply "$measure_patch"
  fi
  git apply "$background_patch"
fi

cd brave
# ローカルビルドでは公式配布用のサービスキーを要求する設定を外す。
pnpm run build Release -C SkpRelease \
  --gn=is_official_build:false --gn=enable_updater:false \
  --gn=dcheck_always_on:false --ninja=j:4
test -x "$src/out/SkpRelease/brave"
echo "BRAVE_PATH=$src/out/SkpRelease/brave"
