// Copyright 2026 Mauro DiBenedetto
// SPDX-License-Identifier: GPL-2.0-or-later
// Keymap editor core for the TEX Shinobi QMK firmware. It owns every interpretation of a keymap: keycode tokens
// to values and back, the in-image keymap and macro encodings, the release-image check and patch, and
// keymap.c/json export. The page (index.html) and the tests (test/*.cjs) both use it. Data comes from
// shinobi_data.js (tools/gen_editor_data.py), read from the pinned QMK headers and each release's sources.
(function (root) {
    "use strict";

    // Fixed by ld/HT32F52352_TEX_SHINOBI.ld: stock's record at 0x3BF8 (image base 0x3200). Another board's data file
    // (the Shura's) carries its own record in data.record.
    const RECORD_OFFSET = 0x3bf8 - 0x3200;
    const RECORD = [0x00, 0x51, 0x04, 0x04, 0x01, 0x00, 0x00, 0x34, 0x04, 0x00, 0x02, 0x00];
    const MOD_FUNCS = ["LCTL", "LSFT", "LALT", "LGUI"]; // bit order 0x100, 0x200, 0x400, 0x800
    const RMOD_FUNCS = ["RCTL", "RSFT", "RALT", "RGUI"];
    const MOD_LABELS = ["Ctrl", "Shift", "Alt", "Win"];
    const MACRO_SLOTS = 16; // MC_0-MC_15; the firmware plays MC_n as the n-th 0-terminated sequence in the table

    // What the editor offers, by group (its name is "grp.<id>" in i18n.js). Everything here must resolve against the
    // pinned QMK and shinobi.h (checked at load). A third field names the release feature a group needs, or a board
    // keycode the release must define. Left out on purpose: features compiled out of the
    // firmware (mouse wheel keys, buttons 4-8, send_string, tap dance, mod-tap and layer-tap).
    const CATALOG = [
        ["letters", "KC_A KC_B KC_C KC_D KC_E KC_F KC_G KC_H KC_I KC_J KC_K KC_L KC_M KC_N KC_O KC_P KC_Q KC_R KC_S KC_T KC_U KC_V KC_W KC_X KC_Y KC_Z"],
        ["numbers", "KC_1 KC_2 KC_3 KC_4 KC_5 KC_6 KC_7 KC_8 KC_9 KC_0"],
        ["symbols", "KC_GRV KC_MINS KC_EQL KC_LBRC KC_RBRC KC_BSLS KC_SCLN KC_QUOT KC_COMM KC_DOT KC_SLSH KC_NUBS KC_NUHS"],
        ["editing", "KC_ESC KC_TAB KC_ENT KC_SPC KC_BSPC KC_DEL KC_INS KC_HOME KC_END KC_PGUP KC_PGDN KC_UP KC_DOWN KC_LEFT KC_RGHT KC_CAPS KC_PSCR KC_SCRL KC_PAUS KC_APP"],
        ["mods", "KC_LCTL KC_LSFT KC_LALT KC_LGUI KC_RCTL KC_RSFT KC_RALT KC_RGUI"],
        ["fkeys", "KC_F1 KC_F2 KC_F3 KC_F4 KC_F5 KC_F6 KC_F7 KC_F8 KC_F9 KC_F10 KC_F11 KC_F12 KC_F13 KC_F14 KC_F15 KC_F16 KC_F17 KC_F18 KC_F19 KC_F20 KC_F21 KC_F22 KC_F23 KC_F24"],
        ["numpad", "KC_NUM KC_P7 KC_P8 KC_P9 KC_P4 KC_P5 KC_P6 KC_P1 KC_P2 KC_P3 KC_P0 KC_PDOT KC_PENT KC_PPLS KC_PMNS KC_PAST KC_PSLS"],
        ["media", "KC_MPLY KC_MSTP KC_MPRV KC_MNXT KC_MUTE KC_VOLD KC_VOLU KC_BRID KC_BRIU"],
        ["apps", "KC_WBAK KC_WFWD KC_WHOM KC_WREF KC_WSTP KC_WSCH KC_MAIL KC_CALC KC_MYCM"],
        ["system", "KC_PWR KC_SLEP KC_WAKE"],
        ["intl", "KC_INT1 KC_INT2 KC_INT3 KC_INT4 KC_INT5 KC_LNG1 KC_LNG2"],
        ["mbuttons", "MS_BTN1 MS_BTN2 MS_BTN3"],
        ["mmove", "MS_UPLEFT MS_UP MS_UPRIGHT MS_LEFT MS_RGHT MS_DOWNLEFT MS_DOWN MS_DOWNRIGHT", "mouse_keys"],
        ["macros", Array.from({ length: MACRO_SLOTS }, (_, i) => "MC_" + i).join(" "), "macros"],
        ["tp", "TP_SEN1 TP_SEN2 TP_SEN3 TP_SEN4 TP_SEN5 TP_SEN6 TP_SEN7 TP_SEN8 TP_SEN9"],
        ["tpud", "TP_UD_DOWN TP_UD_UP TP_UD_EVEN", "TP_UD_UP"],
        ["ble", "BLE_SLOT1 BLE_SLOT2 BLE_SLOT3 BLE_PAIR BLE_USB BAT_REPORT"],
        ["sleep", "SLEEP1 SLEEP2 SLEEP3 SLEEP4 SLEEP5 SLEEP6 SLEEP7 SLEEP8 SLEEP9"],
        ["layers", "MO(_FN) TG(_FN) MO(_MAC) TG(_MAC) MO(_FNCTL) TG(_FNCTL)"], // the Shinobi's; other boards: their own
        ["shura", "SHURA_FN1 SHURA_FN2 SHURA_FN3 SHURA_MIDDLE", "SHURA_FN1"],
        ["mac", "MAC_TOGGLE", "MAC_TOGGLE"],
        ["nothing", "KC_NO _______"],
    ];

    const LABELS = {
        KC_GRV: "`", KC_MINS: "-", KC_EQL: "=", KC_LBRC: "[", KC_RBRC: "]", KC_BSLS: "\\", KC_SCLN: ";", KC_QUOT: "'",
        KC_COMM: ",", KC_DOT: ".", KC_SLSH: "/", KC_NUBS: "ISO \\", KC_NUHS: "ISO #", KC_ESC: "Esc", KC_TAB: "Tab",
        KC_ENT: "Enter", KC_SPC: "Space", KC_BSPC: "Bksp", KC_DEL: "Del", KC_INS: "Ins", KC_HOME: "Home", KC_END: "End",
        KC_PGUP: "PgUp", KC_PGDN: "PgDn", KC_UP: "↑", KC_DOWN: "↓", KC_LEFT: "←", KC_RGHT: "→", KC_CAPS: "Caps",
        KC_PSCR: "PrtSc", KC_SCRL: "ScrLk", KC_PAUS: "Pause", KC_APP: "Menu", KC_LCTL: "Ctrl", KC_LSFT: "Shift",
        KC_LALT: "Alt", KC_LGUI: "Win", KC_RCTL: "RCtrl", KC_RSFT: "RShift", KC_RALT: "RAlt", KC_RGUI: "RWin",
        KC_NUM: "NumLk", KC_PDOT: "P.", KC_PENT: "PEnter", KC_PPLS: "P+", KC_PMNS: "P-", KC_PAST: "P*", KC_PSLS: "P/",
        KC_MPLY: "Play", KC_MSTP: "Stop", KC_MPRV: "Prev", KC_MNXT: "Next", KC_MUTE: "Mute", KC_VOLD: "Vol-",
        KC_VOLU: "Vol+", KC_BRID: "Bri-", KC_BRIU: "Bri+", KC_WBAK: "Back", KC_WFWD: "Fwd", KC_WHOM: "WWW Home",
        KC_WREF: "Refresh", KC_WSTP: "WWW Stop", KC_WSCH: "Search", KC_MAIL: "Mail", KC_CALC: "Calc", KC_MYCM: "My PC",
        KC_PWR: "Power", KC_SLEP: "Sleep", KC_WAKE: "Wake", KC_INT1: "Ro", KC_INT2: "Kana", KC_INT3: "Yen",
        KC_INT4: "Henkan", KC_INT5: "Muhen", KC_LNG1: "Han/Eng", KC_LNG2: "Hanja", MS_BTN1: "Left click",
        MS_BTN2: "Right click", MS_BTN3: "Middle", BLE_SLOT1: "BT 1", BLE_SLOT2: "BT 2", BLE_SLOT3: "BT 3",
        BLE_PAIR: "BT pair", BLE_USB: "USB", BAT_REPORT: "Battery", KC_NO: "None", _______: "▽",
        SHURA_FN1: "Fn1", SHURA_FN2: "Fn2", SHURA_FN3: "Fn3", SHURA_MIDDLE: "Mid/Fn1", MAC_TOGGLE: "Mac",
    };
    const MOUSE_ARROWS = { MS_UP: "↑", MS_DOWN: "↓", MS_LEFT: "←", MS_RGHT: "→", MS_UPLEFT: "↖", MS_UPRIGHT: "↗", MS_DOWNLEFT: "↙", MS_DOWNRIGHT: "↘" };
    // TrackPoint up/down speed against left/right; the same in every language, and no macro key names.
    const TP_UD = { TP_UD_DOWN: "TP ↕−", TP_UD_UP: "TP ↕+", TP_UD_EVEN: "TP ↕=" };
    // Keys with a title of their own ("title.<token>" in i18n.js).
    const TITLED = new Set(["_______", "KC_NO", "BLE_PAIR", "BLE_USB", "BAT_REPORT", "KC_NUBS", "KC_NUHS", "TP_UD_DOWN", "TP_UD_UP", "TP_UD_EVEN",
        "SHURA_FN1", "SHURA_FN2", "SHURA_FN3", "SHURA_MIDDLE", "MAC_TOGGLE"]);
    // Every user-visible string is in i18n.js. The English labels above double as macro key names ({Enter}, {Bksp}),
    // so those don't change with the page's language; i18n.js may rename a label for display only ("key.<token>").
    const I18N = root.ShinobiI18n || (typeof require === "function" ? require("./i18n.js") : null);

    // Sequence macros are typed text. Plain characters are typed for the computer's keyboard layout (below); {Name} is
    // one key by its label or QMK name (Enter, Tab, F5, Del, ...), {Ctrl+Shift+Esc} holds modifiers for that key,
    // {Ctrl} alone holds Ctrl for the next key, {0x2A} is a raw HID usage, and {{ is a literal {.
    const MACRO_MODS = ["Ctrl", "Shift", "Alt", "Win", "RCtrl", "RShift", "RAlt", "RWin"]; // HID 0xE0-0xE7

    // Host keyboard layouts, as Windows lays them out. The keyboard sends key positions (HID usages); the computer's
    // layout decides what they type, so a key's label and a macro's text both depend on it. Per layout: the letter on
    // each US letter position A-Z ("." when that key is not a letter), then per key, by its US name, what it types
    // plain, with Shift, with AltGr and with Shift+AltGr, separated by spaces. "*" marks a dead key: alone it takes
    // the key then Space, and it accents the next letter (COMPOSE). AltGr is sent as right Alt.
    const HOST_LAYOUTS = [
        { id: "us", letters: "abcdefghijklmnopqrstuvwxyz", keys: {
            GRV: "` ~", 1: "1 !", 2: "2 @", 3: "3 #", 4: "4 $", 5: "5 %", 6: "6 ^", 7: "7 &", 8: "8 *", 9: "9 (", 0: "0 )",
            MINS: "- _", EQL: "= +", LBRC: "[ {", RBRC: "] }", BSLS: "\\ |", SCLN: "; :", QUOT: "' \"", COMM: ", <",
            DOT: ". >", SLSH: "/ ?" } },
        { id: "uk", letters: "abcdefghijklmnopqrstuvwxyz", keys: {
            GRV: "` ¬ ¦", 1: "1 !", 2: "2 \"", 3: "3 £", 4: "4 $ €", 5: "5 %", 6: "6 ^", 7: "7 &", 8: "8 *", 9: "9 (",
            0: "0 )", MINS: "- _", EQL: "= +", LBRC: "[ {", RBRC: "] }", BSLS: "# ~", NUHS: "# ~", SCLN: "; :",
            QUOT: "' @", NUBS: "\\ |", COMM: ", <", DOT: ". >", SLSH: "/ ?",
            A: "a A á Á", E: "e E é É", I: "i I í Í", O: "o O ó Ó", U: "u U ú Ú" } },
        { id: "de", letters: "abcdefghijklmnopqrstuvwxzy", keys: {
            GRV: "*^ °", 1: "1 !", 2: "2 \" ²", 3: "3 § ³", 4: "4 $", 5: "5 %", 6: "6 &", 7: "7 / {", 8: "8 ( [",
            9: "9 ) ]", 0: "0 = }", MINS: "ß ? \\", EQL: "*´ *`", LBRC: "ü Ü", RBRC: "+ * ~", BSLS: "# '", NUHS: "# '",
            SCLN: "ö Ö", QUOT: "ä Ä", NUBS: "< > |", COMM: ", ;", DOT: ". :", SLSH: "- _",
            Q: "q Q @", E: "e E €", M: "m M µ" } },
        { id: "fr", letters: "qbcdefghijkl.nopartuvzxyw", keys: {
            GRV: "²", 1: "& 1", 2: "é 2 *~", 3: "\" 3 #", 4: "' 4 {", 5: "( 5 [", 6: "- 6 |", 7: "è 7 *`", 8: "_ 8 \\",
            9: "ç 9 ^", 0: "à 0 @", MINS: ") ° ]", EQL: "= + }", LBRC: "*^ *¨", RBRC: "$ £ ¤", BSLS: "* µ", NUHS: "* µ",
            SCLN: "m M", QUOT: "ù %", NUBS: "< >", M: ", ?", COMM: "; .", DOT: ": /", SLSH: "! §", E: "e E €" } },
        { id: "es", letters: "abcdefghijklmnopqrstuvwxyz", keys: {
            GRV: "º ª \\", 1: "1 ! |", 2: "2 \" @", 3: "3 · #", 4: "4 $ *~", 5: "5 % €", 6: "6 & ¬", 7: "7 /", 8: "8 (",
            9: "9 )", 0: "0 =", MINS: "' ?", EQL: "¡ ¿", LBRC: "*` *^ [", RBRC: "+ * ]", BSLS: "ç Ç }", NUHS: "ç Ç }",
            SCLN: "ñ Ñ", QUOT: "*´ *¨ {", NUBS: "< >", COMM: ", ;", DOT: ". :", SLSH: "- _", E: "e E €" } },
        { id: "nordic", letters: "abcdefghijklmnopqrstuvwxyz", keys: {
            GRV: "§ ½", 1: "1 !", 2: "2 \" @", 3: "3 # £", 4: "4 ¤ $", 5: "5 % €", 6: "6 &", 7: "7 / {", 8: "8 ( [",
            9: "9 ) ]", 0: "0 = }", MINS: "+ ? \\", EQL: "*´ *`", LBRC: "å Å", RBRC: "*¨ *^ *~", BSLS: "' *", NUHS: "' *",
            SCLN: "ö Ö", QUOT: "ä Ä", NUBS: "< > |", COMM: ", ;", DOT: ". :", SLSH: "- _", E: "e E €", M: "m M µ" } },
        // Direct input (IME off). The key left of 1 switches the IME, so it types nothing here.
        { id: "jis", letters: "abcdefghijklmnopqrstuvwxyz", keys: {
            1: "1 !", 2: "2 \"", 3: "3 #", 4: "4 $", 5: "5 %", 6: "6 &", 7: "7 '", 8: "8 (", 9: "9 )", 0: "0", MINS: "- =",
            EQL: "^ ~", INT3: "¥ |", LBRC: "@ `", RBRC: "[ {", BSLS: "] }", NUHS: "] }", SCLN: "; +", QUOT: ": *",
            COMM: ", <", DOT: ". >", SLSH: "/ ?", INT1: "\\ _" } },
    ];
    const HID_SYMBOLS = { GRV: 0x35, MINS: 0x2d, EQL: 0x2e, LBRC: 0x2f, RBRC: 0x30, BSLS: 0x31, NUHS: 0x32, SCLN: 0x33,
        QUOT: 0x34, COMM: 0x36, DOT: 0x37, SLSH: 0x38, NUBS: 0x64, INT1: 0x87, INT3: 0x89 };
    // What a dead key followed by a letter gives (Windows composes these on every layout above that has the dead key).
    const COMPOSE = { "´": ["aeiouAEIOU", "áéíóúÁÉÍÓÚ"], "`": ["aeiouAEIOU", "àèìòùÀÈÌÒÙ"], "^": ["aeiouAEIOU", "âêîôûÂÊÎÔÛ"],
        "¨": ["aeiouAEIOU", "äëïöüÄËÏÖÜ"], "~": ["anoANO", "ãñõÃÑÕ"] };
    const SHIFT = 1, ALTGR = 2;

    // keys: usage -> [plain, Shift, AltGr, Shift+AltGr], "" where nothing, dead keys with their "*".
    // strokes: character -> the keys that type it, [[mods, usage], ...]; back: those strokes as text -> character.
    function buildLayout(spec) {
        const keys = new Map();
        [...spec.letters].forEach((c, i) => { if (c !== ".") keys.set(0x04 + i, [c, c.toUpperCase(), "", ""]); });
        for (const [name, s] of Object.entries(spec.keys)) {
            const u = /^[0-9]$/.test(name) ? 0x1e + ((+name + 9) % 10) : /^[A-Z]$/.test(name) ? 0x04 + name.charCodeAt(0) - 65 : HID_SYMBOLS[name];
            if (u === undefined) throw new Error(`layout ${spec.id}: unknown key ${name}`);
            const levels = s.split(" ");
            keys.set(u, [0, 1, 2, 3].map((l) => levels[l] || ""));
        }
        const strokes = new Map([[" ", [[0, 0x2c]]]]);
        const dead = new Map();
        for (let level = 0; level < 4; level++) {
            for (const [u, chars] of keys) {
                const c = chars[level];
                if (!c) continue;
                if (c.length > 1 && c[0] === "*") { if (!dead.has(c.slice(1))) dead.set(c.slice(1), [level, u]); }
                else if (!strokes.has(c)) strokes.set(c, [[level, u]]);
            }
        }
        for (const [d, k] of dead) if (!strokes.has(d)) strokes.set(d, [k, [0, 0x2c]]);
        for (const [d, k] of dead) {
            const [from, to] = COMPOSE[d] || ["", ""];
            [...from].forEach((b, i) => {
                const base = strokes.get(b);
                if (!strokes.has(to[i]) && base && base.length === 1) strokes.set(to[i], [k, base[0]]);
            });
        }
        const back = new Map();
        for (const [c, ks] of strokes) {
            const k = ks.map(([m, u]) => m + ":" + u).join(" ");
            if (!back.has(k)) back.set(k, c);
        }
        return { id: spec.id, keys, strokes, back };
    }
    const LAYOUTS = new Map(HOST_LAYOUTS.map((s) => [s.id, buildLayout(s)]));
    const layoutList = HOST_LAYOUTS.map(({ id }) => id); // names: "layout.<id>" in i18n.js

    // tag: the release (default the newest). opts.hostLayout: the computer's keyboard layout id (default "us");
    // opts.lang: the language of labels, titles and messages (default English).
    function makeCore(data, tag, opts) {
        const { hostLayout = "us", lang = "en" } = opts || {};
        const t = I18N.translator(lang);
        // The Shinobi's data file names no board.
        const KEYBOARD = "tex/" + (data.board || "shinobi");
        const BOARD_NAME = { shinobi: "Shinobi", shura: "Shura" }[data.board || "shinobi"] || data.board;
        const rel = tag ? data.releases.find((r) => r.tag === tag) : data.releases[data.releases.length - 1];
        if (!rel) throw new Error(t("err.release", { tag }));
        const L = LAYOUTS.get(hostLayout);
        if (!L) throw new Error(t("err.layoutUnknown", { id: JSON.stringify(hostLayout) }));
        const layoutName = (id) => t("layout." + id);
        const layerName = (id) => (t.has("layer." + id) ? t("layer." + id) : data.layers.find((l) => l.id === id).name);
        const kc = data.keycodes;
        const custom = rel.custom_keycodes;
        const funcs = data.functions;
        const layerIds = data.layers.map((l) => l.id);
        const nkeys = data.keys.length;
        const { rows, cols } = data.matrix;
        const layerBytes = rows * cols * 2;
        const blockBytes = layerIds.length * layerBytes;

        function layerIndex(id) {
            const i = layerIds.indexOf(id);
            if (i < 0) throw new Error(t("err.layer", { id }));
            return i;
        }

        // Token grammar: NAME | FUNC(ARG). Values follow QMK's macros at the pinned commit.
        function resolve(token) {
            const tok = String(token).replace(/\s+/g, "");
            const m = /^([A-Z]+)\((.*)\)$/.exec(tok);
            if (m) {
                const f = funcs[m[1]];
                if (!f) throw new Error(t("err.function", { name: m[1], token: tok }));
                if (f.arg === "layer") return f.base | (layerIndex(m[2]) & 0x1f);
                const inner = resolve(m[2]);
                if (inner > 0x1fff) throw new Error(`${tok}: ${t("err.modsBasic")}`);
                return f.base | inner;
            }
            if (/^0x[0-9a-fA-F]{1,4}$/.test(tok)) return parseInt(tok, 16);
            if (Object.prototype.hasOwnProperty.call(custom, tok)) return custom[tok];
            if (Object.prototype.hasOwnProperty.call(kc, tok)) return kc[tok];
            throw new Error(t("err.keycode", { token: tok }));
        }

        // A feature in capitals is a board keycode the release's shinobi.h must have (TP_UD_UP from v1.2).
        // The layer keys are the Shinobi's own in CATALOG; another board offers hold and toggle for each of its layers.
        const catalogHere = data.board ? CATALOG.map((g) => (g[0] === "layers" ? ["layers", layerIds.slice(1).map((id) => `MO(${id}) TG(${id})`).join(" ")] : g)) : CATALOG;
        const record = data.record || RECORD;
        const groups = catalogHere.filter(([, , f]) => !f || (/^[A-Z]/.test(f) ? Object.prototype.hasOwnProperty.call(custom, f) : rel[f]));
        // Preferred name for each value: catalog names first, then the shortest KC_/MS_ alias.
        const names = new Map();
        for (const [, list] of CATALOG) for (const n of list.split(" ")) if (!/\(/.test(n)) { try { names.set(resolve(n), n); } catch (e) { /* not in this release */ } }
        for (const [n, v] of Object.entries(custom)) if (!names.has(v)) names.set(v, n);
        const byLen = Object.entries(kc).filter(([n]) => /^(KC|MS)_/.test(n)).sort((a, b) => a[0].length - b[0].length);
        for (const [n, v] of byLen) if (!names.has(v)) names.set(v, n);

        function tokenFor(v) {
            if (names.has(v)) return names.get(v);
            for (const f of ["MO", "TG"]) {
                const b = funcs[f].base;
                if (v >= b && v < b + 0x20 && (v & 0x1f) < layerIds.length) return `${f}(${layerIds[v & 0x1f]})`;
            }
            if (v >= 0x100 && v <= 0x1fff && names.has(v & 0xff)) {
                const right = v & 0x1000;
                let t = names.get(v & 0xff);
                for (let i = 3; i >= 0; i--) if (v & (0x100 << i)) t = `${(right ? RMOD_FUNCS : MOD_FUNCS)[i]}(${t})`;
                return t;
            }
            return "0x" + v.toString(16).toUpperCase().padStart(4, "0");
        }

        function macroIndex(v) {
            const i = v - kc.MC_0;
            return i >= 0 && i < 32 ? i : -1;
        }

        // What a key types on the host layout, as a keycap shows it: a letter in capitals, a key whose Shift gives a
        // digit (French) as "1 &", else what it types plain; null for a key the layout doesn't type with.
        function layoutLabel(u) {
            const k = L.keys.get(u);
            if (!k) return null;
            const [p, s] = k.map((c) => (c.length > 1 && c[0] === "*" ? c.slice(1) : c));
            if (p && p !== s && s === p.toUpperCase()) return s;
            if (/^[0-9]$/.test(s) && !/^[0-9]$/.test(p)) return s + " " + p;
            return p || null;
        }

        function label(v) {
            if (v >= 4 && v <= 0xff) { const l = layoutLabel(v); if (l) return l; }
            const tok = tokenFor(v);
            if (t.has("key." + tok)) return t("key." + tok);
            if (LABELS[tok]) return LABELS[tok];
            if (MOUSE_ARROWS[tok]) return t("label.mouse", { arrow: MOUSE_ARROWS[tok] });
            let m;
            if (macroIndex(v) >= 0) return t("label.macro", { n: macroIndex(v) });
            if ((m = /^(KC|MS)_(.+)$/.exec(tok))) return m[2];
            if ((m = /^(MO|TG)\((\w+)\)$/.exec(tok))) {
                return t(m[1] === "MO" ? "label.hold" : "label.toggle", { layer: layerName(m[2]).replace(/ \(.*\)$/, "") });
            }
            if ((m = /^TP_SEN(\d)$/.exec(tok))) return t("label.tp", { n: m[1] });
            if (TP_UD[tok]) return TP_UD[tok];
            if ((m = /^SLEEP(\d)$/.exec(tok))) return t("label.sleep", { n: m[1] });
            if (v >= 0x100 && v <= 0x1fff && names.has(v & 0xff)) {
                const parts = [];
                for (let i = 0; i < 4; i++) if (v & (0x100 << i)) parts.push((v & 0x1000 ? "R" : "") + MOD_LABELS[i]);
                return parts.join("+") + "+" + label(v & 0xff);
            }
            return tok;
        }

        function isMouseKey(v) {
            return (v >= kc.MS_UP && v <= kc.MS_RGHT) || ["MS_UPLEFT", "MS_UPRIGHT", "MS_DOWNLEFT", "MS_DOWNRIGHT"].some((n) => custom[n] === v);
        }

        function title(v) {
            const tok = tokenFor(v);
            // A board whose key does something else than the Shinobi's has its own title (title.<board>.<key>).
            if (TITLED.has(tok)) return t(data.board && t.has(`title.${data.board}.${tok}`) ? `title.${data.board}.${tok}` : "title." + tok);
            if (macroIndex(v) >= 0) return t("title.macro", { n: macroIndex(v) });
            if (isMouseKey(v)) return t("title.mouse");
            const k = v >= 4 && v <= 0xff && L.keys.get(v);
            if (k) {
                const what = ["title.plain", "title.shift", "title.altgr", "title.shiftAltgr"]
                    .map((m, i) => k[i] && t(m, { c: /^\*.$/.test(k[i]) ? t("title.dead", { c: k[i][1] }) : k[i] }))
                    .filter(Boolean).join(t("list.sep"));
                return t("title.types", { token: tok, what, layout: layoutName(L.id) });
            }
            return tok;
        }

        // What this release's firmware can't do: keys for features it doesn't have.
        function unsupported(layers) {
            const out = [];
            for (const id of layerIds) {
                for (const v of layers[id]) {
                    if (macroIndex(v) >= 0 && !rel.macros) out.push(t("unsup.firmware", { key: label(v) }));
                    else if (macroIndex(v) >= MACRO_SLOTS) out.push(t("unsup.slots", { key: label(v), max: MACRO_SLOTS - 1 }));
                    else if (v >= kc.MS_UP && v <= kc.MS_RGHT && !rel.mouse_keys) out.push(t("unsup.firmware", { key: label(v) }));
                }
            }
            return [...new Set(out)];
        }

        function modsOf(v) {
            return v >= 0x100 && v <= 0x1fff ? { mods: (v >> 8) & 0x0f, right: !!(v & 0x1000), base: v & 0xff } : null;
        }

        function withMods(base, mods, right) {
            if (base > 0xff) throw new Error(t("err.modsBasic"));
            if (!mods) return base;
            return (right ? 0x1000 : 0) | (mods << 8) | base;
        }

        function defaultLayers() {
            const out = {};
            for (const id of layerIds) out[id] = rel.default_layers[id].map(resolve);
            return out;
        }

        // Macro key names, case-insensitive: the page's labels first (Enter, Esc, Bksp), then QMK names without KC_.
        const keyNames = new Map();
        MACRO_MODS.forEach((n, i) => keyNames.set(n.toLowerCase(), 0xe0 + i));
        for (const [t, l] of Object.entries(LABELS)) {
            if (!/^KC_/.test(t) || kc[t] > 0xe7 || kc[t] < 4) continue;
            if (!keyNames.has(l.toLowerCase())) keyNames.set(l.toLowerCase(), kc[t]);
        }
        for (const [n, v] of Object.entries(kc)) {
            if (!/^KC_/.test(n) || v < 4 || v > 0xe7) continue;
            const k = n.slice(3).toLowerCase();
            if (!keyNames.has(k)) keyNames.set(k, v);
        }
        // A key inside {...}: a hex usage; one character the layout types with a single unmodified key (so {Ctrl+Z}
        // is Ctrl and the key that types z, wherever the layout puts it); else a key name.
        function partUsage(p) {
            if (/^0x[0-9a-fA-F]{1,2}$/.test(p)) return parseInt(p, 16);
            if ([...p].length === 1) {
                const k = L.strokes.get(/^[A-Z]$/.test(p) ? p.toLowerCase() : p);
                if (k && k.length === 1 && k[0][0] === 0) return k[0][1];
            }
            return keyNames.get(p.toLowerCase());
        }
        function keyName(u) { // a name for usage u that parses back to u
            if (u >= 0xe0) return MACRO_MODS[u - 0xe0];
            const k = L.keys.get(u);
            const t = names.get(u);
            for (const c of [k && /^[a-z]$/.test(k[0]) && k[0].toUpperCase(), t && LABELS[t], t && t.replace(/^KC_/, "")]) {
                if (c && /^[A-Za-z0-9↑↓←→]+$/.test(c) && partUsage(c) === u) return c;
            }
            return "0x" + u.toString(16).toUpperCase().padStart(2, "0");
        }
        function strokeBytes(ks) {
            const out = [];
            for (const [m, u] of ks) {
                if (m & SHIFT) out.push(0xe1);
                if (m & ALTGR) out.push(0xe6);
                out.push(u);
            }
            return out;
        }
        function typeChar(ch) {
            const k = L.strokes.get(ch);
            if (!k) throw new Error(t("err.cantType", { ch: JSON.stringify(ch), layout: layoutName(L.id) }));
            return strokeBytes(k);
        }

        function parseMacro(text) {
            const out = [];
            const s = String(text);
            for (let i = 0; i < s.length;) {
                if (s[i] === "{" && s[i + 1] === "{") { out.push(...typeChar("{")); i += 2; continue; }
                if (s[i] === "{") {
                    const end = s.indexOf("}", i);
                    if (end < 0) throw new Error(t("err.brace", { pos: i + 1 }));
                    const parts = s.slice(i + 1, end).split("+").map((p) => p.trim());
                    for (const p of parts) {
                        const u = partUsage(p);
                        if (u === undefined || u < 4 || u > 0xe7) throw new Error(t("err.unknownKey", { key: p }));
                        out.push(u);
                    }
                    i = end + 1;
                    continue;
                }
                const ch = String.fromCodePoint(s.codePointAt(i));
                out.push(...typeChar(ch));
                i += ch.length;
            }
            return out;
        }

        // Back to text: runs of keys the layout types as one character become that character (dead key and letter
        // first), anything else {Mods+Key}. Modifiers count only in the order parseMacro writes them.
        function formatMacro(bytes) {
            const keys = [];
            let mods = [];
            for (const u of bytes) {
                if (u >= 0xe0) { mods.push(u); continue; }
                keys.push([mods, u]);
                mods = [];
            }
            const asText = ([ms, u]) => {
                const m = (ms[0] === 0xe1 ? SHIFT : 0) | (ms[ms.length - 1] === 0xe6 ? ALTGR : 0);
                const want = strokeBytes([[m, u]]), got = ms.concat(u);
                return want.length === got.length && want.every((x, i) => x === got[i]) ? m + ":" + u : null;
            };
            let text = "";
            for (let i = 0; i < keys.length;) {
                const a = asText(keys[i]), b = i + 1 < keys.length ? asText(keys[i + 1]) : null;
                let ch;
                if (a && b && (ch = L.back.get(a + " " + b)) !== undefined) i += 2;
                else if (a && (ch = L.back.get(a)) !== undefined) i += 1;
                else { text += "{" + keys[i][0].map(keyName).concat(keyName(keys[i][1])).join("+") + "}"; i++; continue; }
                text += ch === "{" ? "{{" : ch;
            }
            for (const m of mods) text += "{" + keyName(m) + "}";
            return text;
        }

        // The table: each macro's usages and a 0, in MC order; trailing empty macros take no room.
        function encodeMacros(macros) {
            const size = rel.macros ? rel.macros.size : 0;
            const list = macros || [];
            if (list.length > MACRO_SLOTS) throw new Error(t("err.maxMacros", { n: MACRO_SLOTS }));
            const last = list.reduce((a, t, i) => (t ? i : a), -1);
            if (last >= 0 && !rel.macros) throw new Error(t("err.noMacros", { tag: rel.tag }));
            const bytes = [];
            for (let i = 0; i <= last; i++) {
                let b;
                try { b = parseMacro(list[i] || ""); } catch (e) { throw new Error(t("err.macro", { i, msg: e.message })); }
                bytes.push(...b, 0);
            }
            if (bytes.length > size) throw new Error(t("err.tooBig", { n: bytes.length, size }));
            const out = new Uint8Array(size);
            out.set(bytes);
            return { table: out, used: bytes.length };
        }

        // keymaps[layer][row][col], uint16 little-endian; positions not in LAYOUT stay KC_NO, as LAYOUT() leaves them.
        function encode(layers) {
            const buf = new Uint8Array(blockBytes);
            layerIds.forEach((id, li) => {
                const vals = layers[id];
                if (!vals || vals.length !== nkeys) throw new Error(t("err.layerKeys", { id, n: nkeys }));
                vals.forEach((v, k) => {
                    if (!Number.isInteger(v) || v < 0 || v > 0xffff) throw new Error(t("err.badValue", { id, k }));
                    const [r, c] = data.keys[k].matrix;
                    const off = li * layerBytes + (r * cols + c) * 2;
                    buf[off] = v & 0xff;
                    buf[off + 1] = v >> 8;
                });
            });
            return buf;
        }

        // Fails closed: the image must be this release, with the default keymap and empty macros where expected.
        async function checkImage(image) {
            const problems = [];
            if (image.length !== rel.size) problems.push(t("chk.size", { n: image.length, file: rel.file, size: rel.size }));
            const digest = await sha256(image);
            if (digest !== rel.sha256) problems.push(t("chk.sha", { got: digest.slice(0, 16), file: rel.file, want: rel.sha256.slice(0, 16) }));
            const want = encode(defaultLayers());
            const at = rel.keymaps_offset;
            if (image.length >= at + want.length) {
                for (let i = 0; i < want.length; i++) {
                    if (image[at + i] !== want[i]) {
                        problems.push(t("chk.keymap", { off: "0x" + (at + i + 0x3200).toString(16) }));
                        break;
                    }
                }
            }
            if (rel.macros) {
                const { offset, size } = rel.macros;
                if (image.length < offset + size || image.subarray(offset, offset + size).some((b) => b !== 0)) {
                    problems.push(t("chk.macros", { off: "0x" + (offset + 0x3200).toString(16) }));
                }
                const flag = rel.macros.custom;
                if (flag !== undefined && !(image.length > flag && image[flag] === 0)) {
                    problems.push(t("chk.custom", { off: "0x" + (flag + 0x3200).toString(16) }));
                }
            }
            if (image.length < RECORD_OFFSET + record.length || record.some((b, i) => image[RECORD_OFFSET + i] !== b)) {
                problems.push(t("chk.record"));
            }
            return { ok: problems.length === 0, problems, sha256: digest };
        }

        async function patch(image, layers, macros) {
            const check = await checkImage(image);
            if (!check.ok) throw new Error(t("err.refused", { list: check.problems.join("; ") }));
            const bad = unsupported(layers);
            if (bad.length) throw new Error(t("err.cantDo", { tag: rel.tag, list: bad.join("; ") }));
            const table = encodeMacros(macros).table;
            const out = new Uint8Array(image);
            out.set(encode(layers), rel.keymaps_offset);
            if (rel.macros) out.set(table, rel.macros.offset);
            if (marksCustom(layers, macros)) out[rel.macros.custom] = 1;
            return out;
        }

        // From v1.2 a changed keymap or any macro sets the image's keymap-changed byte, so Fn+B says "cust"; the same
        // keymap unchanged leaves it 0 ("dflt"). Releases without the byte report "default" whatever is patched.
        function marksCustom(layers, macros) {
            if (!rel.macros || rel.macros.custom === undefined) return false;
            const now = encode(layers), was = encode(defaultLayers());
            return now.some((b, i) => b !== was[i]) || encodeMacros(macros).used > 0;
        }

        function keymapC(layers, macros) {
            let text = rel.keymap_c_template;
            for (const id of layerIds) {
                const toks = layers[id].map(tokenFor);
                let lines = [];
                let row = -1;
                toks.forEach((t, k) => {
                    const r = data.keys[k].matrix[0];
                    if (r !== row) {
                        lines.push([]);
                        row = r;
                    }
                    lines[lines.length - 1].push(t);
                });
                const body = lines.map((l) => "        " + l.map((t) => t.padEnd(7)).join(", ").trimEnd()).join(",\n");
                const marker = `@@${id}@@`;
                if (!text.includes(marker)) throw new Error(`template has no ${marker}`);
                text = text.replace(marker, "\n" + body + "\n    ");
            }
            const { table, used } = encodeMacros(macros);
            if (used) {
                const hex = Array.from(table.subarray(0, used), (b) => "0x" + b.toString(16).toUpperCase().padStart(2, "0"));
                const rowsOut = [];
                for (let i = 0; i < hex.length; i += 12) rowsOut.push("    " + hex.slice(i, i + 12).join(", ") + ",");
                const listing = (macros || []).map((t, i) => (t ? `//   MC_${i}: ${t.replace(/[\r\n]/g, " ")}\n` : "")).join("");
                text += `\n// Sequence macros, played by MC_0-MC_${MACRO_SLOTS - 1}: HID usages, 0xE0-0xE7 held until the next key, 0 ends one.\n` +
                    `// Their text is typed for a ${I18N.translator("en")("layout." + L.id)} keyboard layout on the computer.\n` +
                    `// The linker places them in the macro table (ld/HT32F52352_TEX_${BOARD_NAME.toUpperCase()}.ld) and zero-fills the rest.\n` +
                    listing +
                    `const uint8_t tex_macro_data[] __attribute__((section(".tex_macros"), used)) = {\n${rowsOut.join("\n")}\n};\n`;
            }
            if (marksCustom(layers, macros)) {
                text += `\n// Changed with the keymap editor: Fn+B names this keymap "cust" (the linker places this byte after the macros).\n` +
                    `const uint8_t tex_keymap_custom_flag __attribute__((section(".tex_keymap_custom"), used)) = 1;\n`;
            }
            return text;
        }

        function toJSON(layers, macros) {
            const out = { keyboard: KEYBOARD, format: 1, release: rel.tag, host_layout: L.id, layers: {} };
            for (const id of layerIds) out.layers[id] = layers[id].map(tokenFor);
            const list = (macros || []).slice();
            while (list.length && !list[list.length - 1]) list.pop();
            if (list.length) out.macros = list;
            return JSON.stringify(out, null, 1) + "\n";
        }

        function fromJSON(text) {
            const j = JSON.parse(text);
            if (j.keyboard !== KEYBOARD || j.format !== 1) throw new Error(t("err.notKeymap", { board: BOARD_NAME }));
            // The macros' text means keys only for the layout it was written for; files from before the setting are US.
            const hl = j.host_layout === undefined ? "us" : j.host_layout;
            if (!LAYOUTS.has(hl)) throw new Error(t("err.layoutUnknown", { id: JSON.stringify(hl) }));
            if (hl !== L.id) return makeCore(data, rel.tag, { hostLayout: hl, lang }).fromJSON(text);
            const layers = {};
            for (const id of layerIds) {
                const toks = j.layers && j.layers[id];
                if (!Array.isArray(toks) || toks.length !== nkeys) throw new Error(t("err.layerKeys", { id, n: nkeys }));
                layers[id] = toks.map(resolve);
            }
            const macros = j.macros === undefined ? [] : j.macros;
            if (!Array.isArray(macros) || macros.some((t) => typeof t !== "string")) throw new Error(t("err.macroList"));
            encodeMacros(macros); // throws on bad syntax, too many bytes, or a release without macros
            const bad = unsupported(layers);
            if (bad.length) throw new Error(bad.join("; "));
            return { layers, macros: Array.from({ length: MACRO_SLOTS }, (_, i) => macros[i] || ""), hostLayout: L.id };
        }

        const catalog = groups.map(([id, list]) => ({ group: t("grp." + id), items: list.split(" ").map((n) => ({ token: n, value: resolve(n) })) }));
        return {
            data, release: rel, hostLayout: { id: L.id, name: layoutName(L.id) }, lang: t.lang, layerName, layerIds, catalog, macroSlots: rel.macros ? MACRO_SLOTS : 0, resolve, tokenFor, label, title,
            modsOf, withMods, defaultLayers, macroIndex, isMouseKey, unsupported, parseMacro, formatMacro, encodeMacros,
            encode, checkImage, patch, keymapC, toJSON, fromJSON, sha256,
        };
    }

    async function sha256(bytes) {
        const h = await root.crypto.subtle.digest("SHA-256", bytes);
        return Array.from(new Uint8Array(h), (b) => b.toString(16).padStart(2, "0")).join("");
    }

    // Which release an image is, by its sha256; null if none.
    async function identify(data, image) {
        const digest = await sha256(image);
        const r = data.releases.find((x) => x.sha256 === digest);
        return r ? r.tag : null;
    }

    const api = { makeCore, identify, sha256, layouts: layoutList };
    root.ShinobiCore = api;
    if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
