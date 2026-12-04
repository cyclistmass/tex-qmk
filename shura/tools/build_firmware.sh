#!/bin/bash
# Copyright 2026 Mauro DiBenedetto
# SPDX-License-Identifier: GPL-2.0-or-later
# Build the TEX Shura firmware (trapexit's port with the Shinobi port's features, shura/qmk) against the pinned QMK
# commit and check the image.
#
# usage: shura/tools/build_firmware.sh <qmk_firmware dir> [keymap] [qmk compile options...]
#   e.g. shura/tools/build_firmware.sh ~/qmk_firmware default -e BLUETOOTH_ENABLE=no   (USB only)
#        shura/tools/build_firmware.sh ~/qmk_firmware default -e SHURA_BLE_MODULE=ble4 (the older BLE4 module)
# With TEX_BUILDDATE set (e.g. 2026-12-04-09:30:00) the image carries that build date instead of now, so the same
# sources build byte for byte the same image (Fn+B types the date).
#
# Clones qmk_firmware into the directory if it is not there, checks out the commit in shura/qmk_firmware.commit
# with its submodules, applies shinobi/tools/patch_qmk_tree.sh (the same chip's fixes), copies shura/qmk into the
# tree as keyboards/tex/shura and runs qmk compile. Needs git, python3 and the QMK CLI with the ARM toolchain.
# The image lands in <qmk_firmware dir>/.build/tex_shura_<keymap>.bin and is checked against the TEX
# bootloader's limits for the Shura (size, vector table, the record at 0x3BF8).
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
board="$(cd "$here/.." && pwd)"
repo="$(cd "$board/.." && pwd)"
qmk_dir="$1"
keymap="${2:-default}"
shift $(($# < 2 ? $# : 2))
commit="$(tr -d '[:space:]' < "$board/qmk_firmware.commit")"

if [ ! -d "$qmk_dir/.git" ]; then
    git clone --filter=blob:none https://github.com/qmk/qmk_firmware.git "$qmk_dir"
fi
git -C "$qmk_dir" fetch --quiet origin "$commit" || true
git -C "$qmk_dir" checkout --quiet "$commit"
git -C "$qmk_dir" submodule update --init --recursive --quiet
"$repo/shinobi/tools/patch_qmk_tree.sh" "$qmk_dir"
rm -rf "$qmk_dir/keyboards/tex/shura"
mkdir -p "$qmk_dir/keyboards/tex"
cp -r "$board/qmk" "$qmk_dir/keyboards/tex/shura"

shim=""
trap '[ -n "$shim" ] && rm -rf "$shim"' EXIT
if [ -n "${TEX_BUILDDATE:-}" ]; then
    shim="$(mktemp -d)"
    ln -s "$repo/shinobi/editor/test/qmk_fixed_date.sh" "$shim/qmk"
    export TEX_REAL_QMK="${TEX_REAL_QMK:-$(command -v qmk)}"
    export PATH="$shim:$PATH"
fi
bin="$qmk_dir/.build/tex_shura_${keymap}.bin"
rm -f "$bin"
(cd "$qmk_dir" && qmk compile -kb tex/shura -km "$keymap" "$@")

python3 -I - "$repo/shinobi/tools" "$bin" <<'PY'
import sys
sys.path.insert(0, sys.argv[1])
import build_updater as bu
img = open(sys.argv[2], "rb").read()
sp, reset = bu.check_image(img, boards=("shura",))
room = bu.BOARD_MAX["shura"]
print(f"{sys.argv[2]}: {len(img)} bytes of {room} ({room - len(img)} free), SP {sp:#x}, "
      f"reset {reset:#x}, Shura record at 0x3BF8 present, sha256 {bu.sha(img)}")
PY
