/* Musique et bruitages, synthétisés. Aucun fichier audio. */
(function (root) {
  'use strict';
  let ac = null, out = null, mus = null, sea = null, on = true, theme = null, step = 0, next = 0, timer = 0;
  const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
  function wake() {
    if (!on) return;
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        out = ac.createGain(); out.gain.value = 0.8; out.connect(ac.destination);
        mus = ac.createGain(); mus.gain.value = 0.55; mus.connect(out);
        const b = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate), d = b.getChannelData(0); let l = 0;
        for (let i = 0; i < d.length; i++) { l = l * 0.985 + (Math.random() * 2 - 1) * 0.015; d[i] = l * 5; }
        const n = ac.createBufferSource(), lfo = ac.createOscillator(), lg = ac.createGain(); n.buffer = b; n.loop = true;
        sea = ac.createGain(); sea.gain.value = 0.03; lfo.frequency.value = 0.11; lg.gain.value = 0.015; lfo.connect(lg).connect(sea.gain); n.connect(sea).connect(out); n.start(); lfo.start();
      }
      if (ac.state !== 'running') ac.resume().catch(() => {});
      if (!timer) { next = ac.currentTime + 0.1; timer = setInterval(tick, 120); }
    } catch (e) { ac = null; }
  }
  function note(f, t, d, type, v, to, dest) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(dest || out); o.start(t); o.stop(t + d + 0.03);
  }
  function hiss(t, d, v, freq) {
    const b = ac.createBuffer(1, Math.max(1, ac.sampleRate * d), ac.sampleRate), a = b.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / a.length);
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; g.gain.value = v; s.connect(f).connect(g).connect(out); s.start(t);
  }
  // Air original, en six croches par mesure (0 = silence).
  const AIR = [74, 0, 78, 81, 0, 78, 79, 0, 76, 73, 0, 0, 74, 0, 78, 81, 0, 85, 83, 0, 81, 78, 0, 0, 79, 0, 83, 86, 0, 83, 81, 0, 78, 74, 0, 76, 78, 0, 76, 73, 0, 71, 74, 0, 0, 0, 0, 0];
  const BASSE = [50, 45, 50, 47, 43, 50, 45, 50], TIERCE = [4, 4, 4, 3, 4, 4, 4, 4];
  let hat = null;
  function tchi(t, v) { if (!hat) { hat = ac.createBuffer(1, ac.sampleRate * 0.05, ac.sampleRate); const a = hat.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / a.length); } const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = hat; f.type = 'highpass'; f.frequency.value = 6500; g.gain.value = v; s.connect(f).connect(g).connect(mus); s.start(t); }
  const arp = (t, i, b, th, v) => note(hz(b + 12 + [0, 7, 12, 12 + th, 12, 7][i]), t, 0.55, 'triangle', v, 0, mus);
  const themes = {
    ile: { step: 0.235, play(t, i, n, b, th) { if (n) { note(hz(n), t, 0.5, 'triangle', 0.075, 0, mus); note(hz(n + 12), t, 0.2, 'sine', 0.018, 0, mus); } arp(t, i, b, th, 0.03); if (i === 0) note(hz(b), t, 0.9, 'sine', 0.1, 0, mus); if (i === 0 || i === 3) tchi(t, 0.012); } },
    haute: { step: 0.235, play(t, i, n, b, th) { themes.ile.play(t, i, n, b, th); if (i % 2) note(hz(b + 31 + (i === 3 ? th : 0)), t, 0.18, 'sine', 0.016, hz(b + 33), mus); } },
    temple: { step: 0.4, play(t, i, n, b, th, m) { if (n && i % 3 === 0) { note(hz(n - 12), t, 1.4, 'sine', 0.06, 0, mus); note(hz(n), t + 0.2, 1.1, 'sine', 0.018, 0, mus); } if (i === 0) { note(hz(b - 12), t, 2.6, 'triangle', 0.07, 0, mus); note(hz(b + th), t, 2.4, 'sine', 0.025, 0, mus); } if (m % 2 && i === 4) note(hz(b + 24), t, 0.7, 'sine', 0.014, 0, mus); } },
    lune: { step: 0.36, play(t, i, n, b, th) { if (n) { note(hz(n + 12), t, 1.3, 'sine', 0.045, 0, mus); note(hz(n), t, 0.9, 'sine', 0.03, 0, mus); } arp(t, i, b, th, 0.018); if (i === 0) note(hz(b), t, 2.2, 'sine', 0.07, 0, mus); } },
  };
  function tick() {
    if (!ac || ac.state !== 'running') return;
    if (next < ac.currentTime) next = ac.currentTime + 0.05;
    while (next < ac.currentTime + 0.35) {
      const T = themes[theme], i = step % 6, m = Math.floor(step / 6) % 8, L = T ? T.step : 0.4;
      if (T) T.play(next, i, AIR[step % 48], BASSE[m], TIERCE[m], m);
      step++; next += L * (T && T.swing ? (i % 2 ? 1 - T.swing : 1 + T.swing) : 1);
    }
  }
  const fx = {
    ok: (t) => [72, 76, 79].forEach((n, i) => note(hz(n), t + i * 0.08, 0.25, 'triangle', 0.12)),
    stamp: (t) => { hiss(t, 0.12, 0.7, 300); note(90, t, 0.18, 'sine', 0.4, 40); },
    key: (t) => { for (let i = 0; i < 3; i++) hiss(t + i * 0.09, 0.05, 0.4, 3200 + i * 500); },
    cut: (t) => hiss(t, 0.18, 0.5, 5000), pop: (t) => { note(180, t, 0.2, 'square', 0.1, 700); hiss(t, 0.3, 0.4, 900); },
    knock: (t) => { for (const d of [0, 0.18, 0.5]) note(130, t + d, 0.12, 'sine', 0.45, 60); },
    fire: (t) => { hiss(t, 0.6, 0.35, 900); note(300, t, 0.4, 'triangle', 0.06, 900); },
    shadow: (t) => { note(520, t, 0.5, 'sine', 0.12, 130); note(260, t + 0.1, 0.6, 'sine', 0.1, 80); },
    off: (t) => note(500, t, 0.9, 'sawtooth', 0.08, 40), join: (t) => [62, 69, 74, 77].forEach((n, i) => note(hz(n), t + i * 0.14, 0.6, 'triangle', 0.1)),
    horn: (t) => { note(110, t, 1.1, 'sawtooth', 0.09); note(138, t, 1.1, 'sawtooth', 0.06); }, splash: (t) => { hiss(t, 0.5, 0.6, 1200); note(400, t, 0.2, 'sine', 0.1, 120); },
    gears: (t) => { for (let i = 0; i < 8; i++) hiss(t + i * 0.14, 0.04, 0.4, i % 2 ? 1800 : 1200); },
    phare: (t) => { [50, 57, 62, 66, 69, 74].forEach((n, i) => note(hz(n), t + i * 0.12, 3, 'triangle', 0.09)); }, dig: (t) => { for (let i = 0; i < 4; i++) hiss(t + i * 0.13, 0.1, 0.5, 700 + i * 90); }, mareeh: (t) => { hiss(t, 2.2, 0.55, 600); for (let i = 0; i < 9; i++) note(300 + i * 60, t + 0.3 + i * 0.16, 0.16, 'sine', 0.05, 620 + i * 80); }, mareeb: (t) => { hiss(t, 2, 0.45, 420); for (let i = 0; i < 8; i++) note(820 - i * 70, t + 0.2 + i * 0.16, 0.2, 'sine', 0.045, 300 - i * 14); }, note0: (t) => { note(hz(86), t, 2, 'sine', 0.16); note(hz(98), t, 0.9, 'sine', 0.04); }, note1: (t) => { note(hz(50), t, 2.2, 'triangle', 0.24); note(hz(62), t, 1.4, 'sine', 0.08); }, note2: (t) => { note(hz(69), t, 2.4, 'sine', 0.17); note(hz(81), t, 1.4, 'sine', 0.05); },
    slip: (t) => note(300, t, 0.5, 'triangle', 0.14, 1400), wipe: (t) => { for (let i = 0; i < 4; i++) hiss(t + i * 0.16, 0.12, 0.25, 2400 + (i % 2) * 900); }, flash: (t) => { hiss(t, 0.25, 0.7, 3000); note(1800, t, 0.9, 'sine', 0.05, 5200); }, whistle: (t) => { for (let i = 0; i < 9; i++) note(2100 + (i % 2) * 160, t + i * 0.045, 0.06, 'square', 0.03); },
    vacuum: (t) => { note(90, t, 1.2, 'sawtooth', 0.09, 170); hiss(t, 1.2, 0.5, 700); }, crack: (t) => { hiss(t, 0.09, 0.9, 1400); hiss(t + 0.22, 0.13, 0.9, 900); }, bell: (t) => { note(1320, t, 1.1, 'sine', 0.14); note(2640, t, 0.6, 'sine', 0.04); }, gong: (t) => { for (let i = 0; i < 3; i++) { note(196, t + i * 0.75, 1.8, 'sine', 0.18); note(294, t + i * 0.75, 1.3, 'sine', 0.07); } },
    train: (t) => { note(660, t, 0.5, 'square', 0.03); note(830, t, 0.5, 'square', 0.03); for (let i = 0; i < 6; i++) hiss(t + 0.5 + i * 0.13, 0.07, 0.3, 1200); }, write: (t) => { for (let i = 0; i < 9; i++) hiss(t + i * 0.09, 0.05, 0.16, 3600 + (i % 3) * 500); }, lever: (t) => { hiss(t, 0.3, 0.8, 400); note(70, t, 0.7, 'square', 0.12, 40); }, temps: (t) => [60, 67, 72, 76, 79, 84].forEach((n, i) => note(hz(n), t + i * 0.07, 0.7, 'sine', 0.07)), send: (t) => { note(400, t, 0.35, 'triangle', 0.1, 1200); note(1320, t + 0.35, 0.8, 'sine', 0.1); },
    step: (t) => hiss(t, 0.03, 0.06, 500), talk: (t) => note(240, t, 0.04, 'triangle', 0.03),
  };
  root.Son = {
    wake, play(n) { if (on && ac && fx[n]) try { fx[n](ac.currentTime + 0.01); } catch (e) { /* silencieux */ } },
    theme(t) { if (t !== theme) { theme = t; step = 0; } },
    set(v) { on = v; if (!v) { clearInterval(timer); timer = 0; if (ac) ac.suspend().catch(() => {}); } else if (ac) wake(); }, get on() { return on; },
    pause(v) { if (!ac || !on) return; if (v) ac.suspend().catch(() => {}); else ac.resume().catch(() => {}); },
  };
})(window);
