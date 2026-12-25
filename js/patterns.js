export const PATTERNS = [
  {
    id: 'horizontal',
    name: 'Horizontal',
    shortName: 'Horiz',
    category: 'pattern',
    description: 'Smooth side-to-side pursuit sweeps',
    icon: '↔'
  },
  {
    id: 'vertical',
    name: 'Vertical',
    shortName: 'Vert',
    category: 'pattern',
    description: 'Smooth up-and-down tracking sweeps',
    icon: '↕'
  },
  {
    id: 'diagonal',
    name: 'Diagonal',
    shortName: 'Diag',
    category: 'pattern',
    description: 'Alternating corner-to-corner sweeps',
    icon: '⤢'
  },
  {
    id: 'circle',
    name: 'Circle',
    shortName: 'Circle',
    category: 'pattern',
    description: 'Continuous circular orbit tracking',
    icon: '◯'
  },
  {
    id: 'figure8',
    name: 'Figure 8',
    shortName: 'Fig-8',
    category: 'pattern',
    description: 'Smooth infinity loop across both hemispheres',
    icon: '∞'
  },
  {
    id: 'box',
    name: 'Box Trace',
    shortName: 'Box',
    category: 'pattern',
    description: 'Full perimeter edge-to-edge scanning',
    icon: '▢'
  },
  {
    id: 'spiral',
    name: 'Spiral',
    shortName: 'Spiral',
    category: 'pattern',
    description: 'Expanding and contracting radial orbit',
    icon: '◎'
  },
  {
    id: 'random_smooth',
    name: 'Random Wander',
    shortName: 'Wander',
    category: 'random',
    description: 'Unpredictable smooth curved motion',
    icon: '〰'
  },
  {
    id: 'random_saccade',
    name: 'Random Jumps',
    shortName: 'Jumps',
    category: 'random',
    description: 'Rapid saccade jumps to random targets',
    icon: '✦'
  },
  {
    id: 'structured_saccade',
    name: 'Structured Jumps',
    shortName: 'Targets',
    category: 'random',
    description: 'Rapid alternating left/right, up/down & corners',
    icon: '✣'
  },
  {
    id: 'peripheral',
    name: 'Peripheral Focus',
    shortName: 'Periph',
    category: 'random',
    description: 'Hold center gaze while spotting outer red dots',
    icon: '◉'
  }
];

export const ROUTINES = [
  {
    id: 'warmup',
    name: 'Daily Warmup',
    durationSec: 120,
    badge: '2 min',
    description: 'Gentle smooth pursuit across all primary axes to loosen eye muscles.',
    steps: [
      { pattern: 'horizontal', duration: 30, speed: 0.9 },
      { pattern: 'vertical', duration: 30, speed: 0.9 },
      { pattern: 'circle', duration: 30, speed: 0.95 },
      { pattern: 'figure8', duration: 30, speed: 1.0 }
    ]
  },
  {
    id: 'pursuit',
    name: 'Smooth Pursuit Focus',
    durationSec: 180,
    badge: '3 min',
    description: 'Sustained tracking through infinity loops, diagonals, spirals, and organic drift.',
    steps: [
      { pattern: 'figure8', duration: 45, speed: 1.05 },
      { pattern: 'diagonal', duration: 45, speed: 1.05 },
      { pattern: 'spiral', duration: 45, speed: 1.0 },
      { pattern: 'random_smooth', duration: 45, speed: 1.05 }
    ]
  },
  {
    id: 'saccades',
    name: 'Reflex & Saccades',
    durationSec: 120,
    badge: '2 min',
    description: 'Fast eye-jump precision and peripheral awareness drills.',
    steps: [
      { pattern: 'structured_saccade', duration: 40, speed: 1.0 },
      { pattern: 'random_saccade', duration: 40, speed: 1.05 },
      { pattern: 'peripheral', duration: 40, speed: 1.0 }
    ]
  },
  {
    id: 'complete',
    name: 'Complete Eye Gym',
    durationSec: 300,
    badge: '5 min',
    description: 'Full-spectrum training combining smooth pursuit, scanning, wander, and saccades.',
    steps: [
      { pattern: 'horizontal', duration: 45, speed: 0.95 },
      { pattern: 'vertical', duration: 45, speed: 0.95 },
      { pattern: 'figure8', duration: 60, speed: 1.05 },
      { pattern: 'box', duration: 45, speed: 1.0 },
      { pattern: 'random_smooth', duration: 45, speed: 1.05 },
      { pattern: 'random_saccade', duration: 60, speed: 1.05 }
    ]
  }
];

export function getPatternMeta(id) {
  return PATTERNS.find((p) => p.id === id) || PATTERNS[0];
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function randomPoint(margin = 0.92) {
  return {
    u: (Math.random() * 2 - 1) * margin,
    v: (Math.random() * 2 - 1) * margin
  };
}

function randomFarPoint(prev, minDist = 0.72, margin = 0.92) {
  let best = randomPoint(margin);
  let bestDist = 0;
  for (let i = 0; i < 16; i += 1) {
    const candidate = randomPoint(margin);
    const dist = Math.hypot(candidate.u - prev.u, candidate.v - prev.v);
    if (dist >= minDist) return candidate;
    if (dist > bestDist) {
      bestDist = dist;
      best = candidate;
    }
  }
  return best;
}

function randomPeripheralPoint(prev) {
  let best = { u: 0.85, v: 0 };
  let bestDist = 0;
  for (let i = 0; i < 12; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 0.72 + Math.random() * 0.22;
    const candidate = {
      u: clamp(Math.cos(angle) * radius * 1.05, -0.92, 0.92),
      v: clamp(Math.sin(angle) * radius * 1.05, -0.92, 0.92)
    };
    const dist = Math.hypot(candidate.u - prev.u, candidate.v - prev.v);
    if (dist >= 0.75) return candidate;
    if (dist > bestDist) {
      bestDist = dist;
      best = candidate;
    }
  }
  return best;
}

const STRUCTURED_TARGETS = [
  { u: -0.9, v: 0 },
  { u: 0.9, v: 0 },
  { u: -0.9, v: 0 },
  { u: 0.9, v: 0 },
  { u: 0, v: -0.88 },
  { u: 0, v: 0.88 },
  { u: 0, v: -0.88 },
  { u: 0, v: 0.88 },
  { u: -0.86, v: -0.82 },
  { u: 0.86, v: 0.82 },
  { u: 0.86, v: -0.82 },
  { u: -0.86, v: 0.82 }
];

/**
 * Creates stateful motion generators for 1..N dots.
 * Coordinates returned by update() are normalized u, v in [-1, 1]
 * plus aspectMode ('fill' or 'square') so circles stay true circles.
 */
export class PatternController {
  constructor(patternId = 'figure8', dotCount = 1) {
    this.patternId = patternId;
    this.dotCount = dotCount;
    this.time = 0;
    this.dots = [];
    this.reset(patternId, dotCount);
  }

  reset(patternId = this.patternId, dotCount = this.dotCount) {
    this.patternId = patternId;
    this.dotCount = Math.max(1, Math.min(5, dotCount));
    this.time = 0;
    this.dots = [];

    for (let i = 0; i < this.dotCount; i += 1) {
      const startPt =
        this.patternId === 'peripheral'
          ? randomPeripheralPoint({ u: 0, v: 0 })
          : i === 0
            ? { u: 0, v: 0 }
            : randomPoint(0.8);
      const nextPt = randomFarPoint(startPt, 0.65, 0.9);
      const ctrl1 = randomPoint(0.95);
      const ctrl2 = randomPoint(0.95);

      this.dots.push({
        id: i,
        primary: i === 0,
        u: startPt.u,
        v: startPt.v,
        // For random smooth cubic Bezier segments
        p0: { ...startPt },
        p1: ctrl1,
        p2: ctrl2,
        p3: nextPt,
        segT: 0,
        segDuration: 1.5 + Math.random() * 0.7,
        // For saccades
        holdTimer: i * 0.28,
        targetIndex: i * 3,
        pulse: 0,
        trail: []
      });
    }

    // Place initial positions cleanly at t = 0
    this.update(0, 1.0);
  }

  setDotCount(count) {
    if (count !== this.dotCount) {
      this.reset(this.patternId, count);
    }
  }

  setPattern(patternId) {
    if (patternId !== this.patternId) {
      this.reset(patternId, this.dotCount);
    }
  }

  evaluateDeterministic(patternId, t, dotIndex, dotCount) {
    const phaseOffset = (dotIndex / Math.max(1, dotCount)) * Math.PI * 2;
    const laneOffset = dotCount > 1
      ? ((dotIndex / (dotCount - 1)) - 0.5) * 0.85
      : 0;

    switch (patternId) {
      case 'horizontal': {
        const phase = t * 1.75 + phaseOffset * 0.45;
        return {
          u: Math.sin(phase) * 0.94,
          v: laneOffset,
          square: false
        };
      }
      case 'vertical': {
        const phase = t * 1.75 + phaseOffset * 0.45;
        return {
          u: laneOffset,
          v: Math.sin(phase) * 0.94,
          square: false
        };
      }
      case 'diagonal': {
        const phase = t * 1.65 + phaseOffset * 0.5;
        const cycle = Math.floor(phase / (Math.PI * 2));
        const s = Math.sin(phase) * 0.92;
        const dir = cycle % 2 === 0 ? 1 : -1;
        return {
          u: s,
          v: s * dir,
          square: false
        };
      }
      case 'circle': {
        const angle = t * 1.7 + phaseOffset;
        return {
          u: Math.cos(angle) * 0.88,
          v: Math.sin(angle) * 0.88,
          square: true
        };
      }
      case 'figure8': {
        const phase = t * 1.45 + phaseOffset;
        return {
          u: Math.sin(phase) * 0.92,
          v: Math.sin(phase * 2) * 0.68,
          square: false
        };
      }
      case 'box': {
        const corners = [
          { u: -0.9, v: -0.88 },
          { u: 0.9, v: -0.88 },
          { u: 0.9, v: 0.88 },
          { u: -0.9, v: 0.88 }
        ];
        const total = ((t * 0.95) + (dotIndex / Math.max(1, dotCount)) * 4) % 4;
        const idx = Math.floor(total);
        const frac = easeInOutCubic(total - idx);
        const a = corners[idx];
        const b = corners[(idx + 1) % 4];
        return {
          u: a.u + (b.u - a.u) * frac,
          v: a.v + (b.v - a.v) * frac,
          square: false
        };
      }
      case 'spiral': {
        const angle = t * 2.1 + phaseOffset;
        const radialWave = 0.5 - 0.5 * Math.cos(t * 0.48 + dotIndex * 0.9);
        const radius = 0.14 + 0.78 * radialWave;
        return {
          u: Math.cos(angle) * radius,
          v: Math.sin(angle) * radius,
          square: true
        };
      }
      default:
        return { u: 0, v: 0, square: false };
    }
  }

  update(dt, speed = 1.0) {
    const safeSpeed = clamp(speed, 0.2, 2.8);
    this.time += dt * safeSpeed;
    let anyJump = false;

    const isDeterministic = [
      'horizontal', 'vertical', 'diagonal', 'circle', 'figure8', 'box', 'spiral'
    ].includes(this.patternId);

    for (let i = 0; i < this.dots.length; i += 1) {
      const dot = this.dots[i];
      dot.pulse = Math.max(0, dot.pulse - dt * 3.4);

      if (isDeterministic) {
        const pos = this.evaluateDeterministic(this.patternId, this.time, i, this.dots.length);
        dot.u = pos.u;
        dot.v = pos.v;
        dot.square = pos.square;
      } else if (this.patternId === 'random_smooth') {
        dot.square = false;
        dot.segT += (dt * safeSpeed) / dot.segDuration;
        if (dot.segT >= 1) {
          // Maintain C1 tangent continuity by reflecting previous p2 around p3
          const newP0 = { ...dot.p3 };
          const tangentU = dot.p3.u - dot.p2.u;
          const tangentV = dot.p3.v - dot.p2.v;
          const newP1 = {
            u: clamp(newP0.u + tangentU * 0.85, -0.96, 0.96),
            v: clamp(newP0.v + tangentV * 0.85, -0.96, 0.96)
          };
          const newP3 = randomFarPoint(newP0, 0.6, 0.92);
          const newP2 = {
            u: clamp(newP3.u + (Math.random() * 2 - 1) * 0.55, -0.96, 0.96),
            v: clamp(newP3.v + (Math.random() * 2 - 1) * 0.55, -0.96, 0.96)
          };
          dot.p0 = newP0;
          dot.p1 = newP1;
          dot.p2 = newP2;
          dot.p3 = newP3;
          dot.segT = dot.segT - 1;
          const segDist = Math.hypot(newP3.u - newP0.u, newP3.v - newP0.v);
          dot.segDuration = clamp(0.85 + segDist * 0.95, 0.95, 2.2);
        }
        const t = clamp(dot.segT, 0, 1);
        const mt = 1 - t;
        dot.u =
          mt * mt * mt * dot.p0.u +
          3 * mt * mt * t * dot.p1.u +
          3 * mt * t * t * dot.p2.u +
          t * t * t * dot.p3.u;
        dot.v =
          mt * mt * mt * dot.p0.v +
          3 * mt * mt * t * dot.p1.v +
          3 * mt * t * t * dot.p2.v +
          t * t * t * dot.p3.v;
      } else if (
        this.patternId === 'random_saccade' ||
        this.patternId === 'structured_saccade' ||
        this.patternId === 'peripheral'
      ) {
        dot.square = false;
        const holdDuration = clamp(1.25 / safeSpeed, 0.38, 3.0);
        dot.holdTimer -= dt;
        if (dot.holdTimer <= 0) {
          dot.holdTimer = holdDuration * (this.patternId === 'random_saccade' ? (0.85 + Math.random() * 0.3) : 1);
          let next;
          if (this.patternId === 'structured_saccade') {
            next = STRUCTURED_TARGETS[dot.targetIndex % STRUCTURED_TARGETS.length];
            dot.targetIndex += 1;
          } else if (this.patternId === 'peripheral') {
            next = randomPeripheralPoint({ u: dot.u, v: dot.v });
          } else {
            next = randomFarPoint({ u: dot.u, v: dot.v }, 0.72, 0.9);
          }
          dot.u = next.u;
          dot.v = next.v;
          dot.pulse = 1;
          dot.trail = [];
          if (i === 0) anyJump = true;
        }
      }
    }

    return {
      dots: this.dots,
      jumped: anyJump,
      showCenterAnchor: this.patternId === 'peripheral',
      isSaccade:
        this.patternId === 'random_saccade' ||
        this.patternId === 'structured_saccade' ||
        this.patternId === 'peripheral'
    };
  }
}
