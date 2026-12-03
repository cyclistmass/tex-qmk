# TEX Shinobi BLE5: QMK v1.5

Sixth release of the open-source QMK firmware for the **TEX Shinobi BLE5**. A safety fix from QMK itself; the
keyboard works as in v1.4.

**Unofficial.** Not TEX firmware, and not supported by TEX. Published with TEX's permission. TEX's bootloader is
never touched: you can flash the stock firmware back at any time with TEX's own `AP_0407_4.04.exe`.

## Downloads

| File | What it is |
|---|---|
| `tex_shinobi_v1.5.bin` | The firmware image, for the installers below, `shinobi/tools/tex_flash.py` (Python 3 and `hidapi`), or the [keymap editor](https://cyclistmass.github.io/tex-qmk/shinobi/editor/). |
| `tex_flash.exe` | The installer as one Windows file, no Python and no administrator rights needed: `tex_flash.exe tex_shinobi_v1.5.bin`. Not signed, so Windows may warn about an unknown publisher (More info, Run anyway). |
| `tex_flash_macos_arm64` | The same installer for a Mac with Apple silicon (M1 and later). **Not yet tested with a keyboard.** |
| `tex_flash_macos_x86_64` | The same installer for a Mac with an Intel processor. **Not yet tested with a keyboard.** |
| `tex_shinobi_v1.5_updater.exe` | TEX's AP_0407 V1.04.04 updater with this firmware inside in place of the stock image; nothing else in it is changed. Shared with TEX's permission. Run `tex_shinobi_v1.5_updater.exe -force` from a Command Prompt run as administrator. It resets the settings. |
| `SHA256SUMS.txt` | SHA-256 of the files above. |

`tex_shinobi_v1.5.bin` is 28,068 bytes, SHA-256 `b448a7d1ac9510f60b6ce1a6bb127be475aae55ccc4e4b32a64129b8327cb3d3`.
The keymap editor knows the release by this hash, so the release must carry exactly this image.

The installers are v1.4's, the same files (their code is unchanged). Install as before, with the computer's Bluetooth off:
[shinobi/README.md](https://github.com/cyclistmass/tex-qmk/blob/main/shinobi/README.md#installing). Flashing over
v1.4 with `tex_flash` keeps your settings.

## Changed

* **Built on QMK's fix for a USB buffer overrun** ([qmk/qmk_firmware#26570](https://github.com/qmk/qmk_firmware/pull/26570)).
  If the computer sent the keyboard a USB output report longer than 2 bytes, the USB driver for the keyboard's
  Holtek chip copied the whole packet into a 2-byte buffer and overwrote the memory next to it. The usual reports,
  such as the Caps Lock light, are shorter, and no symptom was ever seen on the Shinobi, but the overrun was there
  in v1.0 to v1.4. v1.5
  moves the pinned QMK version to exactly that fix, and nothing else in the firmware changes: apart from the version
  and build date, the image is byte for byte the build tested below.

Fn+B's line now starts `v1.5`:

    v1.5 dflt 2026-12-03-17:41:00 bt95% adc3539 usb z15m tp2 ud90 dip13 idl2s wk0ms bl400

## Thanks

* **[trapexit](https://github.com/trapexit)**, for porting this firmware to the TEX Shura and submitting that port
  to QMK itself ([qmk/qmk_firmware#26592](https://github.com/qmk/qmk_firmware/pull/26592)), so TEX keyboards are on
  their way into QMK.
* **Justin at TEX Electronics**, for permission to publish, the Shura, and his help throughout.

## Known limits

As in v1.4.

* **After pulling out the USB cable, switch the keyboard off and on.** Otherwise it doesn't type over Bluetooth,
  although the computer still lists it as connected. TEX's stock firmware does the same, so it comes from the
  hardware or the Bluetooth module, not from this firmware.

In short: battery percentage follows alkaline AA cells (NiMH shows 30-60 % for most of its charge); plugging or
unplugging USB restarts the keyboard; ISO and JIS layouts are untested; DIP switch 6 isn't ported; macros play with
no delays; Fn+B's answers type as on a US layout.

## Tested

On one keyboard (US ANSI, two NiMH AA cells), on 2026-12-03, with v1.4's `tex_flash.exe` (`e7fa1abd...`, the
installer this release carries):

* **Update:** the released v1.4 image (`5ef2537d...`) flashed back on, then this release image (`b448a7d1...`) over
  it. The checksum matched, the saved settings were left in place, and the keyboard was back on USB 0.9 s later.
  Fn+B typed `v1.5 dflt 2026-12-03-17:41:00 bt95% adc3539 usb z15m tp2 ud90 dip13 idl2s wk0ms bl400`: the
  TrackPoint level, up/down speed and sleep time set on v1.4 survived. Caps Lock lit and cleared over USB.
* **Fresh install:** this release image flashed with `--reset-settings`. Fn+B typed
  `v1.5 dflt 2026-12-03-17:41:00 bt95% adc3538 usb z15m tp3 ud100 dip13 idl2s wk0ms bl400`, the defaults. Over
  Bluetooth, Caps Lock lit and cleared, tapping the slot keys switched between the paired computers, and typing
  worked.
* The same code built by GitHub Actions as a test build (`e0171da6...`, differing from this image only in the
  version and build date) passed the same Caps Lock and slot checks over USB and Bluetooth earlier the same day.
* GitHub Actions rebuilt this image from the tagged sources and reproduced its SHA-256.

Not tested: `tex_shinobi_v1.5_updater.exe` on a keyboard (it is built exactly as v1.4's was), and the Mac
installers with a keyboard.
