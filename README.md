# QMK firmware for TEX keyboards

Unofficial open-source [QMK](https://qmk.fm) firmware for the TEX Shinobi BLE5, with USB, Bluetooth, TrackPoint and battery sleep.

**Unofficial.** This is not TEX firmware, and TEX does not support it. It is published with TEX's permission.
TEX's bootloader is never touched, so the stock firmware can always be flashed back.

## Download for the TEX Shinobi BLE5

Download the [firmware: `tex_shinobi_v1.5.bin`](https://github.com/cyclistmass/tex-qmk/releases/download/shinobi-v1.5/tex_shinobi_v1.5.bin) and one installer:

| Your computer | Download installer |
|---|---|
| Windows | [`tex_flash.exe`](https://github.com/cyclistmass/tex-qmk/releases/latest/download/tex_flash.exe) |
| Mac with Apple silicon (M1 and later) | [`tex_flash_macos_arm64`](https://github.com/cyclistmass/tex-qmk/releases/latest/download/tex_flash_macos_arm64) |
| Mac with an Intel processor | [`tex_flash_macos_x86_64`](https://github.com/cyclistmass/tex-qmk/releases/latest/download/tex_flash_macos_x86_64) |

**Not yet tested with a keyboard on a Mac:** it builds and starts on Apple's Intel and Apple-silicon machines, finds no keyboard there, and stops as it should. Please report what happens on yours.

**New in v1.5:** built on QMK's fix for a USB buffer overrun in the keyboard's chip driver; nothing else changes.
[Release notes](shinobi/RELEASE_NOTES_v1.5.md). v1.4 made switching between your three Bluetooth computers work like
the stock firmware, added Fn+M for the Mac layout, and made flashing keep your settings.

## Install in three steps

1. Download the firmware and the installer for your computer to the same folder.
2. Plug the keyboard in with the USB cable and turn the computer's Bluetooth off.
3. Run the installer on the firmware. Follow the [Windows or Mac commands and success check](shinobi/README.md#installing).

The [Shinobi README](shinobi/README.md) also covers other operating systems, TEX's updater, and going back to stock.
The [owner's manual](shinobi/MANUAL.md) covers every key and light, Bluetooth, sleep, troubleshooting and known issues.

## Keyboards

Each folder has its own README with what works, how to install it, and how to go back to the stock firmware.

| Keyboard | Folder | Status |
|---|---|---|
| TEX Shinobi BLE5 | [`shinobi/`](shinobi/) ([manual](shinobi/MANUAL.md), [keymap editor](https://cyclistmass.github.io/tex-qmk/shinobi/editor/)) | v1.5: USB, Bluetooth with three hosts, TrackPoint, battery sleep, keymap editor |
| TEX Shura | [`shura/`](shura/) ([keymap editor](https://cyclistmass.github.io/tex-qmk/shinobi/editor/?kb=shura)), from [trapexit's port](#tex-shura-trapexits-port) | v1.0 test build, not yet tested on a Shura: trapexit's port with the Shinobi port's Fn keys, saved settings and macros ([release notes](shura/RELEASE_NOTES_v1.0.md)) |

Downloads are on the [Releases](https://github.com/cyclistmass/tex-qmk/releases) page. The documentation is also
published as a website at <https://cyclistmass.github.io/tex-qmk/>, rebuilt from this repository on every push.

### TEX Shura: test build

[Shura v1.0](https://github.com/cyclistmass/tex-qmk/releases/tag/shura-v1.0) is trapexit's port below with the
Shinobi port's features added: the Fn2 settings layer on Fn1+Space, the Fn1+M Mac swap, the Fn1+B status line, saved
TrackPoint and sleep settings, and the keymap editor. It is a **test build that has not yet been flashed onto a Shura**;
only USB can be tested here, so the Bluetooth image is experimental. Use the installers from that release: the
Shinobi v1.5 installers do not know the Shura. See its [release notes](shura/RELEASE_NOTES_v1.0.md).

### TEX Shura: trapexit's port

[trapexit](https://github.com/trapexit) ported this firmware to the TEX Shura and submitted it to QMK itself:
[qmk/qmk_firmware#26592](https://github.com/qmk/qmk_firmware/pull/26592). QMK holds it as a draft until QMK's own
wireless support is ready. Until then the source is on his
[`tex-shura` branch](https://github.com/trapexit/qmk_firmware/tree/tex-shura), with keymaps and tests in
[trapexit/qmk_userspace](https://github.com/trapexit/qmk_userspace). His [readme](https://github.com/trapexit/qmk_firmware/blob/tex-shura/keyboards/tex/shura/readme.md) covers building
and flashing, and what has been tested: USB and the BLE4 module on his Shura; the BLE5 module not yet.
He also wrote [tex-flash](https://github.com/trapexit/tex-flash), a flasher for Linux for both the Shura and the
Shinobi. These are his projects, also GPL-2.0, and are not tested or supported here. Thank you, trapexit.

## Layout

Each keyboard folder holds:

* `README.md`: for owners. Installing, Fn keys, known limits.
* `MANUAL.md`: the owner's manual. Every key and light, Bluetooth, sleep, troubleshooting, known issues.
* `PORT_NOTES.md`: how the port works, the hardware map, and the reverse-engineered protocols.
* `qmk/`: the QMK keyboard source, copied into a QMK tree as `keyboards/tex/<keyboard>`.
* `tools/`: the build, flashing and updater scripts for that keyboard.
* `editor/`: a web page that remaps keys in a release image, with its tests.
* `qmk_firmware.commit`: the QMK commit it builds against.

## License

GPL-2.0-or-later, like QMK. See [LICENSE](LICENSE). TEX's updaters and bootloaders are TEX's and are not covered
by this license.
