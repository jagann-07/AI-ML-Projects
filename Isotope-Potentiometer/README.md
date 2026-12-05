# G1553 – Isotope Potentiometer

A zero-dependency HTML5 Canvas 2D science-fiction puzzle-action game set inside a cyclotron containment laboratory. Pilot the core probe, harvest unstable isotopes, manage room friction states, navigate rotating containment rings and radioactive decay trails, and calibrate a live Half-Life Potentiometer voltage divider to power twin motor stations (`M-01` & `M-02`).

---

## Core Mechanics

- **Half-Life Potentiometer Voltage Divider**: Drag the wiper thumb or use keyboard controls to split chamber bus voltage (`Vin`) across twin motors (`M-01` & `M-02`) while compensating for half-life curve decay.
- **Twin Motor System (`M-01` & `M-02`)**: Independent motor stations with distinct voltage thresholds, animated rotors, radial charge gauges, and energized conduit flows.
- **Dual Room Friction Modes**: Toggle anytime between **HIGH-FRICTION** (fast electromagnetic braking for sliding bus couplers and `0.45x` ring rotation damping) and **ZERO-FRICTION** (momentum-preserving glide and higher top speed).
- **Particle Hazards & Decaying Radiation Trails**: Moving radioactive hazards drop decaying particle trails with visual ring timers, arming delays, and velocity drift in advanced chambers.
- **Sequential & Multi-Stage Puzzles**: Ordered electrical relay switches (`RLY-1` → `RLY-2` → `RLY-3`), sliding electrical bus couplers (`BUS-A` & `BUS-B`), moving plasma gates, physical rotating containment rings, central Isotope Core, and multi-point calibration sequences.
- **6-Chamber Progression (`localStorage`)**: Sequential unlocking, completion tracking badges (`LOCKED` / `UNLOCKED` / `COMPLETED ✓`), instant replay, and persistent audio/visual settings.
- **Procedural Web Audio Synthesizer**: Zero-asset laboratory ambience drone, stepped potentiometer dial clicks, turbine motor startup/shutdown tones, collision bumps, radiation sizzles, and completion fanfares.

---

## Chambers (Levels 1–6)

| Chamber | Name | Target Voltage | Key Mechanics |
| :--- | :--- | :---: | :--- |
| **CHAMBER 01** | Calibration Chamber | `100 V` | Beginner tutorial, hazard-free chamber, wiper movement & voltage division (`40V` / `50V`) |
| **CHAMBER 02** | Dual Motor Station | `125 V` | Asymmetric twin motors (`40V` / `72V`), `±3.5%` precision wiper, `75s` timer, `3` lock attempts `[C]` |
| **CHAMBER 03** | Friction Laboratory | `145 V` | `HIGH-FRICTION` / `ZERO-FRICTION` `[F]` switching to brake & dock sliding `BUS-A` & `BUS-B` couplers |
| **CHAMBER 04** | Decay Corridor | `170 V` | Moving hazards leaving decaying radioactive trails (`3.4s` decay timer) + misalignment drain penalty |
| **CHAMBER 05** | Cyclotron Containment | `205 V` | Dual counter-rotating containment rings, sweeping plasma gates, ordered `RLY-1→2` relays, `120s` timed sequence |
| **CHAMBER 06** | Isotope Core | `230 V` | Central Isotope Core & 3-gap shield ring, `3` potentiometer calibration points (`32%`, `72%`, `54%`), fast moving trails & finale |

---

## Controls

| Input | Action |
| :--- | :--- |
| **`W A S D`** / **Arrow Keys** / **Pointer Hold** | Steer core probe |
| **`Space`** | Electromagnetic pulse dash |
| **`Q` / `E`** or **`[` / `]`** / **Mouse Drag on Console** | Adjust potentiometer wiper (`Hold Shift` for `0.28x` fine-tuning) |
| **`F`** or **Click HUD `MODE`** | Switch between `HIGH-FRICTION` and `ZERO-FRICTION` |
| **`C`** or **Click HUD `LOCK [C]`** | Verify & lock calibration in attempt-based chambers |
| **`P`** or **`Esc`** | Pause / Resume simulation |
| **`R`** | Instant chamber restart (works in gameplay, pause, victory & game over) |
| **`Enter`** | Start / Advance to next chamber / Retry on end screens |

---

## Project Structure

```text
Isotope-Potentiometer/
├── index.html   # Single-screen layout, Sci-Fi HUD, menus & overlays
├── style.css    # Responsive styling, smooth transitions & accessible focus states
├── game.js      # Engine, 6 levels, physics/collision, procedural Web Audio & renderer
└── README.md    # Game overview, chamber breakdown & control reference
```

---

## Running Locally

No build step or external packages are required:

1. Open [index.html](index.html) directly in any modern Chromium, Firefox, Safari, or Edge browser, **or**
2. Serve the folder over HTTP (recommended for local static hosting):
   ```bash
   npx serve .
   ```
   Then open the displayed `localhost` URL in your browser.
