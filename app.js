/* Marée basse — écran, doigt, bulles, marée et carte.
 * Les règles sont dans game.js, l'histoire dans data.js, le dessin dans art.js.
 */
(function () {
  'use strict';
  var APP_VERSION = 'v1.0.1';
  const E = window.AppEngine, D = window.APP_DATA, Art = window.Art, Son = window.Son, A = window.Aventure.create(D);
  const $ = (id) => document.getElementById(id);

  E.boot({ id: 'maree-basse', version: APP_VERSION, updateWhen: true, install: { snoozeDays: 7 } });

  /* ---------------------------------------------------------------- État */
  let s = null, room = '', busy = false, sel = null, reveal = false, tok = 0, tap = null, fade = 0, talker = null;
  let started = 0, spent = 0, session = 0; // session : un script d'une partie quittée s'arrête
  let k = 0, k0 = 0, k1 = 0, kt = 0;       // hauteur de l'eau, de 0 à 1
  const act = {}; for (const w of A.cast) act[w] = { x: 0, y: 0, dir: 1, f: 0 };
  const COLOR = { nolwenn: '#ffd0a8', crabe: '#ff9a7a', praline: '#d4c4ff', azenor: '#ffb8c4', octave: '#ffa888', lophie: '#e4b8f4', benitier: '#c4dcf8', lune: '#fff2b0', mer: '#9af0ec', lumignon: '#ffe07a', macareux: '#ffffff', hippocampe: '#ffd47a', ventouse: '#ffb0cc', bernard: '#ffb088', bernadette: '#ffc0cc', bernardo: '#dce4a0' };
  const NOM = { azenor: 'Azénor', octave: 'Octave', lophie: 'Dame Lophie', benitier: 'La Mère Nacre', lune: 'La lune', mer: 'La mer', lumignon: 'Lumignon', macareux: 'Le macareux', hippocampe: "L'hippocampe", ventouse: 'Ventouse', bernard: 'Bernard', bernadette: 'Bernadette', bernardo: 'Bernardo' };
  for (const w of A.cast) NOM[w] = D.cast[w].n;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const typo = (t) => t.replace(/'/g, '’').replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0').replace(/\.\.\./g, '…');
  // Sans sa baignoire, Praline voyage sur le dos de Monseigneur.
  const perche = () => !!s.f.baignoire;
  const corps = (w) => (w === 'praline' && perche() ? 'crabe' : w);

  function save() {
    for (const w in act) s.pos[w] = [Math.round(act[w].x), Math.round(act[w].y)];
    spent += Date.now() - started; started = Date.now();
    E.store.save('partie', s); E.store.save('temps', spent);
  }

  /* ------------------------------------------------------------- Affichage */
  const cv = $('view'), cx = cv.getContext('2d'), stage = $('stage');
  let scale = 2, vw = 300, camX = 0, pan = null, focusX = null, key = '';
  const layers = {}, effects = [];
  const W = () => D.rooms[room].w;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function size() {
    if (!room) return;
    const portrait = innerHeight > innerWidth;
    const w = stage.clientWidth || innerWidth, h = portrait ? innerHeight * 0.52 : stage.clientHeight;
    if (!w || !h) return;
    scale = Math.min(h / 180, w / 200);
    vw = Math.min(W(), Math.ceil(w / scale));
    if (cv.width !== vw || cv.height !== 180) { cv.width = vw; cv.height = 180; }
    cv.style.width = vw * scale + 'px'; cv.style.height = 180 * scale + 'px';
    stage.style.height = portrait ? 180 * scale + 'px' : '';
    camX = clamp(camX, 0, W() - vw);
  }
  const offX = () => (stage.clientWidth - vw * scale) / 2;
  const toX = (x) => (x - Math.round(camX)) * scale + offX(), toY = (y) => y * scale;

  // Les couches fixes ne sont redessinées que si l'histoire a changé quelque chose.
  function paint() {
    const q = room + Object.keys(s.f).filter((f) => s.f[f]).sort().join();
    if (q === key) return; key = q; const R = Art.rooms[room];
    for (const n of ['fond', 'decor', 'sol']) { layers[n] = null; if (R[n]) { const c = layers[n] = Art.mk(W(), 180); R[n](Art.pen(c.getContext('2d')), s); } }
  }
  function drawRoom(ctx, t, x) {
    const R = Art.rooms[room], p = Art.pen(ctx); let q = 0;
    for (const f of effects) if (f.shake) q = Math.round(Math.sin(t / 22) * 3 * (1 - (t - f.t) / f.d));
    R.parle = talker; ctx.setTransform(1, 0, 0, 1, -x + q, 0);
    ctx.drawImage(layers.fond, 0, 0); if (R.eau) R.eau(p, s, k, t); if (layers.decor) ctx.drawImage(layers.decor, 0, 0);
    if (R.objets) R.objets(p, s, k, t); const dit = Math.floor(t / 130) % 2 === 0 ? talker : null;
    if (R.grands) R.grands(p, s, k, t, dit); if (R.anim) R.anim(p, s, k, t, dit);
    for (const f of effects) if (!f.front && f.draw) f.draw(p, (t - f.t) / f.d, t);
    ctx.drawImage(layers.sol, 0, 0); if (R.poses) R.poses(p, s, k, t, dit);
    const L = A.npcs(s).map(([id, nx, ny, o]) => ({ id, x: nx, y: ny, dir: 1, o: Object.assign({ t }, o) }));
    for (const w of A.party(s)) { const c = act[corps(w)], sur = w === 'praline' && perche(); L.push({ id: w, x: c.x, y: c.y + (sur ? 0.1 : 0), dy: sur ? -19 : 0, dir: c.dir, f: c.f, o: { t, tub: !perche() } }); }
    L.sort((a, b) => a.y - b.y);
    for (const c of L) {
      if (c.y > 130 && !c.dy) p.a(0.26, () => p.e(c.x, c.y, c.id === 'nolwenn' ? 11 : 17, 2, '#0a1230'));
      Art.person(ctx, c.id, c.x, c.y + (c.dy || 0), c.dir, c.f || 0, dit === c.id, c.o);
    }
    if (R.devant) R.devant(p, s, k, t);
    for (const f of effects) if (f.front) f.draw(p, (t - f.t) / f.d, t);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  let last = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(50, now - last); last = now;
    if (!s || !room || E.screens.current() !== 'screen-play' || document.hidden) return;
    if (k !== k1) { const v = Math.min(1, (now - kt) / (E.reduceMotion ? 1 : 1900)); k = v >= 1 ? k1 : k0 + (k1 - k0) * v * v * (3 - 2 * v); }
    for (const w in act) move(act[w], dt, w);
    for (let i = effects.length; i--;) if (now - effects[i].t > effects[i].d) effects.splice(i, 1);
    const cible = focusX != null ? focusX : act[corps(s.who)].x;
    if (pan == null) camX += (clamp(cible - vw / 2, 0, W() - vw) - camX) * Math.min(1, dt / 260);
    paint(); drawRoom(cx, now, Math.round(camX));
    if (fade > 0) { cx.fillStyle = 'rgba(6,26,38,' + fade + ')'; cx.fillRect(0, 0, vw, 180); }
    if (!$('speech').hidden) placeSpeech();
    if (reveal) placeDots();
  }

  function move(c, dt, w) {
    if (c.tx == null) { c.f = 0; return; }
    const dx = c.tx - c.x, dy = c.ty - c.y, d = Math.hypot(dx, dy), v = (c.fast ? 0.3 : 0.145) * dt;
    if (d <= v) { c.x = c.tx; c.y = c.ty; c.tx = null; c.f = 0; const r = c.done; c.done = null; if (r) r(true); return; }
    c.x += dx / d * v; c.y += dy / d * v; if (Math.abs(dx) > 1) c.dir = dx > 0 ? 1 : -1;
    c.ph = (c.ph || 0) + v; const f = 1 + Math.floor(c.ph / 7) % 4; if (f !== c.f && f % 2 && w === corps(s.who)) Son.play('step'); c.f = f;
  }
  function walk(w, x, y, vue) {
    const c = act[w], t = performance.now(), twice = c.tx != null && t - c.t0 < 450; if (c.done) c.done(false);
    c.tx = clamp(x, 20, W() - 20); c.ty = clamp(y, 148, 172); c.fast = twice; c.t0 = t; pan = null; // deux appuis : on court
    ranger(c.tx, c.ty, false, vue);
    return new Promise((r) => { c.done = r; });
  }
  // Les autres suivent et se rangent autour de celui qui mène, sans se marcher sur les pattes.
  function ranger(x, y, net, vue) {
    const chef = corps(s.who), pris = A.npcs(s).filter((n) => n[2] > 140).map((n) => [n[1], 34]); pris.push([x, 46]); if (room === 'rocher') pris.push([174, 50]); if (vue && Math.abs(vue - x) < 90) pris.push([vue, 34]); // on ne cache pas ce qu'on regarde
    const libre = (v) => v >= 24 && v <= W() - 24 && pris.every(([q, m]) => Math.abs(q - v) >= m);
    const L = A.party(s).filter((w) => corps(w) === w && w !== chef).sort((a, b) => Math.abs(act[a].x - x) - Math.abs(act[b].x - x));
    L.forEach((w, n) => {
      const b = act[w], loin = Math.abs(b.x - x) > 100; let v = b.x;
      if (loin || !libre(v)) { const c = [46, -46, 80, -80, 92, -92, 126, -126, 160, -160].map((d) => x + d).filter(libre).sort((p, q) => Math.abs(p - b.x) - Math.abs(q - b.x)); if (!c.length) return; v = c[0]; }
      pris.push([v, 46]); if (v === b.x && b.tx == null) return; if (v === b.x) { b.tx = null; return; }
      const h = clamp(y + (n ? -4 : 6), 150, 172); if (net) { b.x = v; b.y = h; b.tx = null; } else { b.tx = v; b.ty = h; b.fast = Math.abs(v - b.x) > 110; b.t0 = 0; }
    });
  }

  /* ---------------------------------------------------------------- Bulles */
  let speechX = null, speechY = 0, haut = 4;
  function head(who) {
    if (act[who]) { if (A.party(s).includes(who)) { const c = act[corps(who)]; return [c.x, c.y - (who === 'nolwenn' ? 62 : who === 'crabe' ? 48 : perche() ? 72 : 64)]; } if (who === 'crabe' && room === 'port') return [371, 100]; if (who === 'praline' && room === 'epave') return [322, 34]; return null; }
    const g = { octave: ['temple1', 230, 22], lophie: ['temple2', 262, 44], benitier: ['temple3', 202, s.f.lune ? 90 : 40], macareux: ['falaise', 142, 66] }[who]; if (g && room === g[0]) return [g[1], g[2]];
    if (who === 'lune') return room === 'temple3' ? [200, 38] : room === 'rocher' ? (s.f.monte ? [224, 62] : [174, 80]) : room === 'port' && s.f.conge ? [250, 98] : null;
    if (who === 'lumignon') return room === 'marche' ? [408, 24 + 48 * k] : room === 'temple2' && s.f.cloche2 ? [186, 40] : null;
    if (who === 'ventouse') return room === 'falaise' ? [368, 106] : room === 'epave' ? [246, 98] : null;
    const n = A.npcs(s).find((q) => q[0] === who); return n ? [n[1], n[2] - (who === 'azenor' ? 70 : who === 'hippocampe' ? 68 : 42)] : null;
  }
  function placeSpeech() {
    const el = $('speech'), w = el.offsetWidth, h = el.offsetHeight, sw = stage.clientWidth, sh = stage.clientHeight;
    if (speechX == null) { el.style.left = (sw - w) / 2 + 'px'; el.style.top = Math.max(haut, sh * 0.1) + 'px'; return; }
    el.style.left = clamp(toX(speechX) - w / 2, 4, Math.max(4, sw - w - 4)) + 'px';
    el.style.top = clamp(toY(speechY) - h - 2, haut, sh - h - 4) + 'px';
  }
  async function speak(who, t) {
    const el = $('speech'), p = who === 'narr' ? null : head(who), loin = !p && who !== 'narr';
    el.replaceChildren(); if (loin) { const b = document.createElement('small'); b.textContent = NOM[who]; el.append(b); }
    el.append(typo(t)); el.className = 'speech' + (p ? '' : loin ? ' far' : ' narr'); el.style.color = who === 'narr' ? '' : COLOR[who];
    speechX = p ? p[0] : null; speechY = p ? p[1] : 0; focusX = p ? p[0] : null; talker = who;
    if (p && act[who] && who !== s.who && A.party(s).includes(who) && corps(who) !== corps(s.who)) act[corps(who)].dir = act[corps(s.who)].x > act[corps(who)].x ? 1 : -1;
    haut = $('place').classList.contains('on') ? 50 : 4; el.hidden = false; placeSpeech(); Son.play('talk');
    setTimeout(() => { if (talker === who) talker = null; }, Math.min(2600, 300 + t.length * 32));
    await new Promise((r) => { const t0 = performance.now(); tap = () => { if (performance.now() - t0 > 160) r(); }; });
    tap = null; talker = null; el.hidden = true; focusX = null;
  }
  function choose(list) {
    return new Promise((r) => {
      const el = $('choices'); el.replaceChildren();
      list.forEach((o, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = typo(o.t); if (o.seen) b.className = 'seen'; b.onclick = () => { el.hidden = true; r(i); }; el.append(b); });
      el.hidden = false; el.scrollTop = 0; if (matchMedia('(hover:hover)').matches) el.firstChild.focus({ preventScroll: true });
    });
  }
  let bannerT = 0;
  function banner() {
    const el = $('place'); el.textContent = D.rooms[room].n + (s.f.cloche1 && !s.f.transport ? ' · marée ' + s.tide : ''); el.classList.add('on'); clearTimeout(bannerT); bannerT = setTimeout(() => el.classList.remove('on'), 1700);
  }

  /* ------------------------------------------------------------ Effets */
  function effect(n) {
    const t = performance.now(), add = (d, draw, front, o) => effects.push(Object.assign({ t, d, draw, front }, o)), me = act[corps(s.who)];
    const gerbe = (x, y, cols, m, d) => add(d || 800, (p, v) => { for (let i = 0; i < m; i++) { const a = -Math.PI * (0.12 + 0.76 * i / m), q = 26 + (i * 7) % 22; p.r(x + Math.cos(a) * q * v * 1.5, y + Math.sin(a) * q * Math.sin(v * 3) * 1.3 + v * v * 14, 3, 3, cols[i % cols.length]); } }, true);
    if (n === 'sable') gerbe(me.x + 14 * me.dir, 150, ['#f0d498', '#c89a64', '#fbe6b4'], 22, 900);
    if (n === 'plouf') { const h = room === 'epave' ? [460, 112] : [230, 60]; gerbe(h[0], h[1], ['#fff', '#8ae4dc', '#46c0c4'], 24, 900); }
    if (n === 'balanes') add(900, (p, v) => { for (let i = 0; i < 26; i++) { const a = i * 2.4; p.r(230 + Math.cos(a) * (14 + i) * (1 + v), 88 + Math.sin(a) * (14 + i) + v * v * 90, 5, 5, i % 2 ? '#e8e0e4' : '#b8a8c0'); } }, true);
    if (n === 'encre') { gerbe(230, 96, ['#1c1440', '#3a2a74'], 30, 1000); add(1300, (p, v) => p.a(0.5 * (1 - v), () => p.e(230, 104, 40 + v * 50, 22 + v * 20, '#1c1440')), true); }
    if (n === 'argent') add(1400, (p, v) => { for (let i = 0; i < 30; i++) { const q = i / 30; if (q < v * 1.3) p.a(1 - v, () => p.r(424 + (i * 37) % 66, 130 - q * 122, 3, 3, i % 2 ? '#fff' : '#bfe0ff')); } }, true);
    if (n === 'flash') add(E.reduceMotion ? 1 : 900, (p, v) => p.a(1 - v, () => p.r(0, 0, 560, 180, '#fffbe6')), true);
    if (n === 'secousse') add(E.reduceMotion ? 1 : 1100, null, false, { shake: true });
    if (n === 'pluie') add(3600, (p, v, q) => { const c = act.crabe, y = c.y - 78; p.a(Math.min(1, (1 - v) * 4), () => { p.e(c.x, y, 20, 7, '#7a8aa4').e(c.x - 7, y - 5, 10, 7, '#8f9eb8').e(c.x + 6, y - 6, 11, 8, '#8f9eb8'); for (let i = 0; i < 9; i++) p.r(c.x - 17 + i * 4, y + 9 + (q / 5 + i * 13) % 38, 1, 5, '#bfe6ff'); }); }, true);
    const m = /^pierre(\d)/.exec(n); if (m) { const x = [346, 118, 231][m[1]]; add(1300, (p, v) => p.a(1 - v, () => p.ring(x, 88, 10 + v * 60, 10 + v * 50, '#fff2b0', 2).ring(x, 88, 4 + v * 40, 4 + v * 34, '#fff', 2)), true); }
  }
  async function fadeTo(v) { const a = fade, t0 = performance.now(); for (;;) { const q = Math.min(1, (performance.now() - t0) / 200); fade = a + (v - a) * q; if (q >= 1) return; await sleep(16); } }

  /* ---------------------------------------------------- Lieu, eau, musique */
  function enterRoom() {
    room = s.room; key = ''; pan = null; focusX = null; effects.length = 0; Art.rooms.rocher.t0 = 0; k = k0 = k1 = s.tide === 'haute' ? 1 : 0;
    for (const w in act) { const c = act[w]; if (c.done) c.done(false); c.done = null; c.tx = null; c.x = clamp(s.pos[w][0], 20, W() - 20); c.y = clamp(s.pos[w][1], 148, 172); c.dir = c.x < W() / 2 ? 1 : -1; }
    ranger(act[corps(s.who)].x, act[corps(s.who)].y, true);
    $('play-title').textContent = D.rooms[room].n; size(); camX = clamp(act[corps(s.who)].x - vw / 2, 0, W() - vw); music(); banner(); refresh();
  }
  function water() { k0 = k; k1 = s.tide === 'haute' ? 1 : 0; kt = performance.now(); Son.play(k1 ? 'mareeh' : 'mareeb'); music(); refresh(); banner(); }
  function music() { Son.theme(!s ? 'lune' : room === 'rocher' || s.f.nuit || s.f.conge || (room === 'temple3' && s.f.lune) ? 'lune' : /^temple/.test(room) && !(room === 'temple1' && !s.f.porte1) ? 'temple' : s.tide === 'haute' ? 'haute' : 'ile'); }

  /* ------------------------------------------------------ Dérouler un script */
  async function exec(cmds) {
    busy = true; tok++; closeMenu(); select(null); setReveal(false); document.body.classList.add('busy');
    const mine = session, g = A.run(s, cmds); let r = g.next(), end = false;
    while (!r.done) {
      const c = r.value; let v;
      if (c.say) await speak(c.say, c.t);
      else if (c.choose) v = await choose(c.choose);
      else if (c.wait) await sleep(c.wait);
      else if (c.sfx) Son.play(c.sfx);
      else if (c.fx) effect(c.fx);
      else if (c.flag) { const n = vus, P = A.party(s); refresh(); if (P.length > n) arrivee(P[P.length - 1]); }
      else if (c.give) { refresh(c.give); Son.play('ok'); }
      else if (c.drop) refresh();
      else if (c.joue) refresh();
      else if (c.maree) { water(); await sleep(E.reduceMotion ? 50 : 2000); }
      else if (c.go) { await fadeTo(1); if (mine !== session) return; enterRoom(); await fadeTo(0); }
      else if (c.end) end = true;
      if (mine !== session) return;
      music();
      r = g.next(v);
    }
    busy = false; document.body.classList.remove('busy'); refresh();
    if (end) return finish();
    save();
  }

  // Un nouveau compagnon part de l'endroit où on l'a trouvé.
  function arrivee(w) { const c = act[w]; c.tx = null; c.x = w === 'crabe' ? 371 : 322; c.y = 152; ranger(act[corps(s.who)].x, act[corps(s.who)].y); }

  /* --------------------------------------------------------------- Actions */
  async function doVerb(h, verb, item) {
    const my = ++tok; closeMenu(); select(null); setReveal(false);
    if (verb === 'with' && s.who !== A.chef) { s.who = A.chef; refresh(); }
    const w = corps(s.who), ok = verb === 'look' ? true : await walk(w, h.at[0], h.at[1], h.w < 70 ? h.x + h.w / 2 : 0);
    if (!ok || my !== tok || busy) return;
    const c = act[w], m = h.x + h.w / 2; if (Math.abs(m - c.x) > 5) c.dir = m > c.x ? 1 : -1;
    save(); const cmds = A.act(s, h.id, verb, item);
    if (cmds[0] && cmds[0].go === 'carte') return openMap();
    exec(cmds);
  }
  function hit(px, py) {
    const x = (px - offX()) / scale + Math.round(camX), y = py / scale; let best = null, bd = 7;
    for (const h of A.spots(s)) {
      const b = A.box(h, s), dx = Math.max(b.x - x, 0, x - b.x - b.w), dy = Math.max(b.y - y, 0, y - b.y - b.h), d = Math.hypot(dx, dy) + (b.w * b.h) / 1e5;
      if (d < bd) { bd = d; best = h; }
    }
    return { x, y, h: best };
  }
  function openMenu(h) {
    const el = $('menu'), B = A.box(h, s); el.replaceChildren();
    const p = document.createElement('p'); p.textContent = typo(A.name(h, s)); const d = document.createElement('div');
    for (const [v, n] of A.verbs(s, h)) { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'menuitem'); b.textContent = n; b.onclick = () => doVerb(h, v); d.append(b); }
    el.append(p, d); el.hidden = false;
    const w = el.offsetWidth, hh = el.offsetHeight;
    el.style.left = clamp(toX(B.x + B.w / 2) - w / 2, 4, Math.max(4, stage.clientWidth - w - 4)) + 'px';
    const above = toY(B.y) - hh - 8; el.style.top = (above > 4 ? above : clamp(toY(B.y + B.h) + 8, 4, stage.clientHeight - hh - 4)) + 'px';
    if (matchMedia('(hover:hover)').matches) d.firstChild.focus({ preventScroll: true });
  }
  function closeMenu() { $('menu').hidden = true; $('hover').hidden = true; }

  function onTap(px, py) {
    if (tap) return tap();
    if (busy) return;
    if (!$('menu').hidden) return closeMenu();
    const q = hit(px, py);
    if (q.h) { if (sel) return doVerb(q.h, 'with', sel); if (q.h.exit) return doVerb(q.h, 'exit'); return openMenu(q.h); }
    tok++; walk(corps(s.who), q.x, q.y).then((ok) => { if (ok && !busy && s) save(); });
  }
  let down = null, dragged = false;
  stage.addEventListener('pointerdown', (e) => { dragged = false; if (e.target.closest('.menu,.dot')) return; Son.wake(); down = { x: e.clientX, cam: camX, moved: false }; });
  addEventListener('pointermove', (e) => {
    if (down) { const dx = e.clientX - down.x; if (!busy && Math.abs(dx) > 12) down.moved = true; if (down.moved && room) { pan = true; camX = clamp(down.cam - dx / scale, 0, W() - vw); closeMenu(); } return; }
    if (e.pointerType === 'mouse' && s && room && !busy && e.target === cv) { const r = stage.getBoundingClientRect(), q = hit(e.clientX - r.left, e.clientY - r.top); $('hover').hidden = !q.h || !$('menu').hidden || !!sel; if (q.h) $('hover').textContent = typo(A.name(q.h, s)); }
  });
  // Un appui se traite au « click », jamais au relâchement : sinon le clic qui suit tombe sur ce qui vient d'apparaître.
  addEventListener('pointerup', () => { dragged = !!(down && down.moved); down = null; });
  addEventListener('pointercancel', () => { down = null; });
  stage.addEventListener('click', (e) => {
    if (e.target.closest('.menu,.dot')) return;
    if (dragged) { dragged = false; return; }
    const r = stage.getBoundingClientRect(); onTap(e.clientX - r.left, e.clientY - r.top);
  });
  addEventListener('keydown', (e) => {
    if (E.screens.current() !== 'screen-play') return;
    if (e.key === 'Escape') { if (!$('notes').hidden) closeNotes(); else if (!$('map').hidden) closeMap(); else { closeMenu(); select(null); setReveal(false); } }
    if ((e.key === 'Enter' || e.key === ' ') && tap) { e.preventDefault(); tap(); }
  });

  /* ------------------------------------------------- Sac, portraits, marée */
  let vus = 1;
  function refresh(fresh) {
    const el = $('inv'); el.replaceChildren();
    for (const it of s.inv) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'slot' + (it === sel ? ' sel' : '') + (it === fresh ? ' new' : ''); b.setAttribute('aria-label', typo(A.name(D.items[it], s))); b.title = typo(A.name(D.items[it], s));
      b.append(Art.icon(it, s)); b.onclick = () => tapItem(it); el.append(b); if (it === fresh) b.scrollIntoView({ block: 'nearest' });
    }
    const P = A.party(s); for (const b of $('cast').children) { b.hidden = !P.includes(b.dataset.w); b.setAttribute('aria-pressed', b.dataset.w === s.who); b.classList.toggle('new', P.length > vus && b.dataset.w === P[P.length - 1]); } vus = P.length;
    const t = $('tide-btn'); t.hidden = !A.canTide(s); t.classList.toggle('haute', s.tide === 'haute'); t.setAttribute('aria-label', s.tide === 'haute' ? "Faire descendre l'eau" : "Faire monter l'eau");
    if (t.dataset.v !== s.tide) { t.dataset.v = s.tide; t.replaceChildren(iconTide(s.tide === 'haute')); }
  }
  function iconTide(h) { const c = Art.mk(20, 20), p = Art.pen(c.getContext('2d')), y = h ? 4 : 12; for (let i = 0; i < 3; i++) for (let x = 0; x < 20; x += 2) p.r(x, y + i * 5 + Math.round(Math.sin(x / 2.6 + i * 2)), 2, 2, ['#fff', '#8af0ea', '#3ac0c8'][i]); p.poly(h ? [10, 19, 6, 14, 14, 14] : [10, 1, 6, 7, 14, 7], '#ffd06a').r(9, h ? 11 : 7, 2, 3, '#ffd06a'); return c; }
  for (const w of A.cast) {
    const q = w === 'praline' ? 38 : 26, b = document.createElement('button'), c = Art.mk(q, q), g = c.getContext('2d'); b.type = 'button'; b.className = 'who'; b.dataset.w = w; b.setAttribute('aria-label', NOM[w]); b.title = NOM[w];
    g.translate({ nolwenn: 13, crabe: 13, praline: 17 }[w], { nolwenn: 59, crabe: 41, praline: 53 }[w]); Art.person(g, w, 0, 0, 1, 0, false, { t: 0 }); b.append(c); b.onclick = () => { if (tap) return tap(); if (busy || !s || w === s.who) return; tok++; closeMenu(); select(null); setReveal(false); s.who = w; pan = null; const m = act[corps(w)]; effects.push({ t: performance.now(), d: 700, front: true, draw: (p, v) => p.a(1 - v, () => p.poly([m.x - 6, m.y - 76 + v * 8, m.x + 6, m.y - 76 + v * 8, m.x, m.y - 67 + v * 8], '#ffe09a')) }); refresh(); save(); }; $('cast').append(b);
  }
  $('tide-btn').onclick = () => { if (tap) return tap(); if (busy || !s || !A.canTide(s)) return; exec([{ sfx: 'bell' }, ...A.tide(s)]); };
  function select(it) {
    sel = it; const h = $('hold'); h.hidden = !it; if (s) refresh();
    if (!it) return;
    h.replaceChildren(); const t = document.createElement('span'), b = document.createElement('button'), x = document.createElement('button');
    t.textContent = typo(A.name(D.items[it], s)) + ' avec…'; b.type = x.type = 'button'; b.textContent = 'Regarder'; x.textContent = '✕'; x.setAttribute('aria-label', 'Reposer');
    b.onclick = () => { s.who = A.chef; exec(A.lookItem(s, it)); }; x.onclick = () => select(null); h.append(t, b, x);
  }
  function tapItem(it) {
    if (tap) return tap(); if (busy) return; closeMenu();
    if (!sel) return select(it);
    if (sel === it) return select(null);
    const a = sel; exec(A.combine(s, a, it));
  }
  function setReveal(v) { reveal = v; $('reveal-btn').setAttribute('aria-pressed', v); const d = $('dots'); d.replaceChildren(); if (!v) return; for (const h of A.spots(s)) { const b = document.createElement('button'); b.type = 'button'; b.className = 'dot'; b.setAttribute('aria-label', typo(A.name(h, s))); b.h = h; b.onclick = () => { if (busy) return; if (sel) doVerb(h, 'with', sel); else openMenu(h); }; d.append(b); } placeDots(); }
  function placeDots() { for (const b of $('dots').children) { const h = A.box(b.h, s), x = toX(h.x + h.w / 2); b.style.left = x + 'px'; b.style.top = toY(h.y + h.h / 2) + 'px'; b.style.visibility = x < 0 || x > stage.clientWidth ? 'hidden' : ''; } }

  /* ----------------------------------------------------------------- Carte */
  function openMap() {
    if (busy) return; closeMenu(); select(null); setReveal(false);
    if (!s.f.carte) { exec([{ say: 'nolwenn', t: "Je n'ai pas encore de carte. Azénor en a sûrement une. Elle est sur le banc, devant la maison." }]); return; }
    Art.carte(Art.pen($('map-art').getContext('2d')), s); const el = $('pins'); el.replaceChildren(); s.vus = s.vus || {};
    for (const p of A.places(s)) {
      const b = document.createElement('button'), i = document.createElement('i'), n = document.createElement('b'), non = p.no && p.no(s); b.type = 'button'; b.className = 'pin' + (p.id === room ? ' ici' : non ? ' non' : s.vus[p.id] ? '' : ' neuf'); n.textContent = typo(p.n); b.append(i, n); b.style.left = p.x / 3.2 + '%'; b.style.top = p.y / 1.8 + '%';
      if (p.id === room) b.setAttribute('aria-current', 'location'); b.onclick = () => { if (p.id === room) return closeMap(); $('map').hidden = true; s.vus[p.id] = 1; exec(A.travel(s, p.id)); }; el.append(b);
    }
    s.vus[room] = 1; $('place').classList.remove('on'); $('map').hidden = false; $('map-title').focus({ preventScroll: true });
  }
  function closeMap() { $('map').hidden = true; $('map-btn').focus({ preventScroll: true }); }

  /* ---------------------------------------------------------------- Carnet */
  function openNotes() {
    if (busy) return; closeMenu(); const el = $('goals'), box = el.parentNode, top = box.scrollTop; el.replaceChildren();
    for (const g of A.goals(s)) {
      const d = document.createElement('div'); d.className = 'goal'; const b = document.createElement('b'); b.textContent = typo(A.val(g.t, s)); d.append(b);
      const n = s.hints[g.id] || 0; g.h.slice(0, n).forEach((t) => { const p = document.createElement('p'); p.textContent = typo(t); d.append(p); });
      if (n < g.h.length) { const q = document.createElement('button'); q.type = 'button'; q.textContent = n === 0 ? 'Un indice' : n === g.h.length - 1 ? 'La solution' : 'Un autre indice'; q.onclick = () => { s.hints[g.id] = n + 1; save(); openNotes(); }; const w = document.createElement('div'); w.append(q); d.append(w); }
      el.append(d);
    }
    if ($('notes').hidden) { $('notes').hidden = false; box.scrollTop = 0; $('notes-title').focus({ preventScroll: true }); } else box.scrollTop = top;
  }
  function closeNotes() { $('notes').hidden = true; $('notes-btn').focus({ preventScroll: true }); }
  function sound(v) { Son.set(v); E.store.save('son', v); for (const i of ['sound-btn', 'home-sound']) { $(i).textContent = 'Son : ' + (v ? 'oui' : 'non'); $(i).setAttribute('aria-pressed', v); } }

  /* ---------------------------------------------------- Début, fin, accueil */
  const partie = E.leaveGuard({ button: '#quit-btn', when: () => false, leave: () => { if (!busy && s) save(); home(); } });
  function play(st, fresh) {
    s = st; sel = null; vus = A.party(s).length; spent = fresh ? 0 : E.store.load('temps', 0); started = Date.now(); Son.wake(); E.history.bumpStreak();
    E.screens.show('screen-play'); partie.enter(); fade = 0; enterRoom();
    if (fresh) exec(D.intro);
  }
  function finish() {
    spent += Date.now() - started; const m = Math.max(1, Math.round(spent / 60000));
    E.store.remove('partie'); E.store.save('fini', true); $('done-sub').textContent = typo("La lune a sa nuit de congé, la mer est prévenue, et l'île dort sur ses deux oreilles. En " + m + ' min.');
    backdrop('done-art', true); E.screens.show('screen-done'); s = null; room = '';
  }
  function home() {
    session++; tok++; s = null; room = ''; busy = false; tap = null; talker = null; sel = null; document.body.classList.remove('busy');
    for (const i of ['speech', 'choices', 'menu', 'hold', 'notes', 'map']) $(i).hidden = true; $('dots').replaceChildren(); reveal = false; $('place').classList.remove('on');
    const p = saved(); $('continue-btn').hidden = !p; $('start-btn').classList.toggle('main', !p); Son.theme('lune'); E.screens.show('screen-home');
  }
  function backdrop(id, fin) {
    const c = $(id), R = Art.rooms[fin ? 'port' : 'epave'], st = { f: fin ? { nuit: 1, crabe: 1, praline: 1, gotMoufle: 1, gotTheiere: 1, gotCouteau: 1, gotBocal: 1 } : { flotte: 1, bouche: 1, chaine: 1, praline: 1, crabe: 1, canon: 1 }, tide: 'haute' }; c.width = 400; c.height = 180;
    const o = Art.mk(520, 180), q = Art.pen(o.getContext('2d')), l = Art.mk(520, 180), x = fin ? 380 : 372; R.fond(q, st); R.eau(q, st, 1, 900); if (R.decor) R.decor(q, st); R.objets(q, st, 1, 900); R.anim(q, st, 1, 900); R.sol(Art.pen(l.getContext('2d')), st); q.ctx.drawImage(l, 0, 0);
    Art.person(q.ctx, 'crabe', x - 52, 160, 1, 0, false, {}); Art.person(q.ctx, 'praline', x + 48, 162, -1, 0, false, {}); Art.person(q.ctx, 'nolwenn', x, 156, 1, 0, false, {}); if (R.devant) R.devant(q, st, 1, 900); c.getContext('2d').drawImage(o, fin ? -112 : -108, 0);
  }
  function saved() { const p = E.store.load('partie', null); return p && p.v === 1 ? p : null; }
  function fresh() { play(A.newState(), true); }
  $('continue-btn').onclick = () => play(saved(), false);
  E.confirmTap($('start-btn'), fresh, { when: () => !!saved(), label: 'Effacer et recommencer ?' });
  $('again-btn').onclick = fresh; $('home-btn').onclick = () => partie.leave();
  $('notes-btn').onclick = openNotes; $('notes-close').onclick = closeNotes; $('reveal-btn').onclick = () => { if (!busy) { closeMenu(); setReveal(!reveal); } };
  $('map-btn').onclick = () => { if (tap) return tap(); openMap(); }; $('map-close').onclick = closeMap;
  $('sound-btn').onclick = $('home-sound').onclick = () => sound(!Son.on);
  (function tools() {
    const put = (id, f, n) => { const c = Art.mk(n || 18, n || 18); f(Art.pen(c.getContext('2d'))); $(id).append(c); };
    put('quit-btn', (p) => p.r(3, 2, 9, 14, '#8a5a3c').r(4, 3, 7, 12, '#6b4030').r(9, 9, 1, 2, '#e8bb45').r(11, 8, 5, 2, '#f3ead2').r(13, 6, 2, 6, '#f3ead2').r(15, 7, 1, 4, '#f3ead2'));
    put('notes-btn', (p) => p.r(3, 2, 12, 14, '#efe3c2').r(3, 2, 3, 14, '#f0705a').r(8, 5, 5, 1, '#6b4a2a').r(8, 8, 5, 1, '#6b4a2a').r(8, 11, 3, 1, '#6b4a2a'));
    put('reveal-btn', (p) => p.poly([1, 9, 6, 4, 12, 4, 17, 9, 12, 14, 6, 14], '#f3ead2').e(9, 9, 4, 4, '#3f8590').r(8, 8, 2, 2, '#0b0e18').r(7, 6, 2, 2, '#fff'));
    put('map-btn', (p) => p.poly([1, 4, 7, 2, 7, 17, 1, 19], '#f4dca4').poly([7, 2, 13, 4, 13, 19, 7, 17], '#dcbc80').poly([13, 4, 19, 2, 19, 17, 13, 19], '#f4dca4').e(10, 9, 4, 3, '#74b058').e(15, 12, 2, 2, '#74b058').line(3, 14, 6, 12, '#e0483c').line(15, 5, 17, 7, '#e0483c').line(17, 5, 15, 7, '#e0483c'), 20);
  })();
  sound(E.store.load('son', true)); backdrop('home-art', false);
  addEventListener('resize', size); addEventListener('orientationchange', () => setTimeout(size, 200));
  document.addEventListener('visibilitychange', () => { Son.pause(document.hidden); if (s && !busy && room) { if (document.hidden) save(); else started = Date.now(); } });
  home(); requestAnimationFrame(frame);
})();
