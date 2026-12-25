// Quiet, procedural ambience. Audio starts only after a user gesture.
export class Soundscape {
  context = null;
  muted = false;
  birdCountdown = 2;
  stepCountdown = 0;

  init() {
    if (this.context) { if (this.context.state === 'suspended') this.context.resume().catch(() => {}); return; }
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    const ctx = this.context = new Context();
    this.master = ctx.createGain(); this.master.gain.value = this.muted ? 0 : 0.7; this.master.connect(ctx.destination);
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), samples = buffer.getChannelData(0);
    let brown = 0;
    for (let i = 0; i < samples.length; i++) { brown = (brown + (Math.random() * 2 - 1) * 0.02) / 1.02; samples[i] = brown * 3.5; }
    this.noiseBuffer = buffer;
    const noise = ctx.createBufferSource(); noise.buffer = buffer; noise.loop = true;
    const windFilter = ctx.createBiquadFilter(); windFilter.type = 'lowpass'; windFilter.frequency.value = 600;
    this.wind = ctx.createGain(); this.wind.gain.value = 0.025;
    noise.connect(windFilter); windFilter.connect(this.wind); this.wind.connect(this.master); noise.start();
    const waterSource = ctx.createBufferSource(); waterSource.buffer = buffer; waterSource.loop = true; waterSource.playbackRate.value = 1.7;
    const waterFilter = ctx.createBiquadFilter(); waterFilter.type = 'bandpass'; waterFilter.frequency.value = 1900; waterFilter.Q.value = 0.4;
    this.water = ctx.createGain(); this.water.gain.value = 0;
    waterSource.connect(waterFilter); waterFilter.connect(this.water); this.water.connect(this.master); waterSource.start();
  }
  setMuted(value) {
    this.muted = value;
    if (this.context) this.master.gain.setTargetAtTime(value ? 0 : 0.7, this.context.currentTime, 0.07);
  }
  notes(notes, duration = 0.13, type = 'sine') {
    if (this.muted) return;
    try {
      this.init(); const ctx = this.context; if (!ctx) return;
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator(), gain = ctx.createGain(), start = ctx.currentTime + i * duration;
        osc.type = type; osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, start); gain.gain.exponentialRampToValueAtTime(0.08, start + 0.012); gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
        osc.connect(gain); gain.connect(this.master); osc.start(start); osc.stop(start + duration + 0.01);
      });
    } catch {}
  }
  footstep(wood = false, landing = false) {
    if (!this.context || this.muted) return;
    const ctx = this.context, source = ctx.createBufferSource(), gain = ctx.createGain(), filter = ctx.createBiquadFilter();
    source.buffer = this.noiseBuffer; source.playbackRate.value = wood ? 2.6 : 1.7;
    filter.type = 'lowpass'; filter.frequency.value = wood ? 1000 : 700;
    gain.gain.setValueAtTime(landing ? 0.25 : 0.1, ctx.currentTime); gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.13);
    source.connect(filter); filter.connect(gain); gain.connect(this.master); source.start(0, Math.random() * 2); source.stop(ctx.currentTime + 0.14);
  }
  chirp() {
    if (!this.context || this.muted) return;
    const ctx = this.context;
    for (let i = 0; i < 3; i++) {
      const osc = ctx.createOscillator(), gain = ctx.createGain(), pan = ctx.createStereoPanner();
      const start = ctx.currentTime + i * 0.16, freq = 2200 + Math.random() * 800;
      osc.frequency.setValueAtTime(freq, start); osc.frequency.exponentialRampToValueAtTime(freq * 1.4, start + 0.045); osc.frequency.exponentialRampToValueAtTime(freq * 0.9, start + 0.11);
      gain.gain.setValueAtTime(0.0001, start); gain.gain.exponentialRampToValueAtTime(0.012, start + 0.02); gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.13);
      pan.pan.value = Math.random() * 1.6 - 0.8;
      osc.connect(gain); gain.connect(pan); pan.connect(this.master); osc.start(start); osc.stop(start + 0.14);
    }
  }
  update(dt, time, { mode, moving, grounded, wood, waterDistance }) {
    if (!this.context) return;
    const ctx = this.context;
    const active = mode === 'playing' || mode === 'lobby';
    const background = active && !document.hidden ? 1 : 0.15;
    this.wind.gain.setTargetAtTime((0.025 + Math.sin(time * 0.3) * 0.009) * background, ctx.currentTime, 0.5);
    this.water.gain.setTargetAtTime(Math.max(0, 1 - waterDistance / 24) * 0.17 * background, ctx.currentTime, 0.3);
    this.birdCountdown -= dt;
    if (this.birdCountdown < 0 && active && !document.hidden) { this.chirp(); this.birdCountdown = 5 + Math.random() * 6; }
    this.stepCountdown -= dt;
    if (mode === 'playing' && moving && grounded && this.stepCountdown <= 0) { this.footstep(wood); this.stepCountdown = 0.31; }
  }
}
