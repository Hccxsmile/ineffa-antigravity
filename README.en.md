<p align="center"><img src="docs/icon-256.png" width="96" alt="Iris emblem"></p>

<h1 align="center">Ineffa · Antigravity</h1>

<p align="center">An Ineffa fan theme for the Google Antigravity desktop app.<br>On cold start, a slit of light opens to reveal her eyes. The workbench takes on deep and icy blues, and her expressions react when Antigravity thinks, searches, or hits an error.</p>

<p align="center">Windows 10 / 11 x64 · Leaves Antigravity installation files intact · Runs without Node.js or PowerShell</p>

中文: [README.md](README.md)

![Serene mode home screen](docs/home-serene.png)

## See it in action

![Opening animation](docs/opening.gif)

![Overdrive transition](docs/overdrive.gif)

![Serene transition](docs/serene.gif)

| Opening — Loading light | Opening — Eyes and signature |
| --- | --- |
| ![Loading light](docs/opening-boot.png) | ![Ineffa opens her eyes](docs/opening-eyes.png) |

| Chat in Serene mode | Overdrive mode |
| --- | --- |
| ![Chat](docs/chat-serene.png) | ![Overdrive home screen](docs/home-overdrive.png) |

| Overdrive — Holographic scan | Overdrive — Title card |
| --- | --- |
| ![Holographic scan](docs/overdrive-scan.png) | ![Title card](docs/overdrive-cut.png) |

| Serene — Butterfly reveal | Vector iris opening without official assets |
| --- | --- |
| ![Serene transition](docs/serene-cut.png) | ![Vector iris](docs/opening-iris.png) |

## Features

- **Opening.** An icy blue point of light wakes on the left, breathes, then runs right like a loading bar into a slit that opens into a widescreen view. Ineffa opens her eyes and her cursive signature appears stroke by stroke. When Antigravity is ready, the view zooms in and fades into the workbench. Press Esc, double-click, or click 「跳过」 (Skip) to dismiss it.
- **Two modes.** Switch between Serene (◈ 芳辰) and Overdrive (⊗ 歼灭) from the right side of the title bar. Serene pairs her birthday illustration with icy blue. Overdrive uses her “Mechanical Dream” splash art and electric purple. The theme remembers your choice.
- **Mode transitions.** Overdrive follows the rhythm of Ineffa's character demo: a pale blue holographic scan, a burst of color, a freeze-frame title card that decodes her name, the 歼灭模式 title on black, a 启动 charge, and finally the whole frame shatters into pixels to reveal the Overdrive workbench. Switch back to Serene and a glowing butterfly lands where the birthday illustration blooms into view.
- **Optical HUD.** Viewfinder corners and rulers frame the main panel. The lower-left corner of the home screen shows the current mode, workspace, and activity. A blueprint grid, scan lines, and face-tracking rings overlay the artwork. Two reticles spin in opposite directions around Birgitta. A telemetry line sweeps across the top when you send a message and keeps moving while Antigravity thinks or searches.
- **Artwork in the main panel.** The title bar and sidebar stay dark. The left side of the main panel uses soft colors sampled from the artwork, with drifting points of light. In chat, Ineffa moves to the right and dims so long replies and code stay readable.
- **Composer and chat bubbles.** The composer has an icy blue to champagne gold border. Two light trails meet at the top on focus, with effects for typing and sending. User bubbles have a three-color stripe and a gold four-point star. Overdrive gives them clipped corners, neon outlines, and an ⊗ accent.
- **Activity reactions.** Spiral eyes appear beside the thinking label, and a reticle takes over during searches. A failed request shows a banner above the composer. The badge above the composer tracks standby, thinking, searching, and interrupted states. Click it for a line from Ineffa.
- **Birgitta.** The little TV on the home screen follows your cursor. Click it for a different expression and a line of dialogue. It also reacts when Antigravity thinks or searches.
- **Moonlight syntax colors.** Icy blue functions, electric purple keywords, and warm gold strings, with viewfinder corners on dark code blocks.
- **Replay.** Click ↻ in the title bar to replay the opening inside the window.
- **Theme settings.** Use the title-bar gear to toggle the opening and mode transitions, choose Full or Minimal HUD, toggle depth parallax, and adjust the artwork opacity in chat.
- **Birgitta at rest.** Birgitta looks around when idle, hops when an answer finishes, and dozes off after a while.
- **Fallback.** Antigravity still starts if the theme fails to load or assets or WebView2 are missing. Launch with `--plain` for the stock app.

## Installation

1. Install [Antigravity](https://antigravity.google/) in its default location (`%LOCALAPPDATA%\Programs\antigravity`).
2. Download `IneffaAntigravity-x.y.z.zip` from Releases and extract it somewhere convenient, such as `D:\Apps\IneffaAntigravity`.
3. The release already includes every asset the author uses (`assets\`), so the extracted folder is exactly the author's setup. Nothing else to download. See [assets/README.md](assets/README.md) for the list.
4. Quit Antigravity completely, including the tray icon, then double-click `IneffaAntigravity.exe`.

To set up a permanent shortcut, use one of these commands.

```powershell
.\IneffaAntigravity.exe --install     # Create desktop and Start menu shortcuts
.\IneffaAntigravity.exe --take-over   # Back up and redirect existing desktop and taskbar shortcuts
.\IneffaAntigravity.exe --restore     # Restore the original shortcuts
```

The shortcuts use Antigravity's AppUserModelID, so running windows group under the pinned taskbar icon.

## Usage

| Situation | What happens |
| --- | --- |
| Antigravity is closed | The opening plays while Antigravity starts with the theme |
| The themed app is already running | The existing window comes to the foreground |
| The stock app is already running | The launcher asks to restart with the theme. Choose No to bring the existing window forward |
| Antigravity restarts after an automatic update | The launcher takes over the restart and reapplies the theme |
| You want to skip the opening on startup | Turn off the opening animation in the title-bar settings. It takes effect on the next launch |

When reduced motion is enabled in Windows, the opening and transitions use still frames.

## Customization

The theme loads plain files from `web\` at launch, so changes need no rebuild. `web\manifest.json` controls which files are injected and in what order.

- `web\theme.css` styles the workbench. Save an edit while the theme is running and open windows pick it up within a few seconds.
- `web\scene.css` / `web\scene.js` control the opening.
- `web\overdrive.css` / `web\overdrive.js` control the Overdrive transition.
- `web\serene.css` / `web\serene.js` control the Serene transition.
- `web\runtime.js` handles the home screen, badge, stickers, title-bar controls, and other page behavior.

Start with the `--ia-*` variables at the top of `theme.css` to change the palette.

## Build from source

Building requires .NET Framework 4.8, which comes with Windows.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\build.ps1            # Build dist\IneffaAntigravity.exe
powershell -NoProfile -ExecutionPolicy Bypass -File .\build.ps1 -Package   # Also create dist\IneffaAntigravity-x.y.z.zip
powershell -NoProfile -ExecutionPolicy Bypass -File .\tests\smoke.ps1      # Smoke-test a full launch with the window hidden
```

The first build downloads a pinned WebView2 SDK from NuGet and verifies its SHA-256 hash. `dist\IneffaAntigravity.exe` finds `web\` and `assets\` in the parent directory, so you can run it directly from the repository.

`tools\make-icon.mjs` regenerates the icon using Node.js and `playwright-core`. These are only needed for icon generation.

## How it works

```
IneffaAntigravity.exe
 ├─ Shows web/opening.html in a transparent, borderless WebView2 at the upcoming window position
 ├─ Launches Antigravity.exe --remote-debugging-address=127.0.0.1 --remote-debugging-port=0
 ├─ Reads DevToolsActivePort and uses the system TCP table to verify that the new process owns the loopback listener
 ├─ Injects styles and scripts from web/ via DevTools, including after refreshes and in new windows
 └─ Finishes the opening once the composer is themed, then exits when Antigravity closes
```

The theme changes page styling and a few decorative elements. It leaves `resources\app.asar` and other installation files intact and never reads or uploads your chats. Logs in `%LOCALAPPDATA%\IneffaAntigravity\logs` record launch events only.

**About the debugging port.** While the theme is running, Antigravity exposes DevTools on a random port at `127.0.0.1`. External web pages cannot reach it, but other local programs running as your user could connect. Use `--plain` to run the stock app if this concerns you.

## FAQ

**The theme stopped working after an Antigravity update.** Quit Antigravity completely and relaunch it from the theme shortcut. If the new version changes the UI structure, the theme may need an update. Feel free to open an issue.

**The opening appeared in the wrong place.** The launcher uses Antigravity's last saved window position. It can be slightly off on monitors with different scaling settings. Antigravity still works normally.

**Can I keep the colors and skip the opening?** Yes. Turn off the opening animation in the title-bar settings. You can also switch the HUD to Minimal.

## Disclaimer

This is an unofficial fan project and is unaffiliated with Google, the Antigravity team, or HoYoverse. Ineffa, Birgitta, and related artwork belong to COGNOSPHERE / HoYoverse. So that everyone gets exactly the author's setup, the repository and release packages include the official artwork the theme uses, for non-commercial fan use only. If the rights holder objects, please contact the maintainer and it will be removed immediately. See [NOTICE.md](NOTICE.md) for details.

The code is released under the [MIT License](LICENSE).

