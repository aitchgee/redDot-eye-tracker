import { PATTERNS, ROUTINES, getPatternMeta } from './patterns.js';
import { DotCanvasEngine } from './engine.js';
import { feedback } from './audio.js';
import {
  loadSettings,
  saveSettings,
  loadHistory,
  recordSession,
  clearHistory,
  computeStats
} from './storage.js';

const el = (id) => document.getElementById(id);

const state = {
  settings: loadSettings(),
  history: loadHistory(),
  activeSession: null, // { type: 'custom'|'routine', routine, stepIndex, stepElapsed, elapsedSec, totalDuration, paused, modeLabel }
  hudTimeout: null,
  toastTimeout: null,
  tickInterval: null,
  wakeLock: null,
  deferredInstallPrompt: null,
  lastSessionStarter: null
};

let previewEngine = null;
let sessionEngine = null;

function formatClock(totalSec) {
  const s = Math.max(0, Math.ceil(totalSec));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatReadableDuration(sec) {
  const s = Math.max(0, Math.round(sec));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  if (mins === 0) return `${rem}s`;
  return `${mins}m ${String(rem).padStart(2, '0')}s`;
}

function formatDateLabel(iso) {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit'
    });
  } catch {
    return '';
  }
}

/* ========================
   WAKE LOCK & FULLSCREEN
   ======================== */
async function requestWakeLock() {
  if (!('wakeLock' in navigator)) return;
  try {
    if (state.wakeLock) return;
    state.wakeLock = await navigator.wakeLock.request('screen');
    state.wakeLock.addEventListener('release', () => {
      state.wakeLock = null;
    });
  } catch {
    // Wake lock not permitted or unsupported
  }
}

async function releaseWakeLock() {
  if (!state.wakeLock) return;
  try {
    await state.wakeLock.release();
  } catch {
    // Ignore
  } finally {
    state.wakeLock = null;
  }
}

function canFullscreen() {
  return Boolean(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
}

async function toggleFullscreen() {
  try {
    if (!document.fullscreenElement && !document.webkitFullscreenElement) {
      if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      } else if (document.documentElement.webkitRequestFullscreen) {
        document.documentElement.webkitRequestFullscreen();
      }
    } else if (document.exitFullscreen) {
      await document.exitFullscreen();
    } else if (document.webkitExitFullscreen) {
      document.webkitExitFullscreen();
    }
  } catch {
    // Ignore fullscreen rejections on iOS Safari
  }
  updateFullscreenButton();
}

function updateFullscreenButton() {
  const btn = el('fullscreen-btn');
  if (!btn) return;
  if (!canFullscreen()) {
    btn.classList.add('hidden');
    return;
  }
  const active = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  btn.textContent = active ? 'Exit Full' : 'Fullscreen';
}

/* ========================
   RENDER SETUP UI
   ======================== */
function buildPatternGrids() {
  const smoothGrid = el('pattern-grid-smooth');
  const randomGrid = el('pattern-grid-random');
  smoothGrid.innerHTML = '';
  randomGrid.innerHTML = '';

  PATTERNS.forEach((pattern) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pattern-btn';
    btn.dataset.pattern = pattern.id;
    btn.setAttribute('role', 'radio');
    btn.innerHTML = `
      <span class="pattern-icon" aria-hidden="true">${pattern.icon}</span>
      <span class="pattern-name">${pattern.name}</span>
    `;
    btn.addEventListener('click', () => {
      updateSetting('pattern', pattern.id);
    });

    if (pattern.category === 'pattern') {
      smoothGrid.appendChild(btn);
    } else {
      randomGrid.appendChild(btn);
    }
  });
}

function buildQuickPatternStrip() {
  const container = el('quick-patterns');
  container.innerHTML = '';

  PATTERNS.forEach((pattern) => {
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'quick-pill';
    pill.dataset.pattern = pattern.id;
    pill.textContent = `${pattern.icon} ${pattern.shortName}`;
    pill.addEventListener('click', () => {
      if (!state.activeSession || state.activeSession.type !== 'custom') return;
      updateSetting('pattern', pattern.id);
      sessionEngine.configure({ pattern: pattern.id }, true);
      state.activeSession.modeLabel = getPatternMeta(pattern.id).name;
      syncSessionUI();
    });
    container.appendChild(pill);
  });
}

function buildRoutinesList() {
  const container = el('routines-list');
  container.innerHTML = '';

  ROUTINES.forEach((routine) => {
    const card = document.createElement('article');
    card.className = 'routine-card';

    const stepsHtml = routine.steps
      .map((step) => {
        const meta = getPatternMeta(step.pattern);
        return `<span class="step-pill">${meta.icon} ${meta.shortName} · ${step.duration}s</span>`;
      })
      .join('');

    card.innerHTML = `
      <div class="routine-head">
        <h3 class="routine-title">${routine.name}</h3>
        <span class="routine-badge">${routine.badge}</span>
      </div>
      <p class="routine-desc">${routine.description}</p>
      <div class="routine-steps">${stepsHtml}</div>
      <button type="button" class="btn-routine-start">▶ Start ${routine.name}</button>
    `;

    card.querySelector('.btn-routine-start').addEventListener('click', () => {
      startRoutineSession(routine);
    });

    container.appendChild(card);
  });
}

function syncSettingsUI() {
  const s = state.settings;
  const meta = getPatternMeta(s.pattern);

  // Pattern buttons
  document.querySelectorAll('.pattern-btn').forEach((btn) => {
    const active = btn.dataset.pattern === s.pattern;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-checked', String(active));
  });

  // Preview metadata
  el('preview-pattern-name').textContent = meta.name;
  el('preview-pattern-desc').textContent = meta.description;
  el('preview-speed-pill').textContent = `${s.speed.toFixed(1)}×`;

  // Sliders
  el('speed-slider').value = String(s.speed);
  el('speed-value').textContent = `${s.speed.toFixed(1)}×`;
  el('size-slider').value = String(s.dotSize);
  el('size-value').textContent = `${s.dotSize} px`;

  // Dot count
  el('dot-count-group').querySelectorAll('.chip-btn').forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.value) === s.dotCount);
  });
  el('dot-count-hint').textContent =
    s.dotCount === 1 ? 'Single focus target' : `1 primary + ${s.dotCount - 1} secondary`;

  // Duration
  el('duration-group').querySelectorAll('.chip-btn').forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.value) === s.duration);
  });

  // Themes
  el('theme-group').querySelectorAll('.theme-swatch').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.theme === s.theme);
  });

  // Toggles
  el('toggle-trail').checked = Boolean(s.trail);
  el('toggle-pinpoint').checked = Boolean(s.pinpoint);
  el('toggle-glow').checked = Boolean(s.glow);
  el('toggle-sound').checked = Boolean(s.sound);
  el('toggle-haptics').checked = Boolean(s.haptics);

  feedback.configure({ sound: s.sound, haptics: s.haptics });

  if (previewEngine) {
    previewEngine.configure(s);
  }
}

function updateSetting(key, value) {
  state.settings = { ...state.settings, [key]: value };
  saveSettings(state.settings);
  syncSettingsUI();
}

function syncStatsUI() {
  const stats = computeStats(state.history);
  el('header-streak').textContent = `${stats.streak}d`;
  el('stat-streak').textContent = String(stats.streak);
  el('stat-sessions').textContent = String(stats.totalSessions);
  el('stat-minutes').textContent =
    stats.totalMinutes > 0 ? `${stats.totalMinutes}m` : `${stats.totalSeconds}s`;

  const list = el('history-list');
  if (state.history.length === 0) {
    list.innerHTML = '<div class="history-empty">No sessions yet. Start a 2-minute training session to build your streak!</div>';
    return;
  }

  list.innerHTML = state.history
    .slice(0, 25)
    .map(
      (item) => `
      <div class="history-row">
        <div>
          <div class="history-mode">${item.modeLabel}</div>
          <div class="history-date">${formatDateLabel(item.timestamp)}</div>
        </div>
        <div class="history-dur">${formatReadableDuration(item.durationSec)}</div>
      </div>
    `
    )
    .join('');
}

/* ========================
   ACTIVE SESSION ENGINE
   ======================== */
function showToast(message) {
  const toast = el('phase-toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(state.toastTimeout);
  state.toastTimeout = setTimeout(() => {
    toast.classList.remove('show');
  }, 1900);
}

function scheduleHudFade() {
  clearTimeout(state.hudTimeout);
  el('session-hud').classList.remove('faded');
  state.hudTimeout = setTimeout(() => {
    if (state.activeSession && !state.activeSession.paused) {
      el('session-hud').classList.add('faded');
    }
  }, 2600);
}

function syncSessionUI() {
  const sess = state.activeSession;
  if (!sess) return;

  const currentPatternId =
    sess.type === 'routine'
      ? sess.routine.steps[sess.stepIndex].pattern
      : state.settings.pattern;
  const meta = getPatternMeta(currentPatternId);

  if (sess.type === 'routine') {
    el('hud-pattern-label').textContent = `${sess.stepIndex + 1}/${sess.routine.steps.length} · ${meta.name}`;
    el('pause-subtitle').textContent = `${sess.routine.name} · ${meta.name}`;
    el('quick-patterns-wrap').classList.add('hidden');
  } else {
    el('hud-pattern-label').textContent = meta.name;
    el('pause-subtitle').textContent = `${meta.name} · ${sess.speed.toFixed(1)}×`;
    el('quick-patterns-wrap').classList.remove('hidden');
    el('quick-patterns').querySelectorAll('.quick-pill').forEach((pill) => {
      pill.classList.toggle('active', pill.dataset.pattern === currentPatternId);
    });
  }

  el('pause-speed-val').textContent = `${sess.speed.toFixed(1)}×`;

  if (sess.totalDuration > 0) {
    const remaining = Math.max(0, sess.totalDuration - sess.elapsedSec);
    el('hud-timer').textContent = formatClock(remaining);
  } else {
    el('hud-timer').textContent = formatClock(sess.elapsedSec);
  }

  el('hud-tap-hint').classList.toggle('hidden', sess.paused);
  el('pause-dock').classList.toggle('hidden', !sess.paused);
}

function enterSessionView() {
  if (previewEngine) previewEngine.pause();
  el('home-view').classList.remove('active');
  el('session-view').classList.add('active');
  document.body.classList.add('session-active');
  el('complete-modal').classList.add('hidden');
  updateFullscreenButton();
  requestWakeLock();
}

function exitSessionView() {
  clearInterval(state.tickInterval);
  clearTimeout(state.hudTimeout);
  clearTimeout(state.toastTimeout);
  state.tickInterval = null;
  if (sessionEngine) sessionEngine.stop();
  state.activeSession = null;

  el('session-view').classList.remove('active');
  el('home-view').classList.add('active');
  document.body.classList.remove('session-active');
  el('pause-dock').classList.add('hidden');
  el('phase-toast').classList.remove('show');
  releaseWakeLock();

  if (document.fullscreenElement && document.exitFullscreen) {
    document.exitFullscreen().catch(() => {});
  }

  if (previewEngine) {
    previewEngine.resize();
    previewEngine.resume();
  }
}

function startSessionLoop() {
  clearInterval(state.tickInterval);
  let lastTick = performance.now();

  state.tickInterval = setInterval(() => {
    const sess = state.activeSession;
    if (!sess) return;
    const now = performance.now();
    const dt = (now - lastTick) / 1000;
    lastTick = now;

    if (sess.paused || (sessionEngine && sessionEngine.countdownRemaining > 0)) {
      return;
    }

    sess.elapsedSec += dt;

    // Handle routine step transitions
    if (sess.type === 'routine') {
      sess.stepElapsed += dt;
      const currentStep = sess.routine.steps[sess.stepIndex];
      if (sess.stepElapsed >= currentStep.duration) {
        if (sess.stepIndex + 1 < sess.routine.steps.length) {
          sess.stepIndex += 1;
          sess.stepElapsed = 0;
          const nextStep = sess.routine.steps[sess.stepIndex];
          sess.speed = nextStep.speed;
          sessionEngine.configure(
            { pattern: nextStep.pattern, speed: nextStep.speed },
            true
          );
          const meta = getPatternMeta(nextStep.pattern);
          feedback.playPhaseChange();
          showToast(`Next: ${meta.name}`);
          scheduleHudFade();
        }
      }
    }

    syncSessionUI();

    if (sess.totalDuration > 0 && sess.elapsedSec >= sess.totalDuration) {
      completeActiveSession();
    }
  }, 200);
}

function startCustomSession() {
  feedback.unlock();
  feedback.playStart();
  const s = state.settings;
  const meta = getPatternMeta(s.pattern);

  state.lastSessionStarter = () => startCustomSession();
  state.activeSession = {
    type: 'custom',
    routine: null,
    stepIndex: 0,
    stepElapsed: 0,
    elapsedSec: 0,
    totalDuration: s.duration,
    speed: s.speed,
    paused: false,
    modeLabel: meta.name
  };

  enterSessionView();
  sessionEngine.configure({ ...s }, true);
  sessionEngine.start({ countdownSec: 1.4 });
  syncSessionUI();
  scheduleHudFade();
  startSessionLoop();
}

function startRoutineSession(routine) {
  feedback.unlock();
  feedback.playStart();
  const firstStep = routine.steps[0];
  const s = state.settings;

  state.lastSessionStarter = () => startRoutineSession(routine);
  state.activeSession = {
    type: 'routine',
    routine,
    stepIndex: 0,
    stepElapsed: 0,
    elapsedSec: 0,
    totalDuration: routine.durationSec,
    speed: firstStep.speed,
    paused: false,
    modeLabel: routine.name
  };

  enterSessionView();
  sessionEngine.configure(
    {
      ...s,
      pattern: firstStep.pattern,
      speed: firstStep.speed,
      dotCount: 1
    },
    true
  );
  sessionEngine.start({ countdownSec: 1.4 });
  syncSessionUI();
  showToast(`1/${routine.steps.length}: ${getPatternMeta(firstStep.pattern).name}`);
  scheduleHudFade();
  startSessionLoop();
}

function pauseActiveSession() {
  if (!state.activeSession || state.activeSession.paused) return;
  state.activeSession.paused = true;
  sessionEngine.pause();
  clearTimeout(state.hudTimeout);
  el('session-hud').classList.remove('faded');
  syncSessionUI();
  releaseWakeLock();
}

function resumeActiveSession() {
  if (!state.activeSession || !state.activeSession.paused) return;
  feedback.unlock();
  state.activeSession.paused = false;
  sessionEngine.resume();
  syncSessionUI();
  scheduleHudFade();
  requestWakeLock();
}

function endActiveSessionEarly() {
  if (state.activeSession && state.activeSession.elapsedSec >= 5) {
    state.history = recordSession({
      modeLabel: state.activeSession.modeLabel,
      durationSec: state.activeSession.elapsedSec,
      completed: false
    });
    syncStatsUI();
  }
  exitSessionView();
}

function completeActiveSession() {
  const sess = state.activeSession;
  if (!sess) return;
  clearInterval(state.tickInterval);
  state.tickInterval = null;
  sess.paused = true;
  sessionEngine.pause();
  releaseWakeLock();
  feedback.playComplete();

  const trainedSec = sess.totalDuration || sess.elapsedSec;
  state.history = recordSession({
    modeLabel: sess.modeLabel,
    durationSec: trainedSec,
    completed: true
  });
  syncStatsUI();

  const stats = computeStats(state.history);
  el('summary-duration').textContent = formatReadableDuration(trainedSec);
  el('summary-streak').textContent = `${stats.streak} ${stats.streak === 1 ? 'day' : 'days'}`;
  el('complete-desc').textContent = `Finished ${sess.modeLabel}. Blink gently and gaze at a distant point for 20 seconds to relax your eyes.`;
  el('complete-modal').classList.remove('hidden');
}

function adjustSessionSpeed(delta) {
  const sess = state.activeSession;
  if (!sess) return;
  const next = Math.round(Math.min(2.4, Math.max(0.3, sess.speed + delta)) * 10) / 10;
  sess.speed = next;
  sessionEngine.configure({ speed: next });
  if (sess.type === 'custom') {
    updateSetting('speed', next);
  }
  syncSessionUI();
}

/* ========================
   EVENT BINDINGS
   ======================== */
function bindEvents() {
  // Start buttons
  el('start-btn').addEventListener('click', startCustomSession);
  el('preview-card').addEventListener('click', startCustomSession);
  el('preview-card').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      startCustomSession();
    }
  });

  // Tabs
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      document.querySelectorAll('.tab-btn').forEach((b) => {
        const active = b.dataset.tab === target;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', String(active));
      });
      el('tab-custom').classList.toggle('active', target === 'custom');
      el('tab-routines').classList.toggle('active', target === 'routines');
    });
  });

  // Sliders
  el('speed-slider').addEventListener('input', (e) => {
    updateSetting('speed', parseFloat(e.target.value));
  });
  el('size-slider').addEventListener('input', (e) => {
    updateSetting('dotSize', parseInt(e.target.value, 10));
  });

  // Dot count chips
  el('dot-count-group').addEventListener('click', (e) => {
    const btn = e.target.closest('.chip-btn');
    if (!btn) return;
    updateSetting('dotCount', parseInt(btn.dataset.value, 10));
  });

  // Duration chips
  el('duration-group').addEventListener('click', (e) => {
    const btn = e.target.closest('.chip-btn');
    if (!btn) return;
    updateSetting('duration', parseInt(btn.dataset.value, 10));
  });

  // Theme swatches
  el('theme-group').addEventListener('click', (e) => {
    const btn = e.target.closest('.theme-swatch');
    if (!btn) return;
    updateSetting('theme', btn.dataset.theme);
  });

  // Toggles
  el('toggle-trail').addEventListener('change', (e) => updateSetting('trail', e.target.checked));
  el('toggle-pinpoint').addEventListener('change', (e) => updateSetting('pinpoint', e.target.checked));
  el('toggle-glow').addEventListener('change', (e) => updateSetting('glow', e.target.checked));
  el('toggle-sound').addEventListener('change', (e) => {
    updateSetting('sound', e.target.checked);
    if (e.target.checked) feedback.unlock();
  });
  el('toggle-haptics').addEventListener('change', (e) => updateSetting('haptics', e.target.checked));

  // Active session canvas tap -> toggle pause
  el('session-canvas').addEventListener('click', () => {
    if (!state.activeSession) return;
    if (state.activeSession.paused) {
      resumeActiveSession();
    } else {
      pauseActiveSession();
    }
  });

  // Pause dock controls
  el('resume-session-btn').addEventListener('click', resumeActiveSession);
  el('end-session-btn').addEventListener('click', endActiveSessionEarly);
  el('speed-down-btn').addEventListener('click', () => adjustSessionSpeed(-0.1));
  el('speed-up-btn').addEventListener('click', () => adjustSessionSpeed(0.1));
  el('fullscreen-btn').addEventListener('click', toggleFullscreen);
  document.addEventListener('fullscreenchange', updateFullscreenButton);

  // Complete modal
  el('complete-done-btn').addEventListener('click', () => {
    el('complete-modal').classList.add('hidden');
    exitSessionView();
  });
  el('complete-again-btn').addEventListener('click', () => {
    el('complete-modal').classList.add('hidden');
    if (state.lastSessionStarter) {
      state.lastSessionStarter();
    } else {
      startCustomSession();
    }
  });

  // Stats modal
  el('stats-btn').addEventListener('click', () => {
    syncStatsUI();
    el('stats-modal').classList.remove('hidden');
  });
  el('close-stats-btn').addEventListener('click', () => {
    el('stats-modal').classList.add('hidden');
  });
  el('stats-modal').addEventListener('click', (e) => {
    if (e.target === el('stats-modal')) {
      el('stats-modal').classList.add('hidden');
    }
  });
  el('clear-history-btn').addEventListener('click', () => {
    clearHistory();
    state.history = [];
    syncStatsUI();
  });

  // Keyboard support for tablets / desktops
  window.addEventListener('keydown', (e) => {
    if (!state.activeSession) {
      if (e.key === 'Escape') {
        el('stats-modal').classList.add('hidden');
      }
      return;
    }
    if (e.key === ' ') {
      e.preventDefault();
      if (state.activeSession.paused) resumeActiveSession();
      else pauseActiveSession();
    } else if (e.key === 'Escape') {
      endActiveSessionEarly();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      adjustSessionSpeed(0.1);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      adjustSessionSpeed(-0.1);
    }
  });

  // Re-acquire wake lock when returning to tab during active session
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && state.activeSession && !state.activeSession.paused) {
      requestWakeLock();
    }
  });

  // PWA install prompt
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    state.deferredInstallPrompt = e;
    el('install-btn').classList.remove('hidden');
  });

  el('install-btn').addEventListener('click', async () => {
    if (!state.deferredInstallPrompt) return;
    state.deferredInstallPrompt.prompt();
    try {
      await state.deferredInstallPrompt.userChoice;
    } catch {
      // Ignore
    }
    state.deferredInstallPrompt = null;
    el('install-btn').classList.add('hidden');
  });
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Ignore SW registration failure in local file:// mode
    });
  }
}

function init() {
  buildPatternGrids();
  buildQuickPatternStrip();
  buildRoutinesList();

  previewEngine = new DotCanvasEngine(el('preview-canvas'), { isPreview: true });
  sessionEngine = new DotCanvasEngine(el('session-canvas'), {
    isPreview: false,
    onJump: () => feedback.playJumpTick()
  });

  bindEvents();
  syncSettingsUI();
  syncStatsUI();
  previewEngine.start();
  registerServiceWorker();
}

init();
