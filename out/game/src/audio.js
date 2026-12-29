// All sound is synthesised with WebAudio: stone rumble, sweeping swish,
// granite clack, and a small chime when an end is scored. No audio files.
export class SoundBank {
  constructor() { this.ctx = null; this.muted = false; }
  ensure() {
    if (this.ctx || this.muted) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      const len = this.ctx.sampleRate * 2;
      const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) { // pinkish noise for ice
        const white = Math.random() * 2 - 1;
        last = last * 0.94 + white * 0.06;
        data[i] = last * 3.2;
      }
      this.noise = buffer;
      this.slideGain = this.ctx.createGain(); this.slideGain.gain.value = 0;
      const slide = this.ctx.createBufferSource(); slide.buffer = buffer; slide.loop = true;
      const slideFilter = this.ctx.createBiquadFilter();
      slideFilter.type = 'lowpass'; slideFilter.frequency.value = 420;
      slide.connect(slideFilter).connect(this.slideGain).connect(this.ctx.destination);
      slide.start();
      this.sweepGain = this.ctx.createGain(); this.sweepGain.gain.value = 0;
      const sweep = this.ctx.createBufferSource(); sweep.buffer = buffer; sweep.loop = true;
      sweep.playbackRate.value = 1.7;
      const sweepFilter = this.ctx.createBiquadFilter();
      sweepFilter.type = 'bandpass'; sweepFilter.frequency.value = 2400; sweepFilter.Q.value = 0.7;
      sweep.connect(sweepFilter).connect(this.sweepGain).connect(this.ctx.destination);
      sweep.start();
    } catch { this.ctx = null; }
  }
  setSlide(level) {
    if (!this.ctx) return;
    this.slideGain.gain.setTargetAtTime(Math.min(0.16, level * 0.16), this.ctx.currentTime, 0.08);
  }
  setSweep(level) {
    if (!this.ctx) return;
    this.sweepGain.gain.setTargetAtTime(Math.min(0.12, level * 0.12), this.ctx.currentTime, 0.05);
  }
  clack(power) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource(); src.buffer = this.noise;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 1500 + power * 900; filter.Q.value = 6;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.25 + power * 0.55, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(t, Math.random()); src.stop(t + 0.2);
  }
  chime(good) {
    if (!this.ctx) return;
    const notes = good ? [523.25, 659.25, 783.99] : [392, 329.63];
    notes.forEach((freq, i) => {
      const t = this.ctx.currentTime + i * 0.13;
      const osc = this.ctx.createOscillator(); osc.type = 'sine'; osc.frequency.value = freq;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.14, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t); osc.stop(t + 0.75);
    });
  }
  toggleMute() {
    this.muted = !this.muted;
    if (this.ctx) { this.setSlide(0); this.setSweep(0); if (this.muted) this.ctx.suspend(); else this.ctx.resume(); }
    return this.muted;
  }
}
