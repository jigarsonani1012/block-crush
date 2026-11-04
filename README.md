# 🧱 Block Crush Puzzle

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![HTML5 Canvas](https://img.shields.io/badge/Canvas-2D%20High--DPI-orange.svg)](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API)
[![Web Audio API](https://img.shields.io/badge/Web%20Audio-Procedural-green.svg)](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API)
[![Zero Build Setup](https://img.shields.io/badge/Setup-Zero%20Build-brightgreen.svg)]()

> A crisp, zero-dependency **8×8 block puzzle game** built entirely with HTML5 Canvas 2D, procedural 3D beveled block sprites, and a synthesized Web Audio API sound & music engine. Drag and rotate polyominoes onto the board, trigger multi-line combo clears, collect gems across Adventure chapters, and customize the board with six dynamic color themes.

---

## 🌟 Key Features

### 🧩 Gameplay & Mechanics
- **8×8 Polyomino Grid**: Place pieces from 15 polyomino families (`dot`, `line2`–`line5`, `sq2`, `sq3`, `rect23`, `l3`, `l4`, `j4`, `l5`, `t4`, `s4`, `z4`) with automatic rotation variant generation.
- **Smart Tray Generation**: Generates 3-piece trays that guarantee at least one valid move when possible and increase line-clearing piece odds once board density reaches 55%+.
- **Line Clears & Combo System**: Fill full rows or columns to blast them with sequential ripple animations, glowing line sweeps, particle bursts, and screen shake on multi-line clears. Clearing lines within 3 placements escalates your **Combo** multiplier.
- **Piece Rotation**: Quick-tap any piece in the tray or save slot, right-click while dragging, or press <kbd>R</kbd> to rotate 90° with smooth animated feedback.
- **Save Slot & Skip Controls**:
  - **Save Slot**: Hold a piece for later or swap it with a piece from your tray.
  - **Skip**: Refresh all 3 tray pieces (`2` skips in Classic, `3` in Adventure). In Classic mode, hitting each doubling score goal (`400`, `800`, `1,600`, …) awards `+1` Skip (up to 3).
- **One-Time Revive (Classic)**: When no moves remain, use a single Revive per run to clear the center 4×4 area and bottom 2 rows to keep playing.

### 🏆 Game Modes & Progression
- **Classic Mode**: Endless score chase with a live `BEST` tracker, doubling goal progress bar, automatic run save/resume (`CONTINUE` / `NEW GAME`), and a 2-step interactive onboarding tutorial for first-time players.
- **Adventure Mode**: Deterministic seeded levels (`mulberry32`) organized into paginated chapters of **40 levels per chapter**. Clear rows and columns containing trapped **Red** and **Blue Gems** to complete each stage and unlock the next.
- **Achievements**: Unlock **Bronze**, **Silver**, and **Gold** medals across two lifetime milestones:
  - **Total Score**: `5,000` / `25,000` / `100,000`
  - **Blocks Destroyed**: `1,000` / `10,000` / `50,000`

### 🎨 Visuals & Themes
- **Procedural 3D Beveled Sprites**: Offscreen-cached beveled block tiles with contact shadows, glass specular highlights, and faceted gem overlays (`spriteCache`) scaled cleanly up to `2.5×` DPR.
- **6 Color Themes**: Switch live between **Standard**, **Pink**, **Light Blue**, **Pink-Blue**, **Neon** (with block glow), and **White** (light theme) — each with custom palettes, ambient gradients, vignette, and floating background cubes.

### 🎵 Procedural Audio & Haptics
- **Synthesized Web Audio Engine**: Zero external audio files. Generates sound effects (`pick`, `place`, `rotate`, `clear`, `combo`, `gem`, `goal`, `skip`, `save`, `win`, `over`, and UI clicks) alongside a procedural 4-chord ambient music loop at 104 BPM.
- **Settings & Persistence**: Independent toggles for **Sound**, **Music**, and **Vibration** (`navigator.vibrate`), with full state saved automatically in `localStorage`.

---

## ⌨️ Controls

| Input | Action |
| :--- | :--- |
| **Mouse / Touch Drag** | Drag a piece from the tray or Save slot onto the 8×8 board (or into the Save slot) |
| **Quick Tap / Click** (tray or Save slot) | Rotate piece 90° |
| **Right-Click** (while dragging) / <kbd>R</kbd> | Rotate the currently dragged piece 90° |
| <kbd>Space</kbd> | Use **Skip** to refresh the 3 tray pieces |
| <kbd>Esc</kbd> | Pause / Resume game or close active modal |

---

## 🛠️ Technologies Used

- **HTML5 Canvas 2D**: Full-screen `720×1280` design-space rendering with high-DPI scaling and immediate-mode UI components.
- **Vanilla JavaScript (ES5/ES6 compatible)**: Zero frameworks, zero external runtime libraries, and zero build tooling.
- **CSS3**: Fixed full-viewport layout with `touch-action: none` and `overscroll-behavior: none` for responsive mobile and desktop play.
- **Web Audio API & LocalStorage**: Procedural audio synthesis and persistent save state (`block_crush_puzzle_data`).
- **Google Fonts (`Fredoka`)**: Rounded display typography with system fallbacks.

---

## 📁 Project Structure

```text
block-crush/
├── index.html        # Viewport setup, Google Fonts import, and full-screen game canvas
├── style.css         # Full-bleed responsive canvas layout and touch/scroll prevention
├── script.js         # Core game engine, 2D sprite renderer, audio synthesizer, and UI
├── README.md         # Project documentation
├── LICENSE           # MIT License
└── .gitignore        # Git ignore rules
```

---

## 🚀 Setup & Running Locally

**Block Crush Puzzle** requires no package installation or build step.

### 1. Clone the repository
```bash
git clone https://github.com/jigarsonani1012/block-crush.git
cd block-crush
```

### 2. Run locally
- **Option A**: Open `index.html` directly in any modern web browser.
- **Option B**: Serve via a local HTTP server:
  ```bash
  # Using Python
  python -m http.server 8000

  # Using Node.js
  npx serve .
  ```
- Visit `http://localhost:8000` in your browser.

---

## 📄 License

Distributed under the **MIT License**. See [`LICENSE`](LICENSE) for details.
