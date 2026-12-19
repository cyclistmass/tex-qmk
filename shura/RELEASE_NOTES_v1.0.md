First test build of QMK firmware for the **TEX Shura**: [trapexit](https://github.com/trapexit)'s Shura port
([qmk/qmk_firmware#26592](https://github.com/qmk/qmk_firmware/pull/26592)) with the Shinobi port's features added.

**Test build, not yet tested on a Shura.** It builds, both images rebuild byte for byte in CI, and the keymap editor
handles them, but nobody has flashed this build onto a keyboard yet. Only USB can be tested here: our Shura has no
BLE module, so the Bluetooth image is untested and experimental. Reports from Shura owners are welcome.

**Unofficial.** Not TEX firmware, and not supported by TEX. TEX's bootloader is never touched: you can flash the
stock firmware back at any time with TEX's own updater.

## What it adds to trapexit's port

- Fn1+Space holds Fn2, the settings layer: TrackPoint speed 1-9, up/down speed, sleep time, the three Bluetooth
  slots, USB, media keys. The Shura has no F-key row, so these live on hotkeys.
- Fn1+M swaps Alt and Win for a Mac, and remembers it.
- Fn1+B types a status line: version, keymap, build date, battery and sleep time (Bluetooth image), TrackPoint and
  DIP switches.
- TrackPoint speed, up/down speed, sleep time and the Mac swap are saved and kept across power cycles and flashes.
- Mouse movement keys with diagonals, and the keymap editor's 16 sequence macros.
- The [keymap editor](https://cyclistmass.github.io/tex-qmk/shinobi/editor/?kb=shura) has a Shura board.

## Downloads

| File | What it is |
|---|---|
| `tex_shura_v1.0_usb.bin` | USB-only image. The one to try first. |
| `tex_shura_v1.0.bin` | Bluetooth image, for a Shura with the BLE5 module. **Untested.** |
| `tex_flash.exe` | Windows installer, one file, no Python needed: `tex_flash.exe tex_shura_v1.0_usb.bin`. Not signed, so Windows may warn about an unknown publisher (More info, Run anyway). |
| `tex_flash_macos_arm64` | The same installer for a Mac with Apple silicon. **Not yet tested with a keyboard.** |
| `tex_flash_macos_x86_64` | The same installer for a Mac with an Intel processor. **Not yet tested with a keyboard.** |
| `SHA256SUMS.txt` | SHA-256 of the files above. |

Use the installers from this release: the Shinobi v1.5 installers do not know the Shura. Plug the keyboard in with
the USB cable, turn the computer's Bluetooth off, and run the installer on the image.

`tex_shura_v1.0_usb.bin` is 27,544 bytes, SHA-256 `f20b93a78b8de083648f52227d56b063b52bc775e1d5d406cc51c08dad7bb669`.
`tex_shura_v1.0.bin` is 32,400 bytes, SHA-256 `8f38620765d1280255b928d71501f1f4ab4d7cc11a27f4a12ab7132378453ac9`.
Both are built from QMK commit `ec8a1b6549a059cac1d284ec8b6377f63af75d05` with build date 2026-12-04-09:50:00.

Thank you, trapexit, for the Shura port, and Justin at TEX for the Shura.
