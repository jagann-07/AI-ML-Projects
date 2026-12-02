/**
 * ============================================================================
 * ISOTOPE — Phase 1: Project Setup & Core Architecture
 * ============================================================================
 * Clean separation of concerns:
 *   1. Config & Constants
 *   2. InputManager      (Keyboard, Mouse, Touch -> logical coordinates)
 *   3. PhysicsSystem     (Kinematics, damping, integration, particle updates)
 *   4. CollisionSystem   (Circle/Rect/Bounds detection & elastic resolution)
 *   5. Renderer          (Responsive HiDPI scaling, world, entities, HUD, UI)
 *   6. StateManager      (TITLE, PLAYING, PAUSED, GAME_OVER states)
 *   7. Game              (Main requestAnimationFrame loop & lifecycle)
 * ============================================================================
 */

(function () {
  "use strict";

  // --------------------------------------------------------------------------
  // 1. CONFIGURATION & CONSTANTS
  // --------------------------------------------------------------------------
  const CONFIG = Object.freeze({
    LOGICAL_WIDTH: 1280,
    LOGICAL_HEIGHT: 720,
    ARENA_PADDING: 48,
    MAX_DT: 0.05, // Clamp delta time (50ms) to prevent physics tunneling
    PLAYER: {
      RADIUS: 20,
      ACCEL: 2200,
      DRAG: 5.5,
      MAX_SPEED: 520,
      DASH_IMPULSE: 640,
      DASH_COOLDOWN: 0.75,
      MAX_INTEGRITY: 100,
      INVULN_DURATION: 0.75,
    },
    COLORS: {
      BG: "#0b1120",
      GRID: "rgba(56, 189, 248, 0.07)",
      ARENA_BORDER: "rgba(56, 189, 248, 0.35)",
      PLAYER: "#38bdf8",
      PLAYER_GLOW: "rgba(56, 189, 248, 0.38)",
      ENERGY: "#34d399",
      HAZARD: "#fb7185",
      BARRIER: "#334155",
      BARRIER_STROKE: "#64748b",
      TEXT_PRIMARY: "#f8fafc",
      TEXT_MUTED: "#94a3b8",
      OVERLAY: "rgba(6, 9, 17, 0.74)",
    },
  });

  const GAME_STATES = Object.freeze({
    TITLE: "TITLE",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
    GAME_OVER: "GAME_OVER",
  });

  // --------------------------------------------------------------------------
  // 2. INPUT MANAGER (Player Input)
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
        active: false,
      };

      this._boundHandlers = {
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
      window.addEventListener("keydown", this._boundHandlers.keyDown);
      window.addEventListener("keyup", this._boundHandlers.keyUp);
      window.addEventListener("blur", this._boundHandlers.blur);

      this.canvas.addEventListener("pointerdown", this._boundHandlers.pointerDown);
      window.addEventListener("pointermove", this._boundHandlers.pointerMove);
      window.addEventListener("pointerup", this._boundHandlers.pointerUp);
      window.addEventListener("pointercancel", this._boundHandlers.pointerUp);
    }

    destroy() {
      window.removeEventListener("keydown", this._boundHandlers.keyDown);
      window.removeEventListener("keyup", this._boundHandlers.keyUp);
      window.removeEventListener("blur", this._boundHandlers.blur);

      this.canvas.removeEventListener("pointerdown", this._boundHandlers.pointerDown);
      window.removeEventListener("pointermove", this._boundHandlers.pointerMove);
      window.removeEventListener("pointerup", this._boundHandlers.pointerUp);
      window.removeEventListener("pointercancel", this._boundHandlers.pointerUp);
    }

    _onKeyDown(e) {
      const code = e.code;
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) {
        e.preventDefault();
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
      this.pointer.active = true;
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

    /** Returns normalized movement vector from WASD / Arrow keys */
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

    /** Clear single-frame edge triggers at the end of each update tick */
    endFrame() {
      this.keysPressed.clear();
      this.pointer.justPressed = false;
    }
  }

  // --------------------------------------------------------------------------
  // 3. PHYSICS SYSTEM
  // --------------------------------------------------------------------------
  class PhysicsSystem {
    /**
     * Integrates acceleration, velocity, exponential drag, and position.
     */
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

    /**
     * Updates transient visual particles.
     */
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
  }

  // --------------------------------------------------------------------------
  // 4. COLLISION SYSTEM
  // --------------------------------------------------------------------------
  class CollisionSystem {
    /**
     * Circle vs Circle overlap test.
     * Returns contact info { nx, ny, overlap } or null.
     */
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
      return {
        nx: dx / dist,
        ny: dy / dist,
        overlap: minDist - dist,
      };
    }

    /**
     * Circle vs Axis-Aligned Rectangle (AABB) overlap test.
     * Returns contact info { nx, ny, overlap } or null.
     */
    circleVsRect(circle, rect) {
      const closestX = Math.max(rect.x, Math.min(circle.x, rect.x + rect.w));
      const closestY = Math.max(rect.y, Math.min(circle.y, rect.y + rect.h));
      const dx = circle.x - closestX;
      const dy = circle.y - closestY;
      const distSq = dx * dx + dy * dy;

      if (distSq >= circle.radius * circle.radius) return null;

      const dist = Math.sqrt(distSq);
      if (dist > 0) {
        return {
          nx: dx / dist,
          ny: dy / dist,
          overlap: circle.radius - dist,
        };
      }

      // Circle center is inside the rectangle: push out along nearest edge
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

    /**
     * AABB vs AABB overlap test.
     */
    rectVsRect(a, b) {
      return (
        a.x < b.x + b.w &&
        a.x + a.w > b.x &&
        a.y < b.y + b.h &&
        a.y + a.h > b.y
      );
    }

    /**
     * Resolves circular body against arena bounds with configurable restitution.
     * Returns true if a boundary impact occurred.
     */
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

    /**
     * Separates a dynamic circle from a static rectangle and reflects velocity.
     */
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

    /**
     * Resolves elastic collision between two dynamic circles of equal mass.
     */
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
  // 5. RENDERER (Responsive HiDPI Canvas + Layered Drawing)
  // --------------------------------------------------------------------------
  class Renderer {
    constructor(canvas, shell, logicalWidth, logicalHeight) {
      this.canvas = canvas;
      this.shell = shell;
      this.ctx = canvas.getContext("2d");
      this.logicalWidth = logicalWidth;
      this.logicalHeight = logicalHeight;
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

    /**
     * Fits the canvas into the viewport while preserving 16:9 aspect ratio
     * and scales internal backing buffer by devicePixelRatio.
     */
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
      this.canvas.style.width = `${displayW}px`;
      this.canvas.style.height = `${displayH}px`;
      this.canvas.width = Math.round(this.logicalWidth * this.dpr);
      this.canvas.height = Math.round(this.logicalHeight * this.dpr);
    }

    beginFrame() {
      const ctx = this.ctx;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.fillStyle = CONFIG.COLORS.BG;
      ctx.fillRect(0, 0, this.logicalWidth, this.logicalHeight);
    }

    drawArena(bounds) {
      const ctx = this.ctx;

      // Subtle laboratory grid
      ctx.save();
      ctx.strokeStyle = CONFIG.COLORS.GRID;
      ctx.lineWidth = 1;
      const step = 48;

      ctx.beginPath();
      for (let x = bounds.x; x <= bounds.x + bounds.w; x += step) {
        ctx.moveTo(x, bounds.y);
        ctx.lineTo(x, bounds.y + bounds.h);
      }
      for (let y = bounds.y; y <= bounds.y + bounds.h; y += step) {
        ctx.moveTo(bounds.x, y);
        ctx.lineTo(bounds.x + bounds.w, y);
      }
      ctx.stroke();

      // Arena containment border
      ctx.strokeStyle = CONFIG.COLORS.ARENA_BORDER;
      ctx.lineWidth = 2;
      ctx.strokeRect(bounds.x, bounds.y, bounds.w, bounds.h);
      ctx.restore();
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

        ctx.fillStyle = "rgba(52, 211, 153, 0.2)";
        ctx.beginPath();
        ctx.arc(node.x, node.y, r * 1.6, 0, Math.PI * 2);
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
        ctx.fillStyle = "rgba(251, 113, 133, 0.18)";
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius * 1.45, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = CONFIG.COLORS.HAZARD;
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
        ctx.fill();

        // Orbiting ring accent
        ctx.strokeStyle = "#ffe4e6";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(
          h.x,
          h.y,
          h.radius * 0.62,
          elapsed * 3 + h.phase,
          elapsed * 3 + h.phase + Math.PI * 1.25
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

      // Outer aura
      const grad = ctx.createRadialGradient(
        player.x,
        player.y,
        player.radius * 0.25,
        player.x,
        player.y,
        player.radius * 2.1
      );
      grad.addColorStop(0, CONFIG.COLORS.PLAYER_GLOW);
      grad.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(player.x, player.y, player.radius * 2.1, 0, Math.PI * 2);
      ctx.fill();

      // Core body
      ctx.fillStyle = CONFIG.COLORS.PLAYER;
      ctx.beginPath();
      ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
      ctx.fill();

      // Nucleus ring
      ctx.strokeStyle = "#e0f2fe";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(player.x, player.y, player.radius * 0.55, 0, Math.PI * 2);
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
      ctx.font = "600 16px Inter, Segoe UI, system-ui, sans-serif";
      ctx.textBaseline = "middle";

      // Score (left)
      ctx.fillStyle = CONFIG.COLORS.TEXT_PRIMARY;
      ctx.textAlign = "left";
      ctx.fillText(`ENERGY: ${world.score}`, CONFIG.ARENA_PADDING, 24);

      // Integrity bar (center)
      const barW = 220;
      const barH = 12;
      const barX = (this.logicalWidth - barW) / 2;
      const barY = 18;
      const ratio = Math.max(0, world.player.integrity / CONFIG.PLAYER.MAX_INTEGRITY);

      ctx.fillStyle = "rgba(148, 163, 184, 0.2)";
      ctx.beginPath();
      this._roundedRect(ctx, barX, barY, barW, barH, 6);
      ctx.fill();

      ctx.fillStyle = ratio > 0.35 ? CONFIG.COLORS.PLAYER : CONFIG.COLORS.HAZARD;
      ctx.beginPath();
      this._roundedRect(ctx, barX, barY, barW * ratio, barH, 6);
      ctx.fill();

      ctx.font = "600 12px Inter, Segoe UI, system-ui, sans-serif";
      ctx.fillStyle = CONFIG.COLORS.TEXT_MUTED;
      ctx.textAlign = "right";
      ctx.fillText("CORE", barX - 10, 24);

      // Controls hint (right)
      ctx.textAlign = "right";
      ctx.fillText("WASD / ARROWS / DRAG  •  SPACE PULSE  •  P PAUSE", this.logicalWidth - CONFIG.ARENA_PADDING, 24);
      ctx.restore();
    }

    drawOverlay(title, subtitle, promptText) {
      const ctx = this.ctx;
      const cx = this.logicalWidth / 2;
      const cy = this.logicalHeight / 2;

      ctx.save();
      ctx.fillStyle = CONFIG.COLORS.OVERLAY;
      ctx.fillRect(0, 0, this.logicalWidth, this.logicalHeight);

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      ctx.font = "800 56px Inter, Segoe UI, system-ui, sans-serif";
      ctx.fillStyle = CONFIG.COLORS.TEXT_PRIMARY;
      ctx.fillText(title, cx, cy - 48);

      ctx.font = "400 20px Inter, Segoe UI, system-ui, sans-serif";
      ctx.fillStyle = CONFIG.COLORS.TEXT_MUTED;
      ctx.fillText(subtitle, cx, cy + 8);

      ctx.font = "600 18px Inter, Segoe UI, system-ui, sans-serif";
      ctx.fillStyle = CONFIG.COLORS.PLAYER;
      ctx.fillText(promptText, cx, cy + 64);

      ctx.restore();
    }
  }

  // --------------------------------------------------------------------------
  // 6. GAME WORLD & STATE MANAGEMENT
  // --------------------------------------------------------------------------
  function createWorld() {
    const pad = CONFIG.ARENA_PADDING;
    const bounds = {
      x: pad,
      y: pad,
      w: CONFIG.LOGICAL_WIDTH - pad * 2,
      h: CONFIG.LOGICAL_HEIGHT - pad * 2,
    };

    const barriers = [
      { x: 340, y: 210, w: 32, h: 300 },
      { x: 908, y: 210, w: 32, h: 300 },
    ];

    const world = {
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

    for (let i = 0; i < 4; i++) {
      world.energyNodes.push(spawnNode(world, 11));
    }

    const hazardVectors = [
      { vx: 170, vy: 135 },
      { vx: -155, vy: 165 },
      { vx: 145, vy: -175 },
    ];
    for (const hv of hazardVectors) {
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
    for (let attempt = 0; attempt < 25; attempt++) {
      const x = b.x + margin + Math.random() * (b.w - margin * 2);
      const y = b.y + margin + Math.random() * (b.h - margin * 2);

      // Avoid spawning directly inside barriers or on top of player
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
    return {
      x: b.x + margin,
      y: b.y + margin,
      vx: 0,
      vy: 0,
      radius,
      phase: 0,
    };
  }

  function spawnBurst(particles, x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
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
        [GAME_STATES.TITLE]: new TitleState(game),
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

  class TitleState {
    constructor(game) {
      this.game = game;
    }

    update(dt) {
      this.game.world.elapsed += dt;
      const { input, states } = this.game;
      if (input.justPressed("Enter") || input.justPressed("Space") || input.pointer.justPressed) {
        this.game.resetWorld();
        states.transition(GAME_STATES.PLAYING);
      }
    }

    render(renderer) {
      const w = this.game.world;
      renderer.drawArena(w.bounds);
      renderer.drawBarriers(w.barriers);
      renderer.drawEnergyNodes(w.energyNodes, w.elapsed);
      renderer.drawHazards(w.hazards, w.elapsed);
      renderer.drawPlayer(w.player, w.elapsed);
      renderer.drawOverlay(
        "ISOTOPE",
        "Phase 1 Engine Ready — Collect Energy, Avoid Decay Orbs",
        "PRESS ENTER / SPACE OR CLICK TO START"
      );
    }
  }

  class PlayingState {
    constructor(game) {
      this.game = game;
    }

    update(dt) {
      const { input, physics, collision, states, world } = this.game;

      if (input.justPressed("KeyP") || input.justPressed("Escape")) {
        states.transition(GAME_STATES.PAUSED);
        return;
      }

      world.elapsed += dt;
      const player = world.player;
      player.dashCooldown = Math.max(0, player.dashCooldown - dt);
      player.invulnTimer = Math.max(0, player.invulnTimer - dt);

      // 1) Read Player Input (Keyboard vector or active pointer steering)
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

      // Pulse / Dash burst
      if (input.justPressed("Space") && player.dashCooldown <= 0) {
        const dashX = dirX !== 0 || dirY !== 0 ? dirX : 0;
        const dashY = dirX !== 0 || dirY !== 0 ? dirY : -1;
        player.vx += dashX * CONFIG.PLAYER.DASH_IMPULSE;
        player.vy += dashY * CONFIG.PLAYER.DASH_IMPULSE;
        player.dashCooldown = CONFIG.PLAYER.DASH_COOLDOWN;
        spawnBurst(world.particles, player.x, player.y, CONFIG.COLORS.PLAYER, 10);
      }

      // 2) Physics Integration
      physics.integrateBody(player, dt, CONFIG.PLAYER.MAX_SPEED);
      for (const h of world.hazards) {
        physics.integrateBody(h, dt);
      }
      physics.updateParticles(world.particles, dt);

      // 3) Collision Detection & Resolution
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
            spawnBurst(world.particles, player.x, player.y, CONFIG.COLORS.HAZARD, 16);

            if (player.integrity <= 0) {
              states.transition(GAME_STATES.GAME_OVER);
              return;
            }
          }
        }
      }

      // Collect Energy Nodes
      for (let i = 0; i < world.energyNodes.length; i++) {
        const node = world.energyNodes[i];
        if (collision.circleVsCircle(player, node)) {
          world.score += 10;
          player.integrity = Math.min(CONFIG.PLAYER.MAX_INTEGRITY, player.integrity + 5);
          spawnBurst(world.particles, node.x, node.y, CONFIG.COLORS.ENERGY, 14);
          world.energyNodes[i] = spawnNode(world, node.radius);
        }
      }
    }

    render(renderer) {
      const w = this.game.world;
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

    update() {
      const { input, states } = this.game;
      if (input.justPressed("KeyP") || input.justPressed("Escape") || input.justPressed("Space")) {
        states.transition(GAME_STATES.PLAYING);
      }
    }

    render(renderer) {
      this.game.states.states[GAME_STATES.PLAYING].render(renderer);
      renderer.drawOverlay(
        "PAUSED",
        "Simulation suspended",
        "PRESS P, ESC OR SPACE TO RESUME"
      );
    }
  }

  class GameOverState {
    constructor(game) {
      this.game = game;
    }

    update(dt) {
      this.game.world.elapsed += dt;
      this.game.physics.updateParticles(this.game.world.particles, dt);

      const { input, states } = this.game;
      if (input.justPressed("Enter") || input.justPressed("Space") || input.pointer.justPressed) {
        this.game.resetWorld();
        states.transition(GAME_STATES.PLAYING);
      }
    }

    render(renderer) {
      this.game.states.states[GAME_STATES.PLAYING].render(renderer);
      renderer.drawOverlay(
        "CORE DESTABILIZED",
        `Final Energy Collected: ${this.game.world.score}`,
        "PRESS ENTER / SPACE OR CLICK TO RESTART"
      );
    }
  }

  // --------------------------------------------------------------------------
  // 7. MAIN GAME ENGINE & requestAnimationFrame LOOP
  // --------------------------------------------------------------------------
  class Game {
    constructor(canvas, shell) {
      this.canvas = canvas;
      this.shell = shell;

      this.input = new InputManager(canvas, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
      this.physics = new PhysicsSystem();
      this.collision = new CollisionSystem();
      this.renderer = new Renderer(canvas, shell, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
      this.world = createWorld();
      this.states = new StateManager(this);

      this._rafId = null;
      this._lastTime = 0;
      this._running = false;
      this._loop = (timestamp) => this._tick(timestamp);
    }

    resetWorld() {
      this.world = createWorld();
    }

    start() {
      if (this._running) return;
      this._running = true;
      this.states.transition(GAME_STATES.TITLE);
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
    const shell = document.getElementById("game-shell");
    if (!canvas || !shell) {
      throw new Error("Required #game-canvas or #game-shell element not found.");
    }

    const game = new Game(canvas, shell);
    game.start();
    window.IsotopeGame = game;
  });
})();
