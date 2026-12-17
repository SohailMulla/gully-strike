// All sound is synthesised at runtime, so the build stays a static bundle with no assets.

export function createAudio() {
  let ctx = null;
  let master = null;
  let noiseBuf = null;
  let muted = false;
  let lastStep = 0;

  function ensure() {
    if (ctx) return ctx;
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch (e) {
      return null;
    }
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.32;
    master.connect(ctx.destination);
    const len = Math.floor(ctx.sampleRate * 0.7);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return ctx;
  }

  function noise(dur, type, freq, q, gain, sweepTo) {
    if (!ctx) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.playbackRate.value = 1;
    const filt = ctx.createBiquadFilter();
    filt.type = type;
    filt.frequency.setValueAtTime(freq, t);
    if (sweepTo) filt.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    filt.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    src.connect(filt).connect(g).connect(master);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    osc.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function shot(kind) {
    if (!ensure()) return;
    if (kind === 'sniper') {
      noise(0.4, 'lowpass', 1500, 0.7, 1.0, 220);
      tone(78, 0.5, 'sine', 0.7, 34);
    } else if (kind === 'pistol') {
      noise(0.17, 'lowpass', 2000, 0.8, 0.85, 320);
      tone(115, 0.2, 'triangle', 0.5, 52);
    } else if (kind === 'rifle') {
      noise(0.15, 'lowpass', 2300, 0.9, 0.8, 380);
      tone(92, 0.17, 'sine', 0.42, 46);
    } else if (kind === 'carbine') {
      noise(0.11, 'lowpass', 3000, 0.9, 0.65, 500);
      tone(132, 0.11, 'sine', 0.3, 70);
    } else if (kind === 'knife') {
      noise(0.14, 'bandpass', 900, 1.6, 0.45, 2600);
    } else {
      noise(0.14, 'lowpass', 2200, 0.8, 0.7, 400);
    }
  }

  return {
    init() {
      const c = ensure();
      if (c && c.state === 'suspended') c.resume();
    },
    setMuted(v) {
      muted = v;
      if (master) master.gain.value = v ? 0 : 0.32;
    },
    isMuted() {
      return muted;
    },
    shot,
    reload() {
      if (!ensure()) return;
      tone(760, 0.035, 'square', 0.1, 500);
      setTimeout(() => {
        if (!ctx) return;
        tone(520, 0.05, 'square', 0.09, 380);
      }, 420);
      setTimeout(() => {
        if (!ctx) return;
        tone(880, 0.04, 'square', 0.08, 620);
      }, 1100);
    },
    hit() {
      if (!ensure()) return;
      tone(1450, 0.05, 'sine', 0.22, 1100);
    },
    head() {
      if (!ensure()) return;
      tone(2300, 0.09, 'square', 0.16, 1700);
      tone(1200, 0.06, 'sine', 0.12, 900);
    },
    hurt() {
      if (!ensure()) return;
      noise(0.2, 'lowpass', 620, 0.7, 0.5, 180);
      tone(180, 0.14, 'triangle', 0.22, 90);
    },
    death() {
      if (!ensure()) return;
      tone(240, 0.55, 'sawtooth', 0.22, 60);
    },
    empty() {
      if (!ensure()) return;
      tone(1900, 0.035, 'square', 0.1, 1500);
    },
    step() {
      if (!ensure()) return;
      const t = performance.now();
      if (t - lastStep < 300) return;
      lastStep = t;
      noise(0.07, 'bandpass', 420, 1.1, 0.14, 260);
    },
    spawn() {
      if (!ensure()) return;
      tone(520, 0.12, 'sine', 0.12, 780);
    },
    ui() {
      if (!ensure()) return;
      tone(660, 0.05, 'square', 0.07, 880);
    },
  };
}
