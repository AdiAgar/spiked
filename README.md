<p align="center">
  <img src="docs/icon.png" width="112" alt="Spiked icon" />
</p>

<h1 align="center">Spiked</h1>

<p align="center"><b>Print it. Do it. Spike it.</b><br/>
A tiny receipt printer that lives on your desktop.<br/>
<sub>Made by <a href="https://github.com/AdiAgar">Aditya</a></sub></p>

<p align="center">
  <a href="https://github.com/AdiAgar/spiked/releases/latest"><b>Download</b></a> ·
  <a href="#install-and-run">Install</a> ·
  <a href="#features">Features</a> ·
  <a href="#build-from-source">Build from source</a>
</p>

<p align="center">
  <img src="docs/demo.gif" width="720" alt="Printing a task and a checklist, ticking points off and spiking the slips" />
</p>

Spiked isn't a to-do *list*. It's a little desk setup that sits on top of your wallpaper: a thermal receipt printer, the paper slips it prints, and a metal spike like the ones on bank and office counters. Type a task and it prints as a slip. When it's done, slam the slip onto the spike.

## Features

- **A real-feeling printer.** Paper feeds out of the slot with a printing sound, the cutter snips it off, and the slip floats onto your desktop.
- **The spike.** Click a slip (or drag it onto the spike). It flies over, gets pierced through the middle and settles on the pile of everything you've finished.
- **Details and checklists.** Click **DETAILS** to add a description and up to 12 points. Slips print the full text and grow to fit it. Tick points off one at a time and each gets struck through with a ballpoint pen line. The slip refuses the spike until every point is done, then spikes itself.
- **Lives on your desktop.** There's no window or background. The printer, spike and slips are each draggable and stay where you put them. Clicks anywhere else go straight to your desktop.
- **Completed ledger.** Click the spike to see everything you've done, grouped by day. You can unspike anything back onto the desktop.
- **Small details.** Optional priority (L / M / H) and due date, paste a multi-line list to print several slips, and sounds are generated live (no audio files).
- **Private.** No account, no cloud. Everything is saved locally in a crash-safe file.

<p align="center">
  <img src="docs/hero.png" width="640" alt="Spiked on a desktop" />
</p>
<p align="center">
  <img src="docs/checklist.png" height="235" alt="Checklist slip with points struck through" />
  &nbsp;&nbsp;
  <img src="docs/spike.png" height="235" alt="A slip being pierced by the spike" />
</p>

## Install and run

Download from the **[Releases page](https://github.com/AdiAgar/spiked/releases/latest)** (under *Assets*):

| Platform | File |
|---|---|
| Windows 10 / 11 (64-bit) | `Spiked-Setup-<version>.exe` |
| Ubuntu / Debian / Linux Mint | `Spiked-<version>-amd64.deb` |
| Any other Linux (x64) | `Spiked-<version>-x86_64.AppImage` |

When Spiked starts, the printer and the spike appear in the bottom-right corner of your screen, and a small spike icon appears in the system tray.

### Windows

1. Download `Spiked-Setup-<version>.exe` and double-click it.
2. The app isn't code-signed yet, so Windows may warn you:
   - **"Windows protected your PC"** (SmartScreen): click **More info**, then **Run anyway**.
   - **Smart App Control** (some Windows 11 PCs) blocks unsigned apps with no option to continue. Turn it off in *Windows Security > App & browser control > Smart App Control settings*, or wait for a signed release.
3. Follow the installer. It adds **Spiked** to the Start menu and the desktop, and starts it when finished.
4. Next time, open **Spiked** from the Start menu. Tick *Start with computer* in the tray menu to launch it automatically.

**Update:** run the new installer; it replaces the old version and keeps your tasks.
**Uninstall:** *Settings > Apps > Installed apps > Spiked > Uninstall*. Your tasks stay in `%APPDATA%\Spiked` unless you delete that folder.

### Ubuntu / Debian

1. Download `Spiked-<version>-amd64.deb`.
2. Install it from a terminal (*Ctrl+Alt+T*):
   ```bash
   cd ~/Downloads
   sudo apt install ./Spiked-<version>-amd64.deb
   ```
3. Open **Spiked** from the app menu, or run `spiked` in a terminal.
4. Tray icon on Ubuntu: needs the *Ubuntu AppIndicators* extension, which is on by default.
5. For a show/hide shortcut that works everywhere, add a custom shortcut in *Settings > Keyboard > Keyboard Shortcuts > Custom Shortcuts* with the command `spiked --toggle`.

**Update:** install the new `.deb` the same way; it replaces the old one and keeps your tasks.
**Uninstall:** `sudo apt remove spiked`. Your tasks stay in `~/.config/Spiked` unless you delete it.

### Other Linux (AppImage)

1. Download `Spiked-<version>-x86_64.AppImage`.
2. Make it executable: right-click > *Properties* > *Allow executing file as program*, or:
   ```bash
   chmod +x Spiked-*.AppImage
   ```
3. Double-click it, or run `./Spiked-<version>-x86_64.AppImage`.

**Update:** download the new AppImage and delete the old one.
**Uninstall:** delete the file (and `~/.config/Spiked` to remove your tasks).

### Quit or hide

- **Hide / show:** the **-** on the printer, the tray icon, or **Alt+Shift+T**.
- **Quit completely:** tray icon > **Quit Spiked**.

## Using it

| Do this | How |
|---|---|
| Print a task | Click the printer, type, press **Enter** or **PRINT** |
| Add a description / points | Click **DETAILS**, type the title, **Enter**, type a description, **Enter**, add points (Enter after each), then Enter on an empty line (or **Ctrl+Enter** anywhere) |
| Tick a point | Click it on the slip (click again to undo) |
| Spike a task | Click the slip, or drag it onto the spike |
| Move things | Drag the printer, the spike or any slip |
| Edit a slip (add a description, points, due date) | Right-click it > **Edit**, then **Reprint** |
| Discard a slip | Right-click it > **Discard** |
| See finished tasks | Click the spike |
| Clear the spike | Click the spike > **Clear spike** (slips stay in the ledger as archived) |
| Multiple monitors | Tray > **Show on display**, or **Alt+Shift+M** moves it to the screen your mouse is on |
| Hide / show | **Alt+Shift+T**, the tray icon, or the **-** on the printer |
| Change shortcuts | Tray > **Keyboard shortcuts…** (or About card > keyboard shortcuts), click one and press the new keys |
| About / contact | Click **made by Aditya** on the printer (QR codes for GitHub and LinkedIn) |

The tray menu has *Always on top*, *Printer sounds*, *Start with computer* (Windows) and *Reset printer & spike position*.

**Ubuntu shortcut that always works:** Wayland doesn't let apps listen for keys while another app is focused. Add a custom shortcut in *Settings > Keyboard > Keyboard Shortcuts > Custom Shortcuts* with the command `spiked --toggle` (for the AppImage, use its full path followed by `--toggle`).

On Linux Wayland sessions Spiked runs through XWayland, because native Wayland doesn't let apps position windows or pass clicks through. Set `SPIKED_WAYLAND=1` to force native Wayland anyway.

Your data lives in `%APPDATA%\Spiked\spiked-data.json` on Windows and `~/.config/Spiked/spiked-data.json` on Linux. Tasks from the earlier *Task Spike* builds are carried over automatically.

## Build from source

Requires Node.js 20 or newer.

```bash
npm install
npm run dev            # terminal 1 - Vite dev server
npm run dev:electron   # terminal 2 - Electron pointed at it

npm run dist:win       # Windows installer  -> release/
npm run dist:linux     # AppImage + .deb    -> release/
```

The Windows installer can be built on Linux without Wine:
- `build/afterPack.cjs` embeds the icon and version info with `resedit`.
- `scripts/patch-builder.cjs` (runs on `npm install`) lets electron-builder extract the NSIS uninstaller in JavaScript.

### Releases via GitHub Actions

`.github/workflows/release.yml` builds Windows and Linux on GitHub's runners. Push a version tag and the installers are attached to a new GitHub Release:

```bash
npm version patch      # bumps package.json and creates a tag like v1.3.1
git push --follow-tags
```

You can also start it manually from the **Actions** tab ("Run workflow"); the installers then appear as downloadable artifacts.

### Code signing (optional)

To get past SmartScreen and Smart App Control, sign the Windows build. Get a code-signing certificate, add it as the `CSC_LINK` / `CSC_KEY_PASSWORD` repository secrets, and remove `"signAndEditExecutable": false` from `package.json`. Alternatively, publish an MSIX through the Microsoft Store, which signs it for you.

## How it's built

Electron · React · Framer Motion · Vite · electron-builder

```
electron/   main process: transparent full-desktop layer, click-through
            (Windows/macOS) or window shape (Linux), tray, storage
src/        the printer, slips, spike, ledger, layout maths and synthesized sounds
build/      icons and packaging hooks
docs/       README media
```

All objects share one transparent layer the size of your screen. A slip flies from the printer, to the desktop, to the spike in one coordinate system, and its final transform matches the stacked slips' CSS exactly, so the handover never jumps. Checklist text is monospace with fixed line heights. That lets the slip's height and every pen stroke be calculated rather than measured.

## Credits

Designed and made by **Aditya** - [GitHub](https://github.com/AdiAgar) · [LinkedIn](https://www.linkedin.com/in/adi-agar)

Fonts: IBM Plex Mono and Inter (SIL Open Font License), bundled via Fontsource.

## License

[MIT](LICENSE) © 2026 Aditya
