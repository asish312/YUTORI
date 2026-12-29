// Procedural NASA-inspired space soundscape using the Web Audio API.
// Synthesizes solar-wind sub-harmonics, Voyager-style plasma wave bands,
// subtle magnetosphere chorus whistlers and a deep-space impulse reverb.
// Zero network requests and zero embedded audio files.
function createSpaceAudio() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  let ctx = null,
    master = null,
    wetGain = null,
    droneGain = null,
    droneFilter = null,
    droneOscs = [],
    plasmaGain = null,
    plasmaFilterA = null,
    plasmaFilterB = null,
    lfoA = null,
    lfoB = null,
    droneLfo = null,
    enabled = false,
    built = false,
    mood = 'orbit',
    whistlerTimer = 0;

  // Four curated deep-space harmonic keys rotated/randomized on every visit
  // (strictly gated by the sound flag — never creates AudioContext while muted).
  const SCALES = [
    { id: 'deep-f', freqs: [43.65, 65.41, 87.31, 98.0, 43.92], chimes: [174.61, 261.63, 392.0], pitchShift: 1.0 },
    { id: 'vast-d', freqs: [36.71, 55.0, 73.42, 82.41, 36.96], chimes: [146.83, 220.0, 329.63], pitchShift: 0.88 },
    { id: 'open-c', freqs: [32.7, 49.0, 65.41, 73.42, 32.92], chimes: [196.0, 261.63, 392.0], pitchShift: 0.94 },
    { id: 'ether-g', freqs: [49.0, 73.42, 98.0, 110.0, 49.28], chimes: [196.0, 293.66, 440.0], pitchShift: 1.12 }
  ];
  let lastScaleIdx = -1;
  let scale = SCALES[0];
  let visitParams = {
    droneCutoff: 190,
    lfoRate: 0.047,
    lfoARate: 0.062,
    lfoBRate: 0.039,
    qA: 2.4,
    qB: 3.6,
    whistlerBase: 7000
  };

  function pickFreshProfile() {
    let idx = Math.floor(Math.random() * SCALES.length);
    if (SCALES.length > 1 && idx === lastScaleIdx) idx = (idx + 1) % SCALES.length;
    lastScaleIdx = idx;
    scale = SCALES[idx];
    visitParams = {
      droneCutoff: 155 + Math.random() * 75,
      lfoRate: 0.032 + Math.random() * 0.038,
      lfoARate: 0.042 + Math.random() * 0.045,
      lfoBRate: 0.025 + Math.random() * 0.035,
      qA: 1.8 + Math.random() * 1.4,
      qB: 2.6 + Math.random() * 2.0,
      whistlerBase: 6000 + Math.random() * 5500
    };
  }
  pickFreshProfile();

  // Synthesize a soft 3.8s stereo exponential impulse response for vastness.
  function makeImpulse(context, seconds = 3.8, decay = 2.6) {
    const rate = context.sampleRate,
      length = Math.floor(rate * seconds),
      impulse = context.createBuffer(2, length, rate);
    let seed = 1977;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const env = pow(1 - i / length, decay);
        data[i] = (rand() * 2 - 1) * env * 0.45;
      }
    }
    return impulse;
  }

  // Synthesize a seamless pink/brown noise bed for plasma & solar wind texture.
  function makeNoiseBuffer(context, seconds = 6) {
    const rate = context.sampleRate,
      length = Math.floor(rate * seconds),
      buf = context.createBuffer(2, length, rate);
    let seed = 2004;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let b0 = 0,
        b1 = 0,
        b2 = 0,
        last = 0;
      for (let i = 0; i < length; i++) {
        const white = rand() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        const pink = b0 + b1 + b2 + white * 0.018;
        last = (last + 0.02 * white) / 1.02;
        data[i] = clamp((pink * 0.42 + last * 1.65) * 0.65, -1, 1);
      }
      // Crossfade end into start to eliminate loop clicks.
      const fade = Math.min(4096, Math.floor(length * 0.05));
      for (let i = 0; i < fade; i++) {
        const t = i / fade;
        data[i] = data[i] * t + data[length - fade + i] * (1 - t);
      }
    }
    return buf;
  }

  function build() {
    if (built || !Ctx) return;
    ctx = new Ctx();
    master = ctx.createGain();
    master.gain.value = 0.0001;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -16;
    limiter.knee.value = 18;
    limiter.ratio.value = 4;
    master.connect(limiter).connect(ctx.destination);

    // Deep-space convolution reverb bus.
    const reverb = ctx.createConvolver();
    reverb.buffer = makeImpulse(ctx, 3.8, 2.5);
    wetGain = ctx.createGain();
    wetGain.gain.value = 0.58;
    reverb.connect(wetGain).connect(master);

    // 1. Sub-harmonic cosmic drone tuned to this visit's randomized harmonic key.
    droneGain = ctx.createGain();
    droneGain.gain.value = 0.14;
    droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = visitParams.droneCutoff;
    droneFilter.Q.value = 0.7;
    droneFilter.connect(droneGain);
    droneGain.connect(master);
    droneGain.connect(reverb);

    droneLfo = ctx.createOscillator();
    const droneLfoGain = ctx.createGain();
    droneLfo.frequency.value = visitParams.lfoRate;
    droneLfoGain.gain.value = 55;
    droneLfo.connect(droneLfoGain).connect(droneFilter.frequency);
    droneLfo.start();

    const amps = [
      [0.34, 'sine'],
      [0.22, 'sine'],
      [0.11, 'triangle'],
      [0.055, 'sine'],
      [0.14, 'sine']
    ];
    droneOscs = amps.map(([amp, type], i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.value = scale.freqs[i];
      g.gain.value = amp;
      osc.connect(g).connect(droneFilter);
      osc.start();
      return osc;
    });

    // 2. Voyager/Cassini plasma wave shimmer bed with per-visit resonance & LFO drift.
    const noiseBuf = makeNoiseBuffer(ctx, 6);
    const noiseA = ctx.createBufferSource();
    noiseA.buffer = noiseBuf;
    noiseA.loop = true;

    plasmaFilterA = ctx.createBiquadFilter();
    plasmaFilterA.type = 'bandpass';
    plasmaFilterA.frequency.value = 280 * scale.pitchShift;
    plasmaFilterA.Q.value = visitParams.qA;

    plasmaFilterB = ctx.createBiquadFilter();
    plasmaFilterB.type = 'bandpass';
    plasmaFilterB.frequency.value = 740 * scale.pitchShift;
    plasmaFilterB.Q.value = visitParams.qB;

    lfoA = ctx.createOscillator();
    const lfoAGain = ctx.createGain();
    lfoA.frequency.value = visitParams.lfoARate;
    lfoAGain.gain.value = 140;
    lfoA.connect(lfoAGain).connect(plasmaFilterA.frequency);
    lfoA.start();

    lfoB = ctx.createOscillator();
    const lfoBGain = ctx.createGain();
    lfoB.frequency.value = visitParams.lfoBRate;
    lfoBGain.gain.value = 310;
    lfoB.connect(lfoBGain).connect(plasmaFilterB.frequency);
    lfoB.start();

    plasmaGain = ctx.createGain();
    plasmaGain.gain.value = 0.095;
    const gainB = ctx.createGain();
    gainB.gain.value = 0.45;
    noiseA.connect(plasmaFilterA).connect(plasmaGain);
    noiseA.connect(plasmaFilterB).connect(gainB).connect(plasmaGain);
    plasmaGain.connect(master);
    plasmaGain.connect(reverb);
    noiseA.start();

    built = true;
    scheduleWhistler();
  }

  // Subtle distant magnetosphere chorus / radio whistler glints.
  function playWhistler() {
    if (!enabled || !ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const filt = ctx.createBiquadFilter();
    const rising = mood === 'deep' ? Math.random() > 0.35 : Math.random() > 0.6;
    const startFreq = (rising ? 200 + Math.random() * 195 : 460 + Math.random() * 340) * scale.pitchShift;
    const endFreq = rising ? startFreq * (1.2 + Math.random() * 0.48) : startFreq * (0.48 + Math.random() * 0.22);
    const dur = 2.4 + Math.random() * 3.2;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(80, endFreq), now + dur);
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime((startFreq + endFreq) * 0.5, now);
    filt.Q.value = 3.2;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(mood === 'deep' ? 0.019 : 0.012, now + dur * 0.38);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(filt).connect(g).connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.08);
  }

  function scheduleWhistler() {
    clearTimeout(whistlerTimer);
    if (!enabled) return;
    whistlerTimer = setTimeout(
      () => {
        playWhistler();
        scheduleWhistler();
      },
      visitParams.whistlerBase + Math.random() * 8500
    );
  }

  function setMood(next) {
    if (!next || next === mood) return;
    mood = next;
    if (!built || !ctx || !enabled) return;
    const now = ctx.currentTime;
    const profile = {
      eclipse: [0.16, 0.08, 220, 560, 0.55],
      earth: [0.13, 0.095, 310, 680, 0.52],
      solar: [0.15, 0.09, 260, 720, 0.56],
      deep: [0.11, 0.125, 420, 980, 0.72],
      orbit: [0.11, 0.075, 250, 640, 0.55]
    }[mood] || [0.11, 0.075, 250, 640, 0.55];
    droneGain.gain.setTargetAtTime(profile[0], now, 0.9);
    plasmaGain.gain.setTargetAtTime(profile[1], now, 0.9);
    plasmaFilterA.frequency.setTargetAtTime(profile[2] * scale.pitchShift, now, 1.1);
    plasmaFilterB.frequency.setTargetAtTime(profile[3] * scale.pitchShift, now, 1.1);
    wetGain.gain.setTargetAtTime(profile[4], now, 1.0);
  }

  function setEnabled(value) {
    enabled = Boolean(value);
    if (!enabled) {
      clearTimeout(whistlerTimer);
      if (ctx && master && ctx.state === 'running') {
        master.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.18);
        setTimeout(() => {
          if (!enabled && ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
        }, 520);
      }
      return;
    }
    try {
      build();
      if (!ctx) return;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const prev = mood;
      mood = '';
      setMood(prev || 'orbit');
      master.gain.setTargetAtTime(0.65, ctx.currentTime, 0.55);
      scheduleWhistler();
    } catch {}
  }

  function pause(value) {
    if (!built || !ctx || !enabled) return;
    master.gain.setTargetAtTime(value ? 0.08 : 0.65, ctx.currentTime, 0.25);
  }

  // Soft harmonic chime routed through the cosmic reverb bus.
  function chime(index) {
    if (!enabled) return;
    try {
      build();
      if (!ctx) return;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const now = ctx.currentTime;
      const base = scale.chimes[index % scale.chimes.length] || scale.chimes[1];
      for (const [mult, amp, dur] of [
        [1, 0.042, 1.35],
        [2, 0.016, 0.9]
      ]) {
        const osc = ctx.createOscillator(),
          g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = base * mult;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(amp, now + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        osc.connect(g).connect(master);
        osc.start(now);
        osc.stop(now + dur + 0.05);
      }
    } catch {}
  }

  function unlock() {
    if (!enabled) return;
    try {
      build();
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
        master.gain.setTargetAtTime(0.65, ctx.currentTime, 0.45);
      }
    } catch {}
  }

  function fadeTo(ratio, seconds = 2.0) {
    if (!built || !ctx || !enabled) return;
    master.gain.setTargetAtTime(Math.max(0.0001, 0.65 * clamp(ratio, 0, 1)), ctx.currentTime, seconds * 0.35);
  }

  // Smoothly retune the space soundscape to a fresh harmonic key & plasma texture per visit.
  function randomize() {
    pickFreshProfile();
    if (!built || !ctx || !enabled) return;
    const now = ctx.currentTime;
    droneOscs.forEach((osc, i) => osc.frequency.setTargetAtTime(scale.freqs[i], now, 1.4));
    if (droneFilter) droneFilter.frequency.setTargetAtTime(visitParams.droneCutoff, now, 1.2);
    if (droneLfo) droneLfo.frequency.setTargetAtTime(visitParams.lfoRate, now, 1.0);
    if (lfoA) lfoA.frequency.setTargetAtTime(visitParams.lfoARate, now, 1.0);
    if (lfoB) lfoB.frequency.setTargetAtTime(visitParams.lfoBRate, now, 1.0);
    if (plasmaFilterA) plasmaFilterA.Q.setTargetAtTime(visitParams.qA, now, 1.0);
    if (plasmaFilterB) plasmaFilterB.Q.setTargetAtTime(visitParams.qB, now, 1.0);
    const prev = mood || 'orbit';
    mood = '';
    setMood(prev);
  }

  return {
    setEnabled,
    unlock,
    randomize,
    setMood,
    pause,
    fadeTo,
    chime,
    isEnabled: () => enabled
  };
}
