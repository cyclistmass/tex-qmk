// Copyright 2026 Mauro DiBenedetto
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The TEX Shinobi port's features on trapexit's Shura port: the keymap editor's sequence macros (MC_n), mouse
// movement keys with diagonals, Fn+M's Mac layout flip, Fn+B's status line, the readbacks of the TrackPoint keys,
// and the TrackPoint and sleep settings kept across power cycles and flashes. Typing (type_text, macros) lives
// here, not in power.c, so a USB-only build has it too.
#include QMK_KEYBOARD_H
#include "pointing_device.h"
#include "version.h"

#define TYPE_SHIFT_BIT 0x80
#define TYPE_USAGE_MASK 0x7F
// Over USB a report a frame; Bluetooth gets as long again to settle (ble_flush_keys).
#define TYPE_SETTLE_MS 20

// ---- Typing ----

static void type_event(uint8_t code, bool pressed) {
    if (pressed) {
        register_code(code);
    } else {
        unregister_code(code);
    }
#ifdef BLUETOOTH_ENABLE
    ble_flush_keys(TYPE_SETTLE_MS);
#else
    wait_ms(TYPE_SETTLE_MS);
#endif
}

// Text and macros are typed with the held modifiers set aside, so a held Shift or Ctrl changes nothing; they come
// back afterwards.
static uint8_t type_begin(void) {
    uint8_t mods = get_mods();
    clear_mods();
    return mods;
}

static void type_end(uint8_t mods) {
    set_mods(mods);
    send_keyboard_report();
}

// Lower-case letters, digits, space, '.', '-', ':' and '%' (US layout): enough for the readbacks. Never Enter: an
// answer typed into a chat must not send it.
static const char    type_punct[]       = " .-:%";
static const uint8_t type_punct_codes[] = {KC_SPC, KC_DOT, KC_MINS, TYPE_SHIFT_BIT | KC_SCLN, TYPE_SHIFT_BIT | KC_5};

static uint8_t character_code(char character) {
    if (character >= 'a' && character <= 'z') {
        return KC_A + character - 'a';
    }
    if (character >= '1' && character <= '9') {
        return KC_1 + character - '1';
    }
    if (character == '0') {
        return KC_0;
    }
    for (uint8_t i = 0; i < sizeof(type_punct_codes); i++) {
        if (character == type_punct[i]) {
            return type_punct_codes[i];
        }
    }
    return KC_NO;
}

void type_text(const char *text) {
    uint8_t mods = type_begin();
    for (; *text; text++) {
        uint8_t code = character_code(*text);
        if (code == KC_NO) {
            continue;
        }
        if (code & TYPE_SHIFT_BIT) {
            type_event(KC_LSFT, true);
        }
        type_event(code & TYPE_USAGE_MASK, true);
        type_event(code & TYPE_USAGE_MASK, false);
        if (code & TYPE_SHIFT_BIT) {
            type_event(KC_LSFT, false);
        }
    }
    type_end(mods);
}

void type_number(uint16_t number, const char *after) {
    char    buffer[6];
    uint8_t i = sizeof(buffer) - 1;

    buffer[i] = '\0';
    do {
        buffer[--i] = '0' + number % 10;
        number /= 10;
    } while (number != 0);
    type_text(buffer + i);
    type_text(after);
}

// ---- Sequence macros ----

// MC_n types the nth zero-terminated run of HID usages in tex_macros, a table the linker script reserves at a fixed
// address and the keymap editor fills; tex_macros_end stops short of the area's last byte, tex_keymap_custom.
// 0xE0-0xE7 are modifiers: each stays held until the next other key has been tapped, so E1 0B 08 types "He".
extern const uint8_t tex_macros[], tex_macros_end[], tex_keymap_custom[];

static void macro_play(uint8_t n) {
    const uint8_t *p = tex_macros;
    for (; n && p < tex_macros_end; p++) {
        if (!*p) {
            n--;
        }
    }
    uint8_t held = 0, mods = type_begin();
    for (;; p++) {
        uint8_t c = p < tex_macros_end ? *p : 0;
        if (c >= KC_LEFT_CTRL && c <= KC_RIGHT_GUI) {
            type_event(c, true);
            held |= 1 << (c & 7);
            continue;
        }
        if (c) {
            type_event(c, true);
            type_event(c, false);
        }
        for (uint8_t m = KC_LEFT_CTRL; held; m++, held >>= 1) {
            if (held & 1) {
                type_event(m, false);
            }
        }
        if (!c) {
            break;
        }
    }
    type_end(mods);
}

// ---- Mouse movement keys ----

// mk_held has a bit per key held: up, down, left, right as bits 0-3 and up-left, up-right, down-left, down-right as
// 4-7. A direction moves while any of its three keys is held, so letting go of one key never cancels another.
// Movement goes out every 16 ms and speeds up from 1 to 11 counts while held.
#define MK_UP (1 << 0 | 1 << 4 | 1 << 5)
#define MK_DOWN (1 << 1 | 1 << 6 | 1 << 7)
#define MK_LEFT (1 << 2 | 1 << 4 | 1 << 6)
#define MK_RIGHT (1 << 3 | 1 << 5 | 1 << 7)
static uint8_t  mk_held, mk_ticks;
static uint16_t mk_time;

static bool mousekey(uint16_t keycode) {
    return (keycode >= MS_UP && keycode <= MS_RGHT) || (keycode >= MS_UPLEFT && keycode <= MS_DOWNRIGHT);
}

void shura_ours_mouse(report_mouse_t *report) {
    if (!mk_held) {
        mk_ticks = 0;
        return;
    }
    if (timer_elapsed(mk_time) < 16) {
        return;
    }
    mk_time = timer_read();
    if (mk_ticks < 40) {
        mk_ticks++;
    }
    int8_t step = 1 + mk_ticks / 4;
    if (mk_held & MK_UP) report->y -= step;
    if (mk_held & MK_DOWN) report->y += step;
    if (mk_held & MK_LEFT) report->x -= step;
    if (mk_held & MK_RIGHT) report->x += step;
}

// ---- Settings ----

// One word in QMK's keyboard EEPROM block (the SPI flash, wear-levelled), so a USB plug or a flash keeps them:
// bits 0-3 the TrackPoint level, 4-7 its up/down step, 8-11 the sleep choice + 1 (0 = the default), 12 the Mac flip,
// 24-31 a key. A Bootmagic reset (Esc held while plugging in) clears it back to the defaults.
#define SETTINGS_KEY 0x5A000000UL
static bool     mac_flip;
static bool     settings_dirty, readback;
static uint16_t settings_at;

static uint32_t settings_word(void) {
    uint32_t w = SETTINGS_KEY | (tp_level & 15) | (uint32_t)(tp_vertical_step & 15) << 4 | (uint32_t)mac_flip << 12;
#ifdef BLUETOOTH_ENABLE
    w |= (uint32_t)((power_sleep_choice() + 1) & 15) << 8;
#endif
    return w;
}

static void mac_apply(void) {
    clear_keyboard();
    keymap_config.swap_lalt_lgui = mac_flip;
    keymap_config.swap_ralt_rgui = mac_flip;
}

// Before the TrackPoint is set up (pointing_device_driver_init): the saved level goes out with its setup.
void shura_ours_load_tp(void) {
    uint32_t w = eeconfig_read_kb();
    if ((w & 0xFF000000UL) != SETTINGS_KEY) {
        return;
    }
    if ((w & 15) <= 8) {
        tp_level = w & 15;
    }
    tp_vertical_step = (w >> 4) & 15;
}

// After power_init.
void shura_ours_init(void) {
    uint32_t w = eeconfig_read_kb();
    if ((w & 0xFF000000UL) != SETTINGS_KEY) {
        return;
    }
    mac_flip = (w >> 12) & 1;
    mac_apply();
#ifdef BLUETOOTH_ENABLE
    uint8_t s = (w >> 8) & 15;
    if (s >= 1 && s <= 9) {
        power_set_sleep(s - 1, false);
    }
#endif
}

// "tp3 ud100": the TrackPoint level and its up/down speed in percent of left/right.
static void tp_type(const char *after) {
    type_number(tp_level + 1, " ud");
    type_number(shura_tp_vertical_percent(), after);
}

// ---- Fn+B ----

// One line: the build, the keymap ("dflt" as released, "cust" once the editor has changed it, or another keymap's
// name), the build date, then the battery and sleep time (Bluetooth builds), the TrackPoint, the DIP switches that
// are on and the Mac flip.
static void status_report(void) {
    type_text("v" TEX_FW_VERSION " ");
    if (__builtin_strcmp(QMK_KEYMAP, "default")) {
        type_text(QMK_KEYMAP);
    } else {
        type_text(tex_keymap_custom[0] ? "cust" : "dflt");
    }
    type_text(" " QMK_BUILDDATE " ");
#ifdef BLUETOOTH_ENABLE
    battery_report(); // "bat 57% sleep 15m tp 1", or "usb sleep 15m tp 1"
    type_text(" ud");
    type_number(shura_tp_vertical_percent(), " dip");
#else
    type_text("usb tp");
    tp_type(" dip");
#endif
    uint8_t dip = tex_dip;
    if (!dip) {
        type_text("0");
    }
    for (uint8_t n = 1; dip; n++, dip >>= 1) {
        if (dip & 1) {
            type_number(n, "");
        }
    }
    type_text(mac_flip ? " mac" : "");
}

// ---- Keys ----

// Ahead of the board's own keys. Returns false for a key taken here.
bool shura_ours_record(uint16_t keycode, keyrecord_t *record) {
    bool pressed = record->event.pressed;
    if (keycode >= QK_MACRO_0 && keycode <= QK_MACRO_31) {
        if (pressed) {
            macro_play(keycode - QK_MACRO_0);
        }
        return false;
    }
    if (mousekey(keycode)) {
        uint8_t bit = 1 << (keycode <= MS_RGHT ? keycode - MS_UP : keycode - MS_UPLEFT + 4);
        if (pressed) {
            mk_held |= bit;
        } else {
            mk_held &= ~bit;
        }
        return false;
    }
    if (keycode == BAT_REPORT) {
        if (pressed) {
            status_report();
        }
        return false;
    }
    if (keycode == MAC_TOGGLE) {
        if (pressed) {
            mac_flip = !mac_flip;
            mac_apply();
            settings_dirty = true;
            settings_at    = timer_read();
        }
        return false;
    }
    // The board's handlers act on these; the readback and the save follow in housekeeping.
    if (pressed && ((keycode >= TP_SEN1 && keycode <= TP_SEN9) || (keycode >= TP_UD_DOWN && keycode <= TP_UD_EVEN))) {
        readback = true;
    }
    if (pressed && (readback || (keycode >= SLEEP1 && keycode <= SLEEP9))) {
        settings_dirty = true;
        settings_at    = timer_read();
    }
    return true;
}

void shura_ours_task(void) {
    if (readback) {
        readback = false;
        type_text("tp");
        tp_type("");
    }
    // Wait a moment, so several presses in a row write once.
    if (settings_dirty && timer_elapsed(settings_at) > 1000) {
        settings_dirty = false;
        uint32_t w     = settings_word();
        if (w != eeconfig_read_kb()) {
            eeconfig_update_kb(w);
        }
    }
}
