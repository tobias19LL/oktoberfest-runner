export class AudioEngine {
  constructor() {
    this.enabled = true;
    this.context = null;
    this.master = null;
    this.musicTimer = null;
    this.step = 0;
  }

  async unlock() {
    if (!this.enabled) {
      return;
    }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      return;
    }
    if (!this.context) {
      this.context = new AudioContextClass();
      this.master = this.context.createGain();
      this.master.gain.value = 0.7;
      this.master.connect(this.context.destination);
    }
    if (this.context.state === 'suspended') {
      await this.context.resume();
    }
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    if (this.master && this.context) {
      this.master.gain.setTargetAtTime(enabled ? 0.7 : 0, this.context.currentTime, 0.02);
    }
    if (!enabled) {
      this.stopMusic();
    }
  }

  tone(frequency, duration, options = {}) {
    if (!this.enabled || !this.context || !this.master || this.context.state !== 'running') {
      return;
    }
    const start = this.context.currentTime + (options.delay || 0);
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = options.type || 'sine';
    oscillator.frequency.setValueAtTime(frequency, start);
    if (options.endFrequency) {
      oscillator.frequency.exponentialRampToValueAtTime(options.endFrequency, start + duration);
    }
    const volume = options.volume || 0.04;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(this.master);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }

  play(name) {
    if (!this.enabled) {
      return;
    }
    this.unlock().then(() => {
      if (name === 'collect') {
        this.tone(880, 0.09, { type: 'sine', volume: 0.07 });
        this.tone(1320, 0.14, { type: 'sine', volume: 0.05, delay: 0.07 });
      } else if (name === 'life') {
        this.tone(659, 0.12, { type: 'triangle', volume: 0.06 });
        this.tone(880, 0.12, { type: 'triangle', volume: 0.06, delay: 0.1 });
        this.tone(1175, 0.2, { type: 'triangle', volume: 0.05, delay: 0.2 });
      } else if (name === 'magnet') {
        this.tone(440, 0.16, { type: 'sine', volume: 0.05, endFrequency: 880 });
        this.tone(660, 0.2, { type: 'sine', volume: 0.05, endFrequency: 1320, delay: 0.12 });
      } else if (name === 'lifeLost') {
        this.tone(240, 0.22, { type: 'sawtooth', volume: 0.05, endFrequency: 120 });
      } else if (name === 'jump') {
        this.tone(280, 0.18, { type: 'triangle', endFrequency: 620, volume: 0.05 });
      } else if (name === 'crash') {
        this.tone(130, 0.38, { type: 'sawtooth', endFrequency: 55, volume: 0.09 });
        this.tone(75, 0.45, { type: 'square', volume: 0.04, delay: 0.05 });
      } else if (name === 'move') {
        this.tone(380, 0.045, { type: 'triangle', volume: 0.025 });
      } else if (name === 'start') {
        this.tone(523, 0.1, { type: 'square', volume: 0.04 });
        this.tone(659, 0.1, { type: 'square', volume: 0.04, delay: 0.1 });
        this.tone(784, 0.18, { type: 'square', volume: 0.04, delay: 0.2 });
      }
    }).catch(() => {});
  }

  async startMusic() {
    if (!this.enabled || this.musicTimer) {
      return;
    }
    await this.unlock();
    if (!this.context || !this.enabled || this.musicTimer) {
      return;
    }
    this.step = 0;
    this.musicTick();
    this.musicTimer = window.setInterval(() => this.musicTick(), 240);
  }

  stopMusic() {
    if (this.musicTimer) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  musicTick() {
    if (!this.enabled || !this.context || this.context.state !== 'running') {
      return;
    }
    const melody = [523, 659, 784, 659, 523, 659, 784, 880, 784, 659, 523, 587, 659, 523, 587, 392];
    const bass = [131, 131, 175, 175, 131, 131, 196, 196];
    const step = this.step % melody.length;
    if (step % 2 === 0) {
      this.tone(melody[step], 0.16, { type: 'square', volume: 0.018 });
    }
    if (step % 2 === 0) {
      this.tone(bass[(step / 2) % bass.length], 0.2, { type: 'triangle', volume: 0.035 });
    }
    if (step % 4 === 2) {
      this.tone(1046, 0.045, { type: 'square', volume: 0.012 });
    }
    this.step += 1;
  }
}
