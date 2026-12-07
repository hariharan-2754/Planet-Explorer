/**
 * SoundFX - Procedural Web Audio API synthesizer for G0381: Planet Explorer.
 * Produces crisp retro-modern sci-fi feedback without external audio files.
 */
(function (global) {
  'use strict';

  class SoundFX {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }

    init() {
      try {
        if (!this.ctx) {
          const AudioCtx = global.AudioContext || global.webkitAudioContext;
          if (AudioCtx) {
            this.ctx = new AudioCtx();
          }
        }
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
      } catch (_) {
        this.ctx = null;
      }
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
    }

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }

    playTone(freq, duration, type = 'sine', volume = 0.12, delay = 0, slideTo = null) {
      if (this.muted) return;
      try {
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime + delay;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        if (slideTo !== null) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
        }

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(volume, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + duration + 0.02);
      } catch (_) {
        // Ignore Web Audio errors so UI interactions never fail
      }
    }

    scanStart() {
      this.playTone(440, 0.14, 'sine', 0.1, 0, 880);
      this.playTone(660, 0.14, 'triangle', 0.07, 0.07, 1040);
    }

    collectData() {
      this.playTone(587.33, 0.1, 'sine', 0.12, 0);
      this.playTone(880, 0.15, 'triangle', 0.12, 0.07);
    }

    correctAnswer() {
      this.playTone(523.25, 0.12, 'triangle', 0.13, 0);
      this.playTone(659.25, 0.12, 'triangle', 0.13, 0.09);
      this.playTone(783.99, 0.22, 'sine', 0.14, 0.18);
    }

    wrongAnswer() {
      this.playTone(240, 0.16, 'sawtooth', 0.08, 0, 170);
      this.playTone(180, 0.2, 'sawtooth', 0.07, 0.12, 130);
    }

    hitObstacle() {
      this.playTone(135, 0.22, 'sawtooth', 0.14, 0, 55);
      this.playTone(95, 0.24, 'square', 0.09, 0.03, 45);
    }

    levelComplete() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        this.playTone(n, idx === notes.length - 1 ? 0.35 : 0.14, 'triangle', 0.13, idx * 0.1);
      });
    }

    gameOver() {
      const notes = [392.0, 349.23, 311.13, 261.63];
      notes.forEach((n, idx) => {
        this.playTone(n, 0.24, 'sawtooth', 0.08, idx * 0.15);
      });
    }

    uiClick() {
      this.playTone(620, 0.05, 'sine', 0.06, 0, 740);
    }
  }

  global.SoundFX = SoundFX;
})(window);
