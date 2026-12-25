import { PatternController } from './patterns.js';

export const THEMES = {
  oled: {
    id: 'oled',
    name: 'OLED Black',
    bg: '#000000',
    anchor: 'rgba(255, 255, 255, 0.34)',
    dotCore: '#ff2424',
    dotEdge: '#d90f1a',
    dotSecondary: 'rgba(255, 52, 52, 0.56)',
    glow: 'rgba(255, 42, 42, 0.42)',
    trailRgb: '255, 42, 42',
    pinpoint: '#ffffff'
  },
  dark: {
    id: 'dark',
    name: 'Dark Slate',
    bg: '#12151d',
    anchor: 'rgba(255, 255, 255, 0.32)',
    dotCore: '#ff2b2b',
    dotEdge: '#d6141e',
    dotSecondary: 'rgba(255, 64, 64, 0.56)',
    glow: 'rgba(255, 48, 48, 0.38)',
    trailRgb: '255, 52, 52',
    pinpoint: '#ffffff'
  },
  light: {
    id: 'light',
    name: 'Soft Light',
    bg: '#f4f6fa',
    anchor: 'rgba(15, 23, 42, 0.3)',
    dotCore: '#e61923',
    dotEdge: '#b80f18',
    dotSecondary: 'rgba(230, 38, 48, 0.5)',
    glow: 'rgba(230, 25, 35, 0.24)',
    trailRgb: '230, 25, 35',
    pinpoint: '#ffffff'
  },
  warm: {
    id: 'warm',
    name: 'Warm Paper',
    bg: '#f5ede0',
    anchor: 'rgba(60, 42, 24, 0.32)',
    dotCore: '#df1b22',
    dotEdge: '#b11018',
    dotSecondary: 'rgba(220, 44, 48, 0.5)',
    glow: 'rgba(223, 27, 34, 0.22)',
    trailRgb: '223, 27, 34',
    pinpoint: '#fffaf0'
  }
};

export class DotCanvasEngine {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.isPreview = Boolean(options.isPreview);
    this.onJump = options.onJump || null;

    this.settings = {
      pattern: 'figure8',
      speed: 1.0,
      dotSize: 22,
      dotCount: 1,
      theme: 'oled',
      trail: true,
      pinpoint: true,
      glow: true
    };

    this.controller = new PatternController(this.settings.pattern, this.settings.dotCount);
    this.running = false;
    this.paused = false;
    this.rafId = null;
    this.lastFrameTime = 0;
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.countdownRemaining = 0;

    this.handleResize = this.resize.bind(this);
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleResize);
    this.resize();
  }

  destroy() {
    this.stop();
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleResize);
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(1, rect.width || window.innerWidth);
    const h = Math.max(1, rect.height || window.innerHeight);
    this.dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.width = w;
    this.height = h;
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (!this.running || this.paused) {
      this.renderCurrentFrame();
    }
  }

  configure(partial, resetPattern = false) {
    const prevPattern = this.settings.pattern;
    const prevCount = this.settings.dotCount;
    this.settings = { ...this.settings, ...partial };

    if (resetPattern || this.settings.pattern !== prevPattern || this.settings.dotCount !== prevCount) {
      this.controller.reset(this.settings.pattern, this.settings.dotCount);
    }
    if (!this.running || this.paused) {
      this.renderCurrentFrame();
    }
  }

  start({ countdownSec = 0 } = {}) {
    this.resize();
    this.countdownRemaining = countdownSec;
    this.running = true;
    this.paused = false;
    this.lastFrameTime = performance.now();
    if (!this.rafId) {
      this.rafId = requestAnimationFrame((ts) => this.loop(ts));
    }
  }

  pause() {
    this.paused = true;
    this.renderCurrentFrame();
  }

  resume() {
    if (!this.running) return;
    this.paused = false;
    this.lastFrameTime = performance.now();
  }

  stop() {
    this.running = false;
    this.paused = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  loop(timestamp) {
    if (!this.running) {
      this.rafId = null;
      return;
    }

    const rawDt = (timestamp - this.lastFrameTime) / 1000;
    this.lastFrameTime = timestamp;
    // Clamp dt so tab switching never causes huge jumps
    const dt = Math.min(Math.max(rawDt, 0), 0.05);

    if (!this.paused) {
      if (this.countdownRemaining > 0) {
        this.countdownRemaining = Math.max(0, this.countdownRemaining - dt);
        this.renderCountdown();
      } else {
        const state = this.controller.update(dt, this.settings.speed);
        if (state.jumped && this.onJump && !this.isPreview) {
          this.onJump();
        }
        this.renderState(state);
      }
    }

    this.rafId = requestAnimationFrame((ts) => this.loop(ts));
  }

  getDotRadius() {
    const base = this.settings.dotSize || 22;
    return this.isPreview ? Math.max(6, Math.round(base * 0.48)) : base;
  }

  mapToPixels(u, v, square = false) {
    const r = this.getDotRadius();
    const padX = this.isPreview ? r + 10 : Math.max(r + 22, this.width * 0.06);
    const padY = this.isPreview ? r + 10 : Math.max(r + 48, this.height * 0.08);

    const cx = this.width * 0.5;
    const cy = this.height * 0.5;
    const maxRx = Math.max(10, cx - padX);
    const maxRy = Math.max(10, cy - padY);

    if (square) {
      const rad = Math.min(maxRx, maxRy);
      return {
        x: cx + u * rad,
        y: cy + v * rad
      };
    }

    return {
      x: cx + u * maxRx,
      y: cy + v * maxRy
    };
  }

  renderCurrentFrame() {
    const state = this.controller.update(0, this.settings.speed);
    this.renderState(state);
  }

  renderCountdown() {
    const ctx = this.ctx;
    const theme = THEMES[this.settings.theme] || THEMES.oled;
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, this.width, this.height);

    const state = this.controller.update(0, this.settings.speed);
    const r = this.getDotRadius();
    const progress = this.countdownRemaining / 1.4;

    if (state.showCenterAnchor) {
      this.drawCenterAnchor(theme);
    }

    const firstDot = state.dots[0];
    const startPos = firstDot
      ? this.mapToPixels(firstDot.u, firstDot.v, firstDot.square)
      : { x: this.width * 0.5, y: this.height * 0.5 };
    const ringPos = state.showCenterAnchor
      ? { x: this.width * 0.5, y: this.height * 0.5 }
      : startPos;

    // Gentle contracting focus ring
    ctx.save();
    ctx.beginPath();
    ctx.arc(ringPos.x, ringPos.y, r + 10 + progress * 42, 0, Math.PI * 2);
    ctx.strokeStyle = theme.glow;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    if (!state.showCenterAnchor) {
      this.drawDot(startPos.x, startPos.y, r, true, 0, theme);
    }
  }

  renderState(state) {
    const ctx = this.ctx;
    const theme = THEMES[this.settings.theme] || THEMES.oled;

    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, this.width, this.height);

    // Optional center fixation anchor for peripheral training
    if (state.showCenterAnchor) {
      this.drawCenterAnchor(theme);
    }

    const r = this.getDotRadius();
    const maxTrail = this.isPreview ? 14 : 22;

    // Draw secondary dots first so primary dot always stays visually on top
    for (let i = state.dots.length - 1; i >= 0; i -= 1) {
      const dot = state.dots[i];
      const pos = this.mapToPixels(dot.u, dot.v, dot.square);

      if (this.settings.trail && !state.isSaccade) {
        dot.trail.push({ x: pos.x, y: pos.y });
        if (dot.trail.length > maxTrail) {
          dot.trail.shift();
        }
        this.drawTrail(dot.trail, r, dot.primary, theme);
      } else if (dot.trail.length > 0) {
        dot.trail.length = 0;
      }

      this.drawDot(pos.x, pos.y, r, dot.primary, dot.pulse, theme);
    }
  }

  drawCenterAnchor(theme) {
    const ctx = this.ctx;
    const cx = this.width * 0.5;
    const cy = this.height * 0.5;
    const arm = this.isPreview ? 7 : 12;

    ctx.save();
    ctx.strokeStyle = theme.anchor;
    ctx.lineWidth = this.isPreview ? 1.5 : 2;
    ctx.lineCap = 'round';

    ctx.beginPath();
    ctx.moveTo(cx - arm, cy);
    ctx.lineTo(cx + arm, cy);
    ctx.moveTo(cx, cy - arm);
    ctx.lineTo(cx, cy + arm);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, arm * 0.55, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  drawTrail(points, radius, isPrimary, theme) {
    const len = points.length;
    if (len < 2) return;
    const ctx = this.ctx;
    const alphaScale = isPrimary ? 0.28 : 0.14;

    ctx.save();
    for (let i = 0; i < len - 1; i += 1) {
      const frac = (i + 1) / len;
      const pt = points[i];
      const tr = radius * (0.28 + 0.62 * frac);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, tr, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${theme.trailRgb}, ${(frac * frac * alphaScale).toFixed(3)})`;
      ctx.fill();
    }
    ctx.restore();
  }

  drawDot(x, y, radius, isPrimary, pulse, theme) {
    const ctx = this.ctx;
    const drawRadius = isPrimary ? radius : radius * 0.84;

    ctx.save();

    // Saccade arrival pulse ring
    if (pulse > 0.01) {
      ctx.beginPath();
      ctx.arc(x, y, drawRadius * (1 + (1 - pulse) * 1.15), 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${theme.trailRgb}, ${(pulse * 0.55).toFixed(3)})`;
      ctx.lineWidth = this.isPreview ? 1.5 : 2.5;
      ctx.stroke();
    }

    // Soft luminous halo
    if (this.settings.glow) {
      const glowRad = drawRadius * 2.15;
      const halo = ctx.createRadialGradient(x, y, drawRadius * 0.3, x, y, glowRad);
      halo.addColorStop(0, theme.glow);
      halo.addColorStop(1, 'rgba(255, 0, 0, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(x, y, glowRad, 0, Math.PI * 2);
      ctx.fill();
    }

    // Main crisp red dot
    ctx.beginPath();
    ctx.arc(x, y, drawRadius, 0, Math.PI * 2);
    if (isPrimary) {
      const grad = ctx.createRadialGradient(
        x - drawRadius * 0.25,
        y - drawRadius * 0.25,
        drawRadius * 0.12,
        x,
        y,
        drawRadius
      );
      grad.addColorStop(0, '#ff5952');
      grad.addColorStop(0.55, theme.dotCore);
      grad.addColorStop(1, theme.dotEdge);
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = theme.dotSecondary;
    }
    ctx.fill();

    // Optional center foveal pinpoint
    if (this.settings.pinpoint && isPrimary) {
      const pinR = Math.max(2, drawRadius * 0.16);
      ctx.beginPath();
      ctx.arc(x, y, pinR, 0, Math.PI * 2);
      ctx.fillStyle = theme.pinpoint;
      ctx.fill();
    }

    ctx.restore();
  }
}
