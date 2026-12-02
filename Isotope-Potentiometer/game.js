/**
 * ============================================================================
 * G1553 – ISOTOPE POTENTIOMETER
 * Phase 1 & 2: Core Engine, Cyclotron Laboratory Environment & UI Architecture
 * ============================================================================
 * Separated Modules:
 *   1. Config & Levels    (Logical dimensions, physics, palette, 6 chambers)
 *   2. SettingsManager    (Persistent calibration preferences)
 *   3. AudioSynth         (Optional Web Audio sci-fi feedback cues)
 *   4. InputManager       (Keyboard, Mouse, Touch -> logical coordinates)
 *   5. PhysicsSystem      (Kinematics, damping, integration, particles)
 *   6. CollisionSystem    (Circle/Rect/Bounds detection & elastic resolution)
 *   7. Renderer           (Cyclotron lab backdrop, entities, HUD, HiDPI resize)
 *   8. UIManager          (Smooth menu transitions, 6-Level Select, Settings, Pause)
 *   9. StateManager       (MENU, PLAYING, PAUSED, GAME_OVER states)
 *  10. Game               (Main requestAnimationFrame loop & lifecycle)
 * ============================================================================
 */

(function () {
  "use strict";

  // --------------------------------------------------------------------------
  // 1. CONFIGURATION & 6-LEVEL DEFINITIONS
  // --------------------------------------------------------------------------
  const CONFIG = Object.freeze({
    LOGICAL_WIDTH: 1280,
    LOGICAL_HEIGHT: 720,
    ARENA_PADDING: 54,
    MAX_DT: 0.05,
    STORAGE_KEY: "g1553_isotope_settings_v1",
    PLAYER: {
      RADIUS: 20,
      ACCEL: 2250,
      DRAG: 5.5,
      MAX_SPEED: 540,
      DASH_IMPULSE: 650,
      DASH_COOLDOWN: 0.72,
      MAX_INTEGRITY: 100,
      INVULN_DURATION: 0.75,
    },
    COLORS: {
      BG_CORE: "#071122",
      BG_EDGE: "#040812",
      GRID: "rgba(56, 189, 248, 0.075)",
      ARENA_BORDER: "rgba(56, 189, 248, 0.42)",
      CYCLOTRON_RING: "rgba(56, 189, 248, 0.22)",
      CYCLOTRON_DEE: "rgba(14, 165, 233, 0.12)",
      CYCLOTRON_COIL: "rgba(52, 211, 153, 0.28)",
      PLAYER: "#38bdf8",
      PLAYER_GLOW: "rgba(56, 189, 248, 0.42)",
      ENERGY: "#34d399",
      HAZARD: "#fb7185",
      BARRIER: "#1e293b",
      BARRIER_STROKE: "#38bdf8",
      TEXT_PRIMARY: "#f1f5f9",
      TEXT_MUTED: "#94a3b8",
    },
  });

  const LEVELS = Object.freeze([
    {
      id: 0,
      code: "CHAMBER 01",
      name: "Baseline Calibration",
      difficulty: "NOMINAL",
      description: "Dual magnetic baffles with low-density decay flux.",
      nodeCount: 4,
      hazards: [
        { vx: 155, vy: 125 },
        { vx: -145, vy: 150 },
        { vx: 135, vy: -160 },
      ],
      barriers: [
        { x: 340, y: 210, w: 30, h: 300 },
        { x: 910, y: 210, w: 30, h: 300 },
      ],
    },
    {
      id: 1,
      code: "CHAMBER 02",
      name: "Cross-Flux Array",
      difficulty: "MODERATE",
      description: "Quad baffle matrix and faster orbiting decay particles.",
      nodeCount: 5,
      hazards: [
        { vx: 185, vy: 145 },
        { vx: -175, vy: 165 },
        { vx: 165, vy: -185 },
        { vx: -155, vy: -165 },
      ],
      barriers: [
        { x: 310, y: 170, w: 28, h: 170 },
        { x: 310, y: 390, w: 28, h: 170 },
        { x: 942, y: 170, w: 28, h: 170 },
        { x: 942, y: 390, w: 28, h: 170 },
      ],
    },
    {
      id: 2,
      code: "CHAMBER 03",
      name: "Harmonic Resonance",
      difficulty: "ELEVATED",
      description: "Horizontal containment rails amplify angular deflections.",
      nodeCount: 5,
      hazards: [
        { vx: 210, vy: 175 },
        { vx: -200, vy: 190 },
        { vx: 195, vy: -205 },
        { vx: -185, vy: -195 },
        { vx: 225, vy: -130 },
      ],
      barriers: [
        { x: 455, y: 180, w: 130, h: 28 },
        { x: 695, y: 180, w: 130, h: 28 },
        { x: 455, y: 512, w: 130, h: 28 },
        { x: 695, y: 512, w: 130, h: 28 },
      ],
    },
    {
      id: 3,
      code: "CHAMBER 04",
      name: "Toroidal Baffle",
      difficulty: "HIGH",
      description: "Enclosed perimeter baffles with cross-chamber hazards.",
      nodeCount: 5,
      hazards: [
        { vx: 235, vy: 195 },
        { vx: -225, vy: 210 },
        { vx: 215, vy: -220 },
        { vx: -205, vy: -215 },
        { vx: 245, vy: -150 },
      ],
      barriers: [
        { x: 300, y: 240, w: 28, h: 240 },
        { x: 952, y: 240, w: 28, h: 240 },
        { x: 560, y: 165, w: 160, h: 26 },
        { x: 560, y: 529, w: 160, h: 26 },
      ],
    },
    {
      id: 4,
      code: "CHAMBER 05",
      name: "Dipole Shear",
      difficulty: "SEVERE",
      description: "Inner magnetic pylons split corridors under heavy flux.",
      nodeCount: 6,
      hazards: [
        { vx: 250, vy: 205 },
        { vx: -240, vy: 220 },
        { vx: 230, vy: -230 },
        { vx: -220, vy: -225 },
        { vx: 260, vy: -155 },
        { vx: -250, vy: 145 },
      ],
      barriers: [
        { x: 250, y: 175, w: 150, h: 26 },
        { x: 880, y: 175, w: 150, h: 26 },
        { x: 250, y: 519, w: 150, h: 26 },
        { x: 880, y: 519, w: 150, h: 26 },
        { x: 455, y: 310, w: 26, h: 100 },
        { x: 800, y: 310, w: 26, h: 100 },
      ],
    },
    {
      id: 5,
      code: "CHAMBER 06",
      name: "Critical Containment",
      difficulty: "EXTREME",
      description: "Maximum potentiometer load with seven high-velocity decay orbs.",
      nodeCount: 6,
      hazards: [
        { vx: 270, vy: 220 },
        { vx: -260, vy: 235 },
        { vx: 250, vy: -245 },
        { vx: -240, vy: -240 },
        { vx: 280, vy: -170 },
        { vx: -270, vy: 160 },
        { vx: 180, vy: 275 },
      ],
      barriers: [
        { x: 245, y: 230, w: 26, h: 260 },
        { x: 1009, y: 230, w: 26, h: 260 },
        { x: 440, y: 155, w: 150, h: 26 },
        { x: 690, y: 155, w: 150, h: 26 },
        { x: 440, y: 539, w: 150, h: 26 },
        { x: 690, y: 539, w: 150, h: 26 },
      ],
    },
  ]);

  const GAME_STATES = Object.freeze({
    MENU: "MENU",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
    GAME_OVER: "GAME_OVER",
  });

  const DEFAULT_SETTINGS = Object.freeze({
    audioEnabled: true,
    audioVolume: 60,
    fxQuality: "high",
    gridVisible: true,
  });

  // --------------------------------------------------------------------------
  // 2. SETTINGS MANAGER
  // --------------------------------------------------------------------------
  class SettingsManager {
    constructor() {
      this.data = { ...DEFAULT_SETTINGS };
      this.load();
    }

    load() {
      try {
        const raw = window.localStorage.getItem(CONFIG.STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (typeof parsed.audioEnabled === "boolean") this.data.audioEnabled = parsed.audioEnabled;
        if (typeof parsed.audioVolume === "number") {
          this.data.audioVolume = Math.max(0, Math.min(100, parsed.audioVolume));
        }
        if (parsed.fxQuality === "high" || parsed.fxQuality === "low") {
          this.data.fxQuality = parsed.fxQuality;
        }
        if (typeof parsed.gridVisible === "boolean") this.data.gridVisible = parsed.gridVisible;
      } catch {
        // Fallback silently if storage is blocked
      }
    }

    save() {
      try {
        window.localStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(this.data));
      } catch {
        // Ignore storage quota / privacy mode errors
      }
    }

    reset() {
      this.data = { ...DEFAULT_SETTINGS };
      this.save();
    }
  }

  // --------------------------------------------------------------------------
  // 3. AUDIO SYNTHESIZER (Zero-Asset Web Audio Cues)
  // --------------------------------------------------------------------------
  class AudioSynth {
    constructor(settings) {
      this.settings = settings;
      this.ctx = null;
    }

    _ensureContext() {
      if (!this.settings.data.audioEnabled || this.settings.data.audioVolume <= 0) {
        return null;
      }
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    _playTone(freqStart, freqEnd, duration, type = "sine", gainScale = 0.16) {
      const ctx = this._ensureContext();
      if (!ctx) return;

      const vol = (this.settings.data.audioVolume / 100) * gainScale;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);

      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    }

    playClick() {
      this._playTone(580, 740, 0.06, "triangle", 0.11);
    }

    playPickup() {
      this._playTone(520, 980, 0.14, "sine", 0.18);
    }

    playPulse() {
      this._playTone(320, 140, 0.16, "sawtooth", 0.1);
    }

    playImpact() {
      this._playTone(170, 58, 0.22, "square", 0.16);
    }
  }

  // --------------------------------------------------------------------------
  // 4. INPUT MANAGER
  // --------------------------------------------------------------------------
  class InputManager {
    constructor(canvas, logicalWidth, logicalHeight) {
      this.canvas = canvas;
      this.logicalWidth = logicalWidth;
      this.logicalHeight = logicalHeight;

      this.keysDown = new Set();
      this.keysPressed = new Set();

      this.pointer = {
        x: logicalWidth / 2,
        y: logicalHeight / 2,
        isDown: false,
        justPressed: false,
      };

      this._bound = {
        keyDown: (e) => this._onKeyDown(e),
        keyUp: (e) => this._onKeyUp(e),
        pointerDown: (e) => this._onPointerDown(e),
        pointerMove: (e) => this._onPointerMove(e),
        pointerUp: () => this._onPointerUp(),
        blur: () => this._onBlur(),
      };

      this._attach();
    }

    _attach() {
      window.addEventListener("keydown", this._bound.keyDown);
      window.addEventListener("keyup", this._bound.keyUp);
      window.addEventListener("blur", this._bound.blur);

      this.canvas.addEventListener("pointerdown", this._bound.pointerDown);
      window.addEventListener("pointermove", this._bound.pointerMove);
      window.addEventListener("pointerup", this._bound.pointerUp);
      window.addEventListener("pointercancel", this._bound.pointerUp);
    }

    destroy() {
      window.removeEventListener("keydown", this._bound.keyDown);
      window.removeEventListener("keyup", this._bound.keyUp);
      window.removeEventListener("blur", this._bound.blur);

      this.canvas.removeEventListener("pointerdown", this._bound.pointerDown);
      window.removeEventListener("pointermove", this._bound.pointerMove);
      window.removeEventListener("pointerup", this._bound.pointerUp);
      window.removeEventListener("pointercancel", this._bound.pointerUp);
    }

    _onKeyDown(e) {
      const code = e.code;
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) {
        const tag = e.target && e.target.tagName;
        if (tag !== "INPUT" && tag !== "SELECT" && tag !== "BUTTON") {
          e.preventDefault();
        }
      }
      if (!this.keysDown.has(code)) {
        this.keysPressed.add(code);
      }
      this.keysDown.add(code);
    }

    _onKeyUp(e) {
      this.keysDown.delete(e.code);
    }

    _onPointerDown(e) {
      this.canvas.focus({ preventScroll: true });
      this._updatePointerCoords(e);
      if (!this.pointer.isDown) {
        this.pointer.justPressed = true;
      }
      this.pointer.isDown = true;
    }

    _onPointerMove(e) {
      this._updatePointerCoords(e);
    }

    _onPointerUp() {
      this.pointer.isDown = false;
    }

    _onBlur() {
      this.keysDown.clear();
      this.keysPressed.clear();
      this.pointer.isDown = false;
    }

    _updatePointerCoords(e) {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      this.pointer.x = Math.max(0, Math.min(this.logicalWidth, nx * this.logicalWidth));
      this.pointer.y = Math.max(0, Math.min(this.logicalHeight, ny * this.logicalHeight));
    }

    isDown(code) {
      return this.keysDown.has(code);
    }

    justPressed(code) {
      return this.keysPressed.has(code);
    }

    getMoveVector() {
      let x = 0;
      let y = 0;
      if (this.isDown("KeyA") || this.isDown("ArrowLeft")) x -= 1;
      if (this.isDown("KeyD") || this.isDown("ArrowRight")) x += 1;
      if (this.isDown("KeyW") || this.isDown("ArrowUp")) y -= 1;
      if (this.isDown("KeyS") || this.isDown("ArrowDown")) y += 1;

      const len = Math.hypot(x, y);
      if (len > 0) {
        x /= len;
        y /= len;
      }
      return { x, y };
    }

    endFrame() {
      this.keysPressed.clear();
      this.pointer.justPressed = false;
    }
  }

  // --------------------------------------------------------------------------
  // 5. PHYSICS SYSTEM
  // --------------------------------------------------------------------------
  class PhysicsSystem {
    integrateBody(body, dt, maxSpeed = Infinity) {
      if (body.ax || body.ay) {
        body.vx += (body.ax || 0) * dt;
        body.vy += (body.ay || 0) * dt;
      }

      if (body.drag && body.drag > 0) {
        const damping = Math.exp(-body.drag * dt);
        body.vx *= damping;
        body.vy *= damping;
      }

      if (Number.isFinite(maxSpeed)) {
        const speed = Math.hypot(body.vx, body.vy);
        if (speed > maxSpeed) {
          const scale = maxSpeed / speed;
          body.vx *= scale;
          body.vy *= scale;
        }
      }

      body.x += body.vx * dt;
      body.y += body.vy * dt;
    }

    updateParticles(particles, dt) {
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const damping = Math.exp(-3.5 * dt);
        p.vx *= damping;
        p.vy *= damping;
      }
    }

    updateCyclotronBackdrop(backdrop, dt) {
      for (const ion of backdrop.ions) {
        ion.angle += ion.angularVel * dt;
      }
      for (const mote of backdrop.motes) {
        mote.x += mote.vx * dt;
        mote.y += mote.vy * dt;
        if (mote.x < 0) mote.x += CONFIG.LOGICAL_WIDTH;
        if (mote.x > CONFIG.LOGICAL_WIDTH) mote.x -= CONFIG.LOGICAL_WIDTH;
        if (mote.y < 0) mote.y += CONFIG.LOGICAL_HEIGHT;
        if (mote.y > CONFIG.LOGICAL_HEIGHT) mote.y -= CONFIG.LOGICAL_HEIGHT;
      }
    }
  }

  // --------------------------------------------------------------------------
  // 6. COLLISION SYSTEM
  // --------------------------------------------------------------------------
  class CollisionSystem {
    circleVsCircle(a, b) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const minDist = a.radius + b.radius;
      const distSq = dx * dx + dy * dy;

      if (distSq >= minDist * minDist) return null;

      const dist = Math.sqrt(distSq);
      if (dist === 0) {
        return { nx: 1, ny: 0, overlap: minDist };
      }
      return { nx: dx / dist, ny: dy / dist, overlap: minDist - dist };
    }

    circleVsRect(circle, rect) {
      const closestX = Math.max(rect.x, Math.min(circle.x, rect.x + rect.w));
      const closestY = Math.max(rect.y, Math.min(circle.y, rect.y + rect.h));
      const dx = circle.x - closestX;
      const dy = circle.y - closestY;
      const distSq = dx * dx + dy * dy;

      if (distSq >= circle.radius * circle.radius) return null;

      const dist = Math.sqrt(distSq);
      if (dist > 0) {
        return { nx: dx / dist, ny: dy / dist, overlap: circle.radius - dist };
      }

      const leftPen = circle.x - rect.x;
      const rightPen = rect.x + rect.w - circle.x;
      const topPen = circle.y - rect.y;
      const bottomPen = rect.y + rect.h - circle.y;
      const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);

      if (minPen === leftPen) return { nx: -1, ny: 0, overlap: circle.radius + leftPen };
      if (minPen === rightPen) return { nx: 1, ny: 0, overlap: circle.radius + rightPen };
      if (minPen === topPen) return { nx: 0, ny: -1, overlap: circle.radius + topPen };
      return { nx: 0, ny: 1, overlap: circle.radius + bottomPen };
    }

    rectVsRect(a, b) {
      return (
        a.x < b.x + b.w &&
        a.x + a.w > b.x &&
        a.y < b.y + b.h &&
        a.y + a.h > b.y
      );
    }

    resolveArenaBounds(body, bounds, restitution = 0.5) {
      let hit = false;
      const minX = bounds.x + body.radius;
      const maxX = bounds.x + bounds.w - body.radius;
      const minY = bounds.y + body.radius;
      const maxY = bounds.y + bounds.h - body.radius;

      if (body.x < minX) {
        body.x = minX;
        body.vx = Math.abs(body.vx) * restitution;
        hit = true;
      } else if (body.x > maxX) {
        body.x = maxX;
        body.vx = -Math.abs(body.vx) * restitution;
        hit = true;
      }

      if (body.y < minY) {
        body.y = minY;
        body.vy = Math.abs(body.vy) * restitution;
        hit = true;
      } else if (body.y > maxY) {
        body.y = maxY;
        body.vy = -Math.abs(body.vy) * restitution;
        hit = true;
      }
      return hit;
    }

    resolveCircleVsStaticRect(circle, rect, restitution = 0.6) {
      const contact = this.circleVsRect(circle, rect);
      if (!contact) return false;

      circle.x += contact.nx * contact.overlap;
      circle.y += contact.ny * contact.overlap;

      const vn = circle.vx * contact.nx + circle.vy * contact.ny;
      if (vn < 0) {
        circle.vx -= (1 + restitution) * vn * contact.nx;
        circle.vy -= (1 + restitution) * vn * contact.ny;
      }
      return true;
    }

    resolveDynamicCircles(a, b, restitution = 0.85) {
      const contact = this.circleVsCircle(a, b);
      if (!contact) return false;

      const half = contact.overlap * 0.5;
      a.x -= contact.nx * half;
      a.y -= contact.ny * half;
      b.x += contact.nx * half;
      b.y += contact.ny * half;

      const rvx = b.vx - a.vx;
      const rvy = b.vy - a.vy;
      const velAlongNormal = rvx * contact.nx + rvy * contact.ny;

      if (velAlongNormal > 0) return true;

      const impulse = (-(1 + restitution) * velAlongNormal) * 0.5;
      a.vx -= impulse * contact.nx;
      a.vy -= impulse * contact.ny;
      b.vx += impulse * contact.nx;
      b.vy += impulse * contact.ny;
      return true;
    }
  }

  // --------------------------------------------------------------------------
  // 7. RENDERER (Cyclotron Laboratory Environment + Entities + HUD)
  // --------------------------------------------------------------------------
  function createCyclotronBackdrop() {
    const ions = [];
    for (let i = 0; i < 36; i++) {
      const ring = i % 3;
      ions.push({
        ringRadius: 130 + ring * 82 + (Math.random() - 0.5) * 14,
        angle: Math.random() * Math.PI * 2,
        angularVel: (0.42 + (2 - ring) * 0.25) * (ring % 2 === 0 ? 1 : -1),
        size: 1.8 + Math.random() * 2.2,
        color: ring === 1 ? "#34d399" : "#38bdf8",
      });
    }

    const motes = [];
    for (let i = 0; i < 42; i++) {
      motes.push({
        x: Math.random() * CONFIG.LOGICAL_WIDTH,
        y: Math.random() * CONFIG.LOGICAL_HEIGHT,
        vx: (Math.random() - 0.5) * 18,
        vy: -8 - Math.random() * 14,
        size: 1 + Math.random() * 1.8,
        alpha: 0.15 + Math.random() * 0.35,
      });
    }

    return { ions, motes };
  }

  class Renderer {
    constructor(canvas, stage, shell, logicalWidth, logicalHeight, settings) {
      this.canvas = canvas;
      this.stage = stage;
      this.shell = shell;
      this.ctx = canvas.getContext("2d");
      this.logicalWidth = logicalWidth;
      this.logicalHeight = logicalHeight;
      this.settings = settings;
      this.dpr = 1;

      this._resizeHandler = () => this.resize();
      window.addEventListener("resize", this._resizeHandler);

      if (typeof ResizeObserver !== "undefined") {
        this._observer = new ResizeObserver(this._resizeHandler);
        this._observer.observe(this.shell);
      }

      this.resize();
    }

    destroy() {
      window.removeEventListener("resize", this._resizeHandler);
      if (this._observer) {
        this._observer.disconnect();
      }
    }

    resize() {
      const style = window.getComputedStyle(this.shell);
      const padX = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
      const padY = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
      const availW = Math.max(320, this.shell.clientWidth - padX);
      const availH = Math.max(180, this.shell.clientHeight - padY);

      const targetAspect = this.logicalWidth / this.logicalHeight;
      let displayW = availW;
      let displayH = displayW / targetAspect;

      if (displayH > availH) {
        displayH = availH;
        displayW = displayH * targetAspect;
      }

      displayW = Math.floor(displayW);
      displayH = Math.floor(displayH);

      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.stage.style.width = `${displayW}px`;
      this.stage.style.height = `${displayH}px`;
      this.stage.style.fontSize = `${displayW / 80}px`;

      this.canvas.width = Math.round(this.logicalWidth * this.dpr);
      this.canvas.height = Math.round(this.logicalHeight * this.dpr);
    }

    _roundedRect(ctx, x, y, w, h, r) {
      if (typeof ctx.roundRect === "function") {
        ctx.roundRect(x, y, w, h, r);
        return;
      }
      const radius = Math.min(r, w / 2, h / 2);
      ctx.moveTo(x + radius, y);
      ctx.arcTo(x + w, y, x + w, y + h, radius);
      ctx.arcTo(x + w, y + h, x, y + h, radius);
      ctx.arcTo(x, y + h, x, y, radius);
      ctx.arcTo(x, y, x + w, y, radius);
      ctx.closePath();
    }

    beginFrame() {
      const ctx = this.ctx;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      const bgGrad = ctx.createRadialGradient(
        this.logicalWidth * 0.5,
        this.logicalHeight * 0.5,
        40,
        this.logicalWidth * 0.5,
        this.logicalHeight * 0.5,
        this.logicalWidth * 0.72
      );
      bgGrad.addColorStop(0, CONFIG.COLORS.BG_CORE);
      bgGrad.addColorStop(1, CONFIG.COLORS.BG_EDGE);

      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, this.logicalWidth, this.logicalHeight);
    }

    drawCyclotronEnvironment(backdrop, elapsed, intensity = 1) {
      const ctx = this.ctx;
      const cx = this.logicalWidth / 2;
      const cy = this.logicalHeight / 2;
      const highFx = this.settings.data.fxQuality === "high";

      ctx.save();
      ctx.globalAlpha = intensity;

      if (this.settings.data.gridVisible) {
        ctx.strokeStyle = CONFIG.COLORS.GRID;
        ctx.lineWidth = 1;
        const step = 48;
        ctx.beginPath();
        for (let x = step; x < this.logicalWidth; x += step) {
          ctx.moveTo(x, 0);
          ctx.lineTo(x, this.logicalHeight);
        }
        for (let y = step; y < this.logicalHeight; y += step) {
          ctx.moveTo(0, y);
          ctx.lineTo(this.logicalWidth, y);
        }
        ctx.stroke();
      }

      // Outer Magnet Yoke
      const outerR = 308;
      ctx.strokeStyle = "rgba(56, 189, 248, 0.16)";
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
      ctx.stroke();

      if (this.settings.data.gridVisible) {
        ctx.strokeStyle = "rgba(125, 211, 252, 0.22)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let i = 0; i < 48; i++) {
          const a = (Math.PI * 2 * i) / 48 + elapsed * 0.04;
          const r1 = i % 4 === 0 ? outerR - 16 : outerR - 10;
          const r2 = outerR + 10;
          ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
          ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
        }
        ctx.stroke();
      }

      // Rotating Cyclotron Dee Electrodes
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(elapsed * 0.18);
      for (let side = 0; side < 2; side++) {
        ctx.save();
        ctx.rotate(side * Math.PI);
        ctx.fillStyle = CONFIG.COLORS.CYCLOTRON_DEE;
        ctx.strokeStyle = CONFIG.COLORS.CYCLOTRON_RING;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 245, -Math.PI * 0.43, Math.PI * 0.43);
        ctx.arc(0, 0, 118, Math.PI * 0.43, -Math.PI * 0.43, true);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      // Counter-rotating Magnetic Flux Arcs
      ctx.lineWidth = 2.5;
      for (let ring = 0; ring < 3; ring++) {
        const r = 130 + ring * 82;
        const speed = (0.35 - ring * 0.08) * (ring % 2 === 0 ? 1 : -1);
        const start = elapsed * speed + ring * 1.1;
        ctx.strokeStyle = ring === 1 ? CONFIG.COLORS.CYCLOTRON_COIL : CONFIG.COLORS.CYCLOTRON_RING;
        ctx.beginPath();
        ctx.arc(cx, cy, r, start, start + Math.PI * 0.65);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(cx, cy, r, start + Math.PI, start + Math.PI * 1.65);
        ctx.stroke();
      }

      // Central Harmonic Glow
      const pulseR = 68 + Math.sin(elapsed * 2.4) * 8;
      const coreGlow = ctx.createRadialGradient(cx, cy, 4, cx, cy, pulseR * 1.8);
      coreGlow.addColorStop(0, "rgba(56, 189, 248, 0.25)");
      coreGlow.addColorStop(0.55, "rgba(52, 211, 153, 0.08)");
      coreGlow.addColorStop(1, "rgba(7, 17, 34, 0)");
      ctx.fillStyle = coreGlow;
      ctx.beginPath();
      ctx.arc(cx, cy, pulseR * 1.8, 0, Math.PI * 2);
      ctx.fill();

      // Orbiting Plasma Ions & Ambient Motes
      const ionStep = highFx ? 1 : 2;
      for (let i = 0; i < backdrop.ions.length; i += ionStep) {
        const ion = backdrop.ions[i];
        const ix = cx + Math.cos(ion.angle) * ion.ringRadius;
        const iy = cy + Math.sin(ion.angle) * ion.ringRadius;
        ctx.fillStyle = ion.color;
        ctx.globalAlpha = intensity * 0.72;
        ctx.beginPath();
        ctx.arc(ix, iy, ion.size, 0, Math.PI * 2);
        ctx.fill();
      }

      if (highFx) {
        for (const mote of backdrop.motes) {
          ctx.fillStyle = "#7dd3fc";
          ctx.globalAlpha = intensity * mote.alpha;
          ctx.beginPath();
          ctx.arc(mote.x, mote.y, mote.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Harmonic Oscilloscope Trace
      ctx.globalAlpha = intensity * 0.55;
      ctx.strokeStyle = "rgba(52, 211, 153, 0.65)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      const waveX = 72;
      const waveY = this.logicalHeight - 30;
      for (let dx = 0; dx <= 150; dx += 5) {
        const dy = Math.sin(dx * 0.09 + elapsed * 4.5) * 7 * Math.sin((dx / 150) * Math.PI);
        if (dx === 0) ctx.moveTo(waveX + dx, waveY + dy);
        else ctx.lineTo(waveX + dx, waveY + dy);
      }
      ctx.stroke();

      ctx.restore();
    }

    drawArena(bounds) {
      const ctx = this.ctx;
      ctx.save();
      ctx.strokeStyle = CONFIG.COLORS.ARENA_BORDER;
      ctx.lineWidth = 2;
      ctx.strokeRect(bounds.x, bounds.y, bounds.w, bounds.h);

      const bracket = 18;
      ctx.strokeStyle = "#7dd3fc";
      ctx.lineWidth = 3;
      const corners = [
        [bounds.x, bounds.y, 1, 1],
        [bounds.x + bounds.w, bounds.y, -1, 1],
        [bounds.x, bounds.y + bounds.h, 1, -1],
        [bounds.x + bounds.w, bounds.y + bounds.h, -1, -1],
      ];
      ctx.beginPath();
      for (const [x, y, sx, sy] of corners) {
        ctx.moveTo(x, y + sy * bracket);
        ctx.lineTo(x, y);
        ctx.lineTo(x + sx * bracket, y);
      }
      ctx.stroke();
      ctx.restore();
    }

    drawBarriers(barriers) {
      const ctx = this.ctx;
      ctx.save();
      for (const b of barriers) {
        ctx.fillStyle = CONFIG.COLORS.BARRIER;
        ctx.strokeStyle = CONFIG.COLORS.BARRIER_STROKE;
        ctx.lineWidth = 2;
        ctx.beginPath();
        this._roundedRect(ctx, b.x, b.y, b.w, b.h, 6);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    drawEnergyNodes(nodes, elapsed) {
      const ctx = this.ctx;
      ctx.save();
      for (const node of nodes) {
        const pulse = 1 + Math.sin(elapsed * 5 + node.phase) * 0.12;
        const r = node.radius * pulse;

        ctx.fillStyle = "rgba(52, 211, 153, 0.22)";
        ctx.beginPath();
        ctx.arc(node.x, node.y, r * 1.65, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = CONFIG.COLORS.ENERGY;
        ctx.beginPath();
        ctx.arc(node.x, node.y, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#ecfdf5";
        ctx.beginPath();
        ctx.arc(node.x, node.y, r * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawHazards(hazards, elapsed) {
      const ctx = this.ctx;
      ctx.save();
      for (const h of hazards) {
        ctx.fillStyle = "rgba(251, 113, 133, 0.2)";
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius * 1.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = CONFIG.COLORS.HAZARD;
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "#ffe4e6";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(
          h.x,
          h.y,
          h.radius * 0.62,
          elapsed * 3.2 + h.phase,
          elapsed * 3.2 + h.phase + Math.PI * 1.25
        );
        ctx.stroke();
      }
      ctx.restore();
    }

    drawPlayer(player, elapsed) {
      const ctx = this.ctx;
      ctx.save();

      const blink = player.invulnTimer > 0 && Math.floor(elapsed * 16) % 2 === 0;
      ctx.globalAlpha = blink ? 0.45 : 1;

      const grad = ctx.createRadialGradient(
        player.x,
        player.y,
        player.radius * 0.25,
        player.x,
        player.y,
        player.radius * 2.2
      );
      grad.addColorStop(0, CONFIG.COLORS.PLAYER_GLOW);
      grad.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(player.x, player.y, player.radius * 2.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = CONFIG.COLORS.PLAYER;
      ctx.beginPath();
      ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#e0f2fe";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(player.x, player.y, player.radius * 0.56, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
    }

    drawParticles(particles) {
      const ctx = this.ctx;
      ctx.save();
      for (const p of particles) {
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawHUD(world) {
      const ctx = this.ctx;
      ctx.save();
      ctx.font = "700 15px ui-monospace, Consolas, monospace";
      ctx.textBaseline = "middle";

      ctx.fillStyle = CONFIG.COLORS.TEXT_PRIMARY;
      ctx.textAlign = "left";
      ctx.fillText(`POTENTIAL: ${world.score} MeV`, CONFIG.ARENA_PADDING, 27);

      const barW = 240;
      const barH = 12;
      const barX = (this.logicalWidth - barW) / 2;
      const barY = 21;
      const ratio = Math.max(0, world.player.integrity / CONFIG.PLAYER.MAX_INTEGRITY);

      ctx.fillStyle = "rgba(148, 163, 184, 0.2)";
      ctx.beginPath();
      this._roundedRect(ctx, barX, barY, barW, barH, 6);
      ctx.fill();

      ctx.fillStyle = ratio > 0.35 ? CONFIG.COLORS.PLAYER : CONFIG.COLORS.HAZARD;
      ctx.beginPath();
      this._roundedRect(ctx, barX, barY, barW * ratio, barH, 6);
      ctx.fill();

      ctx.font = "600 12px ui-monospace, Consolas, monospace";
      ctx.fillStyle = CONFIG.COLORS.TEXT_MUTED;
      ctx.textAlign = "right";
      ctx.fillText("INTEGRITY", barX - 12, 27);

      ctx.textAlign = "left";
      ctx.fillStyle = CONFIG.COLORS.TEXT_PRIMARY;
      ctx.fillText(`${Math.round(world.player.integrity)}%`, barX + barW + 10, 27);

      ctx.restore();
    }
  }

  // --------------------------------------------------------------------------
  // 8. UI MANAGER (Screens, Smooth Transitions, 6-Level Select, Settings, Pause)
  // --------------------------------------------------------------------------
  class UIManager {
    constructor(game) {
      this.game = game;
      this.activeMenuScreen = "main";
      this.settingsReturnScreen = "main";

      this.screens = {
        main: document.getElementById("screen-main"),
        instructions: document.getElementById("screen-instructions"),
        levels: document.getElementById("screen-levels"),
        settings: document.getElementById("screen-settings"),
        pause: document.getElementById("screen-pause"),
        gameover: document.getElementById("screen-gameover"),
      };

      this.hudControls = document.getElementById("hud-controls");
      this.hudLevelBadge = document.getElementById("hud-level-badge");
      this.playLevelMeta = document.getElementById("play-level-meta");
      this.levelGrid = document.getElementById("level-grid");
      this.selectedLevelSummary = document.getElementById("selected-level-summary");
      this.gameoverSummary = document.getElementById("gameover-summary");

      this._buildLevelCards();
      this._syncSettingsInputs();
      this._bindEvents();
      this.updateLevelBadges();
    }

    _buildLevelCards() {
      this.levelGrid.innerHTML = "";
      for (const lvl of LEVELS) {
        const card = document.createElement("button");
        card.type = "button";
        card.className = "level-card";
        card.dataset.levelId = String(lvl.id);
        card.innerHTML = `
          <div class="level-card-top">
            <span>${lvl.code}</span>
            <span>${lvl.difficulty}</span>
          </div>
          <h3>${lvl.name}</h3>
          <p>${lvl.description}</p>
        `;
        card.addEventListener("click", () => {
          this.game.audio.playClick();
          this.game.selectLevel(lvl.id);
          this.updateLevelBadges();
        });
        this.levelGrid.appendChild(card);
      }
    }

    updateLevelBadges() {
      const lvl = LEVELS[this.game.selectedLevelId] || LEVELS[0];
      this.hudLevelBadge.textContent = lvl.code;
      this.playLevelMeta.textContent = lvl.code;
      this.selectedLevelSummary.textContent = `Selected: ${lvl.code} — ${lvl.name}`;

      const cards = this.levelGrid.querySelectorAll(".level-card");
      for (const card of cards) {
        const id = Number(card.dataset.levelId);
        card.classList.toggle("is-selected", id === this.game.selectedLevelId);
      }
    }

    _syncSettingsInputs() {
      const s = this.game.settings.data;
      const audioToggle = document.getElementById("set-audio-enabled");
      const audioVol = document.getElementById("set-audio-volume");
      const audioVolVal = document.getElementById("set-audio-volume-val");
      const fxSelect = document.getElementById("set-fx-quality");
      const gridToggle = document.getElementById("set-grid-visible");

      audioToggle.checked = s.audioEnabled;
      audioVol.value = String(s.audioVolume);
      audioVolVal.textContent = `${s.audioVolume}%`;
      fxSelect.value = s.fxQuality;
      gridToggle.checked = s.gridVisible;
    }

    _bindEvents() {
      const click = (id, fn) => {
        const el = document.getElementById(id);
        if (el) {
          el.addEventListener("click", () => {
            this.game.audio.playClick();
            fn();
          });
        }
      };

      // Main menu navigation
      click("btn-play", () => this.game.launchSelectedLevel());
      click("btn-levels", () => this.showScreen("levels"));
      click("btn-instructions", () => this.showScreen("instructions"));
      click("btn-settings", () => {
        this.settingsReturnScreen = "main";
        this.showScreen("settings");
      });

      // Sub-screen play actions
      click("btn-instructions-play", () => this.game.launchSelectedLevel());
      click("btn-levels-play", () => this.game.launchSelectedLevel());

      // Back buttons on Instructions / Level Select
      document.querySelectorAll("[data-nav]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.game.audio.playClick();
          this.showScreen(btn.dataset.nav);
        });
      });

      // Settings return buttons (returns to Main Menu or Pause Menu)
      click("btn-settings-back", () => this.showScreen(this.settingsReturnScreen));
      click("btn-settings-apply", () => this.showScreen(this.settingsReturnScreen));

      // In-game Pause button
      click("btn-pause", () => {
        if (this.game.states.currentName === GAME_STATES.PLAYING) {
          this.game.states.transition(GAME_STATES.PAUSED);
        }
      });

      // Pause menu buttons
      click("btn-resume", () => this.game.states.transition(GAME_STATES.PLAYING));
      click("btn-restart-pause", () => this.game.launchSelectedLevel());
      click("btn-settings-pause", () => {
        this.settingsReturnScreen = "pause";
        this.showScreen("settings");
      });
      click("btn-menu-pause", () => this.game.returnToMenu("main"));

      // Game Over overlay buttons
      click("btn-retry", () => this.game.launchSelectedLevel());
      click("btn-levels-gameover", () => this.game.returnToMenu("levels"));
      click("btn-menu-gameover", () => this.game.returnToMenu("main"));

      // Settings live bindings
      const audioToggle = document.getElementById("set-audio-enabled");
      const audioVol = document.getElementById("set-audio-volume");
      const audioVolVal = document.getElementById("set-audio-volume-val");
      const fxSelect = document.getElementById("set-fx-quality");
      const gridToggle = document.getElementById("set-grid-visible");

      audioToggle.addEventListener("change", () => {
        this.game.settings.data.audioEnabled = audioToggle.checked;
        this.game.settings.save();
        this.game.audio.playClick();
      });

      audioVol.addEventListener("input", () => {
        const val = Number(audioVol.value);
        this.game.settings.data.audioVolume = val;
        audioVolVal.textContent = `${val}%`;
        this.game.settings.save();
      });

      fxSelect.addEventListener("change", () => {
        this.game.settings.data.fxQuality = fxSelect.value;
        this.game.settings.save();
        this.game.audio.playClick();
      });

      gridToggle.addEventListener("change", () => {
        this.game.settings.data.gridVisible = gridToggle.checked;
        this.game.settings.save();
        this.game.audio.playClick();
      });

      click("btn-settings-reset", () => {
        this.game.settings.reset();
        this._syncSettingsInputs();
      });
    }

    showScreen(name) {
      this.activeMenuScreen = name;
      for (const [key, el] of Object.entries(this.screens)) {
        const active = key === name;
        el.classList.toggle("is-active", active);
        el.setAttribute("aria-hidden", active ? "false" : "true");
      }
    }

    setHudVisible(visible) {
      this.hudControls.classList.toggle("is-hidden", !visible);
      this.hudControls.setAttribute("aria-hidden", visible ? "false" : "true");
    }

    setGameOverScore(score, level) {
      this.gameoverSummary.textContent =
        `${level.code} (${level.name}) — Final Energy: ${score} MeV`;
    }
  }

  // --------------------------------------------------------------------------
  // 9. GAME WORLD & STATE MANAGEMENT
  // --------------------------------------------------------------------------
  function createWorld(levelConfig) {
    const pad = CONFIG.ARENA_PADDING;
    const bounds = {
      x: pad,
      y: pad,
      w: CONFIG.LOGICAL_WIDTH - pad * 2,
      h: CONFIG.LOGICAL_HEIGHT - pad * 2,
    };

    const barriers = levelConfig.barriers.map((b) => ({ ...b }));

    const world = {
      level: levelConfig,
      bounds,
      barriers,
      elapsed: 0,
      score: 0,
      particles: [],
      player: {
        x: CONFIG.LOGICAL_WIDTH / 2,
        y: CONFIG.LOGICAL_HEIGHT / 2,
        vx: 0,
        vy: 0,
        ax: 0,
        ay: 0,
        drag: CONFIG.PLAYER.DRAG,
        radius: CONFIG.PLAYER.RADIUS,
        integrity: CONFIG.PLAYER.MAX_INTEGRITY,
        dashCooldown: 0,
        invulnTimer: 0,
      },
      energyNodes: [],
      hazards: [],
    };

    for (let i = 0; i < levelConfig.nodeCount; i++) {
      world.energyNodes.push(spawnNode(world, 11));
    }

    for (const hv of levelConfig.hazards) {
      const h = spawnNode(world, 15);
      h.vx = hv.vx;
      h.vy = hv.vy;
      world.hazards.push(h);
    }

    return world;
  }

  function spawnNode(world, radius) {
    const b = world.bounds;
    const margin = radius + 24;
    for (let attempt = 0; attempt < 30; attempt++) {
      const x = b.x + margin + Math.random() * (b.w - margin * 2);
      const y = b.y + margin + Math.random() * (b.h - margin * 2);

      const insideBarrier = world.barriers.some(
        (rect) =>
          x + radius > rect.x - 10 &&
          x - radius < rect.x + rect.w + 10 &&
          y + radius > rect.y - 10 &&
          y - radius < rect.y + rect.h + 10
      );
      const nearPlayer =
        world.player && Math.hypot(x - world.player.x, y - world.player.y) < 120;

      if (!insideBarrier && !nearPlayer) {
        return { x, y, vx: 0, vy: 0, radius, phase: Math.random() * Math.PI * 2 };
      }
    }
    return { x: b.x + margin, y: b.y + margin, vx: 0, vy: 0, radius, phase: 0 };
  }

  function spawnBurst(particles, x, y, color, count = 12, fxQuality = "high") {
    const actualCount = fxQuality === "high" ? count : Math.max(4, Math.floor(count * 0.45));
    for (let i = 0; i < actualCount; i++) {
      const angle = (Math.PI * 2 * i) / actualCount + Math.random() * 0.4;
      const speed = 70 + Math.random() * 190;
      const maxLife = 0.25 + Math.random() * 0.3;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 3 + Math.random() * 3,
        color,
        life: maxLife,
        maxLife,
      });
    }
  }

  class StateManager {
    constructor(game) {
      this.game = game;
      this.currentName = null;
      this.states = {
        [GAME_STATES.MENU]: new MenuState(game),
        [GAME_STATES.PLAYING]: new PlayingState(game),
        [GAME_STATES.PAUSED]: new PausedState(game),
        [GAME_STATES.GAME_OVER]: new GameOverState(game),
      };
    }

    transition(nextName) {
      if (!this.states[nextName]) {
        throw new Error(`Unknown game state: ${nextName}`);
      }
      if (this.currentName) {
        this.states[this.currentName].exit?.();
      }
      this.currentName = nextName;
      this.states[this.currentName].enter?.();
    }

    update(dt) {
      this.states[this.currentName].update(dt);
    }

    render(renderer) {
      this.states[this.currentName].render(renderer);
    }
  }

  class MenuState {
    constructor(game) {
      this.game = game;
    }

    enter() {
      this.game.ui.setHudVisible(false);
      this.game.ui.showScreen(this.game.ui.activeMenuScreen || "main");
    }

    update(dt) {
      const { input, physics, backdrop, ui } = this.game;
      this.game.menuElapsed += dt;
      physics.updateCyclotronBackdrop(backdrop, dt);

      if (ui.activeMenuScreen !== "main" && input.justPressed("Escape")) {
        this.game.audio.playClick();
        ui.showScreen("main");
      } else if (ui.activeMenuScreen === "main" && input.justPressed("Enter")) {
        this.game.audio.playClick();
        this.game.launchSelectedLevel();
      }
    }

    render(renderer) {
      renderer.drawCyclotronEnvironment(this.game.backdrop, this.game.menuElapsed, 1);
    }
  }

  class PlayingState {
    constructor(game) {
      this.game = game;
    }

    enter() {
      this.game.ui.showScreen("none");
      this.game.ui.setHudVisible(true);
      this.game.canvas.focus({ preventScroll: true });
    }

    update(dt) {
      const { input, physics, collision, states, world, backdrop, settings, audio } = this.game;

      if (input.justPressed("KeyP") || input.justPressed("Escape")) {
        audio.playClick();
        states.transition(GAME_STATES.PAUSED);
        return;
      }

      world.elapsed += dt;
      physics.updateCyclotronBackdrop(backdrop, dt);

      const player = world.player;
      player.dashCooldown = Math.max(0, player.dashCooldown - dt);
      player.invulnTimer = Math.max(0, player.invulnTimer - dt);

      const move = input.getMoveVector();
      let dirX = move.x;
      let dirY = move.y;

      if (dirX === 0 && dirY === 0 && input.pointer.isDown) {
        const dx = input.pointer.x - player.x;
        const dy = input.pointer.y - player.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 8) {
          dirX = dx / dist;
          dirY = dy / dist;
        }
      }

      player.ax = dirX * CONFIG.PLAYER.ACCEL;
      player.ay = dirY * CONFIG.PLAYER.ACCEL;

      if (input.justPressed("Space") && player.dashCooldown <= 0) {
        const dashX = dirX !== 0 || dirY !== 0 ? dirX : 0;
        const dashY = dirX !== 0 || dirY !== 0 ? dirY : -1;
        player.vx += dashX * CONFIG.PLAYER.DASH_IMPULSE;
        player.vy += dashY * CONFIG.PLAYER.DASH_IMPULSE;
        player.dashCooldown = CONFIG.PLAYER.DASH_COOLDOWN;
        audio.playPulse();
        spawnBurst(world.particles, player.x, player.y, CONFIG.COLORS.PLAYER, 10, settings.data.fxQuality);
      }

      physics.integrateBody(player, dt, CONFIG.PLAYER.MAX_SPEED);
      for (const h of world.hazards) {
        physics.integrateBody(h, dt);
      }
      physics.updateParticles(world.particles, dt);

      collision.resolveArenaBounds(player, world.bounds, 0.45);
      for (const barrier of world.barriers) {
        collision.resolveCircleVsStaticRect(player, barrier, 0.55);
      }

      for (let i = 0; i < world.hazards.length; i++) {
        const h = world.hazards[i];
        collision.resolveArenaBounds(h, world.bounds, 1.0);
        for (const barrier of world.barriers) {
          collision.resolveCircleVsStaticRect(h, barrier, 1.0);
        }
        for (let j = i + 1; j < world.hazards.length; j++) {
          collision.resolveDynamicCircles(h, world.hazards[j], 1.0);
        }

        if (collision.resolveDynamicCircles(player, h, 0.9)) {
          if (player.invulnTimer <= 0) {
            player.integrity = Math.max(0, player.integrity - 25);
            player.invulnTimer = CONFIG.PLAYER.INVULN_DURATION;
            audio.playImpact();
            spawnBurst(world.particles, player.x, player.y, CONFIG.COLORS.HAZARD, 16, settings.data.fxQuality);

            if (player.integrity <= 0) {
              states.transition(GAME_STATES.GAME_OVER);
              return;
            }
          }
        }
      }

      for (let i = 0; i < world.energyNodes.length; i++) {
        const node = world.energyNodes[i];
        if (collision.circleVsCircle(player, node)) {
          world.score += 10;
          player.integrity = Math.min(CONFIG.PLAYER.MAX_INTEGRITY, player.integrity + 5);
          audio.playPickup();
          spawnBurst(world.particles, node.x, node.y, CONFIG.COLORS.ENERGY, 14, settings.data.fxQuality);
          world.energyNodes[i] = spawnNode(world, node.radius);
        }
      }
    }

    render(renderer) {
      const w = this.game.world;
      renderer.drawCyclotronEnvironment(this.game.backdrop, w.elapsed, 0.65);
      renderer.drawArena(w.bounds);
      renderer.drawBarriers(w.barriers);
      renderer.drawEnergyNodes(w.energyNodes, w.elapsed);
      renderer.drawHazards(w.hazards, w.elapsed);
      renderer.drawParticles(w.particles);
      renderer.drawPlayer(w.player, w.elapsed);
      renderer.drawHUD(w);
    }
  }

  class PausedState {
    constructor(game) {
      this.game = game;
    }

    enter() {
      this.game.ui.setHudVisible(false);
      this.game.ui.showScreen("pause");
    }

    update() {
      const { input, states, audio, ui } = this.game;
      if (ui.activeMenuScreen === "settings" && input.justPressed("Escape")) {
        audio.playClick();
        ui.showScreen("pause");
        return;
      }
      if (ui.activeMenuScreen === "pause" && (input.justPressed("KeyP") || input.justPressed("Escape"))) {
        audio.playClick();
        states.transition(GAME_STATES.PLAYING);
      }
    }

    render(renderer) {
      this.game.states.states[GAME_STATES.PLAYING].render(renderer);
    }
  }

  class GameOverState {
    constructor(game) {
      this.game = game;
    }

    enter() {
      this.game.ui.setHudVisible(false);
      this.game.ui.setGameOverScore(this.game.world.score, this.game.world.level);
      this.game.ui.showScreen("gameover");
    }

    update(dt) {
      this.game.world.elapsed += dt;
      this.game.physics.updateParticles(this.game.world.particles, dt);
      this.game.physics.updateCyclotronBackdrop(this.game.backdrop, dt);

      if (this.game.input.justPressed("Enter")) {
        this.game.audio.playClick();
        this.game.launchSelectedLevel();
      }
    }

    render(renderer) {
      this.game.states.states[GAME_STATES.PLAYING].render(renderer);
    }
  }

  // --------------------------------------------------------------------------
  // 10. MAIN GAME ENGINE & requestAnimationFrame LOOP
  // --------------------------------------------------------------------------
  class Game {
    constructor(canvas, stage, shell) {
      this.canvas = canvas;
      this.stage = stage;
      this.shell = shell;

      this.settings = new SettingsManager();
      this.audio = new AudioSynth(this.settings);
      this.input = new InputManager(canvas, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
      this.physics = new PhysicsSystem();
      this.collision = new CollisionSystem();
      this.renderer = new Renderer(
        canvas,
        stage,
        shell,
        CONFIG.LOGICAL_WIDTH,
        CONFIG.LOGICAL_HEIGHT,
        this.settings
      );

      this.selectedLevelId = 0;
      this.menuElapsed = 0;
      this.backdrop = createCyclotronBackdrop();
      this.world = createWorld(LEVELS[0]);
      this.ui = new UIManager(this);
      this.states = new StateManager(this);

      this._rafId = null;
      this._lastTime = 0;
      this._running = false;
      this._loop = (timestamp) => this._tick(timestamp);
    }

    selectLevel(levelId) {
      if (LEVELS[levelId]) {
        this.selectedLevelId = levelId;
      }
    }

    launchSelectedLevel() {
      const level = LEVELS[this.selectedLevelId] || LEVELS[0];
      this.world = createWorld(level);
      this.ui.updateLevelBadges();
      this.states.transition(GAME_STATES.PLAYING);
    }

    returnToMenu(screenName = "main") {
      this.ui.activeMenuScreen = screenName;
      this.states.transition(GAME_STATES.MENU);
    }

    start() {
      if (this._running) return;
      this._running = true;
      this.states.transition(GAME_STATES.MENU);
      this._lastTime = performance.now();
      this._rafId = window.requestAnimationFrame(this._loop);
    }

    stop() {
      this._running = false;
      if (this._rafId !== null) {
        window.cancelAnimationFrame(this._rafId);
        this._rafId = null;
      }
      this.input.destroy();
      this.renderer.destroy();
    }

    _tick(timestamp) {
      if (!this._running) return;

      const rawDt = (timestamp - this._lastTime) / 1000;
      this._lastTime = timestamp;
      const dt = Math.min(Math.max(rawDt, 0), CONFIG.MAX_DT);

      this.states.update(dt);
      this.renderer.beginFrame();
      this.states.render(this.renderer);
      this.input.endFrame();

      this._rafId = window.requestAnimationFrame(this._loop);
    }
  }

  // --------------------------------------------------------------------------
  // BOOTSTRAP
  // --------------------------------------------------------------------------
  window.addEventListener("DOMContentLoaded", () => {
    const canvas = document.getElementById("game-canvas");
    const stage = document.getElementById("game-stage");
    const shell = document.getElementById("game-shell");
    if (!canvas || !stage || !shell) {
      throw new Error("Required #game-canvas, #game-stage, or #game-shell element not found.");
    }

    const game = new Game(canvas, stage, shell);
    game.start();
    window.IsotopeGame = game;
  });
})();
