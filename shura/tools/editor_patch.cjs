// Copyright 2026 Mauro DiBenedetto
// SPDX-License-Identifier: GPL-2.0-or-later
// For ci_check.sh: patches a Shura release image with the keymap editor's core (a key on every layer, a macro) and
// writes the patched image and the editor's keymap.c export.
// usage: node editor_patch.cjs <shinobi/editor dir> <release .bin> <out dir>
"use strict";
const fs = require("fs");
const path = require("path");
const [editor, bin, out] = process.argv.slice(2);
require(path.resolve(editor, "shura_data.js"));
require(path.resolve(editor, "i18n.js"));
const { makeCore, identify } = require(path.resolve(editor, "editor_core.js"));

(async () => {
    const img = new Uint8Array(fs.readFileSync(bin));
    const tag = await identify(SHURA_DATA, img);
    if (!tag) throw new Error(`${bin} is no release in shura_data.js`);
    const core = makeCore(SHURA_DATA, tag);
    const ok = await core.checkImage(img);
    if (!ok.ok) throw new Error(`${bin}: ${ok.problems.join("; ")}`);
    const at = (r, c) => {
        const i = SHURA_DATA.keys.findIndex((k) => k.matrix[0] === r && k.matrix[1] === c);
        if (i < 0) throw new Error(`no key at matrix ${r},${c}`);
        return i;
    };
    const layers = core.defaultLayers();
    const ids = core.layerIds;
    layers[ids[0]][at(2, 0)] = core.resolve("KC_Z");
    layers[ids[1]][at(4, 2)] = core.resolve(`TG(${ids[3]})`);
    layers[ids[2]][at(1, 0)] = core.resolve("MC_1");
    layers[ids[3]][at(3, 1)] = core.resolve("MS_UPLEFT");
    const macros = ["", "Hi there"].concat(Array(14).fill(""));
    fs.writeFileSync(path.join(out, "patched.bin"), await core.patch(img, layers, macros));
    fs.writeFileSync(path.join(out, "keymap.c"), core.keymapC(layers, macros));
    console.log(`${path.basename(bin)} (${tag}): patched image and keymap.c written`);
})().catch((e) => {
    console.error("FAIL " + e.message);
    process.exit(1);
});
