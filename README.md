# G0381: Planet Explorer

An interactive 2D educational space exploration browser game built with HTML5 Canvas, CSS3, and modular JavaScript.

## Features
- **Level 1 – Training Mode**: Untimed exploration of the Inner Solar System (`Mercury`, `Venus`, `Earth`, `Mars`) with 4 Scientific Data Pods and guided prompts.
- **Level 2 – Challenge Mode**: 90-second countdown timer and 3 Hull Shields while exploring the Outer Giants (`Jupiter`, `Saturn`, `Uranus`, `Neptune`) and collecting 6 Data Pods amid moving asteroids and patrolling defense drones.
- **Sequential Level Progression**: Level 2 starts locked and unlocks upon completing Level 1, persisted via `localStorage` with URL bypass protection.
- **Planetary Codex & Live Data Log**: Track all 8 discovered planets and inspect collected scientific telemetry mid-flight.
- **Desktop & Mobile Support**: Full keyboard/mouse support plus responsive on-screen multi-touch D-pad and `SCAN` controls.

## Controls
- **Desktop**:
  - `Arrow Keys` or `WASD` — Fly explorer craft
  - `Space` / `E` / Click Planet — Scan nearby planet
  - `Mouse Click` — Select identification answer
  - `Escape` / `P` — Pause / Resume
- **Mobile / Touch**:
  - On-screen D-pad — Steer in any direction
  - `SCAN` button or tap nearby planet — Lock scanner & identify

## Running Locally
Serve the project root with any static HTTP server:

```bash
python -m http.server 8038
```

Then open `http://localhost:8038/` in your browser.

## Scoring & Progression
- **+150 pts**: First-try correct planet identification (`+100 pts` on retry)
- **+75 pts**: Collecting a Scientific Data Pod
- **Level 2 Bonuses**: `+5 pts` per remaining second and `+50 pts` per remaining Hull Shield upon completion
- **Unlocking**: Only Level 1 is unlocked initially; completing Level 1 unlocks Level 2 and saves progress in `localStorage`.

## Project Structure
```text
planet-explorer/
├── index.html          # Main UI, HUD, canvas stage, and modals
├── style.css           # Deep-space theme and responsive layouts
├── script.js           # Game engine, state machine, and controls
├── js/
│   ├── planets-data.js # Solar System dataset and level configs
│   └── renderer.js     # 2D Canvas rendering and visual effects
└── assets/
    ├── audio/sfx.js    # Procedural Web Audio API synthesizer
    ├── images/         # Logo emblem SVG
    └── sprites/        # Craft, pod, asteroid, and drone SVGs
```
