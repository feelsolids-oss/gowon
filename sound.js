(function () {
  window.JinanTD = window.JinanTD || {};

  class SoundManager {
    constructor() {
      this.enabled = true;
      this.muted = false;
      this.volume = 0.7; // 0.0 ~ 1.0 (기본 70%)
      this.ctx = null;
      this.lastShootTime = 0;
      this.lastPopTime = 0;
      this.playCount = 0;
    }

    setVolume(vol) {
      const n = Number(vol);
      if (!Number.isFinite(n)) return this.volume;
      const normalized = n > 1 ? Math.min(100, Math.max(0, n)) / 100 : Math.min(1, Math.max(0, n));
      this.volume = Math.round(normalized * 100) / 100;
      return this.volume;
    }

    getVolumePercent() {
      return Math.round(this.volume * 100);
    }

    mute(isMuted = true) {
      this.muted = Boolean(isMuted);
      this.enabled = !this.muted;
      return this.muted;
    }

    isMuted() {
      return Boolean(this.muted || !this.enabled);
    }

    canPlay() {
      return Boolean(this.enabled && !this.muted && this.volume > 0);
    }

    ensureContext() {
      if (!this.canPlay()) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    tone({ freq = 440, endFreq = null, duration = 0.1, type = 'sine', volume = 0.12, delay = 0 }) {
      if (!this.canPlay()) return false;
      const scaledVolume = volume * this.volume;
      if (scaledVolume <= 0.0001) return false;

      const ctx = this.ensureContext();
      if (!ctx) return false;

      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(scaledVolume, now + Math.min(0.015, duration * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + duration + 0.02);
      this.playCount += 1;
      return true;
    }

    place() {
      this.tone({ freq: 350, endFreq: 560, duration: 0.09, type: 'triangle', volume: 0.14 });
      this.tone({ freq: 580, endFreq: 780, duration: 0.08, type: 'sine', volume: 0.1, delay: 0.05 });
    }

    upgrade() {
      [523.25, 659.25, 783.99, 1046.5].forEach((n, i) => {
        this.tone({ freq: n, duration: 0.11, type: 'triangle', volume: 0.12, delay: i * 0.055 });
      });
    }

    sell() {
      this.tone({ freq: 660, endFreq: 520, duration: 0.08, type: 'sine', volume: 0.1 });
      this.tone({ freq: 880, endFreq: 980, duration: 0.1, type: 'sine', volume: 0.09, delay: 0.06 });
    }

    shoot(towerType) {
      const now = performance.now();
      if (now - this.lastShootTime < 45) return;
      this.lastShootTime = now;

      switch (towerType) {
        case 'apple':
          this.tone({ freq: 540, endFreq: 310, duration: 0.06, type: 'triangle', volume: 0.06 });
          break;
        case 'watermelon':
          this.tone({ freq: 290, endFreq: 480, duration: 0.09, type: 'sine', volume: 0.075 });
          break;
        case 'pig':
          this.tone({ freq: 190, endFreq: 95, duration: 0.11, type: 'triangle', volume: 0.09 });
          break;
        case 'chili':
          this.tone({ freq: 940, endFreq: 620, duration: 0.065, type: 'sawtooth', volume: 0.045 });
          break;
        case 'shiitake':
          this.tone({ freq: 680, endFreq: 860, duration: 0.09, type: 'sine', volume: 0.06 });
          break;
        case 'redginseng':
          this.tone({ freq: 440, endFreq: 660, duration: 0.12, type: 'triangle', volume: 0.085 });
          break;
        default:
          this.tone({ freq: 480, endFreq: 320, duration: 0.06, type: 'sine', volume: 0.05 });
      }
    }

    splash() {
      this.tone({ freq: 175, endFreq: 68, duration: 0.14, type: 'triangle', volume: 0.085 });
    }

    kill() {
      this.tone({ freq: 620, endFreq: 880, duration: 0.07, type: 'sine', volume: 0.065 });
    }

    balloonPop() {
      const now = performance.now();
      if (now - (this.lastPopTime || 0) < 35) return;
      this.lastPopTime = now;
      this.tone({ freq: 780, endFreq: 185, duration: 0.055, type: 'sine', volume: 0.095 });
      this.tone({ freq: 1480, endFreq: 520, duration: 0.032, type: 'triangle', volume: 0.052, delay: 0.004 });
    }

    coin() {
      this.tone({ freq: 987.77, duration: 0.07, type: 'sine', volume: 0.08 });
      this.tone({ freq: 1318.5, duration: 0.12, type: 'sine', volume: 0.08, delay: 0.055 });
    }

    hurt() {
      this.tone({ freq: 260, endFreq: 130, duration: 0.18, type: 'sawtooth', volume: 0.1 });
    }

    waveStart() {
      [440, 554.37, 659.25].forEach((n, i) => {
        this.tone({ freq: n, duration: 0.14, type: 'triangle', volume: 0.12, delay: i * 0.075 });
      });
    }

    skillSpa() {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((n, i) => {
        this.tone({ freq: n, duration: 0.18, type: 'sine', volume: 0.11, delay: i * 0.045 });
      });
    }

    skillPagoda() {
      [392, 523.25, 659.25, 783.99].forEach((n, i) => {
        this.tone({ freq: n, duration: 0.2, type: 'triangle', volume: 0.12, delay: i * 0.06 });
      });
    }

    victory() {
      const melody = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
      const delays = [0, 0.1, 0.2, 0.32, 0.48, 0.6];
      melody.forEach((n, i) => {
        this.tone({ freq: n, duration: i === melody.length - 1 ? 0.35 : 0.13, type: 'triangle', volume: 0.13, delay: delays[i] });
      });
    }

    defeat() {
      [392, 349.23, 329.63, 261.63].forEach((n, i) => {
        this.tone({ freq: n, duration: 0.22, type: 'triangle', volume: 0.11, delay: i * 0.14 });
      });
    }

    error() {
      this.tone({ freq: 200, endFreq: 160, duration: 0.1, type: 'square', volume: 0.06 });
    }
  }

  window.JinanTD.SoundManager = SoundManager;
})();
