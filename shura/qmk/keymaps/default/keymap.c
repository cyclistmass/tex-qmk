// Copyright 2026 Antonio SJ Musumeci (@trapexit)
// SPDX-License-Identifier: GPL-2.0-or-later
#include QMK_KEYBOARD_H

// DIY superset: ANSI Enter, with bindings for split Space, split Backspace and optional keys.
// The dedicated Fn keys and the middle mouse button hold the same Fn1 layer.
// Our hotkeys (the Shinobi port's, placed for the Shura, which has no F-key row):
//   Fn1+B types the status line (version, keymap, build date, battery, sleep time, TrackPoint, DIP switches);
//   Fn1+M flips the Mac layout (Alt/Win swapped), remembered.
//   Fn1+Space holds Fn2, the settings layer: Fn2+1..9 TrackPoint sensitivity, Fn2+- / = / 0 its up/down speed
//   against left/right (slower, faster, even); Fn2+Q..O the sleep time on battery (1, 2, 5, 10, 15, 30, 60,
//   120 min, never); Fn2+A/S/D Bluetooth host slot 1-3 (hold 3 s to pair), Fn2+Esc back to USB; Fn2+arrows
//   play/pause, stop, previous, next track. The TrackPoint and sleep settings are typed back and kept across
//   power cycles and flashes.
// clang-format off
const uint16_t PROGMEM keymaps[][MATRIX_ROWS][MATRIX_COLS] = {
    [0] = LAYOUT_all(
        KC_ESC,   KC_1,     KC_2,     KC_3,     KC_4,     KC_5,     KC_6,     KC_7,     KC_8,     KC_9,     KC_0,     KC_MINS,  KC_EQL,   KC_INT3,  KC_GRV,   KC_BSPC,
        KC_TAB,   KC_Q,     KC_W,     KC_E,     KC_R,     KC_T,     KC_Y,     KC_U,     KC_I,     KC_O,     KC_P,     KC_LBRC,  KC_RBRC,  KC_BSLS,
        SHURA_FN1, KC_A,     KC_S,     KC_D,     KC_F,     KC_G,     KC_H,     KC_J,     KC_K,     KC_L,     KC_SCLN,  KC_QUOT,  KC_ENT,
        KC_LSFT,  KC_NUBS,  KC_Z,     KC_X,     KC_C,     KC_V,     KC_B,     KC_N,     KC_M,     KC_COMM,  KC_DOT,   KC_SLSH,  KC_INT1,  KC_RSFT,  SHURA_FN1,
        KC_LCTL,  KC_LGUI,  KC_LALT,  KC_INT5,  KC_SPC,   KC_SPC,   KC_INT2,  KC_RALT,  KC_RGUI,  KC_RCTL,  KC_PGUP,  KC_UP,    KC_PGDN,
        MS_BTN1,  SHURA_MIDDLE, MS_BTN2,  KC_LEFT,  KC_DOWN,  KC_RGHT,  BLE_PAIR
    ),
    [SHURA_FN1_LAYER] = LAYOUT_all(
        KC_GRV,   KC_F1,    KC_F2,    KC_F3,    KC_F4,    KC_F5,    KC_F6,    KC_F7,    KC_F8,    KC_F9,    KC_F10,   KC_F11,   KC_F12,   _______,  _______,  KC_DEL,
        KC_CAPS,  KC_MUTE,  KC_VOLD,  KC_VOLU,  _______,  _______,  _______,  KC_PSCR,  KC_INS,   _______,  _______,  _______,  _______,  _______,
        _______,  _______,  _______,  _______,  BAT_REPORT, _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,
        _______,  _______,  _______,  _______,  _______,  _______,  BAT_REPORT,  _______,  MAC_TOGGLE,  _______,  _______,  _______,  _______,  _______,  _______,
        _______,  _______,  _______,  _______,  SHURA_FN2,  SHURA_FN2,  _______,  _______,  _______,  _______,  _______,  KC_PGUP,  _______,
        _______,  _______,  _______,  KC_HOME,  KC_PGDN,  KC_END,   _______
    ),
    [SHURA_FN2_LAYER] = LAYOUT_all(
        BLE_USB,  TP_SEN1,  TP_SEN2,  TP_SEN3,  TP_SEN4,  TP_SEN5,  TP_SEN6,  TP_SEN7,  TP_SEN8,  TP_SEN9,  TP_UD_EVEN,  TP_UD_DOWN,  TP_UD_UP,  _______,  _______,  _______,
        _______,  SLEEP1,  SLEEP2,  SLEEP3,  SLEEP4,  SLEEP5,  SLEEP6,  SLEEP7,  SLEEP8,  SLEEP9,  _______,  _______,  _______,  _______,
        _______,  BLE_SLOT1,  BLE_SLOT2,  BLE_SLOT3,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,
        _______,  _______,  _______,  _______,  _______,  _______,  BAT_REPORT,  _______,  MAC_TOGGLE,  _______,  _______,  _______,  _______,  _______,  _______,
        _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  KC_MPLY,  _______,
        _______,  _______,  _______,  KC_MPRV,  KC_MSTP,  KC_MNXT,  _______
    ),
    [SHURA_FN3_LAYER] = LAYOUT_all(
        _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,
        _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,
        _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,
        _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,
        _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,
        _______,  _______,  _______,  _______,  _______,  _______,  _______
    )
};
// clang-format on
