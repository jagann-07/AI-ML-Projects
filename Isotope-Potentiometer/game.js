/**
 * ============================================================================
 * G1553 – ISOTOPE POTENTIOMETER
 * Phase 1–3 & 6: Core Engine, Menus, 2D Lab Scene & Sci-Fi Telemetry HUD
 * ============================================================================
 * Separated Modules:
 *   1. Config, Friction Modes & 6-Level Definitions
 *   2. SettingsManager    (Persistent calibration preferences)
 *   3. AudioSynth         (Optional Web Audio sci-fi feedback cues)
 *   4. InputManager       (Keyboard, Mouse, Touch -> logical coordinates)
 *   5. PhysicsSystem      (Kinematics, friction modes, motors, conduits, particles)
 *   6. CollisionSystem    (Static walls/platforms/motors & dynamic collisions)
 *   7. Renderer           (2D Lab scene, cyclotron rings, lighting, entities)
 *   8. UIManager          (Menus, 6-Level Select, Sci-Fi HUD & Notifications)
 *   9. StateManager       (MENU, PLAYING, PAUSED, VICTORY, GAME_OVER states)
 *  10. Game               (Main requestAnimationFrame loop & lifecycle)
 * ============================================================================
 */

(function () {
  "use strict";

  // --------------------------------------------------------------------------
  // 1. CONFIGURATION, FRICTION MODES & 6-LEVEL DEFINITIONS
  // --------------------------------------------------------------------------
  const CONFIG = Object.freeze({
    LOGICAL_WIDTH: 1280,
    LOGICAL_HEIGHT: 720,
    ARENA_PADDING: 54,
    MAX_DT: 0.05,
    STORAGE_KEY: "g1553_isotope_settings_v1",
    PROGRESS_STORAGE_KEY: "g1553_isotope_progress_v1",
    PLAYER: {
      RADIUS: 20,
      DASH_IMPULSE: 650,
      DASH_COOLDOWN: 0.72,
      MAX_INTEGRITY: 100,
      INVULN_DURATION: 0.75,
    },
    VOLTAGE_PER_ISOTOPE: 15,
    VOLTAGE_PER_MOTOR: 25,
    MOTOR_ACTIVATION_RANGE: 44,
    POTENTIOMETER: {
      BENCH: { x: 340, y: 604, w: 600, h: 54 },
      TRACK_X: 430,
      TRACK_W: 420,
      TRACK_Y: 632,
      R_TOTAL: 10.0,
      TOLERANCE: 0.085,
      WIPER_SPEED: 0.55,
    },
    COLORS: {
      BG_CORE: "#081426",
      BG_EDGE: "#040812",
      DECK_TILE: "rgba(30, 58, 95, 0.16)",
      GRID: "rgba(56, 189, 248, 0.075)",
      ARENA_WALL_BODY: "#0f172a",
      ARENA_WALL_TRIM: "rgba(56, 189, 248, 0.52)",
      CYCLOTRON_RING: "rgba(56, 189, 248, 0.28)",
      CYCLOTRON_DEE: "rgba(14, 165, 233, 0.13)",
      CYCLOTRON_COIL: "rgba(52, 211, 153, 0.34)",
      WALL_FILL: "#162235",
      WALL_TOP: "#22344f",
      WALL_STROKE: "#38bdf8",
      PLATFORM_FILL: "#122638",
      PLATFORM_DECK: "#1b3a52",
      PLATFORM_STROKE: "#34d399",
      MOTOR_HOUSING: "#172336",
      MOTOR_ROTOR_STANDBY: "#f59e0b",
      MOTOR_ROTOR_ACTIVE: "#34d399",
      MOTOR_GLOW_STANDBY: "rgba(251, 191, 36, 0.22)",
      MOTOR_GLOW_ACTIVE: "rgba(52, 211, 153, 0.3)",
      CONDUIT_BASE: "rgba(30, 58, 95, 0.7)",
      CONDUIT_PULSE: "#38bdf8",
      CONDUIT_ALT: "#34d399",
      PLAYER: "#38bdf8",
      PLAYER_GLOW: "rgba(56, 189, 248, 0.44)",
      ENERGY: "#34d399",
      HAZARD: "#fb7185",
    },
  });

  const FRICTION_MODES = Object.freeze([
    {
      id: "high",
      label: "HIGH-FRICTION",
      drag: 7.5,
      accel: 2650,
      maxSpeed: 500,
      hazardSpeedScale: 0.65,
      componentDrag: 6.8,
      colorClass: "hud-val-amber",
    },
    {
      id: "zero",
      label: "ZERO-FRICTION",
      drag: 0.0,
      accel: 1450,
      maxSpeed: 740,
      hazardSpeedScale: 1.2,
      componentDrag: 0.0,
      colorClass: "hud-val-cyan",
    },
  ]);

  const LEVELS = Object.freeze([
    {
      id: 0,
      code: "CHAMBER 01",
      name: "Calibration Chamber",
      difficulty: "BEGINNER",
      isTutorial: true,
      startVoltage: 100,
      targetVoltage: 100,
      halfLife: 0,
      description: "Hazard-free chamber. Learn wiper control and twin-motor voltage division.",
      nodeCount: 4,
      hazards: [],
      walls: [
        { x: 290, y: 200, w: 32, h: 320 },
        { x: 958, y: 200, w: 32, h: 320 },
      ],
      platforms: [
        { x: 540, y: 120, w: 200, h: 34, label: "PAD-N" },
        { x: 540, y: 526, w: 200, h: 32, label: "PAD-S" },
      ],
      motorStations: [
        { x: 165, y: 185, radius: 34, rpm: 1.5, requiredVoltage: 40, label: "M-01" },
        { x: 1115, y: 535, radius: 34, rpm: -1.5, requiredVoltage: 50, label: "M-02" },
      ],
    },
    {
      id: 1,
      code: "CHAMBER 02",
      name: "Dual Motor Station",
      difficulty: "CHALLENGE",
      startVoltage: 95,
      targetVoltage: 125,
      halfLife: 20,
      wiperTolerance: 0.035,
      maxAttempts: 3,
      timeLimit: 75,
      description: "Asymmetric twin motors (40V / 72V), precision wiper, 3 attempts & 75s timer.",
      nodeCount: 5,
      hazards: [
        { vx: 185, vy: 145 },
        { vx: -175, vy: 165 },
        { vx: 165, vy: -185 },
        { vx: -155, vy: -165 },
      ],
      walls: [
        { x: 280, y: 150, w: 30, h: 165 },
        { x: 280, y: 405, w: 30, h: 165 },
        { x: 970, y: 150, w: 30, h: 165 },
        { x: 970, y: 405, w: 30, h: 165 },
      ],
      platforms: [
        { x: 470, y: 135, w: 130, h: 32, label: "PAD-NW" },
        { x: 680, y: 515, w: 130, h: 32, label: "PAD-SE" },
      ],
      motorStations: [
        { x: 165, y: 535, radius: 34, rpm: 1.8, requiredVoltage: 40, label: "M-01" },
        { x: 1115, y: 185, radius: 34, rpm: -1.8, requiredVoltage: 72, label: "M-02" },
      ],
    },
    {
      id: 2,
      code: "CHAMBER 03",
      name: "Friction Laboratory",
      difficulty: "STRATEGIC",
      startVoltage: 95,
      targetVoltage: 145,
      halfLife: 19,
      startFrictionIndex: 1,
      description: "Switch HIGH/ZERO-FRICTION [F] to brake sliding bus couplers inside docks.",
      nodeCount: 5,
      hazards: [
        { vx: 205, vy: 170 },
        { vx: -195, vy: 185 },
        { vx: 190, vy: -195 },
        { vx: -180, vy: -185 },
      ],
      walls: [
        { x: 420, y: 145, w: 150, h: 26 },
        { x: 710, y: 145, w: 150, h: 26 },
        { x: 420, y: 525, w: 150, h: 26 },
        { x: 710, y: 525, w: 150, h: 26 },
      ],
      platforms: [
        { x: 185, y: 310, w: 76, h: 100, label: "DECK-W" },
        { x: 1019, y: 310, w: 76, h: 100, label: "DECK-E" },
      ],
      movingComponents: [
        {
          id: "bus-a",
          label: "BUS-A",
          x: 390,
          y: 235,
          minX: 360,
          maxX: 575,
          dockX: 468,
          dockTolerance: 28,
          vx: 140,
          baseSpeed: 140,
          radius: 18,
          motorIndex: 0,
        },
        {
          id: "bus-b",
          label: "BUS-B",
          x: 890,
          y: 465,
          minX: 705,
          maxX: 920,
          dockX: 812,
          dockTolerance: 28,
          vx: -140,
          baseSpeed: 140,
          radius: 18,
          motorIndex: 1,
        },
      ],
      motorStations: [
        { x: 155, y: 165, radius: 34, rpm: 2.0, requiredVoltage: 46, label: "M-01" },
        { x: 1125, y: 165, radius: 34, rpm: -2.0, requiredVoltage: 78, label: "M-02" },
      ],
    },
    {
      id: 3,
      code: "CHAMBER 04",
      name: "Decay Corridor",
      difficulty: "HAZARD",
      startVoltage: 100,
      targetVoltage: 170,
      halfLife: 16,
      hasDecayTrails: true,
      trailInterval: 0.22,
      trailLifetime: 3.4,
      corridorPenalty: true,
      description: "Moving particle hazards leave decaying radioactive trails across corridors.",
      nodeCount: 5,
      hazards: [
        { vx: 235, vy: 185 },
        { vx: -225, vy: 205 },
        { vx: 215, vy: -215 },
        { vx: -205, vy: -210 },
        { vx: 245, vy: -145 },
      ],
      walls: [
        { x: 305, y: 235, w: 30, h: 250 },
        { x: 945, y: 235, w: 30, h: 250 },
        { x: 545, y: 145, w: 190, h: 28 },
        { x: 545, y: 512, w: 190, h: 28 },
      ],
      platforms: [
        { x: 140, y: 315, w: 84, h: 90, label: "DECK-W" },
        { x: 1056, y: 315, w: 84, h: 90, label: "DECK-E" },
      ],
      motorStations: [
        { x: 185, y: 165, radius: 34, rpm: 2.2, requiredVoltage: 54, label: "M-01" },
        { x: 1095, y: 550, radius: 34, rpm: -2.2, requiredVoltage: 95, label: "M-02" },
      ],
    },
    {
      id: 4,
      code: "CHAMBER 05",
      name: "Cyclotron Containment",
      difficulty: "SEVERE",
      startVoltage: 105,
      targetVoltage: 205,
      halfLife: 16,
      wiperTolerance: 0.04,
      startFrictionIndex: 1,
      sequentialMode: true,
      hasDecayTrails: true,
      movingTrails: true,
      trailDriftScale: 0.16,
      trailInterval: 0.24,
      trailLifetime: 2.8,
      timeLimit: 120,
      maxAttempts: 4,
      arenaPaddingX: 24,
      arenaPaddingY: 48,
      description: "Cyclotron core: exit containment rings, engage RLY-1→2, dock BUS-A/B [F], balance M-01/M-02 & lock [C].",
      nodeCount: 7,
      hazards: [
        { vx: 230, vy: 190 },
        { vx: -225, vy: 205 },
        { vx: 215, vy: -215 },
        { vx: -210, vy: -205 },
      ],
      containmentRings: [
        {
          id: "ring-inner",
          label: "RING-I",
          cx: 640,
          cy: 360,
          radius: 116,
          thickness: 14,
          angle: 0.4,
          angularVel: 0.36,
          gapCount: 2,
          gapAngle: 1.25,
          color: "#38bdf8",
        },
        {
          id: "ring-outer",
          label: "RING-II",
          cx: 640,
          cy: 360,
          radius: 194,
          thickness: 14,
          angle: 1.9,
          angularVel: -0.25,
          gapCount: 2,
          gapAngle: 1.25,
          color: "#818cf8",
        },
      ],
      walls: [
        { x: 185, y: 180, w: 145, h: 24 },
        { x: 950, y: 180, w: 145, h: 24 },
        { x: 185, y: 472, w: 145, h: 24 },
        { x: 950, y: 472, w: 145, h: 24 },
      ],
      platforms: [
        { x: 356, y: 295, w: 42, h: 130, label: "PYLON-L" },
        { x: 882, y: 295, w: 42, h: 130, label: "PYLON-R" },
      ],
      relays: [
        { id: "rly-1", label: "RLY-1", x: 485, y: 360, radius: 22, order: 1 },
        { id: "rly-2", label: "RLY-2", x: 795, y: 360, radius: 22, order: 2 },
      ],
      movingComponents: [
        {
          id: "bus-a",
          label: "BUS-A",
          x: 220,
          y: 120,
          minX: 170,
          maxX: 390,
          dockX: 280,
          dockTolerance: 28,
          vx: 150,
          baseSpeed: 150,
          radius: 18,
          motorIndex: 0,
        },
        {
          id: "bus-b",
          label: "BUS-B",
          x: 1060,
          y: 545,
          minX: 890,
          maxX: 1110,
          dockX: 1000,
          dockTolerance: 28,
          vx: -150,
          baseSpeed: 150,
          radius: 18,
          motorIndex: 1,
        },
      ],
      gates: [
        { x: 632, y: 66, w: 16, h: 86, period: 4.6, duty: 0.36, phase: 0, moveX: 85, moveSpeed: 1.35, label: "FLUX-N" },
        { x: 416, y: 225, w: 16, h: 60, period: 4.2, duty: 0.36, phase: 1.4, moveY: 24, moveSpeed: 1.65, label: "GATE-L" },
        { x: 848, y: 435, w: 16, h: 60, period: 4.2, duty: 0.36, phase: 2.8, moveY: 24, moveSpeed: 1.65, label: "GATE-R" },
      ],
      motorStations: [
        { x: 106, y: 360, radius: 34, rpm: 2.6, requiredVoltage: 62, label: "M-01" },
        { x: 1174, y: 360, radius: 34, rpm: -2.6, requiredVoltage: 118, label: "M-02" },
      ],
    },
    {
      id: 5,
      code: "CHAMBER 06",
      name: "Isotope Core",
      difficulty: "EXTREME",
      isFinal: true,
      startVoltage: 130,
      targetVoltage: 230,
      halfLife: 14,
      wiperTolerance: 0.04,
      startFrictionIndex: 1,
      sequentialMode: true,
      hasDecayTrails: true,
      movingTrails: true,
      trailInterval: 0.16,
      trailLifetime: 3.0,
      corridorPenalty: true,
      maxAttempts: 5,
      timeLimit: 130,
      arenaPaddingX: 20,
      arenaPaddingY: 48,
      playerSpawn: { x: 415, y: 360 },
      description: "Final Isotope Core: breach shield, RLY 1→3, dock BUS [F], dodge fast trails & lock 3 calibration points [C].",
      nodeCount: 7,
      isotopeCore: { x: 640, y: 360, radius: 42 },
      containmentRings: [
        {
          id: "ring-core",
          label: "CORE-SHIELD",
          cx: 640,
          cy: 360,
          radius: 138,
          thickness: 14,
          angle: 0.3,
          angularVel: 0.36,
          gapCount: 3,
          gapAngle: 0.96,
          color: "#f43f5e",
        },
      ],
      calibrationPoints: [
        { id: "cal-1", label: "CAL-1", pos: 0.32, m1Req: 120, m2Req: 55 },
        { id: "cal-2", label: "CAL-2", pos: 0.72, m1Req: 50, m2Req: 145 },
        { id: "cal-3", label: "CAL-3", pos: 0.54, m1Req: 92, m2Req: 112 },
      ],
      hazards: [
        { vx: 280, vy: 220 },
        { vx: -275, vy: 230 },
        { vx: 270, vy: -240 },
        { vx: -265, vy: -235 },
        { vx: 295, vy: -175 },
        { vx: -285, vy: 170 },
      ],
      walls: [
        { x: 180, y: 215, w: 135, h: 24 },
        { x: 965, y: 215, w: 135, h: 24 },
        { x: 180, y: 476, w: 135, h: 24 },
        { x: 965, y: 476, w: 135, h: 24 },
      ],
      platforms: [
        { x: 255, y: 295, w: 42, h: 130, label: "PYLON-W" },
        { x: 983, y: 295, w: 42, h: 130, label: "PYLON-E" },
      ],
      relays: [
        { id: "rly-1", label: "RLY-1", x: 145, y: 545, radius: 22, order: 1 },
        { id: "rly-2", label: "RLY-2", x: 1135, y: 165, radius: 22, order: 2 },
        { id: "rly-3", label: "RLY-3", x: 640, y: 446, radius: 22, order: 3 },
      ],
      movingComponents: [
        {
          id: "bus-a",
          label: "BUS-A",
          x: 510,
          y: 120,
          minX: 430,
          maxX: 850,
          dockX: 640,
          dockTolerance: 24,
          vx: 185,
          baseSpeed: 185,
          radius: 18,
          motorIndex: 0,
        },
        {
          id: "bus-b",
          label: "BUS-B",
          x: 770,
          y: 552,
          minX: 430,
          maxX: 850,
          dockX: 640,
          dockTolerance: 24,
          vx: -185,
          baseSpeed: 185,
          radius: 18,
          motorIndex: 1,
        },
      ],
      gates: [
        { x: 632, y: 50, w: 16, h: 52, period: 3.4, duty: 0.4, phase: 0, moveX: 85, moveSpeed: 1.5, label: "FLUX-N" },
        { x: 382, y: 175, w: 16, h: 115, period: 3.8, duty: 0.38, phase: 1.0, label: "FLUX-W" },
        { x: 882, y: 425, w: 16, h: 115, period: 3.8, duty: 0.38, phase: 2.9, label: "FLUX-E" },
      ],
      motorStations: [
        { x: 102, y: 165, radius: 34, rpm: 3.0, requiredVoltage: 120, label: "M-01" },
        { x: 1178, y: 550, radius: 34, rpm: -3.0, requiredVoltage: 55, label: "M-02" },
      ],
    },
  ]);

  const GAME_STATES = Object.freeze({
    MENU: "MENU",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
    VICTORY: "VICTORY",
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

  class ProgressManager {
    constructor() {
      this.data = {
        highestUnlockedId: 0,
        completedIds: [],
      };
      this.load();
    }

    load() {
      try {
        const raw = window.localStorage.getItem(CONFIG.PROGRESS_STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        const maxId = LEVELS.length - 1;
        const completed = Array.isArray(parsed.completedIds)
          ? [...new Set(parsed.completedIds.filter((id) => Number.isInteger(id) && id >= 0 && id <= maxId))].sort((a, b) => a - b)
          : [];
        let highest = Number.isInteger(parsed.highestUnlockedId)
          ? Math.max(0, Math.min(maxId, parsed.highestUnlockedId))
          : 0;
        for (const id of completed) {
          highest = Math.max(highest, Math.min(maxId, id + 1));
        }
        this.data.completedIds = completed;
        this.data.highestUnlockedId = highest;
      } catch {
        // Fallback silently if storage is blocked
      }
    }

    save() {
      try {
        window.localStorage.setItem(CONFIG.PROGRESS_STORAGE_KEY, JSON.stringify(this.data));
      } catch {
        // Ignore storage quota / privacy mode errors
      }
    }

    isUnlocked(levelId) {
      return levelId >= 0 && levelId < LEVELS.length && levelId <= this.data.highestUnlockedId;
    }

    isCompleted(levelId) {
      return this.data.completedIds.includes(levelId);
    }

    recordCompletion(levelId) {
      const maxId = LEVELS.length - 1;
      if (!this.data.completedIds.includes(levelId)) {
        this.data.completedIds.push(levelId);
        this.data.completedIds.sort((a, b) => a - b);
      }
      const nextUnlock = Math.min(maxId, levelId + 1);
      const unlockedNew = nextUnlock > this.data.highestUnlockedId;
      this.data.highestUnlockedId = Math.max(this.data.highestUnlockedId, nextUnlock);
      this.save();
      return unlockedNew ? nextUnlock : null;
    }

    reset() {
      this.data = {
        highestUnlockedId: 0,
        completedIds: [],
      };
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
      this._ambience = null;
      this._ambienceDesired = false;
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

    _initAmbience(ctx) {
      if (this._ambience) return this._ambience;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 210;

      const gain = ctx.createGain();
      gain.gain.value = 0.0001;

      const oscSub = ctx.createOscillator();
      oscSub.type = "sine";
      oscSub.frequency.value = 58;

      const oscHarm = ctx.createOscillator();
      oscHarm.type = "triangle";
      oscHarm.frequency.value = 116.3;

      const harmGain = ctx.createGain();
      harmGain.gain.value = 0.35;

      oscSub.connect(filter);
      oscHarm.connect(harmGain);
      harmGain.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      oscSub.start();
      oscHarm.start();

      this._ambience = { filter, gain, oscSub, oscHarm };
      return this._ambience;
    }

    setAmbience(active) {
      this._ambienceDesired = Boolean(active);
      this.refreshAmbience();
    }

    refreshAmbience() {
      const enabled = this.settings.data.audioEnabled && this.settings.data.audioVolume > 0;
      if (!this._ambienceDesired || !enabled) {
        if (this._ambience && this.ctx) {
          this._ambience.gain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.12);
        }
        return;
      }
      const ctx = this._ensureContext();
      if (!ctx) return;
      const amb = this._initAmbience(ctx);
      const targetGain = (this.settings.data.audioVolume / 100) * 0.045;
      amb.gain.gain.setTargetAtTime(Math.max(0.0001, targetGain), ctx.currentTime, 0.18);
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

    playWiperStep(pos = 0.5) {
      const freq = 360 + Math.max(0, Math.min(1, pos)) * 340;
      this._playTone(freq, freq * 0.94, 0.028, "triangle", 0.048);
    }

    playPickup() {
      this._playTone(520, 980, 0.14, "sine", 0.18);
    }

    playMotorOnline() {
      this._playTone(220, 440, 0.24, "triangle", 0.13);
      this._playTone(440, 880, 0.24, "sine", 0.15);
    }

    playMotorOffline() {
      this._playTone(340, 140, 0.16, "triangle", 0.09);
    }

    playSuccess(isFinal = false) {
      const notes = isFinal
        ? [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51]
        : [523.25, 659.25, 783.99, 1046.5];
      if (isFinal) {
        this._playTone(130.81, 196.0, 0.72, "sine", 0.14);
      }
      notes.forEach((freq, idx) => {
        window.setTimeout(() => {
          this._playTone(freq, freq * 1.03, isFinal ? 0.3 : 0.22, "sine", 0.16);
        }, idx * 75);
      });
    }

    playLockFail() {
      this._playTone(230, 120, 0.22, "sawtooth", 0.15);
      window.setTimeout(() => this._playTone(150, 90, 0.2, "square", 0.12), 110);
    }

    playTimerTick() {
      this._playTone(920, 820, 0.045, "triangle", 0.08);
    }

    playPulse() {
      this._playTone(320, 140, 0.16, "sawtooth", 0.1);
    }

    playBump(speed = 200) {
      const norm = Math.max(0.2, Math.min(1, speed / 520));
      this._playTone(110 + norm * 75, 55, 0.075, "triangle", 0.045 + norm * 0.065);
    }

    playDecaySizzle() {
      this._playTone(920, 520, 0.055, "sawtooth", 0.04);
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
      const hasAccel = Boolean(body.ax || body.ay);
      if (hasAccel) {
        body.vx += (body.ax || 0) * dt;
        body.vy += (body.ay || 0) * dt;
      }

      if (body.drag && body.drag > 0) {
        const damping = Math.exp(-body.drag * dt);
        body.vx *= damping;
        body.vy *= damping;
        if (!hasAccel && Math.hypot(body.vx, body.vy) < 2.5) {
          body.vx = 0;
          body.vy = 0;
        }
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

    /**
     * Sub-steps high-speed motion against static obstacles to prevent tunneling through thin walls or rings.
     */
    integrateWithCollision(body, world, dt, maxSpeed, restitution, collision) {
      const estStep = Math.hypot(body.vx, body.vy) * dt;
      const maxSafeStep = Math.max(6, body.radius * 0.55);
      const subSteps = Math.max(1, Math.min(6, Math.ceil(estStep / maxSafeStep)));
      const subDt = dt / subSteps;
      const allImpacts = [];

      for (let s = 0; s < subSteps; s++) {
        this.integrateBody(body, subDt, maxSpeed);
        const stepImpacts = collision.resolveStaticEnvironment(body, world, restitution);
        if (stepImpacts.length > 0) {
          allImpacts.push(...stepImpacts);
        }
      }
      return allImpacts;
    }

    updateParticles(particles, dt, bounds = null) {
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const damping = Math.exp(-3.2 * dt);
        p.vx *= damping;
        p.vy *= damping;

        if (bounds) {
          const r = p.size || 2;
          if (p.x < bounds.x + r) {
            p.x = bounds.x + r;
            p.vx = Math.abs(p.vx) * 0.6;
          } else if (p.x > bounds.x + bounds.w - r) {
            p.x = bounds.x + bounds.w - r;
            p.vx = -Math.abs(p.vx) * 0.6;
          }
          if (p.y < bounds.y + r) {
            p.y = bounds.y + r;
            p.vy = Math.abs(p.vy) * 0.6;
          } else if (p.y > bounds.y + bounds.h - r) {
            p.y = bounds.y + bounds.h - r;
            p.vy = -Math.abs(p.vy) * 0.6;
          }
        }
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

    updateLaboratorySystems(world, dt, fxQuality) {
      for (const motor of world.motorStations) {
        const targetSpin = motor.active ? motor.rpm * 2.8 : motor.rpm * 0.35;
        motor.spinSpeed += (targetSpin - motor.spinSpeed) * Math.min(1, dt * 6);
        motor.angle += motor.spinSpeed * dt;
        motor.activationAnim = Math.max(0, Math.min(1, motor.activationAnim + (motor.active ? 2.5 : -2.5) * dt));
        if (motor.surgeTimer > 0) {
          motor.surgeTimer = Math.max(0, motor.surgeTimer - dt * 1.8);
        }

        motor.sparkTimer -= dt;
        if (motor.sparkTimer <= 0) {
          motor.sparkTimer = fxQuality === "high"
            ? (motor.active ? 0.18 + Math.random() * 0.25 : 0.45 + Math.random() * 0.5)
            : 0.9 + Math.random() * 0.6;
          const a = Math.random() * Math.PI * 2;
          const sx = motor.x + Math.cos(a) * (motor.radius * 0.85);
          const sy = motor.y + Math.sin(a) * (motor.radius * 0.85);
          world.particles.push({
            x: sx,
            y: sy,
            vx: Math.cos(a) * (motor.active ? 55 + Math.random() * 65 : 25 + Math.random() * 40),
            vy: Math.sin(a) * (motor.active ? 55 + Math.random() * 65 : 25 + Math.random() * 40),
            size: motor.active ? 2.6 : 1.9,
            color: motor.active ? CONFIG.COLORS.MOTOR_ROTOR_ACTIVE : CONFIG.COLORS.MOTOR_ROTOR_STANDBY,
            life: 0.24,
            maxLife: 0.24,
          });
        }
      }

      for (const conn of world.connections) {
        const motorBoost = conn.motor && conn.motor.active ? 2.1 : 1.0;
        conn.pulseOffset = (conn.pulseOffset + conn.speed * motorBoost * dt) % 1;
      }

      if (world.isotopeCore) {
        const core = world.isotopeCore;
        const lockRatio = core.totalLocks > 0 ? core.lockedCount / core.totalLocks : 0;
        core.spin += (1.1 + lockRatio * 2.2 + (core.stabilized ? 2.6 : 0)) * dt;
        core.sparkTimer -= dt;
        if (core.sparkTimer <= 0) {
          core.sparkTimer = fxQuality === "high" ? 0.14 : 0.4;
          const a = Math.random() * Math.PI * 2;
          const r = core.radius * (0.85 + Math.random() * 0.25);
          world.particles.push({
            x: core.x + Math.cos(a) * r,
            y: core.y + Math.sin(a) * r,
            vx: Math.cos(a + 1.1) * (40 + lockRatio * 65),
            vy: Math.sin(a + 1.1) * (40 + lockRatio * 65),
            size: core.stabilized ? 3.0 : 2.1,
            color: core.stabilized ? "#34d399" : lockRatio > 0 ? "#38bdf8" : "#fb7185",
            life: 0.35,
            maxLife: 0.35,
          });
        }
      }
    }

    /**
     * Updates sliding moving electrical components under current room friction.
     */
    updateMovingComponents(world, dt, frictionMode) {
      for (const comp of world.movingComponents) {
        if (frictionMode.id === "zero") {
          // In ZERO-FRICTION, couplers maintain momentum and glide continuously along rail
          if (Math.abs(comp.vx) < comp.baseSpeed * 0.85) {
            const dir = comp.vx >= 0 ? 1 : -1;
            comp.vx += dir * 240 * dt;
          }
        } else {
          // In HIGH-FRICTION, strong electromagnetic drag brakes moving components cleanly
          const damping = Math.exp(-frictionMode.componentDrag * dt);
          comp.vx *= damping;
          if (Math.abs(comp.vx) < 3) comp.vx = 0;
        }

        comp.x += comp.vx * dt;
        if (comp.x < comp.minX) {
          comp.x = comp.minX;
          comp.vx = Math.abs(comp.vx) || comp.baseSpeed;
        } else if (comp.x > comp.maxX) {
          comp.x = comp.maxX;
          comp.vx = -(Math.abs(comp.vx) || comp.baseSpeed);
        }

        const inDock = Math.abs(comp.x - comp.dockX) <= comp.dockTolerance;
        const braked = Math.abs(comp.vx) <= 28;
        comp.inDockZone = inDock;
        comp.docked = (!world.level.sequentialMode || world.sequenceStage >= 2) &&
          inDock &&
          (braked || frictionMode.id === "high");

        // Gentle magnetic centering inside dock once stopped so docked couplers seat cleanly
        if (comp.docked && Math.abs(comp.vx) < 4) {
          comp.x += (comp.dockX - comp.x) * Math.min(1, dt * 6);
        }
      }
    }

    /**
     * Updates oscillating electromagnetic barrier gates (warning strobe -> active barrier).
     */
    updateEnvironmentalGates(world) {
      for (const gate of world.gates) {
        if (gate.moveX) {
          gate.x = gate.baseX + Math.sin(world.elapsed * (gate.moveSpeed || 1.4) + gate.phase) * gate.moveX;
        }
        if (gate.moveY) {
          gate.y = gate.baseY + Math.sin(world.elapsed * (gate.moveSpeed || 1.4) + gate.phase) * gate.moveY;
        }
        const cyclePos = ((world.elapsed + gate.phase) % gate.period) / gate.period;
        const activeStart = 1 - gate.duty;
        const warnStart = Math.max(0, activeStart - 0.16);
        gate.active = cyclePos >= activeStart;
        gate.warning = !gate.active && cyclePos >= warnStart;
      }
    }

    /**
     * Rotates physical segmented cyclotron containment rings; high-friction mode dampens spin.
     */
    updateContainmentRings(world, dt, frictionMode) {
      if (!world.containmentRings || world.containmentRings.length === 0) return;
      const spinScale = frictionMode && frictionMode.id === "high" ? 0.45 : 1.0;
      for (const ring of world.containmentRings) {
        ring.angle = (ring.angle + ring.angularVel * spinScale * dt) % (Math.PI * 2);
      }
    }

    /**
     * Updates radioactive particle trail decay timers and removes expired trails.
     */
    updateDecayTrails(trails, dt, bounds = null) {
      for (let i = trails.length - 1; i >= 0; i--) {
        const t = trails[i];
        if (t.vx || t.vy) {
          t.x += (t.vx || 0) * dt;
          t.y += (t.vy || 0) * dt;
          const damp = Math.exp(-0.25 * dt);
          t.vx *= damp;
          t.vy *= damp;
          if (bounds) {
            if (t.x < bounds.x + t.radius) {
              t.x = bounds.x + t.radius;
              t.vx = Math.abs(t.vx);
            } else if (t.x > bounds.x + bounds.w - t.radius) {
              t.x = bounds.x + bounds.w - t.radius;
              t.vx = -Math.abs(t.vx);
            }
            if (t.y < bounds.y + t.radius) {
              t.y = bounds.y + t.radius;
              t.vy = Math.abs(t.vy);
            } else if (t.y > bounds.y + bounds.h - t.radius) {
              t.y = bounds.y + bounds.h - t.radius;
              t.vy = -Math.abs(t.vy);
            }
          }
        }
        t.age += dt;
        t.life -= dt;
        if (t.life <= 0) {
          trails.splice(i, 1);
        }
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
        return { nx: dx / dist, ny: dy / dist, overlap: circle.radius - dist, cx: closestX, cy: closestY };
      }

      const leftPen = circle.x - rect.x;
      const rightPen = rect.x + rect.w - circle.x;
      const topPen = circle.y - rect.y;
      const bottomPen = rect.y + rect.h - circle.y;
      const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);

      if (minPen === leftPen) return { nx: -1, ny: 0, overlap: circle.radius + leftPen, cx: rect.x, cy: circle.y };
      if (minPen === rightPen) return { nx: 1, ny: 0, overlap: circle.radius + rightPen, cx: rect.x + rect.w, cy: circle.y };
      if (minPen === topPen) return { nx: 0, ny: -1, overlap: circle.radius + topPen, cx: circle.x, cy: rect.y };
      return { nx: 0, ny: 1, overlap: circle.radius + bottomPen, cx: circle.x, cy: rect.y + rect.h };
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
      let impact = null;
      const minX = bounds.x + body.radius;
      const maxX = bounds.x + bounds.w - body.radius;
      const minY = bounds.y + body.radius;
      const maxY = bounds.y + bounds.h - body.radius;

      if (body.x < minX) {
        impact = { x: bounds.x, y: body.y, speed: Math.abs(body.vx) };
        body.x = minX;
        body.vx = Math.abs(body.vx) * restitution;
      } else if (body.x > maxX) {
        impact = { x: bounds.x + bounds.w, y: body.y, speed: Math.abs(body.vx) };
        body.x = maxX;
        body.vx = -Math.abs(body.vx) * restitution;
      }

      if (body.y < minY) {
        impact = { x: body.x, y: bounds.y, speed: Math.abs(body.vy) };
        body.y = minY;
        body.vy = Math.abs(body.vy) * restitution;
      } else if (body.y > maxY) {
        impact = { x: body.x, y: bounds.y + bounds.h, speed: Math.abs(body.vy) };
        body.y = maxY;
        body.vy = -Math.abs(body.vy) * restitution;
      }
      return impact;
    }

    resolveCircleVsStaticRect(circle, rect, restitution = 0.6) {
      const contact = this.circleVsRect(circle, rect);
      if (!contact) return null;

      circle.x += contact.nx * contact.overlap;
      circle.y += contact.ny * contact.overlap;

      const vn = circle.vx * contact.nx + circle.vy * contact.ny;
      if (vn < 0) {
        circle.vx -= (1 + restitution) * vn * contact.nx;
        circle.vy -= (1 + restitution) * vn * contact.ny;
        return { x: contact.cx, y: contact.cy, speed: Math.abs(vn) };
      }
      return { x: contact.cx, y: contact.cy, speed: 0 };
    }

    resolveCircleVsStaticCircle(circle, staticCircle, restitution = 0.75) {
      const contact = this.circleVsCircle(staticCircle, circle);
      if (!contact) return null;

      circle.x += contact.nx * contact.overlap;
      circle.y += contact.ny * contact.overlap;

      const vn = circle.vx * contact.nx + circle.vy * contact.ny;
      if (vn < 0) {
        circle.vx -= (1 + restitution) * vn * contact.nx;
        circle.vy -= (1 + restitution) * vn * contact.ny;
        return {
          x: staticCircle.x + contact.nx * staticCircle.radius,
          y: staticCircle.y + contact.ny * staticCircle.radius,
          speed: Math.abs(vn),
        };
      }
      return {
        x: staticCircle.x + contact.nx * staticCircle.radius,
        y: staticCircle.y + contact.ny * staticCircle.radius,
        speed: 0,
      };
    }

    resolveStaticEnvironment(body, world, restitution = 0.6) {
      const impacts = [];

      // Run 2 projection passes so corner contacts cleanly resolve without pushing through adjacent walls
      for (let pass = 0; pass < 2; pass++) {
        const boundImpact = this.resolveArenaBounds(body, world.bounds, restitution);
        if (pass === 0 && boundImpact) impacts.push(boundImpact);

        for (const wall of world.walls) {
          const hit = this.resolveCircleVsStaticRect(body, wall, restitution);
          if (pass === 0 && hit) impacts.push(hit);
        }

        for (const plat of world.platforms) {
          const hit = this.resolveCircleVsStaticRect(body, plat, restitution);
          if (pass === 0 && hit) impacts.push(hit);
        }

        for (const motor of world.motorStations) {
          const hit = this.resolveCircleVsStaticCircle(body, motor, Math.min(1.0, restitution + 0.15));
          if (pass === 0 && hit) impacts.push(hit);
        }

        if (world.isotopeCore) {
          const hit = this.resolveCircleVsStaticCircle(
            body,
            world.isotopeCore,
            Math.min(1.0, restitution + 0.2)
          );
          if (pass === 0 && hit) impacts.push(hit);
        }

        if (world.potentiometer && world.potentiometer.bench) {
          const hit = this.resolveCircleVsStaticRect(body, world.potentiometer.bench, restitution);
          if (pass === 0 && hit) impacts.push(hit);
        }

        if (world.gates) {
          for (const gate of world.gates) {
            if (!gate.active) continue;
            const hit = this.resolveCircleVsStaticRect(body, gate, restitution);
            if (pass === 0 && hit) {
              hit.isGate = true;
              impacts.push(hit);
            }
          }
        }

        if (world.containmentRings) {
          for (const ring of world.containmentRings) {
            const hit = this.resolveCircleVsRingArcs(body, ring, restitution);
            if (pass === 0 && hit) impacts.push(hit);
          }
        }
      }

      return impacts;
    }

    resolveCircleVsRingArcs(body, ring, restitution = 0.6) {
      const dx = body.x - ring.cx;
      const dy = body.y - ring.cy;
      const dist = Math.hypot(dx, dy);
      const halfThick = ring.thickness * 0.5;
      if (
        dist < 0.001 ||
        dist < ring.radius - halfThick - body.radius ||
        dist > ring.radius + halfThick + body.radius
      ) {
        return null;
      }

      const theta = Math.atan2(dy, dx);
      const halfGap = ring.gapAngle * 0.5;
      const sectorStep = (Math.PI * 2) / ring.gapCount;
      for (let g = 0; g < ring.gapCount; g++) {
        const gapCenter = ring.angle + sectorStep * g;
        const angDiff = Math.abs(Math.atan2(Math.sin(theta - gapCenter), Math.cos(theta - gapCenter)));
        if (angDiff < halfGap) {
          // Smooth circular end-cap collision at aperture edges
          for (const edgeAng of [gapCenter - halfGap, gapCenter + halfGap]) {
            const cap = {
              x: ring.cx + Math.cos(edgeAng) * ring.radius,
              y: ring.cy + Math.sin(edgeAng) * ring.radius,
              radius: halfThick,
            };
            const hitCap = this.resolveCircleVsStaticCircle(body, cap, restitution);
            if (hitCap) return hitCap;
          }
          return null;
        }
      }

      const ux = dx / dist;
      const uy = dy / dist;
      const sign = dist >= ring.radius ? 1 : -1;
      const nx = ux * sign;
      const ny = uy * sign;
      const targetDist = ring.radius + sign * (halfThick + body.radius);
      body.x = ring.cx + ux * targetDist;
      body.y = ring.cy + uy * targetDist;

      const vn = body.vx * nx + body.vy * ny;
      if (vn < 0) {
        body.vx -= (1 + restitution) * vn * nx;
        body.vy -= (1 + restitution) * vn * ny;
      }

      const contactDist = ring.radius + sign * halfThick;
      return {
        x: ring.cx + ux * contactDist,
        y: ring.cy + uy * contactDist,
        speed: Math.abs(vn),
      };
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
  // 7. RENDERER (2D Laboratory Scene, Cyclotron Rings, Lighting & Entities)
  // --------------------------------------------------------------------------
  function createCyclotronBackdrop() {
    const ions = [];
    for (let i = 0; i < 40; i++) {
      const ring = i % 3;
      ions.push({
        ringRadius: 126 + ring * 82 + (Math.random() - 0.5) * 12,
        angle: Math.random() * Math.PI * 2,
        angularVel: (0.44 + (2 - ring) * 0.26) * (ring % 2 === 0 ? 1 : -1),
        size: 1.8 + Math.random() * 2.2,
        color: ring === 1 ? "#34d399" : "#38bdf8",
      });
    }

    const motes = [];
    for (let i = 0; i < 48; i++) {
      motes.push({
        x: Math.random() * CONFIG.LOGICAL_WIDTH,
        y: Math.random() * CONFIG.LOGICAL_HEIGHT,
        vx: (Math.random() - 0.5) * 18,
        vy: -8 - Math.random() * 14,
        size: 1 + Math.random() * 1.8,
        alpha: 0.16 + Math.random() * 0.36,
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
      this.stage.style.fontSize = `${Math.max(9.5, displayW / 80)}px`;
      this.stage.classList.toggle("is-compact", displayW < 820);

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

    drawLaboratoryLighting(world, elapsed, intensity = 1) {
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

        ctx.fillStyle = CONFIG.COLORS.DECK_TILE;
        for (let x = CONFIG.ARENA_PADDING; x < this.logicalWidth - CONFIG.ARENA_PADDING; x += 96) {
          for (let y = CONFIG.ARENA_PADDING; y < this.logicalHeight - CONFIG.ARENA_PADDING; y += 96) {
            if (((x + y) / 96) % 2 === 0) {
              ctx.fillRect(x + 2, y + 2, 44, 44);
            }
          }
        }
      }

      const centerGlow = ctx.createRadialGradient(cx, cy, 20, cx, cy, 340);
      centerGlow.addColorStop(0, "rgba(56, 189, 248, 0.16)");
      centerGlow.addColorStop(0.5, "rgba(14, 165, 233, 0.06)");
      centerGlow.addColorStop(1, "rgba(4, 8, 18, 0)");
      ctx.fillStyle = centerGlow;
      ctx.fillRect(0, 0, this.logicalWidth, this.logicalHeight);

      if (highFx && world) {
        for (const motor of world.motorStations) {
          const pulse = 0.85 + Math.sin(elapsed * 4 + motor.x) * 0.15;
          const mGrad = ctx.createRadialGradient(
            motor.x,
            motor.y,
            4,
            motor.x,
            motor.y,
            motor.radius * 3.1 * pulse
          );
          mGrad.addColorStop(
            0,
            motor.active ? CONFIG.COLORS.MOTOR_GLOW_ACTIVE : CONFIG.COLORS.MOTOR_GLOW_STANDBY
          );
          mGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
          ctx.fillStyle = mGrad;
          ctx.beginPath();
          ctx.arc(motor.x, motor.y, motor.radius * 3.1 * pulse, 0, Math.PI * 2);
          ctx.fill();
        }

        for (const plat of world.platforms) {
          const px = plat.x + plat.w / 2;
          const py = plat.y + plat.h / 2;
          const pGrad = ctx.createRadialGradient(px, py, 8, px, py, Math.max(plat.w, plat.h) * 0.85);
          pGrad.addColorStop(0, "rgba(52, 211, 153, 0.12)");
          pGrad.addColorStop(1, "rgba(52, 211, 153, 0)");
          ctx.fillStyle = pGrad;
          ctx.beginPath();
          ctx.arc(px, py, Math.max(plat.w, plat.h) * 0.85, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }

    drawCyclotronRings(backdrop, elapsed, intensity = 1) {
      const ctx = this.ctx;
      const cx = this.logicalWidth / 2;
      const cy = this.logicalHeight / 2;
      const highFx = this.settings.data.fxQuality === "high";

      ctx.save();
      ctx.globalAlpha = intensity;

      const outerR = 304;
      ctx.strokeStyle = "rgba(56, 189, 248, 0.18)";
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
      ctx.stroke();

      for (let i = 0; i < 12; i++) {
        const a = (Math.PI * 2 * i) / 12 + elapsed * 0.03;
        ctx.save();
        ctx.translate(cx + Math.cos(a) * outerR, cy + Math.sin(a) * outerR);
        ctx.rotate(a);
        ctx.fillStyle = "#16263d";
        ctx.strokeStyle = "rgba(56, 189, 248, 0.48)";
        ctx.lineWidth = 1.5;
        ctx.fillRect(-9, -14, 18, 28);
        ctx.strokeRect(-9, -14, 18, 28);
        ctx.fillStyle = i % 2 === 0 ? "#38bdf8" : "#34d399";
        ctx.fillRect(-3, -4, 6, 8);
        ctx.restore();
      }

      if (this.settings.data.gridVisible) {
        ctx.strokeStyle = "rgba(125, 211, 252, 0.22)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let i = 0; i < 48; i++) {
          const a = (Math.PI * 2 * i) / 48 + elapsed * 0.04;
          const r1 = i % 4 === 0 ? outerR - 17 : outerR - 11;
          const r2 = outerR + 11;
          ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
          ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
        }
        ctx.stroke();
      }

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
        ctx.arc(0, 0, 240, -Math.PI * 0.43, Math.PI * 0.43);
        ctx.arc(0, 0, 114, Math.PI * 0.43, -Math.PI * 0.43, true);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      if (highFx && Math.sin(elapsed * 14) > 0.25) {
        ctx.strokeStyle = "rgba(125, 211, 252, 0.5)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-12, -160);
        ctx.lineTo(4, -140);
        ctx.lineTo(-6, -124);
        ctx.moveTo(10, 124);
        ctx.lineTo(-4, 144);
        ctx.lineTo(8, 162);
        ctx.stroke();
      }
      ctx.restore();

      ctx.lineWidth = 2.5;
      for (let ring = 0; ring < 3; ring++) {
        const r = 126 + ring * 82;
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

      const pulseR = 64 + Math.sin(elapsed * 2.4) * 7;
      ctx.strokeStyle = "rgba(52, 211, 153, 0.28)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, pulseR, 0, Math.PI * 2);
      ctx.stroke();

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

      ctx.restore();
    }

    drawElectricalConnections(connections, elapsed = 0) {
      const ctx = this.ctx;
      const highFx = this.settings.data.fxQuality === "high";
      ctx.save();

      for (let cIdx = 0; cIdx < connections.length; cIdx++) {
        const conn = connections[cIdx];
        const pts = conn.points;
        if (pts.length < 2) continue;

        const activeColor = conn.motor && conn.motor.active ? CONFIG.COLORS.CONDUIT_ALT : conn.color;
        const isMotorOnline = Boolean(conn.motor && conn.motor.active);

        if (isMotorOnline) {
          ctx.strokeStyle = "rgba(52, 211, 153, 0.22)";
          ctx.lineWidth = 9;
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y);
          for (let i = 1; i < pts.length; i++) {
            ctx.lineTo(pts[i].x, pts[i].y);
          }
          ctx.stroke();
        }

        ctx.strokeStyle = CONFIG.COLORS.CONDUIT_BASE;
        ctx.lineWidth = 5;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i].x, pts[i].y);
        }
        ctx.stroke();

        ctx.strokeStyle = activeColor;
        ctx.globalAlpha = isMotorOnline ? 0.82 : 0.4;
        ctx.lineWidth = isMotorOnline ? 2.4 : 1.8;
        ctx.stroke();
        ctx.globalAlpha = 1;

        ctx.fillStyle = "#0f172a";
        ctx.strokeStyle = activeColor;
        ctx.lineWidth = 1.5;
        for (let i = 0; i < pts.length; i++) {
          ctx.beginPath();
          ctx.arc(pts[i].x, pts[i].y, 3.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        const pos = this._samplePolyline(pts, conn.pulseOffset);
        ctx.fillStyle = "#f8fafc";
        ctx.shadowColor = activeColor;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        // Lightweight flickering electrical arc on energized conduits
        if (highFx && isMotorOnline && Math.sin(elapsed * 26 + cIdx * 3.1) > 0.62) {
          const jitterX = Math.sin(elapsed * 53 + cIdx) * 8;
          const jitterY = Math.cos(elapsed * 47 + cIdx) * 8;
          ctx.strokeStyle = "#a7f3d0";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(pos.x, pos.y);
          ctx.lineTo(pos.x + jitterX * 0.5, pos.y + jitterY * 0.5);
          ctx.lineTo(pos.x - jitterX, pos.y + jitterY);
          ctx.stroke();
        }
      }

      ctx.restore();
    }

    _samplePolyline(pts, t) {
      let total = 0;
      const segs = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const len = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
        segs.push(len);
        total += len;
      }
      if (total <= 0) return pts[0];

      let target = t * total;
      for (let i = 0; i < segs.length; i++) {
        if (target <= segs[i] || i === segs.length - 1) {
          const ratio = segs[i] > 0 ? target / segs[i] : 0;
          return {
            x: pts[i].x + (pts[i + 1].x - pts[i].x) * ratio,
            y: pts[i].y + (pts[i + 1].y - pts[i].y) * ratio,
          };
        }
        target -= segs[i];
      }
      return pts[pts.length - 1];
    }

    drawChamberPerimeter(bounds) {
      const ctx = this.ctx;
      ctx.save();

      ctx.strokeStyle = CONFIG.COLORS.ARENA_WALL_BODY;
      ctx.lineWidth = 14;
      ctx.strokeRect(bounds.x - 7, bounds.y - 7, bounds.w + 14, bounds.h + 14);

      ctx.strokeStyle = CONFIG.COLORS.ARENA_WALL_TRIM;
      ctx.lineWidth = 2;
      ctx.strokeRect(bounds.x, bounds.y, bounds.w, bounds.h);

      const bracket = 20;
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

    drawWalls(walls) {
      const ctx = this.ctx;
      ctx.save();
      for (const w of walls) {
        ctx.fillStyle = CONFIG.COLORS.WALL_FILL;
        ctx.strokeStyle = CONFIG.COLORS.WALL_STROKE;
        ctx.lineWidth = 2;
        ctx.beginPath();
        this._roundedRect(ctx, w.x, w.y, w.w, w.h, 5);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = CONFIG.COLORS.WALL_TOP;
        ctx.beginPath();
        this._roundedRect(ctx, w.x + 4, w.y + 4, Math.max(4, w.w - 8), Math.max(4, w.h - 8), 3);
        ctx.fill();

        ctx.fillStyle = "rgba(125, 211, 252, 0.55)";
        const pad = 7;
        const rivets = [
          [w.x + pad, w.y + pad],
          [w.x + w.w - pad, w.y + pad],
          [w.x + pad, w.y + w.h - pad],
          [w.x + w.w - pad, w.y + w.h - pad],
        ];
        for (const [rx, ry] of rivets) {
          ctx.beginPath();
          ctx.arc(rx, ry, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    drawPlatforms(platforms) {
      const ctx = this.ctx;
      ctx.save();
      for (const p of platforms) {
        ctx.fillStyle = CONFIG.COLORS.PLATFORM_FILL;
        ctx.strokeStyle = CONFIG.COLORS.PLATFORM_STROKE;
        ctx.lineWidth = 2;
        ctx.beginPath();
        this._roundedRect(ctx, p.x, p.y, p.w, p.h, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = CONFIG.COLORS.PLATFORM_DECK;
        ctx.fillRect(p.x + 5, p.y + 5, Math.max(4, p.w - 10), Math.max(4, p.h - 10));

        ctx.strokeStyle = "rgba(52, 211, 153, 0.2)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        if (p.w >= p.h) {
          for (let gx = p.x + 14; gx < p.x + p.w - 10; gx += 12) {
            ctx.moveTo(gx, p.y + 6);
            ctx.lineTo(gx, p.y + p.h - 6);
          }
        } else {
          for (let gy = p.y + 14; gy < p.y + p.h - 10; gy += 12) {
            ctx.moveTo(p.x + 6, gy);
            ctx.lineTo(p.x + p.w - 6, gy);
          }
        }
        ctx.stroke();

        if (p.label) {
          ctx.font = "700 10px ui-monospace, Consolas, monospace";
          ctx.fillStyle = "rgba(167, 243, 208, 0.85)";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(p.label, p.x + p.w / 2, p.y + p.h / 2);
        }
      }
      ctx.restore();
    }

    drawMotorStations(motorStations) {
      const ctx = this.ctx;
      ctx.save();

      for (const m of motorStations) {
        const accent = m.active ? CONFIG.COLORS.MOTOR_ROTOR_ACTIVE : CONFIG.COLORS.MOTOR_ROTOR_STANDBY;
        const chargeRatio = Math.min(1, Math.max(0, m.suppliedVoltage / Math.max(1, m.requiredVoltage)));
        const anim = m.activationAnim || 0;

        // Smooth activation aura driven by activationAnim (0 -> 1)
        if (anim > 0.01) {
          const haloGrad = ctx.createRadialGradient(m.x, m.y, m.radius * 0.4, m.x, m.y, m.radius + 22 * anim);
          haloGrad.addColorStop(0, `rgba(52, 211, 153, ${0.32 * anim})`);
          haloGrad.addColorStop(1, "rgba(52, 211, 153, 0)");
          ctx.fillStyle = haloGrad;
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.radius + 22 * anim, 0, Math.PI * 2);
          ctx.fill();
        }

        // Activation surge wave animation when motor transitions ONLINE
        if (m.surgeTimer > 0) {
          const expand = 1 - m.surgeTimer;
          ctx.strokeStyle = `rgba(52, 211, 153, ${m.surgeTimer * 0.85})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.radius + expand * 38, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Voltage threshold progress ring around housing
        ctx.strokeStyle = "rgba(148, 163, 184, 0.2)";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.radius + 7, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = accent;
        ctx.lineWidth = 3.5 + anim * 1.0;
        ctx.beginPath();
        ctx.arc(
          m.x,
          m.y,
          m.radius + 7,
          -Math.PI / 2,
          -Math.PI / 2 + Math.PI * 2 * chargeRatio
        );
        ctx.stroke();

        // Outer housing
        ctx.fillStyle = CONFIG.COLORS.MOTOR_HOUSING;
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Stator ring ticks
        ctx.strokeStyle = m.active ? `rgba(52, 211, 153, ${0.4 + 0.35 * anim})` : "rgba(251, 191, 36, 0.32)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.radius * 0.76, 0, Math.PI * 2);
        ctx.stroke();

        // Spinning rotor vanes (speed reflects distributed voltage activation)
        ctx.save();
        ctx.translate(m.x, m.y);
        ctx.rotate(m.angle);
        ctx.strokeStyle = m.active ? "#a7f3d0" : "#fde68a";
        ctx.lineWidth = 2.5 + anim * 1.4;
        for (let b = 0; b < 4; b++) {
          const a = (Math.PI / 2) * b;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * 6, Math.sin(a) * 6);
          ctx.lineTo(Math.cos(a) * (m.radius * (0.64 + anim * 0.08)), Math.sin(a) * (m.radius * (0.64 + anim * 0.08)));
          ctx.stroke();
        }
        ctx.restore();

        // Center hub
        ctx.fillStyle = accent;
        ctx.shadowColor = accent;
        ctx.shadowBlur = anim * 12;
        ctx.beginPath();
        ctx.arc(m.x, m.y, 7 + anim * 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        // Station ID & individual voltage requirement readout
        ctx.font = "700 10px ui-monospace, Consolas, monospace";
        ctx.fillStyle = m.active ? "#a7f3d0" : "#fef3c7";
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillText(
          `${m.label} ${m.suppliedVoltage.toFixed(0)}/${m.requiredVoltage}V ${m.active ? "ON" : "WAIT"}`,
          m.x,
          m.y + m.radius + 10
        );
      }

      ctx.restore();
    }

    /**
     * Draws the interactive Half-Life Potentiometer console, resistive track,
     * half-life alignment window, draggable wiper contact & voltage divider readout.
     */
    drawPotentiometer(pot, elapsed, tutorialGuideStep = 0) {
      const ctx = this.ctx;
      const b = pot.bench;
      const accent = pot.aligned ? "#34d399" : "#fb7185";
      const trackX = pot.trackX;
      const trackW = pot.trackW;
      const trackY = pot.trackY;

      ctx.save();

      // Console chassis
      ctx.fillStyle = "rgba(10, 19, 38, 0.94)";
      ctx.strokeStyle = pot.aligned ? "rgba(52, 211, 153, 0.65)" : "rgba(251, 113, 133, 0.65)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      this._roundedRect(ctx, b.x, b.y, b.w, b.h, 8);
      ctx.fill();
      ctx.stroke();

      // Console header label
      ctx.font = "700 10px ui-monospace, Consolas, monospace";
      ctx.fillStyle = "#94a3b8";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("HALF-LIFE POTENTIOMETER  //  [Q / E] OR DRAG WIPER", b.x + b.w / 2, b.y + 11);

      // Left readout: Resistance position (R1 / R2)
      ctx.textAlign = "left";
      ctx.fillStyle = "#7dd3fc";
      ctx.fillText(`R1:${pot.r1.toFixed(1)}k`, b.x + 12, trackY - 6);
      ctx.fillStyle = "#94a3b8";
      ctx.fillText(`R2:${pot.r2.toFixed(1)}k`, b.x + 12, trackY + 8);

      // Right readout: Voltage division output
      ctx.textAlign = "right";
      ctx.fillStyle = "#94a3b8";
      ctx.fillText(`Vin:${pot.vIn.toFixed(0)}V`, b.x + b.w - 12, trackY - 6);
      ctx.fillStyle = pot.aligned ? "#34d399" : "#fbbf24";
      ctx.fillText(`Vout:${pot.vOut.toFixed(1)}V`, b.x + b.w - 12, trackY + 8);

      // Resistive coil base track
      ctx.fillStyle = "#0f172a";
      ctx.strokeStyle = "rgba(56, 189, 248, 0.4)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      this._roundedRect(ctx, trackX, trackY - 5, trackW, 10, 5);
      ctx.fill();
      ctx.stroke();

      // Precision calibration tick marks
      ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i <= 10; i++) {
        const tx = trackX + (trackW * i) / 10;
        const h = i % 5 === 0 ? 7 : 4;
        ctx.moveTo(tx, trackY + 7);
        ctx.lineTo(tx, trackY + 7 + h);
      }
      ctx.stroke();

      // Target Half-Life Alignment Zone
      const zoneMin = Math.max(0, pot.targetPos - pot.tolerance);
      const zoneMax = Math.min(1, pot.targetPos + pot.tolerance);
      const zx = trackX + zoneMin * trackW;
      const zw = Math.max(12, (zoneMax - zoneMin) * trackW);
      const zonePulse = 0.25 + Math.sin(elapsed * 5) * 0.08;

      ctx.fillStyle = pot.aligned ? `rgba(52, 211, 153, ${zonePulse + 0.12})` : `rgba(251, 191, 36, ${zonePulse})`;
      ctx.strokeStyle = pot.aligned ? "#34d399" : "#fbbf24";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      this._roundedRect(ctx, zx, trackY - 8, zw, 16, 4);
      ctx.fill();
      ctx.stroke();

      // Exact half-life target needle
      const targetX = trackX + pot.targetPos * trackW;
      ctx.strokeStyle = "#fde68a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(targetX, trackY - 10);
      ctx.lineTo(targetX, trackY + 10);
      ctx.stroke();

      // Multi-point calibration waypoints (Level 6: Isotope Core)
      if (pot.calibrationPoints && pot.calibrationPoints.length > 0) {
        for (let i = 0; i < pot.calibrationPoints.length; i++) {
          const cp = pot.calibrationPoints[i];
          const cpx = trackX + cp.pos * trackW;
          const isCurrent = i === pot.calibrationIndex;
          const color = cp.completed ? "#34d399" : isCurrent ? "#fbbf24" : "#64748b";

          ctx.fillStyle = cp.completed ? "#064e3b" : "#0f172a";
          ctx.strokeStyle = color;
          ctx.lineWidth = isCurrent ? 2 : 1.5;
          ctx.beginPath();
          ctx.arc(cpx, trackY - 14, isCurrent ? 6.5 : 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.font = "800 8px ui-monospace, Consolas, monospace";
          ctx.fillStyle = cp.completed ? "#a7f3d0" : color;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(cp.completed ? "✓" : String(i + 1), cpx, trackY - 14);
        }
      }

      // Energized portion of track up to wiper
      const wiperX = trackX + pot.wiperPos * trackW;
      ctx.fillStyle = pot.aligned ? "rgba(52, 211, 153, 0.45)" : "rgba(56, 189, 248, 0.38)";
      ctx.beginPath();
      this._roundedRect(ctx, trackX, trackY - 3, Math.max(4, wiperX - trackX), 6, 3);
      ctx.fill();

      // Draggable Wiper Contact handle
      ctx.shadowColor = accent;
      ctx.shadowBlur = pot.isDragging || pot.isHovered ? 14 : 8;
      ctx.fillStyle = "#0f172a";
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      this._roundedRect(ctx, wiperX - 11, trackY - 13, 22, 26, 5);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Wiper contact grip ridges
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(wiperX - 3, trackY - 6);
      ctx.lineTo(wiperX - 3, trackY + 6);
      ctx.moveTo(wiperX + 3, trackY - 6);
      ctx.lineTo(wiperX + 3, trackY + 6);
      ctx.stroke();

      // Directional alignment cue when misaligned
      if (!pot.aligned) {
        const dir = pot.wiperPos < pot.targetPos ? "►" : "◄";
        ctx.font = "800 12px ui-monospace, Consolas, monospace";
        ctx.fillStyle = "#fb7185";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(dir, wiperX + (pot.wiperPos < pot.targetPos ? 20 : -20), trackY);
      }

      // Beginner guide callout pointing to wiper (Step 1) or target zone (Step 2) in Level 1
      const guideStep = tutorialGuideStep === true ? 1 : Number(tutorialGuideStep) || 0;
      if (guideStep === 1) {
        const bob = Math.sin(elapsed * 5) * 4;
        ctx.font = "700 11px ui-monospace, Consolas, monospace";
        ctx.fillStyle = "#7dd3fc";
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillText("▼ DRAG WIPER OR PRESS [E]", wiperX, b.y - 6 + bob);
      } else if (guideStep === 2 && !pot.aligned) {
        const bob = Math.sin(elapsed * 5) * 4;
        ctx.font = "700 11px ui-monospace, Consolas, monospace";
        ctx.fillStyle = "#fde68a";
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillText("▼ TARGET 50%–60% ZONE (BALANCE M-01 & M-02)", targetX, b.y - 6 + bob);
      }

      ctx.restore();
    }

    /**
     * Subtle ambient visual cue reflecting ZERO-FRICTION vs HIGH-FRICTION room state.
     */
    drawFrictionAtmosphere(world, elapsed) {
      const ctx = this.ctx;
      const mode = FRICTION_MODES[world.frictionIndex];
      const b = world.bounds;
      ctx.save();

      if (mode.id === "zero") {
        // Horizontal cyan slipstream lines indicating frictionless glide
        ctx.strokeStyle = "rgba(56, 189, 248, 0.14)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const y = b.y + 65 + i * 95;
          const x = b.x + ((elapsed * 220 + i * 190) % Math.max(100, b.w - 110));
          ctx.moveTo(x, y);
          ctx.lineTo(x + 90, y);
        }
        ctx.stroke();
      } else {
        // Warm amber perimeter dampening glow for HIGH-FRICTION
        ctx.strokeStyle = "rgba(251, 191, 36, 0.16)";
        ctx.lineWidth = 4;
        ctx.strokeRect(b.x + 5, b.y + 5, b.w - 10, b.h - 10);
      }

      ctx.restore();
    }

    /**
     * Draws moving electrical bus couplers, guide rails, and contact dock sockets.
     */
    drawMovingComponents(components, elapsed) {
      if (!components || components.length === 0) return;
      const ctx = this.ctx;
      ctx.save();

      for (const c of components) {
        // Guide rail track
        ctx.strokeStyle = "rgba(56, 189, 248, 0.35)";
        ctx.lineWidth = 6;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(c.minX - 10, c.y);
        ctx.lineTo(c.maxX + 10, c.y);
        ctx.stroke();

        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Contact Dock Socket zone
        const dockW = c.dockTolerance * 2;
        const dockColor = c.docked ? "#34d399" : c.inDockZone ? "#38bdf8" : "#f59e0b";
        ctx.fillStyle = c.docked
          ? "rgba(52, 211, 153, 0.24)"
          : c.inDockZone
            ? "rgba(56, 189, 248, 0.25)"
            : "rgba(245, 158, 11, 0.12)";
        ctx.strokeStyle = dockColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        this._roundedRect(ctx, c.dockX - c.dockTolerance, c.y - 20, dockW, 40, 6);
        ctx.fill();
        ctx.stroke();

        ctx.font = "700 9px ui-monospace, Consolas, monospace";
        ctx.fillStyle = dockColor;
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillText(
          c.docked ? "LOCKED" : c.inDockZone ? "BRAKE [F]!" : "DOCK",
          c.dockX,
          c.y - 23
        );

        // Sliding Electrical Bus Coupler body
        const bodyStroke = c.docked ? "#34d399" : "#38bdf8";
        ctx.fillStyle = "#16263d";
        ctx.strokeStyle = bodyStroke;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(c.x, c.y, c.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Animated copper contact pins
        const pulse = 0.6 + Math.sin(elapsed * 8) * 0.35;
        ctx.fillStyle = c.docked ? `rgba(52, 211, 153, ${pulse})` : `rgba(251, 191, 36, ${pulse})`;
        ctx.beginPath();
        ctx.arc(c.x, c.y, 7, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = "700 10px ui-monospace, Consolas, monospace";
        ctx.fillStyle = c.docked ? "#a7f3d0" : "#e0f2fe";
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillText(c.label, c.x, c.y + c.radius + 5);
      }

      ctx.restore();
    }

    /**
     * Draws radioactive particle trail nodes with live circular decay timers.
     */
    drawDecayTrails(trails, elapsed) {
      if (!trails || trails.length === 0) return;
      const ctx = this.ctx;
      ctx.save();

      for (const t of trails) {
        const lifeRatio = Math.max(0, t.life / t.maxLife);
        const armed = t.age >= t.activeDelay;
        const pulse = armed ? 0.88 + Math.sin(elapsed * 9 + t.x) * 0.12 : 0.45;
        const r = t.radius * (0.65 + 0.35 * lifeRatio);

        ctx.globalAlpha = lifeRatio * (armed ? 0.85 : 0.4);

        // Radioactive haze
        ctx.fillStyle = armed ? "rgba(163, 230, 53, 0.22)" : "rgba(251, 191, 36, 0.16)";
        ctx.beginPath();
        ctx.arc(t.x, t.y, r * 1.65 * pulse, 0, Math.PI * 2);
        ctx.fill();

        // Core puddle
        ctx.fillStyle = armed ? "rgba(251, 113, 133, 0.52)" : "rgba(251, 191, 36, 0.4)";
        ctx.beginPath();
        ctx.arc(t.x, t.y, r, 0, Math.PI * 2);
        ctx.fill();

        // Circular decay timer ring (shrinks to 0 as trail decays and disappears)
        ctx.strokeStyle = armed ? "#bef264" : "#fde68a";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(
          t.x,
          t.y,
          r + 2,
          -Math.PI / 2,
          -Math.PI / 2 + Math.PI * 2 * lifeRatio
        );
        ctx.stroke();
      }

      ctx.restore();
    }

    /**
     * Draws pulsing electromagnetic environmental barrier gates.
     */
    drawGates(gates, elapsed) {
      if (!gates || gates.length === 0) return;
      const ctx = this.ctx;
      ctx.save();

      for (const g of gates) {
        if (g.active) {
          const flicker = 0.72 + Math.sin(elapsed * 24 + g.x) * 0.22;
          ctx.fillStyle = `rgba(251, 113, 133, ${0.35 * flicker})`;
          ctx.strokeStyle = "#fb7185";
          ctx.lineWidth = 2;
          ctx.beginPath();
          this._roundedRect(ctx, g.x, g.y, g.w, g.h, 4);
          ctx.fill();
          ctx.stroke();

          ctx.strokeStyle = "#ffe4e6";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          if (g.h >= g.w) {
            ctx.moveTo(g.x + g.w / 2, g.y + 4);
            ctx.lineTo(g.x + g.w / 2, g.y + g.h - 4);
          } else {
            ctx.moveTo(g.x + 4, g.y + g.h / 2);
            ctx.lineTo(g.x + g.w - 4, g.y + g.h / 2);
          }
          ctx.stroke();
        } else if (g.warning) {
          ctx.save();
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = "rgba(251, 191, 36, 0.75)";
          ctx.lineWidth = 2;
          ctx.strokeRect(g.x + 2, g.y + 2, Math.max(4, g.w - 4), Math.max(4, g.h - 4));
          ctx.restore();
        } else {
          ctx.strokeStyle = "rgba(100, 116, 139, 0.28)";
          ctx.lineWidth = 1;
          ctx.strokeRect(g.x + 3, g.y + 3, Math.max(2, g.w - 6), Math.max(2, g.h - 6));
        }

        // Emitter end-caps
        ctx.fillStyle = g.active ? "#fb7185" : g.warning ? "#fbbf24" : "#475569";
        ctx.beginPath();
        ctx.arc(g.x + g.w / 2, g.y + 4, 4, 0, Math.PI * 2);
        ctx.arc(g.x + g.w / 2, g.y + g.h - 4, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    /**
     * Draws sequential interactive Relay Switches (RLY-1, RLY-2, RLY-3).
     */
    drawRelays(relays, nextOrder, elapsed) {
      if (!relays || relays.length === 0) return;
      const ctx = this.ctx;
      ctx.save();

      for (const r of relays) {
        const isNext = !r.activated && r.order === nextOrder;
        const stroke = r.activated ? "#34d399" : isNext ? "#38bdf8" : "#64748b";

        if (isNext) {
          const pulse = 1 + Math.sin(elapsed * 6) * 0.14;
          ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(r.x, r.y, r.radius * 1.45 * pulse, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = r.activated ? "rgba(16, 65, 58, 0.9)" : "#0f172a";
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Switch breaker lever indicator at top of relay housing
        const leverAng = r.activated ? 0 : -0.65;
        ctx.strokeStyle = r.activated ? "#34d399" : "#94a3b8";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(r.x - 8, r.y - r.radius + 1);
        ctx.lineTo(
          r.x - 8 + Math.cos(leverAng) * 16,
          r.y - r.radius + 1 + Math.sin(leverAng) * 16
        );
        ctx.stroke();

        ctx.font = "800 12px ui-monospace, Consolas, monospace";
        ctx.fillStyle = r.activated ? "#a7f3d0" : isNext ? "#7dd3fc" : "#94a3b8";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(r.activated ? "✓" : String(r.order), r.x, r.y);

        ctx.font = "700 9px ui-monospace, Consolas, monospace";
        ctx.textBaseline = "top";
        ctx.fillText(r.label, r.x, r.y + r.radius + 4);
      }

      ctx.restore();
    }

    drawPhysicalContainmentRings(rings, elapsed) {
      if (!rings || rings.length === 0) return;
      const ctx = this.ctx;
      ctx.save();

      for (const ring of rings) {
        const sectorStep = (Math.PI * 2) / ring.gapCount;
        const halfGap = ring.gapAngle * 0.5;
        const pulse = 0.72 + Math.sin(elapsed * 4.5 + ring.radius) * 0.28;

        // Subtle orbital track guide across the gaps
        ctx.strokeStyle = "rgba(56, 189, 248, 0.14)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 8]);
        ctx.beginPath();
        ctx.arc(ring.cx, ring.cy, ring.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        for (let g = 0; g < ring.gapCount; g++) {
          const arcStart = ring.angle + sectorStep * g + halfGap;
          const arcEnd = ring.angle + sectorStep * (g + 1) - halfGap;
          if (arcEnd <= arcStart) continue;

          // Energy aura along the solid barrier arc
          ctx.strokeStyle = `rgba(56, 189, 248, ${0.18 * pulse})`;
          ctx.lineWidth = ring.thickness + 8;
          ctx.lineCap = "butt";
          ctx.beginPath();
          ctx.arc(ring.cx, ring.cy, ring.radius, arcStart, arcEnd);
          ctx.stroke();

          // Armored metallic ring wall
          ctx.strokeStyle = "#1e293b";
          ctx.lineWidth = ring.thickness;
          ctx.beginPath();
          ctx.arc(ring.cx, ring.cy, ring.radius, arcStart, arcEnd);
          ctx.stroke();

          // Charged cyclotron core rail
          ctx.strokeStyle = ring.color || "#38bdf8";
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(ring.cx, ring.cy, ring.radius, arcStart, arcEnd);
          ctx.stroke();

          // Aperture beacons marking gap entry/exit edges
          for (const edgeAng of [arcStart, arcEnd]) {
            const ex = ring.cx + Math.cos(edgeAng) * ring.radius;
            const ey = ring.cy + Math.sin(edgeAng) * ring.radius;
            ctx.fillStyle = "#34d399";
            ctx.beginPath();
            ctx.arc(ex, ey, 4.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      ctx.restore();
    }

    drawIsotopeCore(core, world, elapsed) {
      if (!core) return;
      const ctx = this.ctx;
      const pulse = 0.78 + Math.sin(elapsed * 5.2) * 0.22;
      const ratio = core.totalLocks > 0 ? core.lockedCount / core.totalLocks : 0;
      const glowColor = core.stabilized
        ? `rgba(52, 211, 153, ${0.42 * pulse})`
        : ratio > 0
          ? `rgba(56, 189, 248, ${0.34 * pulse})`
          : `rgba(244, 63, 94, ${0.34 * pulse})`;
      const accent = core.stabilized ? "#34d399" : ratio > 0 ? "#38bdf8" : "#f43f5e";

      ctx.save();

      // Reactor aura
      const grad = ctx.createRadialGradient(core.x, core.y, 6, core.x, core.y, core.radius * 1.9);
      grad.addColorStop(0, glowColor);
      grad.addColorStop(1, "rgba(15, 23, 42, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(core.x, core.y, core.radius * 1.9, 0, Math.PI * 2);
      ctx.fill();

      // Armored containment pedestal
      ctx.fillStyle = "#0b1326";
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(core.x, core.y, core.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Rotating magnetic fins inside reactor housing
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 4; i++) {
        const a = core.spin + (Math.PI * i) / 2;
        ctx.beginPath();
        ctx.moveTo(core.x + Math.cos(a) * 14, core.y + Math.sin(a) * 14);
        ctx.lineTo(core.x + Math.cos(a) * (core.radius - 6), core.y + Math.sin(a) * (core.radius - 6));
        ctx.stroke();
      }

      // Calibration lock progress ring around perimeter
      if (core.totalLocks > 0) {
        const step = (Math.PI * 2) / core.totalLocks;
        for (let i = 0; i < core.totalLocks; i++) {
          const locked = core.stabilized || i < core.lockedCount;
          ctx.strokeStyle = locked ? "#34d399" : "rgba(148, 163, 184, 0.3)";
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(
            core.x,
            core.y,
            core.radius + 7,
            -Math.PI / 2 + step * i + 0.1,
            -Math.PI / 2 + step * (i + 1) - 0.1
          );
          ctx.stroke();
        }
      }

      // Glowing central plasma nucleus
      ctx.fillStyle = core.stabilized ? "#a7f3d0" : "#fecdd3";
      ctx.shadowColor = accent;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(core.x, core.y, 12 + pulse * 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Label readout
      ctx.font = "800 9px ui-monospace, Consolas, monospace";
      ctx.fillStyle = "#e2e8f0";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      const label = core.stabilized
        ? "CORE STABLE"
        : `CORE ${core.lockedCount}/${core.totalLocks}`;
      ctx.fillText(label, core.x, core.y + core.radius + 12);

      ctx.restore();
    }

    drawEnergyNodes(nodes, elapsed) {
      const ctx = this.ctx;
      ctx.save();
      for (const node of nodes) {
        const pulse = 1 + Math.sin(elapsed * 5 + node.phase) * 0.12;
        const r = node.radius * pulse;

        ctx.fillStyle = "rgba(52, 211, 153, 0.24)";
        ctx.beginPath();
        ctx.arc(node.x, node.y, r * 1.75, 0, Math.PI * 2);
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
        ctx.fillStyle = "rgba(251, 113, 133, 0.22)";
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius * 1.55, 0, Math.PI * 2);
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
      ctx.lineCap = "round";
      for (const p of particles) {
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.globalAlpha = alpha;
        const spdSq = p.vx * p.vx + p.vy * p.vy;
        if (spdSq > 9000) {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = Math.max(1, p.size * alpha * 0.85);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 0.026, p.y - p.vy * 0.026);
          ctx.stroke();
        }
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    /**
     * Draws screen flash feedback & multi-stage Level Completion Animation.
     */
    drawEffectsOverlay(world) {
      const ctx = this.ctx;

      // Short visual flash on calibration lock success/fail
      if (world.flashTimer > 0) {
        ctx.save();
        ctx.fillStyle = world.flashColor || "rgba(251, 113, 133, 0.2)";
        ctx.globalAlpha = Math.min(1, world.flashTimer * 2.4);
        ctx.fillRect(0, 0, this.logicalWidth, this.logicalHeight);
        ctx.restore();
      }

      if (!world.circuitCompleted) return;

      const duration = world.circuitCompleteDuration || 1.5;
      const p = Math.max(0, Math.min(1, 1 - world.circuitCompleteTimer / duration));
      const cx = this.logicalWidth / 2;
      const cy = this.logicalHeight / 2;
      const isFinal = Boolean(world.level.isFinal);

      ctx.save();

      // Concentric emerald & cyan shockwaves from central cyclotron
      const waveCount = isFinal ? 5 : 3;
      for (let w = 0; w < waveCount; w++) {
        const waveP = Math.max(0, p - w * (isFinal ? 0.11 : 0.14));
        if (waveP <= 0) continue;
        const r = 40 + waveP * (isFinal ? 660 : 560);
        ctx.strokeStyle =
          isFinal && w % 3 === 2
            ? `rgba(251, 191, 36, ${(1 - waveP) * 0.72})`
            : w % 2 === 0
              ? `rgba(52, 211, 153, ${(1 - waveP) * 0.82})`
              : `rgba(56, 189, 248, ${(1 - waveP) * 0.75})`;
        ctx.lineWidth = (isFinal ? 5 : 4) - w * 0.7;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Synchronized energy beams from both twin motors (and relays on finale) to cyclotron core
      for (const m of world.motorStations) {
        ctx.strokeStyle = `rgba(52, 211, 153, ${0.45 + Math.sin(p * Math.PI) * 0.5})`;
        ctx.lineWidth = (isFinal ? 4.5 : 3) + Math.sin(p * Math.PI) * 3.5;
        ctx.beginPath();
        ctx.moveTo(m.x, m.y);
        ctx.lineTo(cx, cy);
        ctx.stroke();
      }
      if (isFinal) {
        for (const r of world.relays) {
          ctx.strokeStyle = `rgba(56, 189, 248, ${0.38 + Math.sin(p * Math.PI * 2) * 0.35})`;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(r.x, r.y);
          ctx.lineTo(cx, cy);
          ctx.stroke();
        }
      }

      // Completion banner pulse
      const bannerAlpha = Math.sin(Math.min(1, p * 1.15) * Math.PI);
      ctx.globalAlpha = Math.max(isFinal ? 0.35 : 0.2, bannerAlpha);
      ctx.fillStyle = "rgba(6, 15, 32, 0.88)";
      ctx.strokeStyle = isFinal ? "#38bdf8" : "#34d399";
      ctx.lineWidth = isFinal ? 2.5 : 2;
      const bw = isFinal ? 560 : 500;
      const bh = isFinal ? 84 : 72;
      ctx.beginPath();
      this._roundedRect(ctx, cx - bw / 2, cy - bh / 2, bw, bh, 10);
      ctx.fill();
      ctx.stroke();

      ctx.font = `800 ${isFinal ? 24 : 22}px ui-monospace, Consolas, monospace`;
      ctx.fillStyle = "#a7f3d0";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(isFinal ? "ISOTOPE CORE STABILIZED" : "CIRCUIT SYNCHRONIZED", cx, cy - 12);

      ctx.font = "600 12px ui-monospace, Consolas, monospace";
      ctx.fillStyle = isFinal ? "#fde68a" : "#7dd3fc";
      ctx.fillText(
        isFinal
          ? `${world.level.code} // LABORATORY CONTAINMENT COMPLETE`
          : `${world.level.code} // CALIBRATION VERIFIED`,
        cx,
        cy + 16
      );

      ctx.restore();
    }
  }

  // --------------------------------------------------------------------------
  // 8. UI MANAGER (Menus, 6-Level Select, Sci-Fi HUD & Notifications)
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
        victory: document.getElementById("screen-victory"),
        gameover: document.getElementById("screen-gameover"),
      };

      // HUD DOM references
      this.hudOverlay = document.getElementById("hud-overlay");
      this.hudLevelBadge = document.getElementById("hud-level-badge");
      this.hudVoltageVal = document.getElementById("hud-voltage-val");
      this.hudVoltageFill = document.getElementById("hud-voltage-fill");
      this.hudIntegrityFill = document.getElementById("hud-integrity-fill");
      this.hudIntegrityVal = document.getElementById("hud-integrity-val");
      this.hudDecayChip = document.getElementById("hud-decay-chip");
      this.hudDecayDot = document.getElementById("hud-decay-dot");
      this.hudDecayVal = document.getElementById("hud-decay-val");
      this.hudDecayRate = document.getElementById("hud-decay-rate");
      this.hudTimerChip = document.getElementById("hud-timer-chip");
      this.hudTimerVal = document.getElementById("hud-timer-val");
      this.hudMotorsList = document.getElementById("hud-motors-list");
      this.hudFrictionVal = document.getElementById("hud-friction-val");
      this.hudObjectiveText = document.getElementById("hud-objective-text");
      this.hudPotPos = document.getElementById("hud-pot-pos");
      this.hudPotVout = document.getElementById("hud-pot-vout");
      this.hudPotAlign = document.getElementById("hud-pot-align");
      this.hudAttemptsGroup = document.getElementById("hud-attempts-group");
      this.hudAttemptsPips = document.getElementById("hud-attempts-pips");
      this.btnLockCalibration = document.getElementById("btn-lock-calibration");
      this.hudKeysHint = document.getElementById("hud-keys-hint");
      this.hudGuideBanner = document.getElementById("hud-guide-banner");
      this.hudGuideStep = document.getElementById("hud-guide-step");
      this.hudGuideText = document.getElementById("hud-guide-text");
      this.hudNotifications = document.getElementById("hud-notifications");

      // Menu DOM references
      this.playLevelMeta = document.getElementById("play-level-meta");
      this.levelGrid = document.getElementById("level-grid");
      this.levelsProgressBadge = document.getElementById("levels-progress-badge");
      this.selectedLevelSummary = document.getElementById("selected-level-summary");
      this.victorySummary = document.getElementById("victory-summary");
      this.victoryKicker = this.screens.victory.querySelector(".panel-kicker");
      this.victoryTitle = this.screens.victory.querySelector(".modal-title");
      this.btnNextLevel = document.getElementById("btn-next-level");
      this.pauseSubtitle = document.getElementById("pause-subtitle");
      this.gameoverSummary = document.getElementById("gameover-summary");

      this._motorPills = [];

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
          <span class="level-card-status">LOCKED</span>
        `;
        card.addEventListener("click", () => {
          if (!this.game.progress.isUnlocked(lvl.id)) {
            this.game.audio.playLockFail();
            const prevLvl = LEVELS[lvl.id - 1];
            this.selectedLevelSummary.textContent = prevLvl
              ? `Locked: Complete ${prevLvl.code} (${prevLvl.name}) to unlock`
              : "Chamber locked";
            return;
          }
          this.game.audio.playClick();
          this.game.selectLevel(lvl.id);
          this.updateLevelBadges();
        });
        this.levelGrid.appendChild(card);
      }
    }

    updateLevelBadges() {
      const progress = this.game.progress;
      const lvl = LEVELS[this.game.selectedLevelId] || LEVELS[0];
      const completedCount = progress.data.completedIds.length;
      const isCurCompleted = progress.isCompleted(lvl.id);

      this.hudLevelBadge.textContent = lvl.code;
      this.playLevelMeta.textContent = lvl.code;
      if (this.levelsProgressBadge) {
        this.levelsProgressBadge.textContent = `${completedCount} / ${LEVELS.length} COMPLETED`;
      }
      this.selectedLevelSummary.textContent =
        `Selected: ${lvl.code} — ${lvl.name} (${lvl.targetVoltage}V • ${isCurCompleted ? "COMPLETED" : "UNLOCKED"})`;

      const cards = this.levelGrid.querySelectorAll(".level-card");
      for (const card of cards) {
        const id = Number(card.dataset.levelId);
        const unlocked = progress.isUnlocked(id);
        const completed = progress.isCompleted(id);
        card.classList.toggle("is-selected", id === this.game.selectedLevelId);
        card.classList.toggle("is-locked", !unlocked);
        card.classList.toggle("is-unlocked", unlocked && !completed);
        card.classList.toggle("is-completed", completed);
        card.setAttribute("aria-disabled", unlocked ? "false" : "true");

        const statusEl = card.querySelector(".level-card-status");
        if (statusEl) {
          statusEl.className = `level-card-status ${
            completed ? "status-completed" : unlocked ? "status-unlocked" : "status-locked"
          }`;
          statusEl.textContent = completed
            ? "COMPLETED ✓"
            : unlocked
              ? "UNLOCKED"
              : "LOCKED";
        }
      }
    }

    initWorldHUD(world) {
      this.hudLevelBadge.textContent = world.level.code;
      this.hudMotorsList.innerHTML = "";
      this._motorPills = [];

      for (const m of world.motorStations) {
        const pill = document.createElement("span");
        pill.className = "motor-pill";
        pill.textContent = m.label.replace("-", "");
        pill.title = `${m.label}: STANDBY`;
        this.hudMotorsList.appendChild(pill);
        this._motorPills.push(pill);
      }

      // Timer & calibration attempts visibility
      const hasTimer = Boolean(world.level.timeLimit && world.level.timeLimit > 0);
      this.hudTimerChip.classList.toggle("is-hidden", !hasTimer);

      const hasAttempts = Boolean(world.level.maxAttempts && world.level.maxAttempts > 0);
      this.hudAttemptsGroup.classList.toggle("is-hidden", !hasAttempts);
      this.hudAttemptsPips.innerHTML = "";
      this._attemptPips = [];
      if (hasAttempts) {
        for (let i = 0; i < world.level.maxAttempts; i++) {
          const pip = document.createElement("span");
          pip.className = "attempt-pip";
          this.hudAttemptsPips.appendChild(pip);
          this._attemptPips.push(pip);
        }
        this.hudKeysHint.textContent = "WASD • Q/E:Wiper • C:Lock • F:Fric";
      } else {
        this.hudKeysHint.textContent = "WASD • Q/E:Wiper • Space:Pulse • F:Fric";
      }

      this.clearNotifications();
      this.updateHUD(world);
    }

    updateHUD(world) {
      // Voltage readings
      const targetV = world.level.targetVoltage;
      const pctV = Math.min(100, (world.displayVoltage / targetV) * 100);
      this.hudVoltageVal.textContent = `${world.displayVoltage.toFixed(0)}/${targetV}V`;
      this.hudVoltageFill.style.width = `${pctV.toFixed(1)}%`;

      // Core integrity
      const ratio = Math.max(0, world.player.integrity / CONFIG.PLAYER.MAX_INTEGRITY);
      this.hudIntegrityFill.style.width = `${(ratio * 100).toFixed(0)}%`;
      this.hudIntegrityFill.className = `hud-mini-fill ${ratio > 0.35 ? "fill-cyan" : "fill-crimson"}`;
      this.hudIntegrityVal.textContent = `${Math.round(world.player.integrity)}%`;

      // Particle decay indicator
      const decay = world.decayState;
      this.hudDecayVal.textContent = decay.level;
      this.hudDecayRate.textContent = `${decay.rate.toFixed(1)} mBq`;
      this.hudDecayChip.classList.toggle("is-warning", decay.level === "ELEVATED");
      this.hudDecayChip.classList.toggle("is-critical", decay.level === "CRITICAL");
      this.hudDecayDot.className = `status-dot ${
        decay.level === "CRITICAL"
          ? "dot-critical"
          : decay.level === "ELEVATED"
            ? "dot-elevated"
            : "dot-nominal"
      }`;

      // Motor activation status pills
      let onlineCount = 0;
      for (let i = 0; i < world.motorStations.length; i++) {
        const m = world.motorStations[i];
        if (m.active) onlineCount++;
        const pill = this._motorPills[i];
        if (pill) {
          pill.classList.toggle("is-online", m.active);
          pill.textContent = `${m.label.replace("-", "")} ${m.suppliedVoltage.toFixed(0)}/${m.requiredVoltage}V`;
          pill.title = `${m.label}: ${m.suppliedVoltage.toFixed(1)}V / ${m.requiredVoltage}V (${m.active ? "ONLINE" : "UNDER-VOLT"})`;
        }
      }

      // Friction mode indicator
      const fMode = FRICTION_MODES[world.frictionIndex];
      this.hudFrictionVal.textContent = fMode.label;
      this.hudFrictionVal.className = `hud-val ${fMode.colorClass}`;

      // Potentiometer resistance position, voltage divider output & alignment status
      const pot = world.potentiometer;
      const pctPos = Math.round(pot.wiperPos * 100);
      this.hudPotPos.textContent = `${pctPos}% (${pot.r1.toFixed(1)}kΩ)`;
      this.hudPotVout.textContent = `${pot.vOut.toFixed(1)} V`;
      this.hudPotAlign.classList.toggle("is-misaligned", !pot.aligned);
      if (pot.aligned) {
        this.hudPotAlign.textContent = "ALIGNED";
      } else {
        this.hudPotAlign.textContent = pot.wiperPos < pot.targetPos ? "ADJUST ►" : "ADJUST ◄";
      }

      // Live objective status & challenge timer / attempts
      const vDone = world.voltage >= targetV;
      const mTotal = world.motorStations.length;
      const mDone = onlineCount === mTotal;
      const cTotal = world.movingComponents.length;
      const cDocked = world.movingComponents.filter((c) => c.docked).length;
      const cDone = cTotal === 0 || cDocked === cTotal;
      const rTotal = world.relays.length;
      const rDoneCount = world.relays.filter((r) => r.activated).length;
      const rDone = rTotal === 0 || rDoneCount === rTotal;
      const readyToLock = rDone && cDone && vDone && mDone && pot.aligned;

      if (world.level.timeLimit > 0) {
        const secs = Math.max(0, Math.ceil(world.timeRemaining));
        const mins = Math.floor(secs / 60);
        const rem = secs % 60;
        this.hudTimerVal.textContent = `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
        this.hudTimerChip.classList.toggle("is-warning", secs <= 20 && secs > 10);
        this.hudTimerChip.classList.toggle("is-critical", secs <= 10);
        this.hudTimerVal.className = `hud-val ${secs <= 10 ? "hud-val-crimson" : secs <= 20 ? "hud-val-amber" : "hud-val-cyan"}`;
      }

      if (world.level.maxAttempts > 0) {
        for (let i = 0; i < this._attemptPips.length; i++) {
          this._attemptPips[i].classList.toggle("is-used", i >= world.attemptsRemaining);
        }
        this.btnLockCalibration.classList.toggle("is-ready", readyToLock);
      }

      const hasCalPoints = world.calibrationPoints && world.calibrationPoints.length > 0;
      const calLabel = hasCalPoints
        ? `CAL ${world.calibrationIndex + 1}/${world.calibrationPoints.length}`
        : "";

      if (readyToLock) {
        this.hudObjectiveText.textContent = hasCalPoints
          ? `${calLabel} READY — PRESS [C]`
          : world.level.maxAttempts > 0
            ? "READY — PRESS [C] TO LOCK"
            : "CALIBRATION COMPLETE";
      } else if (world.level.sequentialMode && !rDone) {
        this.hudObjectiveText.textContent = `SEQ 1: Engage RLY-${world.nextRelayOrder} (${rDoneCount}/${rTotal})`;
      } else if (!cDone) {
        this.hudObjectiveText.textContent = `Dock Bus Couplers [F] (${cDocked}/${cTotal}) • ${Math.floor(world.voltage)}/${targetV}V`;
      } else if (vDone && mDone) {
        this.hudObjectiveText.textContent = hasCalPoints
          ? `${calLabel}: Align Wiper`
          : "Align Potentiometer Wiper";
      } else if (vDone) {
        this.hudObjectiveText.textContent = hasCalPoints
          ? `${calLabel} — Motors (${onlineCount}/${mTotal})`
          : `Voltage Met — Motors (${onlineCount}/${mTotal})`;
      } else if (mDone) {
        this.hudObjectiveText.textContent = `Motors Online — ${Math.floor(world.voltage)}/${targetV}V`;
      } else {
        this.hudObjectiveText.textContent = hasCalPoints
          ? `${calLabel} • ${Math.floor(world.voltage)}/${targetV}V`
          : `${Math.floor(world.voltage)}/${targetV}V • Motors ${onlineCount}/${mTotal}`;
      }

      // Guided tutorial banner (Level 1) or Sequential Stage banner (Phase 11 Chambers 5–6)
      if (world.level.isTutorial) {
        this.hudGuideBanner.classList.remove("is-hidden");
        this.hudGuideBanner.classList.toggle("is-complete", world.tutorialStep === 3);
        if (world.tutorialStep === 1) {
          this.hudGuideStep.textContent = "GUIDE 1/3";
          this.hudGuideText.textContent =
            "Drag the potentiometer wiper below or press [E] / [Q] to adjust voltage division.";
        } else if (world.tutorialStep === 2) {
          const m1 = world.motorStations[0];
          const m2 = world.motorStations[1];
          this.hudGuideStep.textContent = "GUIDE 2/3";
          this.hudGuideText.textContent =
            `Align wiper into 50%–60% so M-01 (${m1.suppliedVoltage.toFixed(0)}/40V) & M-02 (${m2.suppliedVoltage.toFixed(0)}/50V) both power ON.`;
        } else {
          this.hudGuideStep.textContent = "GUIDE 3/3";
          this.hudGuideText.textContent =
            "Balanced voltage division achieved! Both motors energized — Circuit Complete!";
        }
      } else if (world.level.sequentialMode) {
        const totalStages = hasCalPoints ? 4 : 3;
        this.hudGuideBanner.classList.remove("is-hidden");
        this.hudGuideBanner.classList.toggle("is-complete", readyToLock || world.circuitCompleted);
        if (world.circuitCompleted && hasCalPoints) {
          this.hudGuideStep.textContent = "SEQ 4/4";
          this.hudGuideText.textContent =
            "All 3 Potentiometer Calibration Points Locked — Isotope Core Synchronized!";
        } else if (world.sequenceStage === 1) {
          this.hudGuideStep.textContent = `SEQ 1/${totalStages}`;
          this.hudGuideText.textContent =
            `Engage Relay RLY-${world.nextRelayOrder} in order (${rDoneCount}/${rTotal}) while dodging plasma gates.`;
        } else if (world.sequenceStage === 2) {
          this.hudGuideStep.textContent = `SEQ 2/${totalStages}`;
          this.hudGuideText.textContent =
            `Relays Online! Use [F] HIGH/ZERO-FRICTION to dock BUS-A & BUS-B (${cDocked}/${cTotal}).`;
        } else {
          if (hasCalPoints) {
            const activeCal = world.calibrationPoints[world.calibrationIndex];
            const calStage = world.calibrationIndex >= world.calibrationPoints.length - 1 ? 4 : 3;
            this.hudGuideStep.textContent = `SEQ ${calStage}/4 • ${calLabel}`;
            this.hudGuideText.textContent =
              `${activeCal.label}: Reach ${targetV}V, set wiper to ${Math.round(activeCal.pos * 100)}% to balance M-01/M-02, then press [C] to LOCK!`;
          } else {
            this.hudGuideStep.textContent = "SEQ 3/3";
            this.hudGuideText.textContent = world.level.maxAttempts > 0
              ? `Charge ${targetV}V, align wiper & power M-01/M-02, then press [C] to LOCK!`
              : `Charge ${targetV}V, align wiper & power both Twin Motors simultaneously!`;
          }
        }
      } else {
        this.hudGuideBanner.classList.add("is-hidden");
      }
    }

    pushNotification(message, type = "info") {
      while (this.hudNotifications.children.length >= 3) {
        this.hudNotifications.firstElementChild.remove();
      }

      const toast = document.createElement("div");
      toast.className = `hud-toast is-${type}`;
      toast.textContent = message;
      this.hudNotifications.appendChild(toast);

      window.setTimeout(() => {
        toast.classList.add("is-leaving");
        window.setTimeout(() => toast.remove(), 240);
      }, 2200);
    }

    clearNotifications() {
      this.hudNotifications.innerHTML = "";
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

      click("btn-play", () => this.game.launchSelectedLevel());
      click("btn-levels", () => this.showScreen("levels"));
      click("btn-instructions", () => this.showScreen("instructions"));
      click("btn-settings", () => {
        this.settingsReturnScreen = "main";
        this.showScreen("settings");
      });

      click("btn-instructions-play", () => this.game.launchSelectedLevel());
      click("btn-levels-play", () => this.game.launchSelectedLevel());
      click("btn-reset-progress", () => this.game.resetProgress());

      document.querySelectorAll("[data-nav]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.game.audio.playClick();
          this.showScreen(btn.dataset.nav);
        });
      });

      click("btn-settings-back", () => this.showScreen(this.settingsReturnScreen));
      click("btn-settings-apply", () => this.showScreen(this.settingsReturnScreen));

      // HUD Pause & Friction Mode buttons
      click("btn-pause", () => {
        if (this.game.states.currentName === GAME_STATES.PLAYING) {
          this.game.states.transition(GAME_STATES.PAUSED);
        }
      });

      click("btn-friction-mode", () => {
        if (this.game.states.currentName === GAME_STATES.PLAYING) {
          this.game.cycleFrictionMode();
          this.game.canvas.focus({ preventScroll: true });
        }
      });

      click("btn-lock-calibration", () => {
        if (this.game.states.currentName === GAME_STATES.PLAYING) {
          this.game.attemptCalibrationLock();
          this.game.canvas.focus({ preventScroll: true });
        }
      });

      // Pause overlay buttons
      click("btn-resume", () => this.game.states.transition(GAME_STATES.PLAYING));
      click("btn-restart-pause", () => this.game.launchSelectedLevel());
      click("btn-settings-pause", () => {
        this.settingsReturnScreen = "pause";
        this.showScreen("settings");
      });
      click("btn-menu-pause", () => this.game.returnToMenu("main"));

      // Victory overlay buttons
      click("btn-next-level", () => this.game.launchNextLevel());
      click("btn-replay-victory", () => this.game.launchSelectedLevel());
      click("btn-levels-victory", () => this.game.returnToMenu("levels"));
      click("btn-menu-victory", () => this.game.returnToMenu("main"));

      // Game Over overlay buttons
      click("btn-retry", () => this.game.launchSelectedLevel());
      click("btn-levels-gameover", () => this.game.returnToMenu("levels"));
      click("btn-menu-gameover", () => this.game.returnToMenu("main"));

      const audioToggle = document.getElementById("set-audio-enabled");
      const audioVol = document.getElementById("set-audio-volume");
      const audioVolVal = document.getElementById("set-audio-volume-val");
      const fxSelect = document.getElementById("set-fx-quality");
      const gridToggle = document.getElementById("set-grid-visible");

      audioToggle.addEventListener("change", () => {
        this.game.settings.data.audioEnabled = audioToggle.checked;
        this.game.settings.save();
        this.game.audio.refreshAmbience();
        this.game.audio.playClick();
      });

      audioVol.addEventListener("input", () => {
        const val = Number(audioVol.value);
        this.game.settings.data.audioVolume = val;
        audioVolVal.textContent = `${val}%`;
        this.game.settings.save();
        this.game.audio.refreshAmbience();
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
      this.hudOverlay.classList.toggle("is-hidden", !visible);
      this.hudOverlay.setAttribute("aria-hidden", visible ? "false" : "true");
    }

    setVictorySummary(world) {
      const mSummary = world.motorStations
        .map((m) => `${m.label}: ${m.suppliedVoltage.toFixed(0)}/${m.requiredVoltage}V`)
        .join(" • ");
      if (this.victoryKicker && this.victoryTitle) {
        if (world.level.isFinal) {
          this.victoryKicker.textContent = "ALL 6 CHAMBERS SYNCHRONIZED";
          this.victoryTitle.textContent = "ISOTOPE CORE STABILIZED";
        } else {
          this.victoryKicker.textContent = "TWIN MOTOR CIRCUIT ENERGIZED";
          this.victoryTitle.textContent = "CIRCUIT COMPLETE";
        }
      }
      if (world.level.isFinal) {
        const calDone = world.calibrationPoints ? world.calibrationPoints.length : 0;
        this.victorySummary.textContent =
          `CHAMBER 06 (Isotope Core) — ${calDone}/${calDone} Calibrations • ${mSummary} • Integrity ${Math.round(world.player.integrity)}%`;
      } else {
        this.victorySummary.textContent =
          `${world.level.code} (${world.level.name}) — ${mSummary} • Integrity ${Math.round(world.player.integrity)}%`;
      }
      const hasNext = world.level.id + 1 < LEVELS.length;
      this.btnNextLevel.style.display = hasNext ? "" : "none";
    }

    setGameOverScore(world) {
      const reason = world.failureReason || "Core Destabilized";
      this.gameoverSummary.textContent =
        `${world.level.code} (${world.level.name}) — ${reason} • Peak Voltage: ${world.voltage.toFixed(1)} V`;
    }
  }

  // --------------------------------------------------------------------------
  // 9. GAME WORLD & STATE MANAGEMENT
  // --------------------------------------------------------------------------
  function buildElectricalConnections(bounds, platforms, motorStations, potBench) {
    const cx = CONFIG.LOGICAL_WIDTH / 2;
    const cy = CONFIG.LOGICAL_HEIGHT / 2;
    const connections = [];

    // Connect Potentiometer divider outputs directly to both independent motors,
    // and route each motor into the central Cyclotron containment ring.
    motorStations.forEach((m, idx) => {
      const potTermX = idx === 0 ? potBench.x + 18 : potBench.x + potBench.w - 18;
      const potTermY = potBench.y + potBench.h / 2;
      const elbowX = idx === 0 ? Math.min(m.x, potTermX - 36) : Math.max(m.x, potTermX + 36);

      connections.push({
        motor: m,
        points: [
          { x: potTermX, y: potTermY },
          { x: elbowX, y: potTermY },
          { x: elbowX, y: m.y },
          { x: m.x, y: m.y },
        ],
        color: idx === 0 ? CONFIG.COLORS.CONDUIT_PULSE : CONFIG.COLORS.CONDUIT_ALT,
        pulseOffset: (idx * 0.33) % 1,
        speed: 0.42 + idx * 0.06,
      });

      const midX = m.x < cx ? cx - 295 : cx + 295;
      const ringAngle = Math.atan2(m.y - cy, m.x - cx);
      const ringX = cx + Math.cos(ringAngle) * 304;
      const ringY = cy + Math.sin(ringAngle) * 304;

      connections.push({
        motor: m,
        points: [
          { x: m.x, y: m.y },
          { x: midX, y: m.y },
          { x: ringX, y: ringY },
        ],
        color: idx % 2 === 0 ? CONFIG.COLORS.CONDUIT_PULSE : CONFIG.COLORS.CONDUIT_ALT,
        pulseOffset: (idx * 0.27) % 1,
        speed: 0.45 + idx * 0.08,
      });
    });

    platforms.forEach((p, idx) => {
      const px = p.x + p.w / 2;
      const py = p.y + p.h / 2;
      const wallY = py < cy ? bounds.y : bounds.y + bounds.h;
      connections.push({
        motor: null,
        points: [
          { x: px, y: wallY },
          { x: px, y: py },
        ],
        color: CONFIG.COLORS.CONDUIT_ALT,
        pulseOffset: (idx * 0.4) % 1,
        speed: 0.55,
      });
    });

    return connections;
  }

  function createWorld(levelConfig) {
    const padX =
      typeof levelConfig.arenaPaddingX === "number"
        ? levelConfig.arenaPaddingX
        : CONFIG.ARENA_PADDING;
    const padY =
      typeof levelConfig.arenaPaddingY === "number"
        ? levelConfig.arenaPaddingY
        : CONFIG.ARENA_PADDING;
    const bounds = {
      x: padX,
      y: padY,
      w: CONFIG.LOGICAL_WIDTH - padX * 2,
      h: CONFIG.LOGICAL_HEIGHT - padY * 2,
    };

    const walls = levelConfig.walls.map((w) => ({ ...w }));
    const platforms = levelConfig.platforms.map((p) => ({ ...p }));
    const potCfg = CONFIG.POTENTIOMETER;
    const isTut = Boolean(levelConfig.isTutorial);
    const startWiper = isTut ? 0.25 : 0.5;
    const calibrationPoints = (levelConfig.calibrationPoints || []).map((cp, idx) => ({
      ...cp,
      index: idx,
      completed: false,
    }));
    const startTarget = calibrationPoints.length > 0
      ? calibrationPoints[0].pos
      : (isTut ? 0.55 : 0.65);
    const potentiometer = {
      bench: { ...potCfg.BENCH },
      trackX: potCfg.TRACK_X,
      trackW: potCfg.TRACK_W,
      trackY: potCfg.TRACK_Y,
      rTotal: potCfg.R_TOTAL,
      tolerance: levelConfig.wiperTolerance || (isTut ? 0.05 : potCfg.TOLERANCE),
      initialWiperPos: startWiper,
      wiperPos: startWiper,
      lastAudioPos: startWiper,
      targetPos: startTarget,
      calibrationPoints,
      calibrationIndex: 0,
      halfLifeClock: levelConfig.halfLife > 0 ? levelConfig.halfLife * 0.62 : 0,
      r1: potCfg.R_TOTAL * startWiper,
      r2: potCfg.R_TOTAL * (1 - startWiper),
      vIn: levelConfig.startVoltage,
      vOut: levelConfig.startVoltage * startWiper,
      vTarget: levelConfig.startVoltage * startTarget,
      aligned: false,
      isDragging: false,
      isHovered: false,
      dragAnchorPointerX: 0,
      dragAnchorWiper: startWiper,
      dragFinePrev: false,
      sparkTimer: 0,
    };

    const motorStations = levelConfig.motorStations.map((m, idx) => {
      const comp = (levelConfig.movingComponents || []).find((c) => c.motorIndex === idx);
      const coupling = comp ? 0.45 : 1.0;
      const initialV = (idx === 0
        ? levelConfig.startVoltage * (1 - startWiper)
        : levelConfig.startVoltage * startWiper) * coupling;
      return {
        ...m,
        angle: Math.random() * Math.PI * 2,
        spinSpeed: m.rpm * 0.35,
        sparkTimer: 0.2 + Math.random() * 0.4,
        notifyCooldown: 0,
        suppliedVoltage: initialV,
        active: initialV >= m.requiredVoltage,
        activationAnim: initialV >= m.requiredVoltage ? 1 : 0,
        surgeTimer: 0,
      };
    });

    const connections = buildElectricalConnections(
      bounds,
      platforms,
      motorStations,
      potentiometer.bench
    );
    const startFrictionIdx = typeof levelConfig.startFrictionIndex === "number"
      ? levelConfig.startFrictionIndex
      : 0;
    const defaultFriction = FRICTION_MODES[startFrictionIdx] || FRICTION_MODES[0];
    const movingComponents = (levelConfig.movingComponents || []).map((c) => ({
      ...c,
      inDockZone: false,
      docked: false,
    }));
    const relays = (levelConfig.relays || []).map((r) => ({
      ...r,
      activated: false,
    }));
    const gates = (levelConfig.gates || []).map((g) => ({
      ...g,
      baseX: g.x,
      baseY: g.y,
      active: false,
      warning: false,
    }));
    const containmentRings = (levelConfig.containmentRings || []).map((r) => ({ ...r }));
    const isotopeCore = levelConfig.isotopeCore
      ? {
          ...levelConfig.isotopeCore,
          spin: 0,
          sparkTimer: 0.1,
          lockedCount: 0,
          totalLocks: calibrationPoints.length || 1,
          stabilized: false,
        }
      : null;

    const world = {
      level: levelConfig,
      bounds,
      walls,
      platforms,
      motorStations,
      movingComponents,
      relays,
      gates,
      containmentRings,
      isotopeCore,
      calibrationPoints,
      calibrationIndex: 0,
      nextRelayOrder: 1,
      sequenceStage: levelConfig.sequentialMode ? 1 : 3,
      relayWarnCooldown: 0,
      bumpSoundCooldown: 0,
      decaySoundCooldown: 0,
      decayTrails: [],
      potentiometer,
      connections,
      elapsed: 0,
      score: 0,
      voltage: levelConfig.startVoltage,
      displayVoltage: levelConfig.startVoltage,
      frictionIndex: startFrictionIdx,
      tutorialStep: isTut ? 1 : 0,
      timeRemaining: levelConfig.timeLimit || 0,
      lastTickSecond: Math.ceil(levelConfig.timeLimit || 0),
      attemptsRemaining: levelConfig.maxAttempts || 0,
      misalignTimer: 0,
      misalignWarned: false,
      failureReason: "",
      flashTimer: 0,
      flashColor: "",
      circuitCompleteDuration: 1.5,
      circuitCompleteTimer: 0,
      circuitCompleted: false,
      decayState: {
        level: "NOMINAL",
        rate: levelConfig.hazards.length * 4.2,
        warnCooldown: 0,
      },
      particles: [],
      player: {
        x: levelConfig.playerSpawn ? levelConfig.playerSpawn.x : CONFIG.LOGICAL_WIDTH / 2,
        y: levelConfig.playerSpawn ? levelConfig.playerSpawn.y : CONFIG.LOGICAL_HEIGHT / 2,
        vx: 0,
        vy: 0,
        ax: 0,
        ay: 0,
        drag: defaultFriction.drag,
        radius: CONFIG.PLAYER.RADIUS,
        integrity: CONFIG.PLAYER.MAX_INTEGRITY,
        dashCooldown: 0,
        invulnTimer: 0,
        radiationSlowTimer: 0,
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
      h.baseSpeed = Math.hypot(hv.vx, hv.vy);
      h.trailTimer = 0.12 + Math.random() * 0.2;
      world.hazards.push(h);
    }

    return world;
  }

  function isPointClearOfStatics(world, x, y, radius) {
    const margin = 10;
    const overlapsRect = (rect) =>
      x + radius > rect.x - margin &&
      x - radius < rect.x + rect.w + margin &&
      y + radius > rect.y - margin &&
      y - radius < rect.y + rect.h + margin;

    if (world.walls.some(overlapsRect)) return false;
    if (world.platforms.some(overlapsRect)) return false;
    if (world.potentiometer && overlapsRect(world.potentiometer.bench)) return false;
    if (
      world.gates &&
      world.gates.some((g) => {
        const padX = g.moveX || 0;
        const padY = g.moveY || 0;
        return (
          x + radius > g.baseX - padX - margin &&
          x - radius < g.baseX + g.w + padX + margin &&
          y + radius > g.baseY - padY - margin &&
          y - radius < g.baseY + g.h + padY + margin
        );
      })
    ) {
      return false;
    }
    if (
      world.motorStations.some(
        (m) => Math.hypot(x - m.x, y - m.y) < radius + m.radius + margin
      )
    ) {
      return false;
    }
    if (
      world.movingComponents &&
      world.movingComponents.some(
        (c) => Math.hypot(x - c.x, y - c.y) < radius + c.radius + 16
      )
    ) {
      return false;
    }
    if (
      world.relays &&
      world.relays.some((r) => Math.hypot(x - r.x, y - r.y) < radius + r.radius + 12)
    ) {
      return false;
    }
    if (
      world.isotopeCore &&
      Math.hypot(x - world.isotopeCore.x, y - world.isotopeCore.y) <
        radius + world.isotopeCore.radius + 14
    ) {
      return false;
    }
    if (
      world.containmentRings &&
      world.containmentRings.some(
        (ring) =>
          Math.abs(Math.hypot(x - ring.cx, y - ring.cy) - ring.radius) <
          ring.thickness * 0.5 + radius + 12
      )
    ) {
      return false;
    }
    return true;
  }

  function spawnNode(world, radius) {
    const b = world.bounds;
    const margin = radius + 24;
    for (let attempt = 0; attempt < 60; attempt++) {
      const x = b.x + margin + Math.random() * (b.w - margin * 2);
      const y = b.y + margin + Math.random() * (b.h - margin * 2);

      const nearPlayer =
        world.player && Math.hypot(x - world.player.x, y - world.player.y) < 120;
      const nearExistingNode =
        world.energyNodes &&
        world.energyNodes.some((n) => Math.hypot(x - n.x, y - n.y) < radius + n.radius + 16);
      const nearHazard =
        world.hazards &&
        world.hazards.some((h) => Math.hypot(x - h.x, y - h.y) < radius + h.radius + 18);

      if (!nearPlayer && !nearExistingNode && !nearHazard && isPointClearOfStatics(world, x, y, radius)) {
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
    if (particles.length > 180) {
      particles.splice(0, particles.length - 180);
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
        [GAME_STATES.VICTORY]: new VictoryState(game),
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
      } else if (ui.activeMenuScreen === "levels") {
        if (input.justPressed("ArrowLeft") || input.justPressed("KeyA")) {
          const prevId = this.game.selectedLevelId - 1;
          if (this.game.selectLevel(prevId)) {
            this.game.audio.playClick();
            ui.updateLevelBadges();
          }
        } else if (input.justPressed("ArrowRight") || input.justPressed("KeyD")) {
          const nextId = this.game.selectedLevelId + 1;
          if (this.game.selectLevel(nextId)) {
            this.game.audio.playClick();
            ui.updateLevelBadges();
          } else if (nextId < LEVELS.length) {
            this.game.audio.playLockFail();
          }
        } else if (input.justPressed("Enter")) {
          const activeId = document.activeElement && document.activeElement.id;
          if (activeId !== "btn-reset-progress") {
            this.game.audio.playClick();
            this.game.launchSelectedLevel();
          }
        }
      }
    }

    render(renderer) {
      renderer.drawLaboratoryLighting(null, this.game.menuElapsed, 1);
      renderer.drawCyclotronRings(this.game.backdrop, this.game.menuElapsed, 1);
    }
  }

  class PlayingState {
    constructor(game) {
      this.game = game;
    }

    enter() {
      this.game.ui.showScreen("none");
      this.game.ui.setHudVisible(true);
      this.game.audio.setAmbience(true);
      this.game.canvas.focus({ preventScroll: true });
    }

    exit() {
      this.game.canvas.style.cursor = "crosshair";
      this.game.audio.setAmbience(false);
      if (this.game.world && this.game.world.potentiometer) {
        this.game.world.potentiometer.isDragging = false;
      }
    }

    update(dt) {
      const { input, physics, collision, states, world, backdrop, settings, audio, ui, canvas } = this.game;

      if (input.justPressed("KeyP") || input.justPressed("Escape")) {
        audio.playClick();
        states.transition(GAME_STATES.PAUSED);
        return;
      }

      if (input.justPressed("KeyR") && !world.circuitCompleted) {
        audio.playClick();
        this.game.restartCurrentLevel();
        return;
      }

      if (input.justPressed("KeyF")) {
        this.game.cycleFrictionMode();
      }

      world.elapsed += dt;
      world.flashTimer = Math.max(0, world.flashTimer - dt);
      physics.updateCyclotronBackdrop(backdrop, dt);
      physics.updateLaboratorySystems(world, dt, settings.data.fxQuality);

      if (world.circuitCompleted) {
        physics.updateParticles(world.particles, dt, world.bounds);
        physics.updateContainmentRings(world, dt, FRICTION_MODES[world.frictionIndex]);
        if (world.level.isFinal && Math.random() < (settings.data.fxQuality === "high" ? 0.6 : 0.25)) {
          const core = world.isotopeCore || { x: CONFIG.LOGICAL_WIDTH / 2, y: CONFIG.LOGICAL_HEIGHT / 2 };
          const ang = Math.random() * Math.PI * 2;
          const spd = 90 + Math.random() * 190;
          world.particles.push({
            x: core.x + Math.cos(ang) * 18,
            y: core.y + Math.sin(ang) * 18,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            size: 2.8 + Math.random() * 1.8,
            color: Math.random() < 0.5 ? CONFIG.COLORS.ENERGY : CONFIG.COLORS.PLAYER,
            life: 0.7,
            maxLife: 0.7,
          });
        }
        world.circuitCompleteTimer -= dt;
        if (world.circuitCompleteTimer <= 0) {
          states.transition(GAME_STATES.VICTORY);
        }
        return;
      }

      if (input.justPressed("KeyC") && world.level.maxAttempts > 0) {
        this.game.attemptCalibrationLock();
      }

      // Limited-time challenge countdown
      if (world.level.timeLimit > 0) {
        world.timeRemaining = Math.max(0, world.timeRemaining - dt);
        const curSec = Math.ceil(world.timeRemaining);
        if (curSec < world.lastTickSecond) {
          world.lastTickSecond = curSec;
          if (curSec > 0 && curSec <= 10) {
            audio.playTimerTick();
          }
        }
        if (world.timeRemaining <= 0) {
          world.failureReason = "Time Limit Expired";
          audio.playLockFail();
          ui.pushNotification("TIME EXPIRED — CALIBRATION FAILED", "failure");
          states.transition(GAME_STATES.GAME_OVER);
          return;
        }
      }

      const player = world.player;
      const pot = world.potentiometer;
      const friction = FRICTION_MODES[world.frictionIndex];
      player.radiationSlowTimer = Math.max(0, player.radiationSlowTimer - dt);
      player.drag = friction.drag + (player.radiationSlowTimer > 0 ? 6.0 : 0);
      player.dashCooldown = Math.max(0, player.dashCooldown - dt);
      player.invulnTimer = Math.max(0, player.invulnTimer - dt);

      // 1) Half-Life Potentiometer Wiper Control (Precision Mouse Drag + Keyboard Q/E or [/] + Shift Fine-Tune)
      const inPotArea =
        input.pointer.x >= pot.bench.x &&
        input.pointer.x <= pot.bench.x + pot.bench.w &&
        input.pointer.y >= pot.bench.y - 8 &&
        input.pointer.y <= pot.bench.y + pot.bench.h + 8;
      pot.isHovered = inPotArea;
      const isShiftHeld = input.isDown("ShiftLeft") || input.isDown("ShiftRight");

      if (input.pointer.justPressed && inPotArea) {
        pot.isDragging = true;
        const curWiperX = pot.trackX + pot.wiperPos * pot.trackW;
        // Grab thumb smoothly without snap jump; clicking elsewhere along track moves wiper there
        if (Math.abs(input.pointer.x - curWiperX) > 14 && !isShiftHeld) {
          pot.wiperPos = Math.max(0, Math.min(1, (input.pointer.x - pot.trackX) / pot.trackW));
        }
        pot.dragAnchorPointerX = input.pointer.x;
        pot.dragAnchorWiper = pot.wiperPos;
        pot.dragFinePrev = isShiftHeld;
      }
      if (!input.pointer.isDown) {
        pot.isDragging = false;
      }
      if (pot.isDragging) {
        if (isShiftHeld !== pot.dragFinePrev) {
          pot.dragAnchorPointerX = input.pointer.x;
          pot.dragAnchorWiper = pot.wiperPos;
          pot.dragFinePrev = isShiftHeld;
        }
        const sensitivity = isShiftHeld ? 0.28 : 1.0;
        const deltaPos = ((input.pointer.x - pot.dragAnchorPointerX) * sensitivity) / pot.trackW;
        pot.wiperPos = Math.max(0, Math.min(1, pot.dragAnchorWiper + deltaPos));
      }

      let wiperDelta = 0;
      if (input.isDown("KeyQ") || input.isDown("BracketLeft")) wiperDelta -= 1;
      if (input.isDown("KeyE") || input.isDown("BracketRight")) wiperDelta += 1;
      if (wiperDelta !== 0) {
        const fineMod = isShiftHeld ? 0.28 : 1;
        pot.wiperPos = Math.max(
          0,
          Math.min(1, pot.wiperPos + wiperDelta * CONFIG.POTENTIOMETER.WIPER_SPEED * fineMod * dt)
        );
      }

      if (Math.abs(pot.wiperPos - (pot.lastAudioPos ?? pot.wiperPos)) >= 0.025) {
        pot.lastAudioPos = pot.wiperPos;
        audio.playWiperStep(pot.wiperPos);
      }

      canvas.style.cursor = pot.isDragging ? "grabbing" : pot.isHovered ? "ew-resize" : "crosshair";

      // 2) Player Core Movement (keyboard or pointer steering when not dragging wiper)
      const move = input.getMoveVector();
      let dirX = move.x;
      let dirY = move.y;

      if (dirX === 0 && dirY === 0 && input.pointer.isDown && !pot.isDragging) {
        const dx = input.pointer.x - player.x;
        const dy = input.pointer.y - player.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 8) {
          dirX = dx / dist;
          dirY = dy / dist;
        }
      }

      player.ax = dirX * friction.accel;
      player.ay = dirY * friction.accel;

      if (input.justPressed("Space") && player.dashCooldown <= 0) {
        const dashX = dirX !== 0 || dirY !== 0 ? dirX : 0;
        const dashY = dirX !== 0 || dirY !== 0 ? dirY : -1;
        player.vx += dashX * CONFIG.PLAYER.DASH_IMPULSE;
        player.vy += dashY * CONFIG.PLAYER.DASH_IMPULSE;
        player.dashCooldown = CONFIG.PLAYER.DASH_COOLDOWN;
        audio.playPulse();
        spawnBurst(world.particles, player.x, player.y, CONFIG.COLORS.PLAYER, 10, settings.data.fxQuality);
      }

      const maxPlayerSpeed = player.radiationSlowTimer > 0 ? friction.maxSpeed * 0.55 : friction.maxSpeed;
      physics.updateEnvironmentalGates(world);
      physics.updateContainmentRings(world, dt, friction);

      // Sub-stepped integration + static environment resolution (prevents tunneling through walls/rings/gates)
      const playerImpacts = physics.integrateWithCollision(
        player,
        world,
        dt,
        maxPlayerSpeed,
        0.55,
        collision
      );

      for (const h of world.hazards) {
        // Room friction affects moving hazards smoothly toward target speed scale
        const curSpd = Math.hypot(h.vx, h.vy);
        const targetSpd = (h.baseSpeed || 180) * friction.hazardSpeedScale;
        if (curSpd > 0.01) {
          const nextSpd = curSpd + (targetSpd - curSpd) * Math.min(1, dt * 4.5);
          const ratio = nextSpd / curSpd;
          h.vx *= ratio;
          h.vy *= ratio;
        }
        physics.integrateWithCollision(h, world, dt, Infinity, 1.0, collision);

        // Radioactive particle trails (Level 4+ Decay Corridor & Level 6 fast trails)
        if (world.level.hasDecayTrails) {
          h.trailTimer -= dt;
          if (h.trailTimer <= 0) {
            h.trailTimer = world.level.trailInterval || 0.22;
            const maxLife = world.level.trailLifetime || 3.4;
            const trail = {
              x: h.x,
              y: h.y,
              radius: 13,
              age: 0,
              activeDelay: world.level.movingTrails ? 0.2 : 0.28,
              life: maxLife,
              maxLife,
            };
            if (world.level.movingTrails) {
              const scale = world.level.trailDriftScale || 0.22;
              trail.vx = h.vx * scale + (Math.random() - 0.5) * 32;
              trail.vy = h.vy * scale + (Math.random() - 0.5) * 32;
            }
            world.decayTrails.push(trail);
          }
        }
      }

      // Update moving electrical components under room friction & check docking
      const prevDocked = world.movingComponents.map((c) => c.docked);
      physics.updateMovingComponents(world, dt, friction);
      for (let i = 0; i < world.movingComponents.length; i++) {
        const comp = world.movingComponents[i];
        if (comp.docked && !prevDocked[i]) {
          audio.playClick();
          spawnBurst(world.particles, comp.x, comp.y, CONFIG.COLORS.ENERGY, 12, settings.data.fxQuality);
          ui.pushNotification(`${comp.label} LOCKED IN DOCK`, "success");
        } else if (!comp.docked && prevDocked[i]) {
          ui.pushNotification(`${comp.label} SLIPPED FROM DOCK`, "failure");
        }

        // Player core physically pushes/collides with sliding bus couplers
        const hitComp = collision.resolveCircleVsStaticCircle(player, comp, 0.55);
        if (hitComp) {
          comp.vx += (comp.x - player.x) * 3.2;
          comp.x = Math.max(comp.minX, Math.min(comp.maxX, comp.x));
          collision.resolveStaticEnvironment(player, world, 0.45);
        }
      }

      physics.updateDecayTrails(world.decayTrails, dt, world.bounds);
      physics.updateParticles(world.particles, dt, world.bounds);

      world.bumpSoundCooldown = Math.max(0, (world.bumpSoundCooldown || 0) - dt);
      world.decaySoundCooldown = Math.max(0, (world.decaySoundCooldown || 0) - dt);

      if (
        settings.data.fxQuality === "high" &&
        world.decayTrails.length > 0 &&
        world.particles.length < 160 &&
        Math.random() < 0.28
      ) {
        const sample = world.decayTrails[Math.floor(Math.random() * world.decayTrails.length)];
        world.particles.push({
          x: sample.x + (Math.random() - 0.5) * 10,
          y: sample.y + (Math.random() - 0.5) * 10,
          vx: (Math.random() - 0.5) * 32,
          vy: -18 - Math.random() * 28,
          size: 2.0,
          color: sample.age >= sample.activeDelay ? "#bef264" : "#fbbf24",
          life: 0.32,
          maxLife: 0.32,
        });
      }

      for (const imp of playerImpacts) {
        if (imp.isGate && player.invulnTimer <= 0) {
          player.integrity = Math.max(0, player.integrity - 10);
          player.invulnTimer = 0.5;
          audio.playImpact();
          spawnBurst(world.particles, imp.x, imp.y, CONFIG.COLORS.HAZARD, 12, settings.data.fxQuality);
          ui.pushNotification("PLASMA GATE SHOCK — -10% INTEGRITY", "failure");
          if (player.integrity <= 0) {
            world.failureReason = "Plasma Gate Discharge";
            states.transition(GAME_STATES.GAME_OVER);
            return;
          }
        } else if (imp.speed > 115) {
          if (world.bumpSoundCooldown <= 0) {
            world.bumpSoundCooldown = 0.09;
            audio.playBump(imp.speed);
          }
          if (imp.speed > 175) {
            spawnBurst(world.particles, imp.x, imp.y, "#7dd3fc", 5, settings.data.fxQuality);
          }
        }
      }

      // Sequential Relay Switches (Stage 1 of Phase 11 puzzles)
      world.relayWarnCooldown = Math.max(0, world.relayWarnCooldown - dt);
      for (const relay of world.relays) {
        if (relay.activated) continue;
        const dist = Math.hypot(player.x - relay.x, player.y - relay.y);
        if (dist <= player.radius + relay.radius) {
          if (relay.order === world.nextRelayOrder) {
            relay.activated = true;
            world.nextRelayOrder += 1;
            world.voltage += 15;
            audio.playMotorOnline();
            spawnBurst(world.particles, relay.x, relay.y, CONFIG.COLORS.ENERGY, 16, settings.data.fxQuality);
            ui.pushNotification(`${relay.label} ENGAGED (+15V)`, "success");
            if (world.relays.every((r) => r.activated) && world.sequenceStage === 1) {
              world.sequenceStage = 2;
              ui.pushNotification("SEQ 1 COMPLETE — DOCK BUS-A & BUS-B [F]", "info");
            }
          } else if (world.relayWarnCooldown <= 0) {
            world.relayWarnCooldown = 1.6;
            audio.playLockFail();
            ui.pushNotification(
              `SEQUENCE ERROR: ENGAGE RLY-${world.nextRelayOrder} FIRST!`,
              "failure"
            );
          }
        }
      }

      if (world.sequenceStage === 2 && world.movingComponents.every((c) => c.docked)) {
        world.sequenceStage = 3;
        ui.pushNotification("SEQ 2 COMPLETE — ALIGN WIPER & POWER MOTORS!", "info");
      }

      // 3) Hazard-to-hazard separation pass + player collision & proximity telemetry
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < world.hazards.length; i++) {
          for (let j = i + 1; j < world.hazards.length; j++) {
            collision.resolveDynamicCircles(world.hazards[i], world.hazards[j], pass === 0 ? 1.0 : 0.0);
          }
          if (pass === 1) {
            collision.resolveStaticEnvironment(world.hazards[i], world, 0.8);
          }
        }
      }

      let minHazardDist = Infinity;
      for (let i = 0; i < world.hazards.length; i++) {
        const h = world.hazards[i];

        const distToPlayer = Math.hypot(player.x - h.x, player.y - h.y);
        if (distToPlayer < minHazardDist) minHazardDist = distToPlayer;

        if (collision.resolveDynamicCircles(player, h, 0.9)) {
          collision.resolveStaticEnvironment(player, world, 0.5);
          collision.resolveStaticEnvironment(h, world, 0.9);
          if (player.invulnTimer <= 0) {
            player.integrity = Math.max(0, player.integrity - 25);
            player.invulnTimer = CONFIG.PLAYER.INVULN_DURATION;
            if (world.level.halfLife > 0) {
              pot.halfLifeClock += world.level.halfLife * 0.22;
            }
            if (world.level.corridorPenalty) {
              world.voltage = Math.max(0, world.voltage - 8);
            }
            audio.playImpact();
            spawnBurst(world.particles, player.x, player.y, CONFIG.COLORS.HAZARD, 16, settings.data.fxQuality);
            ui.pushNotification(
              world.level.corridorPenalty
                ? "HAZARD IMPACT — -25% INTEGRITY, -8V PENALTY"
                : "DECAY COLLISION — CORE INTEGRITY -25%",
              "failure"
            );

            if (player.integrity <= 0) {
              world.failureReason = "Particle Decay Impact";
              ui.pushNotification("CONTAINMENT FAILURE — CORE DESTABILIZED", "failure");
              states.transition(GAME_STATES.GAME_OVER);
              return;
            }
          }
        }
      }

      // Radioactive particle trail collision detection (Level 4: Decay Corridor)
      if (world.decayTrails.length > 0 && player.invulnTimer <= 0) {
        for (const trail of world.decayTrails) {
          if (trail.age < trail.activeDelay) continue;
          if (collision.circleVsCircle(player, trail)) {
            player.integrity = Math.max(0, player.integrity - 12);
            player.invulnTimer = 0.6;
            player.radiationSlowTimer = 0.65;
            world.voltage = Math.max(0, world.voltage - 5);
            audio.playImpact();
            spawnBurst(world.particles, player.x, player.y, "#bef264", 12, settings.data.fxQuality);
            ui.pushNotification("RADIATION TRAIL HIT — -12% INTEGRITY, -5V", "failure");

            if (player.integrity <= 0) {
              world.failureReason = "Radiation Trail Overdose";
              ui.pushNotification("RADIATION OVERDOSE — CORE DESTABILIZED", "failure");
              states.transition(GAME_STATES.GAME_OVER);
              return;
            }
            break;
          }
        }
      }

      world.decayState.warnCooldown = Math.max(0, world.decayState.warnCooldown - dt);
      if (world.hazards.length === 0) {
        world.decayState.rate = 0;
        world.decayState.level = "NOMINAL";
      } else {
        const proximityBoost = minHazardDist < 220 ? ((220 - minHazardDist) / 220) * 18 : 0;
        world.decayState.rate = world.hazards.length * 4.2 + proximityBoost;

        const prevDecayLevel = world.decayState.level;
        if (minHazardDist < 95 || player.integrity <= 25) {
          world.decayState.level = "CRITICAL";
          if (prevDecayLevel !== "CRITICAL" && world.decayState.warnCooldown <= 0) {
            audio.playDecaySizzle();
            ui.pushNotification("WARNING: CRITICAL PARTICLE DECAY PROXIMITY", "failure");
            world.decayState.warnCooldown = 4.0;
          }
        } else if (minHazardDist < 175 || player.integrity <= 50) {
          world.decayState.level = "ELEVATED";
        } else {
          world.decayState.level = "NOMINAL";
        }
      }

      // 4) Energy isotope collection (boosts bus voltage & recharges half-life sample)
      for (let i = 0; i < world.energyNodes.length; i++) {
        const node = world.energyNodes[i];
        if (collision.circleVsCircle(player, node)) {
          world.score += 10;
          world.voltage += CONFIG.VOLTAGE_PER_ISOTOPE;
          if (world.level.halfLife > 0) {
            pot.halfLifeClock = Math.max(0, pot.halfLifeClock - world.level.halfLife * 0.32);
          }
          player.integrity = Math.min(CONFIG.PLAYER.MAX_INTEGRITY, player.integrity + 5);
          audio.playPickup();
          spawnBurst(world.particles, node.x, node.y, CONFIG.COLORS.ENERGY, 14, settings.data.fxQuality);
          ui.pushNotification(`ISOTOPE HARVESTED (+${CONFIG.VOLTAGE_PER_ISOTOPE} V)`, "success");
          world.energyNodes[i] = spawnNode(world, node.radius);
        }
      }

      // 5) Half-Life Curve, Multi-Point Calibration & Twin Motor Distribution
      const m1 = world.motorStations[0];
      const m2 = world.motorStations[1];
      if (world.calibrationPoints && world.calibrationPoints.length > 0) {
        const activeCal = world.calibrationPoints[world.calibrationIndex];
        pot.targetPos = activeCal.pos;
        pot.calibrationIndex = world.calibrationIndex;
        if (m1) m1.requiredVoltage = activeCal.m1Req;
        if (m2) m2.requiredVoltage = activeCal.m2Req;
        if (world.level.halfLife > 0) {
          pot.halfLifeClock += dt * 0.5;
        }
      } else if (world.level.isTutorial || world.level.halfLife <= 0) {
        pot.targetPos = 0.55;
      } else {
        pot.halfLifeClock += dt;
        const decayFraction = Math.pow(0.5, pot.halfLifeClock / world.level.halfLife);
        // Guarantee targetPos never decays outside the region where both twin motors can activate at targetVoltage
        const tv = Math.max(1, world.level.targetVoltage);
        const minSafe = m2 ? Math.max(0.32, m2.requiredVoltage / tv + 0.012) : 0.32;
        const maxSafe = m1 ? Math.min(0.84, 1 - m1.requiredVoltage / tv - 0.012) : 0.84;
        const floorBound = minSafe <= maxSafe ? minSafe : 0.32;
        const ceilBound = minSafe <= maxSafe ? maxSafe : 0.84;
        pot.targetPos = Math.max(floorBound, Math.min(ceilBound, decayFraction));
      }

      pot.r1 = pot.wiperPos * pot.rTotal;
      pot.r2 = (1 - pot.wiperPos) * pot.rTotal;

      const wasAligned = pot.aligned;
      pot.aligned = Math.abs(pot.wiperPos - pot.targetPos) <= pot.tolerance;
      const wiperX = pot.trackX + pot.wiperPos * pot.trackW;

      if (pot.aligned && !wasAligned) {
        audio.playClick();
        ui.pushNotification("POTENTIOMETER ALIGNED — V_OUT LOCKED", "success");
        spawnBurst(world.particles, wiperX, pot.trackY, CONFIG.COLORS.ENERGY, 10, settings.data.fxQuality);
      }

      if (pot.aligned) {
        world.misalignTimer = 0;
        world.misalignWarned = false;
        if (world.voltage < world.level.targetVoltage) {
          world.voltage += 2.2 * dt;
        }
      } else {
        // Timing penalty in Decay Corridor if wiper remains misaligned too long
        if (world.level.corridorPenalty) {
          world.misalignTimer += dt;
          if (world.misalignTimer > 5.0) {
            world.voltage = Math.max(0, world.voltage - 1.6 * dt);
            if (!world.misalignWarned) {
              world.misalignWarned = true;
              audio.playLockFail();
              ui.pushNotification("WIPER MISALIGNED TOO LONG — VOLTAGE DRAINING!", "failure");
            }
          }
        }
        pot.sparkTimer -= dt;
        if (pot.sparkTimer <= 0) {
          pot.sparkTimer = settings.data.fxQuality === "high" ? 0.28 : 0.65;
          world.particles.push({
            x: wiperX,
            y: pot.trackY,
            vx: (Math.random() - 0.5) * 80,
            vy: -25 - Math.random() * 45,
            size: 2.3,
            color: CONFIG.COLORS.HAZARD,
            life: 0.2,
            maxLife: 0.2,
          });
        }
      }

      // Voltage division & Kirchhoff distribution across Twin Motors (M-01 & M-02)
      pot.vIn = Math.max(0, world.voltage);
      const rDenom = pot.r1 + pot.r2;
      pot.vOut = rDenom > 0 ? pot.vIn * (pot.r1 / rDenom) : 0;
      pot.vTarget = pot.vIn * pot.targetPos;

      const getCoupling = (motorIdx) => {
        const comp = world.movingComponents.find((c) => c.motorIndex === motorIdx);
        return comp ? (comp.docked ? 1.0 : 0.45) : 1.0;
      };

      const rTotalSafe = pot.rTotal > 0 ? pot.rTotal : 1;
      if (m1) m1.suppliedVoltage = pot.vIn * (pot.r2 / rTotalSafe) * getCoupling(0);
      if (m2) m2.suppliedVoltage = pot.vOut * getCoupling(1);

      for (const motor of world.motorStations) {
        const wasActive = motor.active;
        motor.notifyCooldown = Math.max(0, (motor.notifyCooldown || 0) - dt);
        // 0.25V hysteresis prevents boundary float chatter from spamming activations
        motor.active = wasActive
          ? motor.suppliedVoltage >= motor.requiredVoltage - 0.25
          : motor.suppliedVoltage >= motor.requiredVoltage;
        if (motor.active && !wasActive) {
          motor.surgeTimer = 1.0;
          if (motor.notifyCooldown <= 0) {
            motor.notifyCooldown = 0.35;
            audio.playMotorOnline();
            spawnBurst(world.particles, motor.x, motor.y, CONFIG.COLORS.ENERGY, 18, settings.data.fxQuality);
            ui.pushNotification(
              `${motor.label} ACTIVATED (${motor.suppliedVoltage.toFixed(0)}/${motor.requiredVoltage}V)`,
              "success"
            );
          }
        } else if (!motor.active && wasActive && motor.notifyCooldown <= 0) {
          motor.notifyCooldown = 0.35;
          audio.playMotorOffline();
          ui.pushNotification(
            `${motor.label} UNDER-VOLTED (${motor.suppliedVoltage.toFixed(0)}/${motor.requiredVoltage}V)`,
            "failure"
          );
        }
      }

      // Live voltage readout with harmonic ripple
      const activeMotors = world.motorStations.filter((m) => m.active).length;
      const speedNorm = Math.hypot(player.vx, player.vy) / friction.maxSpeed;
      const ripple = Math.sin(world.elapsed * 7) * (0.35 + activeMotors * 0.3 + speedNorm * 0.65);
      world.displayVoltage = Math.max(0, world.voltage + ripple);

      // Update Level 1 guided tutorial progression
      const allMotorsOnline = activeMotors === world.motorStations.length;
      if (world.level.isTutorial) {
        if (world.tutorialStep === 1 && Math.abs(pot.wiperPos - pot.initialWiperPos) >= 0.06) {
          world.tutorialStep = 2;
          audio.playClick();
          ui.pushNotification("WIPER MOVED — CENTER IN 50%–60% TO POWER BOTH MOTORS", "info");
        }
        if (allMotorsOnline && pot.aligned) {
          world.tutorialStep = 3;
        }
      }

      ui.updateHUD(world);

      // 6) Circuit Completion State (auto-lock for standard chambers; explicit [C] lock for attempt-based levels)
      const allRelaysDone = world.relays.every((r) => r.activated);
      const allComponentsDocked = world.movingComponents.every((c) => c.docked);
      if (!world.level.maxAttempts) {
        if (
          allRelaysDone &&
          allMotorsOnline &&
          allComponentsDocked &&
          pot.aligned &&
          world.voltage >= world.level.targetVoltage
        ) {
          this.game.triggerCircuitCompletion();
        }
      }
    }

    render(renderer) {
      const w = this.game.world;
      renderer.drawLaboratoryLighting(w, w.elapsed, 0.9);
      renderer.drawFrictionAtmosphere(w, w.elapsed);
      renderer.drawElectricalConnections(w.connections, w.elapsed);
      renderer.drawCyclotronRings(this.game.backdrop, w.elapsed, 0.72);
      renderer.drawChamberPerimeter(w.bounds);
      renderer.drawPlatforms(w.platforms);
      renderer.drawWalls(w.walls);
      renderer.drawGates(w.gates, w.elapsed);
      renderer.drawPhysicalContainmentRings(w.containmentRings, w.elapsed);
      renderer.drawIsotopeCore(w.isotopeCore, w, w.elapsed);
      renderer.drawDecayTrails(w.decayTrails, w.elapsed);
      renderer.drawRelays(w.relays, w.nextRelayOrder, w.elapsed);
      renderer.drawMovingComponents(w.movingComponents, w.elapsed);
      renderer.drawMotorStations(w.motorStations);
      renderer.drawPotentiometer(w.potentiometer, w.elapsed, w.level.isTutorial ? w.tutorialStep : 0);
      renderer.drawEnergyNodes(w.energyNodes, w.elapsed);
      renderer.drawHazards(w.hazards, w.elapsed);
      renderer.drawParticles(w.particles);
      renderer.drawPlayer(w.player, w.elapsed);
      renderer.drawEffectsOverlay(w);
    }
  }

  class PausedState {
    constructor(game) {
      this.game = game;
    }

    enter() {
      const w = this.game.world;
      if (this.game.ui.pauseSubtitle && w && w.level) {
        this.game.ui.pauseSubtitle.textContent =
          `${w.level.code} (${w.level.name}) — Cyclotron containment held in stasis.`;
      }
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
      if (ui.activeMenuScreen === "pause") {
        if (input.justPressed("KeyP") || input.justPressed("Escape")) {
          audio.playClick();
          states.transition(GAME_STATES.PLAYING);
        } else if (input.justPressed("KeyR")) {
          audio.playClick();
          this.game.restartCurrentLevel();
        }
      }
    }

    render(renderer) {
      this.game.states.states[GAME_STATES.PLAYING].render(renderer);
    }
  }

  class VictoryState {
    constructor(game) {
      this.game = game;
    }

    enter() {
      this.game.ui.setHudVisible(false);
      this.game.ui.setVictorySummary(this.game.world);
      this.game.ui.showScreen("victory");
    }

    update(dt) {
      this.game.world.elapsed += dt;
      this.game.physics.updateParticles(this.game.world.particles, dt);
      this.game.physics.updateCyclotronBackdrop(this.game.backdrop, dt);
      this.game.physics.updateLaboratorySystems(
        this.game.world,
        dt,
        this.game.settings.data.fxQuality
      );

      if (this.game.input.justPressed("Enter")) {
        this.game.audio.playClick();
        if (this.game.world.level.id + 1 < LEVELS.length) {
          this.game.launchNextLevel();
        } else {
          this.game.restartCurrentLevel();
        }
      } else if (this.game.input.justPressed("KeyR")) {
        this.game.audio.playClick();
        this.game.restartCurrentLevel();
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
      this.game.ui.setGameOverScore(this.game.world);
      this.game.ui.showScreen("gameover");
    }

    update(dt) {
      this.game.world.elapsed += dt;
      this.game.physics.updateParticles(this.game.world.particles, dt);
      this.game.physics.updateCyclotronBackdrop(this.game.backdrop, dt);
      this.game.physics.updateLaboratorySystems(
        this.game.world,
        dt,
        this.game.settings.data.fxQuality
      );

      if (this.game.input.justPressed("Enter") || this.game.input.justPressed("KeyR")) {
        this.game.audio.playClick();
        this.game.restartCurrentLevel();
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
      this.progress = new ProgressManager();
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

      this.selectedLevelId = this.progress.data.highestUnlockedId;
      this.menuElapsed = 0;
      this.backdrop = createCyclotronBackdrop();
      this.world = createWorld(LEVELS[this.selectedLevelId] || LEVELS[0]);
      this.ui = new UIManager(this);
      this.states = new StateManager(this);

      this._rafId = null;
      this._lastTime = 0;
      this._running = false;
      this._loop = (timestamp) => this._tick(timestamp);
    }

    selectLevel(levelId) {
      if (LEVELS[levelId] && this.progress.isUnlocked(levelId)) {
        this.selectedLevelId = levelId;
        return true;
      }
      return false;
    }

    resetProgress() {
      this.progress.reset();
      this.selectedLevelId = 0;
      this.ui.updateLevelBadges();
    }

    cycleFrictionMode() {
      const nextIdx = (this.world.frictionIndex + 1) % FRICTION_MODES.length;
      this.world.frictionIndex = nextIdx;
      const mode = FRICTION_MODES[nextIdx];
      this.world.player.drag = mode.drag;
      this.audio.playClick();
      this.ui.pushNotification(`FRICTION MODE: ${mode.label}`, "info");
      this.ui.updateHUD(this.world);
    }

    triggerCircuitCompletion() {
      const w = this.world;
      if (w.circuitCompleted) return;
      const isFinal = Boolean(w.level.isFinal);
      const unlockedId = this.progress.recordCompletion(w.level.id);
      this.ui.updateLevelBadges();

      w.circuitCompleted = true;
      w.circuitCompleteDuration = isFinal ? 3.2 : 1.5;
      w.circuitCompleteTimer = w.circuitCompleteDuration;
      w.flashColor = isFinal ? "rgba(56, 189, 248, 0.34)" : "rgba(52, 211, 153, 0.24)";
      w.flashTimer = isFinal ? 0.85 : 0.45;
      if (w.isotopeCore) {
        w.isotopeCore.stabilized = true;
        w.isotopeCore.lockedCount = w.isotopeCore.totalLocks;
      }
      this.audio.playSuccess(isFinal);
      const unlockMsg = unlockedId !== null && LEVELS[unlockedId]
        ? ` — ${LEVELS[unlockedId].code} UNLOCKED!`
        : "";
      this.ui.pushNotification(
        isFinal
          ? "ISOTOPE CORE STABILIZED — FINAL CONTAINMENT COMPLETE!"
          : `CIRCUIT COMPLETE — TWIN MOTORS SYNCHRONIZED!${unlockMsg}`,
        "success"
      );
      for (const motor of w.motorStations) {
        motor.surgeTimer = 1.0;
        spawnBurst(
          w.particles,
          motor.x,
          motor.y,
          CONFIG.COLORS.ENERGY,
          isFinal ? 36 : 24,
          this.settings.data.fxQuality
        );
      }
      spawnBurst(
        w.particles,
        CONFIG.LOGICAL_WIDTH / 2,
        CONFIG.LOGICAL_HEIGHT / 2,
        CONFIG.COLORS.PLAYER,
        isFinal ? 48 : 28,
        this.settings.data.fxQuality
      );
    }

    attemptCalibrationLock() {
      const w = this.world;
      if (!w.level.maxAttempts || w.circuitCompleted) return;

      const pot = w.potentiometer;
      const allRelaysDone = w.relays.every((r) => r.activated);
      const allDocked = w.movingComponents.every((c) => c.docked);
      const allMotorsOnline = w.motorStations.every((m) => m.active);
      const voltageMet = w.voltage >= w.level.targetVoltage;

      if (allRelaysDone && allDocked && allMotorsOnline && pot.aligned && voltageMet) {
        if (w.calibrationPoints && w.calibrationPoints.length > 0) {
          const curCal = w.calibrationPoints[w.calibrationIndex];
          if (curCal) curCal.completed = true;

          if (w.calibrationIndex < w.calibrationPoints.length - 1) {
            w.calibrationIndex += 1;
            const nextCal = w.calibrationPoints[w.calibrationIndex];
            pot.calibrationIndex = w.calibrationIndex;
            pot.targetPos = nextCal.pos;
            pot.aligned = Math.abs(pot.wiperPos - pot.targetPos) <= pot.tolerance;
            if (w.motorStations[0]) {
              w.motorStations[0].requiredVoltage = nextCal.m1Req;
              w.motorStations[0].active = w.motorStations[0].suppliedVoltage >= nextCal.m1Req;
            }
            if (w.motorStations[1]) {
              w.motorStations[1].requiredVoltage = nextCal.m2Req;
              w.motorStations[1].active = w.motorStations[1].suppliedVoltage >= nextCal.m2Req;
            }
            if (w.isotopeCore) {
              w.isotopeCore.lockedCount = w.calibrationIndex;
            }
            if (w.level.timeLimit > 0) {
              w.timeRemaining = Math.min(w.level.timeLimit, w.timeRemaining + 8);
            }
            w.score += 50;
            w.flashColor = "rgba(52, 211, 153, 0.22)";
            w.flashTimer = 0.35;
            this.audio.playMotorOnline();
            const wiperX = pot.trackX + pot.wiperPos * pot.trackW;
            spawnBurst(w.particles, wiperX, pot.trackY, CONFIG.COLORS.ENERGY, 18, this.settings.data.fxQuality);
            if (w.isotopeCore) {
              spawnBurst(w.particles, w.isotopeCore.x, w.isotopeCore.y, CONFIG.COLORS.ENERGY, 24, this.settings.data.fxQuality);
            }
            this.ui.pushNotification(
              `${curCal.label} LOCKED (${w.calibrationIndex}/${w.calibrationPoints.length}) — SET WIPER FOR ${nextCal.label} (+8s)`,
              "success"
            );
            this.ui.updateHUD(w);
            return;
          }
        }
        this.triggerCircuitCompletion();
        return;
      }

      w.attemptsRemaining = Math.max(0, w.attemptsRemaining - 1);
      w.flashColor = "rgba(251, 113, 133, 0.25)";
      w.flashTimer = 0.38;
      this.audio.playLockFail();

      const wiperX = pot.trackX + pot.wiperPos * pot.trackW;
      spawnBurst(w.particles, wiperX, pot.trackY, CONFIG.COLORS.HAZARD, 16, this.settings.data.fxQuality);

      if (w.attemptsRemaining <= 0) {
        w.failureReason = "Calibration Attempts Exhausted";
        this.ui.pushNotification("CALIBRATION FAILED — NO ATTEMPTS REMAINING", "failure");
        this.ui.updateHUD(w);
        this.states.transition(GAME_STATES.GAME_OVER);
        return;
      }

      const underVolted = w.motorStations.find((m) => !m.active);
      let detail = "WIPER MISALIGNED";
      if (!allRelaysDone) {
        detail = `ENGAGE RLY-${w.nextRelayOrder} FIRST`;
      } else if (!allDocked) {
        detail = "DOCK BUS-A & BUS-B FIRST";
      } else if (!voltageMet) {
        detail = `CHARGE TO ${w.level.targetVoltage}V FIRST`;
      } else if (underVolted) {
        detail = `${underVolted.label} NEEDS ${underVolted.requiredVoltage}V`;
      }
      this.ui.pushNotification(
        `LOCK FAILED: ${detail} (${w.attemptsRemaining} ATTEMPTS LEFT)`,
        "failure"
      );
      this.ui.updateHUD(w);
    }

    launchSelectedLevel() {
      if (!this.progress.isUnlocked(this.selectedLevelId)) {
        this.selectedLevelId = this.progress.data.highestUnlockedId;
      }
      const level = LEVELS[this.selectedLevelId] || LEVELS[0];
      this.input.keysPressed.clear();
      this.input.pointer.isDown = false;
      this.input.pointer.justPressed = false;
      this.world = createWorld(level);
      this.ui.updateLevelBadges();
      this.ui.initWorldHUD(this.world);
      this.states.transition(GAME_STATES.PLAYING);
      if (level.isFinal) {
        this.ui.pushNotification(
          `${level.code}: BREACH CORE SHIELD → RLY 1–3 → DOCK BUS [F] → 3× CALIBRATION LOCKS [C]`,
          "info"
        );
      } else if (level.sequentialMode) {
        this.ui.pushNotification(
          `${level.code}: SEQ 1 RELAYS → 2 DOCK BUS [F] → 3 ALIGN & POWER`,
          "info"
        );
      } else if (level.maxAttempts > 0 || level.timeLimit > 0) {
        this.ui.pushNotification(
          `${level.code}: ${level.timeLimit}s LIMIT • ${level.maxAttempts} ATTEMPTS • PRESS [C] TO LOCK`,
          "info"
        );
      } else if (level.movingComponents && level.movingComponents.length > 0) {
        this.ui.pushNotification(
          `${level.code}: USE [F] HIGH/ZERO-FRICTION TO DOCK BUS-A & BUS-B`,
          "info"
        );
      } else if (level.hasDecayTrails) {
        this.ui.pushNotification(
          `${level.code}: AVOID RADIOACTIVE TRAILS & COMPLETE VOLTAGE PUZZLE`,
          "info"
        );
      } else if (level.isTutorial) {
        this.ui.pushNotification(
          `${level.code}: HAZARD-FREE LAB — DRAG WIPER OR PRESS [E] TO DIVIDE VOLTAGE`,
          "info"
        );
      } else {
        this.ui.pushNotification(
          `${level.code}: ALIGN WIPER [Q/E] & POWER M-01 + M-02`,
          "info"
        );
      }
    }

    restartCurrentLevel() {
      this.launchSelectedLevel();
    }

    launchNextLevel() {
      const nextId = Math.min(LEVELS.length - 1, this.selectedLevelId + 1);
      this.selectLevel(nextId);
      this.launchSelectedLevel();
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
