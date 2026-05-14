// sounds.js — WebAudio SFX for the pool game (no external assets)
(function () {
  let ctx = null;
  let muted = false;

  function ensureCtx() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch (e) { ctx = null; }
    }
    if (ctx && ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  // sharp click for ball-ball collision; intensity 0..1
  function ballHit(intensity) {
    const c = ensureCtx(); if (!c || muted) return;
    const t = c.currentTime;
    const vol = Math.min(1, 0.15 + intensity * 0.55);
    // burst of noise + a high tone
    const buf = c.createBuffer(1, 1024, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < 1024; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / 90);
    const src = c.createBufferSource();
    src.buffer = buf;
    const g = c.createGain();
    g.gain.value = vol * 0.55;
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 2200 + intensity * 1800;
    bp.Q.value = 1.4;
    src.connect(bp).connect(g).connect(c.destination);
    src.start(t);

    const osc = c.createOscillator();
    const og = c.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(900 + intensity * 800, t);
    osc.frequency.exponentialRampToValueAtTime(120, t + 0.08);
    og.gain.setValueAtTime(vol * 0.35, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(og).connect(c.destination);
    osc.start(t);
    osc.stop(t + 0.14);
  }

  // soft thud for cushion bounce
  function rail(intensity) {
    const c = ensureCtx(); if (!c || muted) return;
    const t = c.currentTime;
    const vol = Math.min(0.7, 0.1 + intensity * 0.45);
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(180, t);
    osc.frequency.exponentialRampToValueAtTime(60, t + 0.08);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(g).connect(c.destination);
    osc.start(t);
    osc.stop(t + 0.14);
  }

  // deep pocket thud
  function pocket() {
    const c = ensureCtx(); if (!c || muted) return;
    const t = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.32);
    g.gain.setValueAtTime(0.55, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
    osc.connect(g).connect(c.destination);
    osc.start(t);
    osc.stop(t + 0.5);

    // little rattle
    setTimeout(() => {
      const t2 = c.currentTime;
      const buf = c.createBuffer(1, 2048, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < 2048; i++) data[i] = (Math.random()*2-1) * Math.exp(-i/300);
      const src = c.createBufferSource();
      src.buffer = buf;
      const g2 = c.createGain(); g2.gain.value = 0.18;
      const bp = c.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 600; bp.Q.value = 1.2;
      src.connect(bp).connect(g2).connect(c.destination);
      src.start(t2);
    }, 70);
  }

  // cue tip strike — short woody click
  function cueStrike(power) {
    const c = ensureCtx(); if (!c || muted) return;
    const t = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(280, t);
    osc.frequency.exponentialRampToValueAtTime(80, t + 0.05);
    g.gain.setValueAtTime(Math.min(0.55, 0.15 + power*0.4), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    osc.connect(g).connect(c.destination);
    osc.start(t);
    osc.stop(t + 0.1);

    // little high transient
    const o2 = c.createOscillator();
    const g2 = c.createGain();
    o2.type = "triangle";
    o2.frequency.setValueAtTime(1800, t);
    o2.frequency.exponentialRampToValueAtTime(700, t + 0.04);
    g2.gain.setValueAtTime(0.18, t);
    g2.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    o2.connect(g2).connect(c.destination);
    o2.start(t);
    o2.stop(t + 0.06);
  }

  function win() {
    const c = ensureCtx(); if (!c || muted) return;
    const t = c.currentTime;
    [0, 0.12, 0.24].forEach((d, i) => {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = "sine";
      const f = [523, 659, 784][i];
      osc.frequency.setValueAtTime(f, t + d);
      g.gain.setValueAtTime(0.0, t + d);
      g.gain.linearRampToValueAtTime(0.35, t + d + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + d + 0.4);
      osc.connect(g).connect(c.destination);
      osc.start(t + d);
      osc.stop(t + d + 0.45);
    });
  }
  function lose() {
    const c = ensureCtx(); if (!c || muted) return;
    const t = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(400, t);
    osc.frequency.exponentialRampToValueAtTime(120, t + 0.7);
    g.gain.setValueAtTime(0.3, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.8);
    osc.connect(g).connect(c.destination);
    osc.start(t);
    osc.stop(t + 0.9);
  }

  window.PoolSounds = {
    init: ensureCtx,
    ballHit, rail, pocket, cueStrike, win, lose,
    setMuted: (m) => { muted = !!m; },
    isMuted: () => muted,
  };
})();
