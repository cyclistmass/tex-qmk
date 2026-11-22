// Copyright 2026 Mauro DiBenedetto
// SPDX-License-Identifier: GPL-2.0-or-later
// First Shura keymap, from the stock base table at 0x9D37 of the Shura's own firmware (KB0532, read off the
// keyboard 2026-11-22). LAYOUT is in matrix order: one line per row, columns 0-9 (column 10 is the DIP switches).
// Stock codes read as: B0 mouse button 1, B2 and CA button 2, C9 button 3 (stock maps B0/B2 to its own
// button codes F0/F1); CE, where the Shinobi has Caps Lock, taken to be Fn [I]; C7 (Bluetooth pairing on the
// Shinobi) left off. The Fn layer is a guess for the first test: the number row gives F1-F12, Fn+Esc grave,
// Fn+B the battery and version line.
#include QMK_KEYBOARD_H

enum layers { _BASE, _FN };

// clang-format off
const uint16_t PROGMEM keymaps[][MATRIX_ROWS][MATRIX_COLS] = {
    [_BASE] = LAYOUT(
        KC_LCTL , KC_LGUI , KC_LALT , KC_INT5 , KC_SPC  , KC_INT2 , KC_RALT , KC_RGUI , KC_RCTL , KC_NO,
        KC_B    , KC_N    , KC_M    , KC_COMM , KC_DOT  , KC_SLSH , KC_RSFT , KC_INT1 , KC_NO   , KC_RGHT,
        KC_QUOT , KC_ENT  , KC_LSFT , KC_NUBS , KC_Z    , KC_X    , KC_C    , KC_V    , KC_APP  , KC_LEFT,
        KC_D    , KC_F    , KC_G    , KC_H    , KC_J    , KC_K    , KC_L    , KC_SCLN , MS_BTN2 , KC_DOWN,
        KC_O    , KC_P    , KC_LBRC , KC_RBRC , KC_BSLS , MO(_FN) , KC_A    , KC_S    , KC_GRV  , KC_UP,
        KC_Q    , KC_W    , KC_E    , KC_R    , KC_T    , KC_Y    , KC_U    , KC_I    , MS_BTN2 , KC_NO,
        KC_8    , KC_9    , KC_0    , KC_MINS , KC_EQL  , KC_INT3 , KC_BSPC , KC_TAB  , MS_BTN3 , KC_PGDN,
        KC_ESC  , KC_1    , KC_2    , KC_3    , KC_4    , KC_5    , KC_6    , KC_7    , MS_BTN1 , KC_PGUP
    ),
    [_FN] = LAYOUT(
        _______ , _______ , _______ , _______ , _______ , _______ , _______ , _______ , _______ , _______,
        BAT_REPORT, _______ , _______ , _______ , _______ , _______ , _______ , _______ , _______ , _______,
        _______ , _______ , _______ , _______ , _______ , _______ , _______ , _______ , _______ , _______,
        _______ , _______ , _______ , _______ , _______ , _______ , _______ , _______ , _______ , _______,
        _______ , _______ , _______ , _______ , _______ , _______ , _______ , _______ , _______ , _______,
        _______ , _______ , _______ , _______ , _______ , _______ , _______ , _______ , _______ , _______,
        KC_F8   , KC_F9   , KC_F10  , KC_F11  , KC_F12  , _______ , _______ , _______ , _______ , _______,
        KC_GRV  , KC_F1   , KC_F2   , KC_F3   , KC_F4   , KC_F5   , KC_F6   , KC_F7   , _______ , _______
    ),
};
// clang-format on

void profile_switch_user(uint8_t profile) {}
