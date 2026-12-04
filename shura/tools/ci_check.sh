#!/bin/bash
# Copyright 2026 Mauro DiBenedetto
# SPDX-License-Identifier: GPL-2.0-or-later
# CI check for the Shura firmware and its keymap editor data, also runnable by hand on Linux or in WSL.
# usage: shura/tools/ci_check.sh <qmk_firmware dir> <work dir>
# For each release in shinobi/editor/shura_data.js (none tagged yet, so all built from this checkout):
#   1. build it with its build date: an image named *_usb.bin is the USB-only build (BLUETOOTH_ENABLE=no), any
#      other the default (BLE5); its SHA-256 must be the one in shura_data.js;
#   2. regenerate shura_data.js from them: it must equal the committed one;
#   3. patch each image with the editor (a key on every layer, a macro), export the keymap.c, build that as the
#      default keymap with the same date and options: it must equal the patched image byte for byte.
# Exits non-zero if any step fails. Prints one TIMING line per step.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
board="$(cd "$here/.." && pwd)"
repo="$(cd "$board/.." && pwd)"
qmk_dir="$1"; work="$2"
timing() { echo "TIMING label=$1 start=$2 end=$(date +%s) seconds=$(( $(date +%s) - $2 )) result=$3"; }
rm -rf "$work"; mkdir -p "$work/release"
mapfile -t releases < <(node -e 'require(process.argv[1]); for (const r of globalThis.SHURA_DATA.releases) console.log([r.tag, r.file, r.sha256, r.build_date].join(" "))' "$repo/shinobi/editor/shura_data.js")
opts_for() { case "$1" in *_usb.bin) echo "-e BLUETOOTH_ENABLE=no" ;; *) echo "" ;; esac; }

gen_args=()
for line in "${releases[@]}"; do
    read -r tag file sha date_str <<< "$line"
    t=$(date +%s)
    if git -C "$repo" rev-parse -q --verify "refs/tags/$tag^{commit}" > /dev/null; then
        echo "FAIL $tag is tagged: check it against its release download (not written yet)"; timing "release_$tag" "$t" fail; exit 1
    fi
    # shellcheck disable=SC2046
    TEX_BUILDDATE="$date_str" bash "$here/build_firmware.sh" "$qmk_dir" default $(opts_for "$file") > "$work/build_$tag.log" 2>&1 \
        || { tail -30 "$work/build_$tag.log"; timing "build_$tag" "$t" fail; exit 1; }
    cp "$qmk_dir/.build/tex_shura_default.bin" "$work/release/$file"
    if echo "$sha  $work/release/$file" | sha256sum -c -; then
        echo "PASS $tag: this checkout, built with $date_str, reproduces its sha256"; timing "build_$tag" "$t" ok
    else
        echo "FAIL $tag: this checkout's build differs from shura_data.js: rebuild the images and regenerate it"
        timing "build_$tag" "$t" fail; exit 1
    fi
    gen_args+=("$tag" "$work/release/$file" "$date_str")
done

t=$(date +%s)
python3 -I "$repo/shinobi/tools/gen_editor_data.py" --board shura --out "$work/shura_data.js" "$qmk_dir" "${gen_args[@]}"
if cmp -s "$work/shura_data.js" "$repo/shinobi/editor/shura_data.js"; then
    echo "PASS shura_data.js matches the releases' sources"; timing data_check "$t" ok
else
    echo "FAIL shura_data.js is stale: regenerate it with gen_editor_data.py --board shura"
    diff <(tr ',' '\n' < "$work/shura_data.js") <(tr ',' '\n' < "$repo/shinobi/editor/shura_data.js") | head -20 || true
    timing data_check "$t" fail; exit 1
fi

for line in "${releases[@]}"; do
    read -r tag file _ date_str <<< "$line"
    t=$(date +%s)
    out="$work/ident_$tag"; mkdir -p "$out"
    node "$here/editor_patch.cjs" "$repo/shinobi/editor" "$work/release/$file" "$out"
    src="$work/src_$tag"; mkdir -p "$src"
    cp -r "$board" "$src/shura"; mkdir -p "$src/shinobi"; cp -r "$repo/shinobi/tools" "$repo/shinobi/editor" "$src/shinobi/"
    cp "$out/keymap.c" "$src/shura/qmk/keymaps/default/keymap.c"
    # shellcheck disable=SC2046
    TEX_BUILDDATE="$date_str" bash "$src/shura/tools/build_firmware.sh" "$qmk_dir" default $(opts_for "$file") > "$out/build.log" 2>&1 \
        || { tail -30 "$out/build.log"; timing "byte_identity_$tag" "$t" fail; exit 1; }
    if cmp "$qmk_dir/.build/tex_shura_default.bin" "$out/patched.bin"; then
        echo "PASS $tag: the editor's patched image equals the build of its keymap.c"; timing "byte_identity_$tag" "$t" ok
    else
        echo "FAIL $tag: the editor's patched image differs from the build of its keymap.c"; timing "byte_identity_$tag" "$t" fail; exit 1
    fi
done
