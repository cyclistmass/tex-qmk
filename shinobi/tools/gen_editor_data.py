# Copyright 2026 Mauro DiBenedetto
# SPDX-License-Identifier: GPL-2.0-or-later
"""Write the keymap editor's data file, shinobi/editor/shinobi_data.js, from the sources it depends on.

usage: python -I gen_editor_data.py [--board shinobi|shura] [--out FILE] <qmk_firmware dir> (<release tag> <release image.bin> <QMK build date>)...

One entry per release the editor accepts, oldest first. A release's sources are read at its git tag; a release
that has no tag yet (being prepared) is read from the working tree. FILE defaults to the board's data file in
shinobi/editor: shinobi_data.js, or shura_data.js for the TEX Shura (trapexit's port, shura/qmk, see BOARDS).

Reads, without interpreting key meanings (editor/editor_core.js owns that):
  * <qmk_firmware>/quantum/keycodes.h and quantum_keycodes.h at each release's pinned QMK commit (read with git, so
    the tree may be checked out anywhere): keycode names and values, the modifier masks and the MO()/TG() bases.
    Releases may pin different QMK commits, but these two headers must be byte-identical at all of them: the editor
    shares one keycode table;
  * per release, qmk/shinobi.h: the board's own keycodes, numbered from QK_KB_0 in enum order;
  * qmk/keyboard.json: the LAYOUT's matrix positions, in argument order (the same in every release);
  * per release, qmk/keymaps/default/keymap.c: the layer names and the default keymap as tokens, and the rest of the
    file as the template the editor exports keymap.c from;
  * per release, ld/HT32F52352_TEX_SHINOBI.ld: the sequence macro table's address and size (flash0m), if it has one,
    and from v1.2 the keymap-changed flag at the area's last byte (tex_keymap_custom);
  * the release image: its sha256 and size. The keymaps' place in it is fixed by the linker script (section
    .tex_keymaps at 0x3800, image base 0x3200); the editor checks those bytes against the default keymap, and the
    macro table against zeros, before it patches anything.
The physical key positions below are drawn from the key identities (ThinkPad-style rows); keyboard.json's x/y
are matrix order. They place keys on screen only.
"""
import hashlib
import json
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
SHINOBI = os.path.dirname(HERE)
REPO = os.path.dirname(SHINOBI)
APP_BASE = 0x3200
KEYMAPS_ADDR = 0x3800  # ld/HT32F52352_TEX_SHINOBI.ld, flash0b

# Physical layout by the default base-layer token: (x, y, width), in key units. Approximate.
PHYS = {
    "KC_VOLD": (0, 0, 1), "KC_VOLU": (1, 0, 1), "KC_MUTE": (2, 0, 1), "BLE_PAIR": (3.25, 0, 1),
    "KC_PSCR": (15.5, 0, 1), "KC_SCRL": (16.5, 0, 1), "KC_PAUS": (17.5, 0, 1),
    "KC_ESC": (0, 1.25, 1), "KC_F1": (1.5, 1.25, 1), "KC_F2": (2.5, 1.25, 1), "KC_F3": (3.5, 1.25, 1),
    "KC_F4": (4.5, 1.25, 1), "KC_F5": (5.75, 1.25, 1), "KC_F6": (6.75, 1.25, 1), "KC_F7": (7.75, 1.25, 1),
    "KC_F8": (8.75, 1.25, 1), "KC_F9": (10, 1.25, 1), "KC_F10": (11, 1.25, 1), "KC_F11": (12, 1.25, 1),
    "KC_F12": (13, 1.25, 1), "KC_INS": (15.5, 1.25, 1), "KC_HOME": (16.5, 1.25, 1), "KC_PGUP": (17.5, 1.25, 1),
    "KC_GRV": (0, 2.5, 1), "KC_1": (1, 2.5, 1), "KC_2": (2, 2.5, 1), "KC_3": (3, 2.5, 1), "KC_4": (4, 2.5, 1),
    "KC_5": (5, 2.5, 1), "KC_6": (6, 2.5, 1), "KC_7": (7, 2.5, 1), "KC_8": (8, 2.5, 1), "KC_9": (9, 2.5, 1),
    "KC_0": (10, 2.5, 1), "KC_MINS": (11, 2.5, 1), "KC_EQL": (12, 2.5, 1), "KC_INT3": (13, 2.5, 1),
    "KC_BSPC": (14, 2.5, 1), "KC_DEL": (15.5, 2.5, 1), "KC_END": (16.5, 2.5, 1), "KC_PGDN": (17.5, 2.5, 1),
    "KC_TAB": (0, 3.5, 1.5), "KC_Q": (1.5, 3.5, 1), "KC_W": (2.5, 3.5, 1), "KC_E": (3.5, 3.5, 1),
    "KC_R": (4.5, 3.5, 1), "KC_T": (5.5, 3.5, 1), "KC_Y": (6.5, 3.5, 1), "KC_U": (7.5, 3.5, 1),
    "KC_I": (8.5, 3.5, 1), "KC_O": (9.5, 3.5, 1), "KC_P": (10.5, 3.5, 1), "KC_LBRC": (11.5, 3.5, 1),
    "KC_RBRC": (12.5, 3.5, 1), "KC_BSLS": (13.5, 3.5, 1.5),
    "KC_CAPS": (0, 4.5, 1.75), "KC_A": (1.75, 4.5, 1), "KC_S": (2.75, 4.5, 1), "KC_D": (3.75, 4.5, 1),
    "KC_F": (4.75, 4.5, 1), "KC_G": (5.75, 4.5, 1), "KC_H": (6.75, 4.5, 1), "KC_J": (7.75, 4.5, 1),
    "KC_K": (8.75, 4.5, 1), "KC_L": (9.75, 4.5, 1), "KC_SCLN": (10.75, 4.5, 1), "KC_QUOT": (11.75, 4.5, 1),
    "KC_ENT": (12.75, 4.5, 2.25),
    "KC_LSFT": (0, 5.5, 1.25), "KC_NUBS": (1.25, 5.5, 1), "KC_Z": (2.25, 5.5, 1), "KC_X": (3.25, 5.5, 1),
    "KC_C": (4.25, 5.5, 1), "KC_V": (5.25, 5.5, 1), "KC_B": (6.25, 5.5, 1), "KC_N": (7.25, 5.5, 1),
    "KC_M": (8.25, 5.5, 1), "KC_COMM": (9.25, 5.5, 1), "KC_DOT": (10.25, 5.5, 1), "KC_SLSH": (11.25, 5.5, 1),
    "KC_INT1": (12.25, 5.5, 1), "KC_RSFT": (13.25, 5.5, 1.75),
    "KC_WBAK": (15.5, 5.5, 1), "KC_UP": (16.5, 5.5, 1), "KC_WFWD": (17.5, 5.5, 1),
    "MO(_FN)": (0, 6.5, 1), "KC_LCTL": (1, 6.5, 1.25), "KC_LGUI": (2.25, 6.5, 1.25), "KC_LALT": (3.5, 6.5, 1.25),
    "KC_INT5": (4.75, 6.5, 1), "KC_SPC": (5.75, 6.5, 4.25), "KC_INT2": (10, 6.5, 1), "KC_RALT": (11, 6.5, 1.25),
    "KC_APP": (12.25, 6.5, 1.25), "KC_RCTL": (13.5, 6.5, 1.5),
    "KC_LEFT": (15.5, 6.5, 1), "KC_DOWN": (16.5, 6.5, 1), "KC_RGHT": (17.5, 6.5, 1),
    "MS_BTN1": (6, 7.75, 1.5), "MS_BTN3": (7.5, 7.75, 1.25), "MS_BTN2": (8.75, 7.75, 1.5),
}

LAYER_NAMES = {"_BASE": "Base", "_MAC": "Mac (DIP 2/3)", "_FNCTL": "Fn-Ctrl swap (DIP 1/3)", "_FN": "Fn"}

# Per board: its folder in this repository, where its board keycodes and key positions come from, its linker script,
# and its data file. The Shinobi's keycodes are shinobi.h's enum and its key positions PHYS above. The Shura is
# trapexit's port (shura/qmk, from trapexit/qmk_firmware tex-shura): its keycodes are keyboard.json's "keycodes",
# numbered from QK_KB_0 in list order as QMK does, and keyboard.json's LAYOUT_all gives real key positions. Its
# layers are numbered by shura_fn.h (Fn1-Fn3 = 1-3) and its 12-byte record sits at 0x3BF8 as on the Shinobi.
BOARDS = {
    "shinobi": {"dir": "shinobi", "ld": "HT32F52352_TEX_SHINOBI.ld", "layout": "LAYOUT", "matrix": (8, 15),
                "global": "SHINOBI_DATA", "out": "shinobi_data.js"},
    "shura": {"dir": "shura", "ld": "HT32F52352_TEX_SHURA.ld", "layout": "LAYOUT_all", "matrix": (8, 11),
              "global": "SHURA_DATA", "out": "shura_data.js",
              "layer_names": {"0": "Base", "SHURA_FN1_LAYER": "Fn1", "SHURA_FN2_LAYER": "Fn2", "SHURA_FN3_LAYER": "Fn3"}},
}


def fail(msg):
    sys.exit(f"gen_editor_data.py: {msg}")


def parse_keycodes_h(text):
    """Names and values from the generated enums; aliases resolve to the names they repeat."""
    values = {}
    for name, rhs in re.findall(r"^\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*([A-Za-z0-9_]+),", text, re.M):
        if re.fullmatch(r"0x[0-9A-Fa-f]+", rhs):
            values[name] = int(rhs, 16)
        elif rhs in values:
            values[name] = values[rhs]
        else:
            fail(f"keycodes.h: {name} = {rhs} names an unknown keycode")
    return values


def parse_functions(text, values):
    """Modifier masks (QK_LCTL...) and the one-argument keycode macros the editor uses."""
    masks = {m: int(v, 16) for m, v in re.findall(r"^#define (QK_[LR](?:CTL|SFT|ALT|GUI))\s+(0x[0-9A-Fa-f]+)", text, re.M)}
    funcs = {}
    for name in ("LCTL", "LSFT", "LALT", "LGUI", "RCTL", "RSFT", "RALT", "RGUI"):
        m = re.search(rf"^#define {name}\(kc\) \((QK_\w+) \| \(kc\)\)", text, re.M)
        if not m or m.group(1) not in masks:
            fail(f"quantum_keycodes.h: no {name}(kc)")
        funcs[name] = {"base": masks[m.group(1)], "arg": "keycode"}
    for name in ("MO", "TG"):
        m = re.search(rf"^#define {name}\(layer\) \((QK_\w+) \| \(\(layer\) & 0x1F\)\)", text, re.M)
        if not m or m.group(1) not in values:
            fail(f"quantum_keycodes.h: no {name}(layer)")
        funcs[name] = {"base": values[m.group(1)], "arg": "layer"}
    return funcs


def parse_custom(text, values):
    """shinobi.h's enum shinobi_keycodes: the first is QK_KB_0, the rest count up."""
    body = re.search(r"enum shinobi_keycodes \{(.*?)\};", text, re.S)
    if not body:
        fail("shinobi.h: no enum shinobi_keycodes")
    names = []
    for line in re.sub(r"//[^\n]*", "", body.group(1)).split(","):
        line = line.strip()
        if line:
            names.append(line)
    first = re.fullmatch(r"(\w+)\s*=\s*QK_KB_0", names[0])
    if not first:
        fail("shinobi.h: the first keycode is not QK_KB_0")
    names[0] = first.group(1)
    out = {}
    for i, n in enumerate(names):
        if not re.fullmatch(r"[A-Z_][A-Z0-9_]*", n):
            fail(f"shinobi.h: unexpected enum entry {n!r}")
        out[n] = values["QK_KB_0"] + i
    return out


def split_args(s):
    """Top-level comma split of a LAYOUT(...) body, without comments."""
    s = re.sub(r"//[^\n]*", "", s)
    args, depth, cur = [], 0, ""
    for ch in s:
        if ch == "(":
            depth += 1
        elif ch == ")":
            depth -= 1
        if ch == "," and depth == 0:
            args.append(cur.strip())
            cur = ""
        else:
            cur += ch
    if cur.strip():
        args.append(cur.strip())
    return [re.sub(r"\s+", "", a) for a in args]


def parse_keymap_c(text, nkeys, layout="LAYOUT", layer_order=None):
    """layer_order: the layer ids in index order, for a keymap with no enum layers (the Shura's are numbered in
    shura_fn.h)."""
    m = re.search(r"enum layers \{([^}]*)\};", text)
    if m:
        layers = [x.strip() for x in m.group(1).split(",") if x.strip()]
    elif layer_order:
        layers = list(layer_order)
    else:
        fail("keymap.c: no enum layers")
    default, template, pos = {}, "", 0
    for lm in re.finditer(r"\[(\w+)\]\s*=\s*" + layout + r"\(", text):
        name = lm.group(1)
        start = lm.end()
        depth, i = 1, start
        while depth:
            depth += {"(": 1, ")": -1}.get(text[i], 0)
            i += 1
        tokens = split_args(text[start:i - 1])
        if len(tokens) != nkeys:
            fail(f"keymap.c: layer {name} has {len(tokens)} keys, keyboard.json {nkeys}")
        default[name] = tokens
        template += text[pos:start] + "@@" + name + "@@"
        pos = i - 1
    template += text[pos:]
    if sorted(default) != sorted(layers):
        fail("keymap.c: the LAYOUT layers do not match enum layers")
    template = template.replace(
        "// Generated by gen_qmk.py from the stock AP_0407 V1.04.04 tables; edit by hand from here on.",
        "// Exported by the TEX Shinobi keymap editor (shinobi/editor). The layer comments describe the stock layout.")
    return layers, default, template


def qmk_header(qmk_dir, commit, name):
    """quantum/<name> at a QMK commit, from the qmk_firmware clone (a partial clone fetches the blob)."""
    out = subprocess.run(["git", "-C", qmk_dir, "show", f"{commit}:quantum/{name}"], capture_output=True)
    if out.returncode:
        subprocess.run(["git", "-C", qmk_dir, "fetch", "--quiet", "origin", commit], capture_output=True)
        out = subprocess.run(["git", "-C", qmk_dir, "show", f"{commit}:quantum/{name}"], capture_output=True)
    if out.returncode:
        fail(f"QMK {commit}: no quantum/{name} in {qmk_dir}: {out.stderr.decode(errors='replace').strip()}")
    return out.stdout.decode("utf-8")


def release_reader(tag, board_dir="shinobi"):
    """Reads a release's files under the board's folder: at its git tag, or from the working tree before it is
    tagged."""
    repo = REPO
    r = subprocess.run(["git", "-C", repo, "rev-parse", "-q", "--verify", f"refs/tags/{tag}^{{commit}}"],
                       capture_output=True, text=True)
    if r.returncode not in (0, 1):  # 1: no such tag; anything else: git itself failed
        fail(f"git rev-parse {tag}: {r.stderr.strip()}")
    if r.returncode == 0:
        commit = r.stdout.strip()

        def read(rel):
            out = subprocess.run(["git", "-C", repo, "show", f"{commit}:{board_dir}/{rel}"], capture_output=True)
            if out.returncode:
                fail(f"{tag}: no {board_dir}/{rel} at the tag")
            return out.stdout.decode("utf-8").replace("\r\n", "\n")
        return read, f"tag {tag}"
    return (lambda rel: open(os.path.join(REPO, board_dir, *rel.split("/")), encoding="utf-8").read()), "working tree"


def parse_json_keycodes(kb, values):
    """keyboard.json's "keycodes": QMK numbers them from QK_KB_0 in list order."""
    out = {}
    for i, k in enumerate(kb.get("keycodes") or []):
        name = k.get("key", "")
        if not re.fullmatch(r"[A-Z_][A-Z0-9_]*", name):
            fail(f"keyboard.json: unexpected keycode {name!r}")
        out[name] = values["QK_KB_0"] + i
    if not out:
        fail("keyboard.json: no keycodes")
    return out


def parse_shura_layers(text):
    """shura_fn.h's layer numbers: the layer ids in index order, the base layer 0 first."""
    nums = {n: int(v) for n, v in re.findall(r"\b(SHURA_FN\d_LAYER)\s*=\s*(\d+)", text)}
    order = ["0"] + sorted(nums, key=nums.get)
    if [0] + sorted(nums.values()) != list(range(len(order))):
        fail(f"shura_fn.h: layers {nums} are not numbered 1..n")
    return order


def parse_record(ld):
    """The 12-byte record the linker script puts at 0x3BF8 (LONG(...) x 3, little-endian)."""
    m = re.search(r"\.tex_app_record\s*:\s*\{\s*LONG\((0x[0-9A-Fa-f]+)\)\s*LONG\((0x[0-9A-Fa-f]+)\)\s*"
                  r"LONG\((0x[0-9A-Fa-f]+)\)", ld)
    if not m:
        fail("the linker script has no .tex_app_record LONG(...) x 3")
    return list(b"".join(int(x, 16).to_bytes(4, "little") for x in m.groups()))


def parse_macro_table(ld):
    """The sequence macro table (flash0m in the linker script), as an image offset and size; None before v1.1.
    From v1.2 the area's last byte is the keymap-changed flag (tex_keymap_custom): the macros get the bytes before
    tex_macros_end, and "custom" is the flag's image offset."""
    m = re.search(r"^\s*flash0m\s*:\s*org\s*=\s*(0x[0-9A-Fa-f]+),\s*len\s*=\s*(\d+)\s", ld, re.M)
    if not m:
        return None
    out = {"offset": int(m.group(1), 16) - APP_BASE, "size": int(m.group(2))}
    if "tex_keymap_custom" in ld:
        f = re.search(r"\.\s*=\s*tex_macros\s*\+\s*(\d+);\s*tex_macros_end\s*=\s*\.;\s*tex_keymap_custom\s*=\s*\.;", ld)
        if not f:
            fail("tex_keymap_custom: the linker script's macro area isn't laid out as expected")
        out["size"] = int(f.group(1))
        out["custom"] = out["offset"] + out["size"]
    return out


def main():
    args = sys.argv[1:]
    board = "shinobi"
    if args[:1] == ["--board"]:
        board, args = args[1], args[2:]
        if board not in BOARDS:
            fail(f"--board {board!r}: one of {', '.join(BOARDS)}")
    B = BOARDS[board]
    out = os.path.join(SHINOBI, "editor", B["out"])
    if args[:1] == ["--out"]:
        out, args = args[1], args[2:]
    if len(args) < 4 or (len(args) - 1) % 3:
        fail(__doc__.strip().splitlines()[2])
    qmk_dir, rel_args = args[0], args[1:]
    shared, releases, headers, values, funcs = None, [], None, None, None
    for i in range(0, len(rel_args), 3):
        tag, release_bin, build_date = rel_args[i:i + 3]
        read, source = release_reader(tag, B["dir"])
        commit = read("qmk_firmware.commit").strip()
        these = tuple(qmk_header(qmk_dir, commit, h) for h in ("keycodes.h", "quantum_keycodes.h"))
        if headers is None:
            headers = these
            values = parse_keycodes_h(headers[0])
            funcs = parse_functions(headers[1], values)
        elif these != headers:
            fail(f"{tag}: QMK {commit[:9]}'s keycode headers differ from {releases[0]['tag']}'s; the editor shares one "
                 "keycode table")
        kb = json.loads(read("qmk/keyboard.json"))
        layout = kb["layouts"][B["layout"]]["layout"]
        matrix = [k["matrix"] for k in layout]
        keymap_c = read("qmk/keymaps/default/keymap.c")
        if board == "shinobi":
            custom = parse_custom(read("qmk/shinobi.h"), values)
            layers, default, template = parse_keymap_c(keymap_c, len(matrix))
        else:
            custom = parse_json_keycodes(kb, values)
            layers, default, template = parse_keymap_c(keymap_c, len(matrix), B["layout"],
                                                       parse_shura_layers(read("qmk/shura_fn.h")))
        clash = sorted(set(custom) & set(values))
        if clash:
            fail(f"{tag}: board keycodes shadow QMK names: {clash}")
        rows, cols = B["matrix"]
        if any(not (0 <= r < rows and 0 <= c < cols) for r, c in matrix) or len({tuple(m) for m in matrix}) != len(matrix):
            fail(f"{tag}: the layout's matrix positions are outside {rows}x{cols} or repeat")
        if board == "shinobi":
            keys = []
            for j, (r, c) in enumerate(matrix):
                tok = default["_BASE"][j]
                if tok not in PHYS:
                    fail(f"{tag}: no physical position for base key {tok}")
                x, y, w = PHYS[tok]
                keys.append({"matrix": [r, c], "x": x, "y": y, "w": w})
            if len(PHYS) != len(matrix):
                fail(f"{tag}: {len(PHYS)} physical positions for {len(matrix)} keys")
        else:
            keys = [{"matrix": k["matrix"], "x": k["x"], "y": k["y"], "w": k.get("w", 1)} for k in layout]
        names = B.get("layer_names", LAYER_NAMES)
        this = {"keys": keys, "layers": [{"id": l, "name": names.get(l, l)} for l in layers]}
        if shared is None:
            shared = this
        elif this != shared:
            fail(f"{tag}: the layout or layers differ from {releases[0]['tag']}; the editor shares them")
        img = open(release_bin, "rb").read()
        releases.append({
            "tag": tag,
            "file": os.path.basename(release_bin),
            "qmk_commit": commit,
            "size": len(img),
            "sha256": hashlib.sha256(img).hexdigest(),
            "build_date": build_date,
            "keymaps_offset": KEYMAPS_ADDR - APP_BASE,
            "macros": parse_macro_table(read("qmk/ld/" + B["ld"])),
            "mouse_keys": "MS_UPLEFT" in custom,
            "custom_keycodes": custom,
            "default_layers": default,
            "keymap_c_template": template,
        })
        print(f"{tag} ({source}): {len(keys)} keys, {len(layers)} layers, {len(custom)} board keycodes, "
              f"macros {releases[-1]['macros']}, mouse keys {releases[-1]['mouse_keys']}")
    data = {"generated_by": "shinobi/tools/gen_editor_data.py"}
    if board != "shinobi":  # the Shinobi's data file predates these fields; the editor defaults them to the Shinobi
        data["board"] = board
        data["record"] = parse_record(read("qmk/ld/" + B["ld"]))
    rows, cols = B["matrix"]
    data.update({
        "matrix": {"rows": rows, "cols": cols},
        "layers": shared["layers"],
        "keys": shared["keys"],
        "keycodes": values,
        "functions": funcs,
        "releases": releases,
    })
    with open(out, "w", encoding="utf-8", newline="\n") as f:
        f.write("// Generated by shinobi/tools/gen_editor_data.py; do not edit.\n")
        f.write(f"globalThis.{B['global']} = ")
        json.dump(data, f, indent=None, separators=(",", ":"))
        f.write(";\n")
    print(f"{out}: {len(releases)} releases, {len(values)} QMK keycodes")


if __name__ == "__main__":
    main()
