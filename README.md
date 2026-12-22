# Desktop Cat

An interactive, lightweight virtual desktop cat companion built with Electron, React, TypeScript, and Vite.

## Features

- **Transparent Always-on-Top Overlay**: Lives along the bottom edge of your screen above the taskbar, click-through everywhere except the cat itself, with system tray controls and zero taskbar clutter.
- **Multi-Monitor Ready**: Automatically adapts to screen resolutions, DPI scaling, display changes, and dragging the cat between monitors.
- **60 FPS Articulated Vector Animations**: Smoothly blended procedural SVG rig with dynamic squash-and-stretch, blinking, cursor-tracking pupils, ear twitches, and a flowing cubic-Bezier tail across 25+ states:
  - Movement: walk, run, turn, jump, fall, look around
  - Idle: sit, stand, sleep (curled loaf with `Zzz`), yawn & stretch, scratch ear, groom, wag tail, observe cursor
  - Playful: chase butterfly, bat & chase yarn ball, chase own tail, roll on floor, excited bounce, chase cursor, funny antics
- **Personality & Moods**: Autonomous behaviour state machine with dynamic `happy`, `sleepy`, `curious`, `playful`, `lazy`, and `excited` moods plus energy, happiness, and hunger levels.
- **Rich Interactions**:
  - Click head vs body for different reactions
  - Double-click for excited bounce & sparkles
  - Press & hold to pet with continuous purring & hearts
  - Drag anywhere (including onto another monitor) and watch it fall & land
  - Right-click for context menu: Pet, Play, Feed, Sleep, Wake Up, Follow Cursor, Stop Moving, Settings, Exit
- **Settings Panel**: Animation speed, movement frequency, cat size, coat color (Ginger Tabby, Tuxedo, Calico, Mochi Cream, Storm Gray), sound effects toggle (synthesized via Web Audio API, zero external assets), autonomous behaviour toggle, follow cursor, and Start with Windows.

## Commands

```bash
npm install
npm run typecheck
npm run build
npm start
npm run pack
npm run dist
```

- `npm run dist` builds the standalone portable Windows executable at `release/Desktop-Cat-1.0.0.exe` (and unpacked app at `release/win-unpacked/Desktop Cat.exe`). Just double-click it anytime—no Node.js or React server needed!
- Right-click the cat or system tray icon to change **Coat Color**, trigger actions, open **Settings**, or exit.

> Note: On Windows PowerShell with script execution restricted, use `npm.cmd` instead of `npm`.

## Architecture

- `electron/` — Main process (`main.ts`) and typed preload bridge (`preload.ts`)
- `src/shared/` — Shared types, default settings, coat palettes, and labels
- `src/core/behavior/` — Mood and weighted autonomous state machine
- `src/core/animation/` — Pose definitions, smooth interpolation, and 60 FPS procedural keyframes
- `src/core/simulation/` — Physics engine, interactive props (butterfly, yarn, food bowl), and particles
- `src/core/audio/` — Zero-asset Web Audio synthesized cat sounds
- `src/components/` — Articulated `CatSvg`, `SceneProps`, and click-through `CatOverlay`
- `src/settings/` — Cozy standalone Settings panel
