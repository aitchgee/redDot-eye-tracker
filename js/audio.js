class SoundFeedback {
  constructor() {
    this.ctx = null;
    this.soundEnabled = true;
    this.hapticsEnabled = true;
  }

  configure({ sound, haptics }) {
    if (typeof sound === 'boolean') this.soundEnabled = sound;
    if (typeof haptics === 'boolean') this.hapticsEnabled = haptics;
  }

  unlock() {
    if (!this.soundEnabled) return;
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
    } catch {
      // Ignore if audio context cannot be initialized
    }
  }

  playTone(freq, duration = 0.14, volume = 0.08, type = 'sine', delay = 0) {
    if (!this.soundEnabled) return;
    this.unlock();
    if (!this.ctx) return;

    try {
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Ignore transient Web Audio errors
    }
  }

  vibrate(pattern) {
    if (!this.hapticsEnabled) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore on unsupported devices
      }
    }
  }

  playStart() {
    this.playTone(440, 0.14, 0.07, 'sine', 0);
    this.playTone(587.33, 0.22, 0.07, 'sine', 0.1);
    this.vibrate(25);
  }

  playPhaseChange() {
    this.playTone(523.25, 0.15, 0.06, 'sine', 0);
    this.playTone(659.25, 0.18, 0.05, 'sine', 0.09);
    this.vibrate([18, 40, 18]);
  }

  playJumpTick() {
    this.playTone(320, 0.055, 0.035, 'triangle', 0);
    this.vibrate(10);
  }

  playComplete() {
    this.playTone(523.25, 0.16, 0.08, 'sine', 0);
    this.playTone(659.25, 0.16, 0.08, 'sine', 0.12);
    this.playTone(783.99, 0.32, 0.09, 'sine', 0.24);
    this.vibrate([30, 50, 50]);
  }
}

export const feedback = new SoundFeedback();
