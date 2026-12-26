/* Tout le dessin : neuf lieux à marée haute et basse, la carte, personnages, icônes. Aucune image externe.
 * Chaque forme est posée au pixel près sur un canvas de 180 pixels de haut.
 */
(function (root) {
  'use strict';
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  function pen(ctx) {
    const p = {
      ctx,
      r(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); return p; },
      line(x0, y0, x1, y1, c, t) {
        x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1); t = t || 1; ctx.fillStyle = c;
        const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
        for (;;) { ctx.fillRect(x0, y0, t, t); if (x0 === x1 && y0 === y1) break; const q = 2 * e; if (q >= dy) { e += dy; x0 += sx; } if (q <= dx) { e += dx; y0 += sy; } }
        return p;
      },
      poly(pts, c) {
        ctx.fillStyle = c; let a = 1e9, b = -1e9;
        for (let i = 1; i < pts.length; i += 2) { a = Math.min(a, pts[i]); b = Math.max(b, pts[i]); }
        for (let y = Math.floor(a); y < b; y++) {
          const X = [], v = y + 0.5;
          for (let i = 0; i < pts.length; i += 2) {
            const j = (i + 2) % pts.length, y0 = pts[i + 1], y1 = pts[j + 1];
            if ((y0 <= v) !== (y1 <= v)) X.push(pts[i] + (v - y0) / (y1 - y0) * (pts[j] - pts[i]));
          }
          X.sort((m, n) => m - n);
          for (let i = 0; i + 1 < X.length; i += 2) { const l = Math.round(X[i]), r = Math.round(X[i + 1]); if (r > l) ctx.fillRect(l, y, r - l, 1); }
        }
        return p;
      },
      e(cx, cy, rx, ry, c) {
        ctx.fillStyle = c; ry = ry || rx;
        for (let y = -Math.floor(ry); y <= ry; y++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / ((ry + 0.4) * (ry + 0.4))))); if (w > 0) ctx.fillRect(Math.round(cx) - w, Math.round(cy) + y, w * 2, 1); }
        return p;
      },
      ring(cx, cy, rx, ry, c, t) {
        const n = Math.ceil((rx + ry) * 4); ctx.fillStyle = c;
        for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; ctx.fillRect(Math.round(cx + Math.cos(a) * rx), Math.round(cy + Math.sin(a) * ry), t || 1, t || 1); }
        return p;
      },
      // Dégradé vertical tramé entre plusieurs couleurs.
      grad(x, y, w, h, cols) {
        const n = cols.length - 1;
        for (let j = 0; j < h; j++) {
          const v = j / h * n, k = Math.min(n - 1, Math.floor(v)), f = (v - k) * 16;
          ctx.fillStyle = cols[k]; ctx.fillRect(x, y + j, w, 1); ctx.fillStyle = cols[k + 1];
          for (let i = 0; i < w; i++) if (BAYER[((y + j) & 3) * 4 + ((x + i) & 3)] < f) ctx.fillRect(x + i, y + j, 1, 1);
        }
        return p;
      },
      // Taches éparses, toujours les mêmes.
      speck(x, y, w, h, c, n, seed, sw) {
        let q = seed || 7; const R = () => { q = (q * 16807) % 2147483647; return q / 2147483647; }; ctx.fillStyle = c;
        for (let i = 0; i < n; i++) ctx.fillRect(Math.round(x + R() * w), Math.round(y + R() * h), sw ? 1 + Math.floor(R() * sw) : 1, 1);
        return p;
      },
      glow(x, y, rad, c, a) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a;
        ctx.globalAlpha = a * 0.6; for (let i = 7; i > 0; i--) p.e(x, y, rad * i / 7, rad * i / 7, c);
        ctx.restore(); return p;
      },
      a(v, f) { ctx.save(); ctx.globalAlpha = v; f(); ctx.restore(); return p; },
    };
    return p;
  }

  /* Ordre des couches d'un lieu, du fond vers l'avant :
   *   fond* → eau → decor* → objets → grands → anim → sol* → poses → personnages → devant.   (* gardé en mémoire)
   * k va de 0 (marée basse) à 1 (marée haute) : l'eau et ce qui flotte suivent k en continu.
   */
  const INK = '#22283c';
  function rnd(seed) { let q = seed; return () => { q = (q * 16807) % 2147483647; return q / 2147483647; }; }

  /* ------------------------------------------------------- Personnages */
  const LEG = [[0, 0], [-4, 4], [-1, 1], [4, -4], [1, -1]];
  function face(p, x, y, sk, sh, talk, o) {
    o = o || {}; const w = o.w || 11, h = o.h || 12;
    p.r(x - 5, y - h, w, h, sk).r(x - 5, y - h, 3, h, sh).r(x + w - 5, y - h + 5, 2, 2, sk);
    p.r(x + 2, y - h + 4, 2, 3, INK).r(x - 2, y - h + 4, 2, 3, INK).r(x + 2, y - h + 4, 1, 1, '#fff').r(x - 2, y - h + 4, 1, 1, '#fff');
    p.r(x, y - 3, 4, talk ? 2 : 1, talk ? '#7a2530' : '#a85548');
  }
  const SHELLS = {
    boite: (p) => p.r(-15, -22, 18, 20, '#c8ccd8').r(-15, -22, 4, 20, '#8a92a8').r(-15, -18, 18, 11, '#6ab04a').e(-6, -13, 4, 3, '#b8e07a').r(-16, -23, 20, 2, '#e8ecf4').r(-16, -3, 20, 2, '#8a92a8'),
    theiere: (p) => p.e(-6, -12, 12, 10, '#e8f0ea').e(-9, -12, 8, 9, '#c4d4cc').e(-6, -12, 5, 5, '#5a9ac8').e(-6, -12, 3, 3, '#e8f0ea').r(-11, -23, 11, 3, '#c4d4cc').ring(-20, -13, 4, 6, '#e8f0ea', 2).line(4, -14, 9, -22, '#e8f0ea', 4),
    casque: (p) => p.e(-6, -15, 15, 14, '#d8913c').e(-10, -14, 9, 12, '#a8682a').e(-2, -16, 7, 7, '#7a4a1c').e(-2, -16, 5, 5, '#8ad0d8').r(-4, -19, 3, 2, '#e4fafc').r(-20, -3, 28, 4, '#7a4a1c').r(-9, -31, 7, 4, '#d8913c').ring(-14, -16, 3, 3, '#7a4a1c'),
    conque: (p) => p.poly([-24, -12, -12, -26, 2, -20, 6, -6, -4, 0, -18, -3], '#f4c49a').poly([-24, -12, -12, -26, -8, -18, -14, -4], '#d8946a').e(-1, -9, 6, 6, '#f08a8a').e(0, -8, 3, 4, '#b84a5a').line(-18, -17, -6, -22, '#fbe4c8').line(-16, -10, -4, -17, '#fbe4c8'),
  };
  function hermit(p, talk, shell, c, d) {
    SHELLS[shell](p); p.line(4, -6, 9, 0, d, 2).line(1, -5, 4, 0, d, 2).line(-4, -4, -6, 0, d, 2); p.e(8, -9, 6, 5, c).e(13, -4, 4, 3, c).r(15, -6, 4, 2, d);
    p.line(8, -13, 7, -19, c, 2).line(12, -13, 13, -19, c, 2).e(8, -20, 2, 2, '#fff').e(14, -20, 2, 2, '#fff').r(8, -20, 1, 2, INK).r(14, -20, 1, 2, INK); p.r(10, -7, 3, talk ? 2 : 1, '#7a2530');
  }
  const people = {
    nolwenn(p, f, talk) {
      const l = LEG[f], b = f === 2 || f === 4 ? -1 : 0;
      p.r(-5 + l[0], -13, 4, 10, '#e8c49a').r(1 + l[1], -13, 4, 10, '#f4d4ac').r(-6 + l[0], -8, 6, 8, '#6b4228').r(1 + l[1], -8, 6, 8, '#845432').r(-6 + l[0], -8, 6, 2, '#a8744a').r(1 + l[1], -8, 6, 2, '#a8744a');
      p.poly([-7, -36 + b, 6, -36 + b, 9, -12, -9, -12], '#1f9a96').poly([-7, -36 + b, -2, -36 + b, -4, -12, -9, -12], '#15716f').r(-9, -14, 18, 2, '#f4e4b8').r(-6, -23 + b, 13, 3, '#8a5a34').r(0, -23 + b, 3, 3, '#f0c45a');
      p.line(-6, -35 + b, 6, -20 + b, '#8a5a34', 2).r(-10, -21 + b, 7, 8, '#a8744a').r(-10, -21 + b, 7, 3, '#8a5a34');
      p.poly([-13, -46 + b, -5, -50 + b, -5, -30 + b, -10, -26 + b, -12, -32 + b], '#9a4420').line(-10, -30 + b, -12, -20 + b, '#b8562a', 3).r(-13, -20 + b, 4, 2, '#f0705a');
      face(p, 0, -38 + b, '#f8d8b0', '#dcae84', talk); p.r(4, -42 + b, 2, 1, '#f0a08a').r(-4, -42 + b, 2, 1, '#e09078');
      p.e(-1, -51 + b, 8, 5, '#c8602e').r(-8, -51 + b, 4, 8, '#b04e22').r(-4, -50 + b, 9, 3, '#c8602e').r(5, -49 + b, 2, 5, '#c8602e').r(-7, -53 + b, 13, 2, '#f4e4b8').e(3, -53 + b, 2, 2, '#ff9a8a');
      p.poly([-7, -39 + b, 7, -39 + b, 6, -34 + b, -7, -34 + b], '#f0705a').poly([-7, -38 + b, -4, -35 + b, -15, -27 + b, -16, -32 + b], '#d85440');
      p.poly([-3, -34 + b, 2, -34 + b, 5, -21 + b, 0, -20 + b], '#2ab4ae').r(1, -21 + b, 4, 4, '#f8d8b0');
    },
    crabe(p, f, talk) {
      const s = f ? (f % 2 ? 1 : -1) : 0;
      for (const [x, k] of [[-13, 1], [-9, -1], [9, 1], [13, -1]]) p.line(x * 0.8, -8, x * 1.25, -4 + s * k, '#a83020', 2).line(x * 1.25, -4 + s * k, x * 1.35, 0, '#c84430', 2);
      p.e(0, -12, 15, 9, '#e85a3c').e(0, -9, 14, 6, '#c84430').e(-4, -15, 6, 3, '#ff8a64').speck(-9, -17, 18, 5, '#ffb490', 7, 5);
      p.line(-13, -13, -19, -19, '#c84430', 3).line(13, -13, 19, -19, '#e85a3c', 3); p.e(-20, -23, 6, 6, '#d84c34').poly([-22, -30, -16, -30, -19, -23], '#0000').e(20, -24, 7, 7, '#f06a48').r(-21, -30, 2, 7, '#7a2014').r(19, -32, 2, 8, '#a83020');
      p.line(-4, -19, -5, -26, '#e85a3c', 2).line(4, -19, 5, -26, '#e85a3c', 2).e(-5, -27, 3, 3, '#fff').e(5, -27, 3, 3, '#fff').r(-5, -28, 2, 3, INK).r(5, -28, 2, 3, INK).line(-9, -31, -2, -30, '#7a2014').line(2, -30, 9, -31, '#7a2014');
      p.r(-3, -10, 7, talk ? 3 : 1, '#6a1810').ring(5, -27, 4, 4, '#f4d27a');
      p.poly([-6, -31, 0, -42, 6, -31], '#8a4ac0').poly([-6, -31, 0, -42, 0, -31], '#6a34a0').r(-6, -33, 13, 2, '#f4d27a').r(-1, -39, 2, 6, '#f4d27a').r(-3, -37, 6, 2, '#f4d27a');
    },
    praline(p, f, talk, o) {
      const tub = !o || o.tub !== false, y = tub ? -12 : 0;
      p.e(0, -11 + y, 13, 11, '#9ab4cc').e(-4, -10 + y, 9, 10, '#7a96b0').e(3, -8 + y, 8, 8, '#d4e2ee'); p.e(2, -22 + y, 10, 9, '#a8c0d6').e(-2, -21 + y, 6, 8, '#8aa6c0').e(7, -19 + y, 5, 4, '#e4eef6').r(9, -22 + y, 3, 2, INK).r(4, -25 + y, 3, 4, INK).r(5, -25 + y, 1, 2, '#fff').r(-3, -25 + y, 3, 4, INK).r(-2, -25 + y, 1, 2, '#fff');
      p.line(11, -18 + y, 16, -19 + y, '#fff').line(11, -17 + y, 16, -16 + y, '#fff').r(7, -17 + y, 4, talk ? 3 : 1, '#8a3a4a').r(-5, -20 + y, 2, 2, '#f0a0a8');
      p.poly([-9, -28 + y, 13, -30 + y, 5, -36 + y, 9, -48 + y, -2, -38 + y], '#5a3aa8').poly([-9, -28 + y, 3, -29 + y, 2, -40 + y, -2, -38 + y], '#44288a').r(-10, -30 + y, 25, 3, '#7a58c8').e(3, -35 + y, 2, 2, '#ffe07a').e(8, -47 + y, 2, 2, '#ffe07a').r(-2, -33 + y, 2, 2, '#ffe07a');
      if (tub) { p.line(-12, -14 + y, -19, -20 + y, '#8aa6c0', 4); p.poly([-20, -18, 20, -18, 16, -4, -16, -4], '#f4f0e4').poly([-20, -18, -10, -18, -9, -4, -16, -4], '#cfc8b4').r(-22, -20, 45, 3, '#fffaf0').e(0, -18, 17, 2, '#6ad0dc').r(16, -24, 3, 5, '#d8a040').r(14, -25, 6, 2, '#d8a040'); if (!o || o.roues !== false) for (const x of [-12, 12]) p.e(x, -3, 4, 4, '#5a3a24').e(x, -3, 2, 2, '#c89a5a'); else p.r(-14, -4, 4, 4, '#d8a040').r(11, -4, 4, 4, '#d8a040'); }
      else p.line(-12, -5, -18, -2, '#7a96b0', 4).line(8, -6, 15, -1, '#8aa6c0', 4);
    },
    azenor(p, f, talk) {
      p.r(-15, -17, 34, 3, '#9a6a3c').r(-13, -14, 3, 13, '#7a5030').r(14, -14, 3, 13, '#7a5030').r(-15, -30, 3, 14, '#7a5030');
      p.poly([-9, -36, 7, -36, 14, -14, -9, -14], '#4a5a94').poly([-9, -36, -3, -36, -3, -14, -9, -14], '#36447a').r(5, -15, 10, 12, '#4a5a94').r(6, -3, 9, 3, '#3a2a24').poly([-10, -37, 8, -37, 10, -28, -11, -27], '#e8a0a8').poly([-10, -37, -4, -37, -5, -27, -11, -27], '#c87c88');
      face(p, 0, -37, '#f0cda8', '#cf9f7a', talk); p.r(-2, -38, 2, 1, '#cf9f7a').e(-2, -51, 9, 5, '#f4f0ea').r(-9, -51, 5, 11, '#dcd6cc').e(-9, -44, 4, 4, '#f4f0ea'); p.line(-9, -52, -14, -42, '#fffdf6', 3).line(-9, -50, -11, -38, '#e8e2d4', 2).poly([-10, -52, 7, -54, 9, -58, 3, -61, -7, -61, -12, -57], '#fffdf6').poly([-10, -52, -5, -53, -6, -61, -7, -61, -12, -57], '#dcd6cc').r(-9, -53, 17, 2, '#c8d4e4'); for (let i = 0; i < 5; i++) p.r(-5 + i * 3, -58 + (i % 2) * 2, 1, 1, '#9ab0cc');
      p.line(16, -30, 18, 0, '#6b4228', 2).r(13, -32, 6, 2, '#6b4228').poly([4, -34, 9, -33, 16, -28, 13, -25], '#4a5a94').r(14, -30, 4, 4, '#f0cda8');
    },
    hippocampe(p, f, talk, o) {
      const y = Math.round(Math.sin(((o && o.t) || 0) / 500) * 2) - 3; const c = '#f0b43c', d = '#c8842a';
      p.poly([-6, -44 + y, 5, -44 + y, 7, -24 + y, 2, -12 + y, -5, -14 + y, -8, -28 + y], c).poly([-6, -44 + y, -2, -44 + y, -3, -14 + y, -5, -14 + y, -8, -28 + y], d); for (let i = 0; i < 5; i++) p.r(-3, -40 + i * 5 + y, 9, 1, '#ffd87a');
      p.line(-1, -13 + y, -4, -6 + y, d, 4).line(-4, -6 + y, 2, -2 + y, c, 3).line(2, -2 + y, 5, -7 + y, c, 2); p.poly([-8, -34 + y, -15, -30 + y, -8, -24 + y], '#ffe0a0');
      p.e(1, -49 + y, 7, 7, c).r(6, -49 + y, 9, 4, c).r(13, -50 + y, 3, 6, d).r(3, -52 + y, 3, 4, '#fff').r(4, -51 + y, 2, 3, INK); if (talk) p.r(15, -48 + y, 2, 2, '#7a2530');
      p.r(-6, -58 + y, 14, 5, '#3a7a4a').r(-4, -61 + y, 10, 3, '#4a944e').r(-3, -54 + y, 14, 2, '#24502e').r(0, -58 + y, 3, 3, '#f4d27a');
    },
    macareux(p, f, talk) {
      p.e(0, -13, 9, 12, '#22283c').e(2, -11, 7, 9, '#fbf8f0').e(0, -26, 8, 7, '#22283c').e(3, -25, 5, 5, '#fbf8f0').r(3, -28, 2, 3, INK).r(2, -30, 4, 1, '#e0563a'); p.poly([6, -28, 16, -24, 7, -20], '#f07a2a').poly([6, -28, 9, -27, 9, -21, 7, -20], '#4a5a7a').r(9, -26, 2, 5, '#ffd84a'); if (talk) p.poly([8, -21, 15, -21, 8, -18], '#c8501a'); p.r(-4, -2, 4, 2, '#f07a2a').r(2, -2, 4, 2, '#f07a2a').r(-6, -34, 12, 3, '#2a5a9a').r(-3, -33, 13, 2, '#1c3a6a');
    },
    bernard(p, f, talk) { hermit(p, talk, 'boite', '#f08a5a', '#c8603a'); p.r(5, -26, 11, 3, '#241f30').r(7, -31, 7, 6, '#241f30').r(7, -27, 7, 1, '#e0402c'); },
    bernadette(p, f, talk, o) { const big = !o || o.shell !== 'theiere'; hermit(p, talk, big ? 'casque' : 'theiere', '#f0a0b0', '#c87088'); p.r(6, -25, 5, 3, '#ff5a7a').r(12, -25, 4, 3, '#ff5a7a').r(10, -24, 3, 2, '#c83a5a'); },
    bernardo(p, f, talk, o) { const s = (o && o.shell) || 'conque'; hermit(p, talk, s, '#a8b46a', '#7a8644'); if (s === 'conque') p.r(6, -18, 4, 1, '#5a6430').r(12, -18, 4, 1, '#5a6430'); else p.r(5, -21, 6, 3, '#a8b46a').r(11, -21, 6, 3, '#a8b46a'); },
  };
  const cache = new Map();
  // Dessine un personnage avec un contour, et garde l'image en mémoire.
  function person(ctx, id, x, y, dir, f, talk, o) {
    o = o || {};
    const anim = id === 'hippocampe', key = anim ? null : [id, dir, f, talk, o.shell, o.tub, o.roues].join();
    let c = key && cache.get(key);
    if (!c) {
      c = (anim && cache.get('tmp')) || mk(80, 84); if (anim) cache.set('tmp', c);
      const g = c.getContext('2d', { willReadFrequently: true }); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 80, 84);
      const q = pen(g); if (dir < 0) g.setTransform(-1, 0, 0, 1, 80, 0);
      g.translate(40, 82); people[id](q, f || 0, talk, o);
      const im = g.getImageData(0, 0, 80, 84), d = im.data, src = new Uint8Array(80 * 84);
      for (let i = 0; i < src.length; i++) src[i] = d[i * 4 + 3] > 120 ? 1 : 0;
      for (let i = 0; i < src.length; i++) if (!src[i]) { const X = i % 80; if ((X && src[i - 1]) || (X < 79 && src[i + 1]) || src[i - 80] || src[i + 80]) { d[i * 4] = 30; d[i * 4 + 1] = 24; d[i * 4 + 2] = 48; d[i * 4 + 3] = 255; } }
      g.putImageData(im, 0, 0); if (key) cache.set(key, c);
    }
    ctx.save(); if (o.alpha != null) ctx.globalAlpha = o.alpha; ctx.drawImage(c, Math.round(x) - 40, Math.round(y) - 82); ctx.restore();
  }

  /* ----------------------------------------------- Ciel, eau, végétation */
  function sky(p, W, h, s) {
    if (s.f.nuit || s.f.conge) { p.grad(0, 0, W, h, ['#141a4a', '#28387a', '#5a5a9c', '#a878a0']); p.speck(0, 0, W, h * 0.8, '#dfe6ff', W / 5, 9).speck(0, 0, W, h * 0.6, '#fff6c8', W / 14, 31, 2); return; }
    p.grad(0, 0, W, h, ['#4aa6d4', '#7cc8e0', '#b8e4dc', '#fbeac0']);
    const R = rnd(71); for (let i = 0; i < W / 90; i++) cloud(p, i * 96 + R() * 40, 10 + R() * h * 0.45, 0.7 + R() * 0.7);
  }
  function cloud(p, x, y, z) { p.e(x, y + 5 * z, 26 * z, 5 * z, '#f4d4c8').e(x - 9 * z, y, 12 * z, 8 * z, '#fff6ec').e(x + 6 * z, y - 3 * z, 13 * z, 10 * z, '#fffdf8').e(x + 18 * z, y + 2 * z, 10 * z, 6 * z, '#fff6ec').r(x - 22 * z, y + 5 * z, 46 * z, 2, '#fbe4d8'); }
  function sand(p, W, y, s) {   // la grève découverte, avec ses rides et ses flaques
    const n = s.f.nuit || s.f.conge; p.grad(0, y, W, 134 - y, n ? ['#6a6a9a', '#7a749c', '#8a8098'] : ['#e8cc94', '#f0d498', '#e4bc7c']); const R = rnd(17);
    for (let i = 0; i < W / 5; i++) { const v = R(), yy = y + 2 + v * v * (130 - y), w = 5 + v * 24; p.r(R() * W, yy, w, 1, n ? '#5c5c88' : i % 3 ? '#d4a866' : '#fbe6b4'); }
    for (let i = 0; i < W / 46; i++) { const v = 0.2 + R() * 0.7, x = R() * W, yy = y + v * (126 - y); p.e(x, yy, 7 + v * 13, 1 + v * 2.4, n ? '#4a6aa8' : '#7ccad4').r(x - 4 - v * 6, yy - 1, 6 + v * 6, 1, n ? '#8aa4dc' : '#d8f4f0'); }
  }
  const BLEU = ['#2aa4b8', '#46c0c4', '#7cdcd0'], NUIT = ['#24408a', '#3458a4', '#4e78bc'];
  // Nappe d'eau vue de haut : elle avance du large vers le bord.
  const nappes = {};
  function nappe(p, W, y0, k, t, s) {
    if (k <= 0) return; const n = s.f.nuit || s.f.conge, id = W + '-' + y0 + (n ? 'n' : ''), H = 134 - y0;
    if (!nappes[id]) { const c = nappes[id] = mk(W, H); pen(c.getContext('2d')).grad(0, 0, W, H, n ? NUIT : BLEU); }
    const h = Math.max(1, Math.round(H * k)); p.ctx.drawImage(nappes[id], 0, 0, W, h, 0, y0, W, h);
    const R = rnd(29); for (let i = 0; i < W / 9; i++) { const v = R(), yy = y0 + 2 + v * v * (h - 5), x = (R() * W + Math.sin(t / 900 + i) * 5 * (0.4 + v)) % W; if (Math.sin(t / 700 + i * 2.1) > -0.3) p.r(x, yy, 3 + v * 14, 1, n ? '#a8c0f0' : v > 0.5 ? '#c8f6ec' : '#8ee4dc'); }
    if (k < 1) for (let x = 0; x < W; x += 3) p.r(x, y0 + h - 1 + Math.sin(x / 13 + t / 300) * 1.6, 3, 2, '#fff');
  }
  let tmpC = null;
  function immerge(p, W, h, k, s, t, dessine) {
    if (!tmpC) tmpC = mk(560, 180); const g = tmpC.getContext('2d'); g.clearRect(0, 0, 560, 180); dessine(pen(g));
    if (k > 0) { const y = Math.round(134 - h * k); g.save(); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.72; g.fillStyle = s.f.nuit || s.f.conge ? '#3458a4' : '#46c0c4'; g.fillRect(0, y, W, 134 - y + 6); g.globalAlpha = 1; g.fillStyle = '#e4fff8'; for (let i = 0; i < W; i += 7) if (Math.sin(t / 420 + i * 0.13) > -0.5) g.fillRect(i, y, 5, 1); g.restore(); }
    p.ctx.drawImage(tmpC, 0, 0);
  }
  // Colonne d'eau vue par la tranche : elle monte.
  function colonne(p, x, w, top, k, t) {
    if (k <= 0) return; const y = Math.round(134 - (134 - top) * k); p.a(0.42, () => p.r(x, y, w, 134 - y, '#1f9ab0')); for (let i = 1; i < 9; i++) p.a(0.05, () => p.r(x, y + (134 - y) * i / 9, w, (134 - y) * (1 - i / 9), '#0a4a7a'));
    for (let i = 0; i < w; i += 6) p.r(x + i, y + Math.sin(i / 14 + t / 380) * 1.4, 6, 2, '#d8fff8'); p.a(0.10, () => { for (let i = 0; i < w; i += 58) { const a = x + i + Math.sin(t / 1600 + i) * 8; p.poly([a, y, a + 14, y, a - 8, 134, a - 30, 134], '#fff'); } });
    for (let i = 0; i < w / 34; i++) { const v = (t / (1500 + i * 130) + i * 0.37) % 1, b = 134 - v * (134 - y); if (b > y + 3) p.r(x + (i * 37 + Math.sin(t / 300 + i) * 3 + 11) % w, b, 2, 2, '#c8fff8'); }
  }
  function sol(p, W, s, kind) {
    const n = s.f.nuit || s.f.conge, c = kind === 'roche' ? ['#8a7f96', '#6e6480', '#524a68', '#b4a8b8'] : kind === 'temple' ? ['#a898b8', '#8a7aa0', '#645680', '#d4c4dc'] : n ? ['#5a7a80', '#4a6478', '#38486a', '#7a9a90'] : ['#8cc46a', '#e4c088', '#c89a64', '#b8e07a'], R = rnd(43);
    if (kind === 'temple') { p.r(0, 134, W, 46, c[1]); for (let j = 0, y = 134, h = 7; y < 180; j++, y += h, h += 2) { p.r(0, y, W, 1, c[2]).r(0, y + 1, W, 1, c[3]); for (let x = (j % 2) * 24; x < W; x += 48 + j * 4) p.r(x, y, 1, h, c[2]); } p.r(0, 132, W, 3, c[3]); p.speck(0, 136, W, 42, c[0], 60, 8, 5); return; }
    const top = (x) => Math.min(134, 133 + Math.round(Math.sin(x / 23) * 1.6 + Math.sin(x / 9 + 2)));
    if (kind === 'roche') { for (let x = 0; x < W; x += 2) p.r(x, top(x), 2, 180 - top(x), c[1]).r(x, top(x), 2, 2, c[3]); for (let i = 0; i < W / 7; i++) { const x = R() * W, y = 139 + R() * 38; p.r(x, y, 6 + R() * 12, 1, R() < 0.5 ? c[2] : c[0]); } for (let i = 0; i < W / 40; i++) p.e(R() * W, 142 + R() * 34, 5, 2, c[2]); }
    else { for (let x = 0; x < W; x += 2) p.r(x, top(x), 2, 9, c[0]).r(x, top(x), 2, 2, c[3]).r(x, top(x) + 8 + Math.round(Math.sin(x / 7) * 1.4), 2, 60, c[1]); p.grad(0, 164, W, 16, [c[1], c[2]]); for (let i = 0; i < W / 6; i++) p.r(R() * W, 146 + R() * 32, 3 + R() * 7, 1, c[2]); for (let i = 0; i < W / 11; i++) { const x = R() * W, y = top(x) + 2; p.line(x, y, x - 2, y - 4, c[3]).line(x + 1, y, x + 3, y - 5, c[0]); } }
    p.a(0.25, () => p.r(0, 176, W, 4, '#1c1838'));
  }
  function herbe(p, x, y, c, d) { for (const [a, h] of [[-5, 7], [-2, 11], [1, 12], [4, 9], [7, 6]]) p.line(x + a * 0.6, y, x + a, y - h, a % 2 ? c : d, 2); }
  function hortensia(p, x, y, c, d) { p.e(x, y - 5, 13, 8, '#3f8a4a').e(x - 4, y - 3, 9, 6, '#2c6a3a'); for (const [a, b] of [[-8, -9], [0, -13], [8, -9], [-3, -5], [6, -4]]) p.e(x + a, y + b, 4, 4, d).e(x + a - 1, y + b - 1, 3, 2, c); }
  function rocher(p, x, y, w, h, c) { c = c || ['#8a7f96', '#6a6080', '#b8acc0']; p.poly([x, y, x + w * 0.12, y - h * 0.7, x + w * 0.4, y - h, x + w * 0.75, y - h * 0.8, x + w, y], c[0]).poly([x, y, x + w * 0.12, y - h * 0.7, x + w * 0.4, y - h, x + w * 0.36, y], c[1]).line(x + w * 0.4, y - h, x + w * 0.72, y - h * 0.8, c[2], 2); }
  function panneau(p, x, y) { p.r(x, y - 46, 4, 48, '#7a5030').r(x, y - 46, 1, 48, '#a8744a').poly([x - 14, y - 46, x + 14, y - 46, x + 21, y - 40, x + 14, y - 34, x - 14, y - 34], '#b8844c').r(x - 14, y - 46, 28, 2, '#e0b070').r(x - 9, y - 41, 18, 2, '#6b4228').e(x + 2, y - 48, 2, 2, '#f0705a'); }
  function etoiler(p, x, y, r, c, d) { const q = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r * 0.48 : r; q.push(x + Math.cos(a) * k, y + Math.sin(a) * k); } p.poly(q, c); p.e(x, y, r * 0.35, r * 0.35, d); }
  function cloche(p, x, y, z, c) { c = c || ['#f0c45a', '#b8842c', '#ffe9a0']; p.r(x - 1, 0, 3, y, '#6b5a78').e(x, y + 2 * z, 7 * z, 6 * z, c[0]).poly([x - 7 * z, y + 2 * z, x + 7 * z, y + 2 * z, x + 11 * z, y + 15 * z, x - 11 * z, y + 15 * z], c[0]).poly([x - 7 * z, y + 2 * z, x - 2 * z, y, x - 3 * z, y + 15 * z, x - 11 * z, y + 15 * z], c[1]).r(x - 12 * z, y + 14 * z, 24 * z, 3 * z, c[2]).e(x, y + 19 * z, 3 * z, 3 * z, c[1]); }
  function lune(p, x, y, r, t, talk, o) {
    o = o || {}; const b = Math.sin(t / 700) * 1.2; y += b; if (!o.sobre) p.glow(x, y, r * 2.2, '#3a341c', 0.4); p.e(x, y, r, r, '#fff4c4').e(x + r * 0.16, y + r * 0.1, r * 0.82, r * 0.84, '#fffbe4').e(x - r * 0.52, y - r * 0.38, r * 0.2, r * 0.18, '#ecd89a').e(x + r * 0.5, y - r * 0.55, r * 0.13, r * 0.12, '#ecd89a').e(x + r * 0.56, y + r * 0.5, r * 0.17, r * 0.13, '#ecd89a').e(x - r * 0.3, y + r * 0.68, r * 0.12, r * 0.1, '#ecd89a');
    const e = Math.max(1, Math.round(r / 11)), clin = o.dort || Math.sin(t / 900) > 0.97; for (const q of [-1, 1]) { const X = x + q * r * 0.3; if (clin) p.r(X - 2 * e, y, 4 * e, e, '#5a4a7a'); else p.r(X - e, y - 2 * e, 2 * e, 4 * e, '#3a2e5a').r(X - e, y - 2 * e, e, e, '#fff'); p.r(X - 2 * e, y + 2.6 * e, 4 * e, e, '#e0c088'); p.e(x + q * r * 0.6, y + r * 0.24, 2.4 * e, 1.5 * e, '#ffb8a8'); }
    if (talk) p.e(x, y + r * 0.4, 2 * e, 2 * e, '#b85a6a'); else p.r(x - 2 * e, y + r * 0.36, 4 * e, e, '#b85a6a');
  }

  /* ------------------------------------------------------------ Les lieux */
  const vis = (s) => s.tide === 'haute';
  const rooms = {
    port: {
      fond(p, s) {
        const W = 520, n = s.f.nuit || s.f.conge; sky(p, W, 64, s); p.poly([300, 64, 348, 50, 392, 56, 430, 46, 486, 58, 520, 54, 520, 64], n ? '#3a4a7a' : '#8abcb4').poly([420, 64, 452, 55, 520, 60, 520, 64], n ? '#2e3a6a' : '#6aa49c'); if (s.f.nuit) lune(p, 392, 26, 15, 0, false, {}); sand(p, W, 62, s);
      },
      decor(p, s) {
        const n = s.f.nuit || s.f.conge;
        p.poly([0, 70, 60, 64, 150, 74, 226, 104, 250, 134, 0, 134], n ? '#4a7470' : '#8cc46a').poly([0, 100, 120, 96, 210, 116, 236, 134, 0, 134], n ? '#3c6066' : '#74b058');
        const st = n ? ['#7a7a98', '#8a8aa8', '#62628a'] : ['#e8e0d0', '#f6f0e2', '#c4b8a4']; p.r(12, 66, 98, 68, st[0]); const R = rnd(5); for (let y = 68; y < 132; y += 8) for (let x = 12 + ((y / 8) % 2) * 6; x < 104; x += 14) { const c = R(); if (c < 0.4) p.r(x, y, 11, 6, st[1]); else if (c > 0.75) p.r(x, y, 11, 6, st[2]); }
        p.poly([2, 70, 22, 30, 98, 30, 120, 70], n ? '#6a5a70' : '#c8a058').poly([2, 70, 22, 30, 40, 30, 30, 70], n ? '#564a62' : '#a88040'); for (let i = 0; i < 40; i++) p.r(8 + R() * 104, 34 + R() * 34, 1, 5, n ? '#7a6a80' : '#e0bc74'); p.r(0, 68, 122, 4, n ? '#4a4058' : '#8a6630').r(78, 12, 16, 24, st[2]).r(76, 10, 20, 4, st[1]);
        p.r(30, 86, 26, 48, '#2f6a9a').r(30, 86, 26, 3, '#5a9ac8').r(42, 86, 1, 48, '#1f4a72').e(37, 112, 1, 1, '#f0c45a').r(26, 132, 34, 3, st[2]).r(74, 82, 28, 26, '#fff').r(76, 84, 24, 22, n ? '#ffd87a' : '#6ab4cc').r(87, 84, 2, 22, '#fff').r(76, 94, 24, 2, '#fff').r(70, 106, 36, 4, st[2]).r(66, 80, 7, 28, '#2f6a9a').r(103, 80, 7, 28, '#2f6a9a'); if (!s.f.gotTheiere) p.e(93, 101, 7, 5, '#e8f0ea').e(91, 101, 4, 5, '#c4d4cc').line(98, 101, 102, 96, '#e8f0ea', 2).line(91, 96, 89, 90, '#4a944e').line(93, 96, 95, 89, '#6ab04a');
        hortensia(p, 18, 134, '#8ab4f0', '#5a84d8'); hortensia(p, 116, 134, '#f4a8c8', '#d8789c');
        // corde à linge
        p.r(164, 76, 3, 58, '#8a5a34').r(214, 80, 3, 54, '#8a5a34').line(165, 78, 215, 82, '#f4f0e0').r(190, 82, 20, 26, '#fbf8f0').r(190, 82, 5, 26, '#d8d4c8').r(190, 104, 20, 2, '#8ab4d8'); if (!s.f.gotMoufle) p.r(173, 81, 9, 12, '#e0483c').e(177, 93, 5, 4, '#e0483c').r(181, 86, 4, 5, '#c03428').r(173, 81, 9, 3, '#fff0e0');
      },
      eau: (p, s, k, t) => nappe(p, 520, 62, k, t, s),
      objets(p, s, k, t) {
        const y = Math.round(-9 * k + (k > 0.9 ? Math.sin(t / 800) * 1.4 : 0)); immerge(p, 520, 17, k, s, t, (p) => p.poly([404, 112 + y, 460, 108 + y, 450, 131 + y, 414, 131 + y], '#d8564a').poly([404, 112 + y, 420, 111 + y, 424, 131 + y, 414, 131 + y], '#a83c38').line(403, 111 + y, 461, 107 + y, '#fff4e0', 3).r(418, 120 + y, 30, 2, '#fff4e0').r(424, 112 + y, 24, 3, '#a8744a'));
      },
      sol(p, s) {
        const W = 520; sol(p, W, s, 'pre');
        // étal
        p.poly([218, 74, 290, 74, 296, 88, 212, 88], '#fff4e0'); for (let i = 0; i < 6; i++) p.poly([218 + i * 12, 74, 224 + i * 12, 74, 226 + i * 14 - 6, 88, 219 + i * 14 - 6, 88], '#f0705a'); p.r(218, 88, 3, 50, '#8a5a34').r(287, 88, 3, 50, '#8a5a34').r(220, 104, 68, 6, '#c8945a').r(220, 104, 68, 2, '#ecc48a').r(224, 110, 60, 26, '#8a5a34').r(226, 112, 56, 22, '#a8744a'); for (let i = 0; i < 4; i++) p.r(226 + i * 14, 112, 1, 22, '#7a4a28');
        if (!s.f.gotCouteau) p.r(236, 95, 2, 9, '#dfe6f0').r(235, 89, 4, 7, '#a83c38'); if (!s.f.gotBocal) p.r(261, 90, 12, 14, '#bfe6e4').r(262, 91, 3, 12, '#fff').r(260, 87, 14, 4, '#6ab04a').r(266, 97, 4, 6, '#8ac49a');
        // puits
        p.r(302, 80, 3, 40, '#8a5a34').r(331, 80, 3, 40, '#8a5a34').poly([294, 84, 318, 66, 342, 84], '#c8584a').poly([294, 84, 318, 66, 314, 84], '#a04038').r(304, 90, 28, 2, '#6b4228').r(317, 92, 1, 14, '#e8dcc0').r(299, 112, 38, 26, '#b4a8b8').r(297, 109, 42, 5, '#d8ccd8'); for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) p.r(300 + i * 10 - (j % 2) * 4, 115 + j * 8, 8, 6, (i + j) % 2 ? '#9a8ea4' : '#c4b8c8'); p.r(312, 101, 11, 9, '#a8744a').r(312, 103, 11, 1, '#6b4228');
        if (!s.f.crabe) { person(p.ctx, 'crabe', 371, 146, -1, 0, false, {}); p.r(350, 118, 42, 3, '#c8a068').r(350, 143, 42, 3, '#a8804c'); for (let x = 350; x < 393; x += 7) if (!(s.f.casier && x > 370)) p.r(x, 118, 2, 28, '#b8905a'); for (let y = 124; y < 144; y += 6) p.r(350, y, s.f.casier ? 20 : 42, 1, '#dcbc88'); p.r(356, 126, 12, 8, '#fff4e0').r(358, 128, 8, 1, INK).r(358, 130, 6, 1, INK); if (!s.f.casier) p.line(386, 116, 392, 124, '#f4e4b8', 2).e(388, 117, 3, 2, '#f4e4b8'); } else p.r(350, 138, 42, 3, '#c8a068').r(352, 141, 38, 4, '#a8804c');
        panneau(p, 498, 136); herbe(p, 476, 140, '#8cc46a', '#5a9a4a'); herbe(p, 288, 142, '#8cc46a', '#5a9a4a');
        if (s.f.conge) { p.line(238, 150, 262, 120, '#a8744a', 3).line(240, 134, 270, 152, '#a8744a', 3).poly([240, 146, 262, 118, 268, 122, 248, 150], '#f0705a'); p.r(276, 136, 22, 3, '#c8945a').r(286, 139, 2, 13, '#8a5a34').e(284, 132, 6, 4, '#e8f0ea').line(289, 132, 293, 128, '#e8f0ea', 2); }
      },
      poses(p, s, k, t, talk) { if (s.f.conge) lune(p, 250, 122, 17, t, talk === 'lune', { dort: talk !== 'lune' }); },
      devant(p, s) { if (s.f.nuit || s.f.conge) p.a(0.2, () => p.r(0, 0, 520, 180, '#141a4a')); },
      anim(p, s, k, t) { if (!s.f.nuit && !s.f.conge) for (let i = 0; i < 3; i++) mouette(p, ((t / 38 + i * 210) % 640) - 60, 22 + i * 9 + Math.sin(t / 900 + i) * 4, t + i * 300); const a = t / 1500; for (let i = 0; i < 4; i++) { const v = (a + i / 4) % 1; p.a(0.5 * (1 - v), () => p.e(86 + Math.sin(v * 5 + i) * 4 + v * 10, 8 - v * 22, 3 + v * 5, 2 + v * 3, '#fff')); } },
    },

    epave: {
      fond(p, s) { const W = 520; sky(p, W, 60, s); p.poly([0, 60, 40, 44, 90, 52, 130, 60], '#8abcb4').poly([430, 60, 470, 42, 520, 38, 520, 60], '#7ab0a8'); sand(p, W, 58, s); p.poly([444, 60, 456, 52, 500, 52, 512, 60], '#8cc46a').e(478, 49, 13, 9, '#a8c0e0').r(465, 50, 26, 5, '#7a9ac8').e(478, 47, 4, 3, '#fff4c4'); etoiler(p, 30, 118, 5, '#f0705a', '#ffb09a'); p.e(150, 126, 9, 3, '#c89a64'); },
      eau: (p, s, k, t) => nappe(p, 520, 58, k, t, s),
      objets(p0, s, k, t) { const R0 = this; immerge(p0, 520, s.f.flotte ? 22 : 40, k, s, t, (p) => {
        if (k < 1) p.a(1 - k, () => { if (!s.f.canon) p.e(80, 130, 28, 10, '#dcb478').e(76, 128, 18, 6, '#f0d498').r(88, 118, 12, 5, '#4a4a5c'); else { p.e(80, 133, 32, 6, '#c89a64').poly([56, 116, 106, 110, 108, 122, 56, 128], '#4a4a5c').poly([56, 116, 106, 110, 107, 114, 56, 120], '#6e6e84').e(57, 122, 5, 7, '#3a3a4c').e(107, 116, 4, 7, '#2a2a38'); if (!s.f.gotRoues) for (const x of [70, 94]) p.e(x, 128, 7, 7, '#7a5030').e(x, 128, 4, 4, '#c8945a').e(x, 128, 1, 1, '#3a2a1c'); } });
        const fl = s.f.flotte ? k : 0, y = Math.round(-16 * fl + (fl > 0.9 ? Math.sin(t / 1000) * 1.6 : 0));
        if (s.f.flotte && k > 0) { p.a(k, () => { for (let i = 0; i < 6; i++) p.r(396 + i * 14, 108 - i * 6, 13, 3, '#c8945a').r(396 + i * 14, 111 - i * 6, 13, 1, '#7a5030'); }); }
        p.ctx.drawImage(navire(s), 96, y);
        if (!s.f.praline) person(p.ctx, 'praline', 322, 98 + y, -1, 0, R0.parle === 'praline' && Math.floor(t / 130) % 2 === 0, { roues: !!s.f.roule });
        if (!s.f.chaine) for (let i = 0; i < 9; i++) p.ring(394 + i * 5, 100 + i * 3.4, 3, 2, i % 2 ? '#8a4a34' : '#b8683c', 1); p.a(1, () => { if (!s.f.chaine || k < 1) p.line(438, 112, 438, 132, '#5a5a70', 3).line(428, 124, 438, 133, '#5a5a70', 3).line(448, 124, 438, 133, '#5a5a70', 3).r(432, 114, 14, 3, '#7a7a94').ring(439, 109, 3, 3, '#5a5a70', 2); });
        if (k > 0) p.a(k, () => { for (let i = 0; i < 9; i++) { const a = t / 1400 + i * 0.7, d = i === 4 ? -1 : 1, x = 460 + Math.cos(a * d) * 17, yy = 112 + Math.sin(a * d) * 7; p.e(x, yy, 4, 2, '#c4dcf0').r(x - 3, yy - 1, 7, 1, '#4a7ab0').r(x - Math.sign(Math.sin(a * d)) * -5, yy - 1, 2, 3, '#b8cce0'); } });
        }); void R0;
      },
      sol(p, s) { const W = 520; sol(p, W, s, 'pre'); panneau(p, 502, 136); herbe(p, 20, 141, '#8cc46a', '#5a9a4a'); herbe(p, 210, 140, '#b8e07a', '#74b058'); herbe(p, 380, 142, '#8cc46a', '#5a9a4a'); },
      anim(p, s, k, t) { mouette(p, 190, 6 + Math.sin(t / 900), 0); mouette(p, ((t / 45) % 640) - 60, 30, t); },
    },

    temple1: {
      fond(p, s) {
        const W = 460;
        if (!s.f.porte1) { sky(p, W, 50, s); p.poly([0, 134, 0, 44, 60, 22, 130, 14, 230, 6, 330, 16, 400, 34, 460, 52, 460, 134], '#9a8aa8').poly([0, 134, 0, 44, 60, 22, 130, 14, 150, 60, 120, 134], '#7e6e92'); const R = rnd(23); for (let i = 0; i < 80; i++) p.r(R() * W, 30 + R() * 100, 5 + R() * 14, 1, R() < 0.5 ? '#6e5e84' : '#b8a8c0'); for (let x = 0; x < W; x += 9) p.e(x, 26 + Math.abs(x - 230) * 0.12 + Math.sin(x) * 2, 7, 4, x % 2 ? '#74b058' : '#8cc46a');
          for (const x of [146, 296]) p.r(x, 40, 20, 94, '#c8b8d0').r(x, 40, 5, 94, '#9a8aaa').r(x - 4, 34, 28, 8, '#e0d0e4').r(x - 4, 126, 28, 8, '#e0d0e4').e(x + 10, 30, 8, 6, '#f4a88a').e(x + 10, 31, 4, 4, '#d87a5a'); p.e(230, 88, 56, 52, '#b4a0c0').e(230, 88, 50, 47, '#5a4a74').e(230, 88, 47, 44, '#4a9a98').e(226, 86, 40, 40, '#5cb0aa'); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; p.line(230 + Math.cos(a) * 12, 88 + Math.sin(a) * 12, 230 + Math.cos(a) * 42, 88 + Math.sin(a) * 40, '#2f7876', 3); } p.e(230, 88, 14, 13, '#f0c45a').e(230, 88, 10, 9, '#4a9a98').e(230, 88, 5, 5, '#f0c45a').r(150, 131, 160, 4, '#e0d0e4');
          if (!s.f.propre) { const Q = rnd(3); for (let i = 0; i < 46; i++) { const a = Q() * 6.28, d = 12 + Q() * 36, x = 230 + Math.cos(a) * d, y = 88 + Math.sin(a) * d * 0.92; p.poly([x - 4, y + 3, x - 2, y - 4, x + 2, y - 4, x + 4, y + 3], '#e8e0e4').r(x - 1, y - 4, 2, 2, '#6a5a7a'); } }
          p.r(322, 62, 58, 58, '#c8b8d0').r(326, 66, 50, 50, '#a898b8').e(351, 82, 9, 8, '#d8c8e0').r(347, 80, 2, 3, '#5a4a74').r(353, 80, 2, 3, '#5a4a74'); for (let i = 0; i < 8; i++) p.line(351, 88, 351 + (i - 3.5) * 6.4, 98 + (i % 3) * 7, '#d8c8e0', 2);
        } else {
          p.grad(0, 0, W, 134, ['#3a2a64', '#5a3e86', '#8a5a9c']); const R = rnd(9); for (let i = 0; i < 9; i++) { const x = i * 54 - 6; p.r(x, 20, 14, 114, '#a47ab4').r(x, 20, 4, 114, '#7a5498').r(x - 3, 16, 20, 6, '#c89cc8'); } for (let i = 0; i < 26; i++) p.e(R() * W, R() * 120, 2 + R() * 3, 2 + R() * 3, R() < 0.5 ? '#6ac8c0' : '#f09a8a');
          p.poly([90, 134, 110, 118, 350, 118, 370, 134], '#c89cc8').r(110, 116, 240, 4, '#e8c4dc'); p.r(350, 42, 60, 62, '#e8c4dc').r(353, 45, 54, 56, '#4a5aa0').e(380, 60, 8, 8, '#fff4c4').r(353, 82, 54, 19, '#46c0c4'); for (let i = 0; i < 5; i++) p.line(358 + i * 11, 84, 362 + i * 9, 74, '#46c0c4', 2); p.e(364, 90, 3, 3, '#f0705a').e(380, 92, 3, 3, '#ffe07a').e(396, 90, 3, 3, '#f4a8c8');
          for (const x of [30, 100, 320, 430]) p.r(x, 60, 3, 9, '#f0c45a').e(x + 1, 56, 4, 5, '#8af4e8').e(x + 1, 56, 2, 3, '#fff'); cloche(p, 230, 8, 1.3);
        }
      },
      objets(p, s, k, t) { colonne(p, 0, 460, 124, k, t); },
      grands(p, s, k, t, talk) { if (s.f.porte1) octave(p, s, t, talk === 'octave'); },
      sol(p, s) { sol(p, 460, s, s.f.porte1 ? 'temple' : 'roche'); panneau(p, 440, 136); },
      anim(p, s, k, t) { if (s.f.porte1) for (const x of [30, 100, 320, 430]) p.glow(x + 1, 56, 22 + Math.sin(t / 300 + x) * 2, '#1c4a4a', 0.4); },
    },

    foret: {
      fond(p, s) {
        const W = 460; sky(p, W, 40, s); p.grad(96, 40, 266, 94, ['#bfe0c8', '#6ab09a', '#3a8078', '#24605e']); const R = rnd(33);
        for (let i = 0; i < 40; i++) p.r(100 + R() * 250, 44 + R() * 88, 4 + R() * 12, 1, R() < 0.5 ? '#2f6a64' : '#8ac0a8'); 
        p.poly([150, 134, 164, 88, 196, 66, 262, 66, 294, 88, 308, 134], '#8a7f96').poly([150, 134, 164, 88, 196, 66, 206, 76, 186, 134], '#6a6080').e(228, 108, 30, 32, '#c8b8d0').e(228, 110, 24, 28, '#141432').r(200, 128, 56, 6, '#141432').e(228, 74, 6, 5, '#f0c45a').e(228, 74, 3, 3, '#8a7f96'); for (let i = 0; i < 4; i++) p.r(208 + i * 3, 116 + i * 5, 40 - i * 6, 2, '#5a4a74');
        etoiler(p, 140, 128, 4, '#f0705a', '#ffb09a'); p.e(322, 131, 6, 4, '#f4a8c8').e(334, 132, 5, 3, '#f0c45a');
      },
      objets(p, s, k, t) {
        const up = s.f.attachees ? 1 : k, C = ['#3f8a3a', '#5aa844', '#2c6a34', '#8a9a34'], R = rnd(12);
        for (let i = 0; i < 17; i++) {
          const x = 150 + i * 9.4 + R() * 5, h = 74 + R() * 30, c = C[i % 4], side = i < 8 ? -1 : 1, lie = 1 - up; if (s.f.attachees && Math.abs(x - 228) < 31) { R(); continue; }
          let a = x, b = 134; const n = 9; for (let j = 1; j <= n; j++) { const v = j / n, sway = Math.sin(t / 900 + i + v * 3) * 5 * v * (k * 0.7 + 0.3), X = x + sway * up + lie * (side * -v * 34 + Math.sin(i * 3) * 9 * v), Y = 134 - h * v * up - lie * (Math.sin(v * Math.PI) * 26 + 8 * Math.min(1, v * 3) + (i % 4) * 5); p.line(a, b, X, Y, c, 4); if (j % 2) p.e(X + (j % 4 ? 5 : -4), Y, 4, 2, C[(i + 1) % 4]); a = X; b = Y; }
        }
        if (s.f.attachees) { for (const x of [188, 268]) p.line(x - 16, 94, x + 12, 92, '#f4e4b8', 3).e(x, 93, 4, 3, '#f4e4b8').line(x, 95, x - 3, 103, '#e0c890', 2); }
        colonne(p, 96, 268, 40, k, t); if (k > 0.5) for (let i = 0; i < 5; i++) { const d = i % 2 ? 1 : -1, x = 110 + ((t / (40 + i * 7) * d + i * 70) % 240 + 240) % 240, y = 62 + i * 13; p.e(x, y, 5, 3, ['#ffb84a', '#f0705a', '#8ae4f0'][i % 3]).poly([x - 5 * d, y, x - 10 * d, y - 3, x - 10 * d, y + 3], ['#e0902a', '#c84a3a', '#5ac0d0'][i % 3]).r(x + 2 * d, y - 1, 1, 1, INK); }
      },
      sol(p, s) { const W = 460, R = rnd(33); p.poly([0, 134, 0, 20, 70, 26, 110, 44, 130, 134], '#4a7a72').poly([460, 134, 460, 16, 380, 24, 336, 46, 318, 134], '#4a7a72').poly([0, 134, 0, 40, 60, 44, 96, 134], '#3a625e').poly([460, 134, 460, 40, 410, 44, 366, 134], '#3a625e');  for (let i = 0; i < 60; i++) { const l = R() < 0.5, x = l ? R() * 84 : 366 + R() * 84; p.r(x, 44 + R() * 88, 4 + R() * 12, 1, R() < 0.5 ? '#2f5654' : '#6a9a88'); } for (let x = 0; x < 120; x += 8) p.e(x, 24 + x * 0.12, 7, 4, x % 16 ? '#8cc46a' : '#74b058'); for (let x = 340; x < W; x += 8) p.e(x, 34 - (x - 340) * 0.13, 7, 4, Math.floor(x / 8) % 2 ? '#8cc46a' : '#74b058');
        p.e(98, 131, 34, 6, '#e4bc7c').e(94, 129, 24, 3, '#f0d498'); if (s.f.gotCoquille) p.e(98, 130, 12, 3, '#a8784a').e(98, 131, 8, 2, '#7a5030'); else p.r(97, 126, 1, 1, '#fff').r(100, 124, 2, 2, '#e4fff8').r(96, 128, 5, 1, '#b8844c');
        sol(p, 460, s, 'roche'); for (const x of [20, 170, 300, 410]) herbe(p, x, 141, '#5aa844', '#2c6a34'); panneau(p, 442, 136); },
    },

    temple2: {
      fond(p, s) {
        const W = 420, R = rnd(51); p.grad(0, 0, W, 134, ['#141c4c', '#24306c', '#3a4a8a']); for (let i = 0; i < 70; i++) p.r(R() * W, R() * 130, 10 + R() * 16, 1, R() < 0.5 ? '#1c2458' : '#4a5a9c'); for (const x of [58, 150, 340]) p.r(x, 0, 16, 134, '#5a6ab0').r(x, 0, 5, 134, '#3c4a8c').r(x - 3, 126, 22, 8, '#7a8acc').r(x - 3, 0, 22, 6, '#7a8acc');
        p.r(6, 50, 42, 84, '#0a0e2c'); for (let i = 0; i < 7; i++) p.r(8 + i * 3, 126 - i * 11, 38 - i * 3, 3, '#7a8acc').r(8 + i * 3, 129 - i * 11, 38 - i * 3, 8, '#4a5a9c'); p.a(0.5, () => p.poly([22, 50, 48, 50, 48, 70, 30, 60], '#bfe6f0'));
        p.r(344, 54, 66, 74, '#3a2a4c').r(347, 57, 60, 68, '#241a38'); const col = ['#e0705a', '#5ab4b0', '#f0c45a', '#a87ac8', '#7ab05a', '#e8a0a8']; for (let j = 0; j < 3; j++) { p.r(347, 77 + j * 23, 60, 3, '#6a4a5c'); let x = 349; while (x < 402) { const w = 3 + R() * 4, h = 12 + R() * 6; p.r(x, 77 + j * 23 - h, w, h, col[Math.floor(R() * 6)]).r(x, 80 + j * 23 - h, w, 1, '#fff6'); x += w + 1; } }
        cloche(p, 368, 12, 1, ['#bfe8f0', '#7ab0d0', '#fff']); p.r(88, 112, 26, 22, '#7a8acc').r(88, 112, 7, 22, '#5a6ab0').r(84, 108, 34, 6, '#a0b0e4'); if (s.f.lumiere) p.r(94, 90, 14, 18, '#8af4f0').r(95, 91, 4, 16, '#fff').r(92, 87, 18, 4, '#6ab04a').r(101, 97, 3, 7, '#5a9a4a');
      },
      grands(p, s, k, t, talk) { lophie(p, s, t, talk === 'lophie'); },
      sol(p, s) { const c = p; sol(c, 420, s, 'temple'); p.a(0.45, () => p.r(0, 132, 420, 48, '#24306c')); },
      devant(p, s, k, t) {
        if (!s.f.lumiere) { p.a(0.86, () => p.r(0, 0, 420, 180, '#070920')); p.a(0.10, () => p.poly([22, 50, 48, 60, 130, 180, 20, 180], '#bfe6f0')); for (const x of [238, 270]) { p.e(x, 76, 6, 6, '#ffe9a0'); if (Math.sin(t / 1100) < 0.96) p.r(x - 1, 73, 3, 6, INK); else p.r(x - 7, 72, 14, 8, '#070920'); } }
        else { p.glow(101, 98, 96 + Math.sin(t / 300) * 4, '#0c2830', 0.36); if (s.f.cloche2) p.glow(186, 52, 60 + Math.sin(t / 240) * 3, '#30280c', 0.4); }
      },
    },

    falaise: {
      fond(p, s) {
        const W = 500; sky(p, W, 70, s); sand(p, W, 66, s);
      },
      eau: (p, s, k, t) => nappe(p, 500, 66, k, t, s),
      decor(p, s) {
        const W = 500, R = rnd(15), c = ['#f0dcc4', '#d8bca4', '#b8967e', '#fff2de'];
        p.poly([0, 134, 0, 22, 40, 14, 118, 20, 178, 34, 206, 58, 224, 60, 330, 58, 338, 134], c[0]).poly([0, 134, 0, 22, 14, 18, 26, 134], c[1]).poly([178, 34, 206, 58, 210, 134, 184, 134], c[1]).poly([404, 134, 400, 40, 412, 8, 446, 0, 500, 0, 500, 134], c[0]).poly([404, 134, 400, 40, 412, 8, 420, 60, 418, 134], c[1]); for (let i = 0; i < 60; i++) { const x = R() * 200, y = 40 + R() * 90; p.r(x, y, 6 + R() * 18, 1, R() < 0.6 ? c[2] : c[3]); } for (let i = 0; i < 26; i++) p.r(424 + R() * 74, 10 + R() * 118, 5 + R() * 13, 1, R() < 0.5 ? c[1] : c[3]);
        for (let x = 0; x < 212; x += 7) p.e(x, 20 + Math.max(0, x - 110) * 0.34 - Math.sin(x / 40) * 4, 8, 5, x % 2 ? '#8cc46a' : '#74b058'); for (let x = 222; x < 334; x += 7) p.e(x, 59, 7, 4, x % 2 ? '#8cc46a' : '#74b058'); for (let x = 412; x < W; x += 7) p.e(x, Math.max(1, 14 - (x - 412) * 0.4), 7, 5, x % 2 ? '#8cc46a' : '#74b058');
        for (const [x, y] of [[62, 50], [96, 44], [78, 74], [112, 70]]) { p.e(x, y + 6, 13, 6, '#6a4a3a').e(x, y + 9, 13, 3, '#b8905a').e(x - 3, y + 3, 5, 6, '#22283c').e(x - 1, y + 5, 3, 4, '#fff').r(x + 1, y + 1, 5, 3, '#f07a2a').r(x - 2, y, 1, 2, '#fff'); p.r(x + 7, y - 2, 7, 5, '#fff4e0').r(x + 9, y - 1, 2, 3, INK); }
        p.r(118, 78, 48, 56, '#8a5a34').r(121, 84, 42, 36, '#4a3024').poly([114, 80, 142, 68, 170, 80], '#2f6a9a').poly([114, 80, 142, 68, 138, 80], '#24507a').r(118, 116, 48, 5, '#c8945a').r(122, 122, 40, 11, '#fff4e0'); label(p, s.f.gotPlume ? 'OUVERT' : 'FERME', s.f.gotPlume ? 130 : 132, 125, s.f.gotPlume ? '#3a8a4a' : '#c8402c');
        p.e(277, 108, 44, 38, c[2]).r(233, 108, 88, 26, c[2]).e(277, 110, 39, 34, '#2a2444').r(238, 110, 78, 24, '#2a2444').e(262, 100, 14, 10, '#3a3258');
        if (s.f.escalier) { for (let i = 0; i < 12; i++) { const y = 128 - i * 11, x = 424 + (i % 2) * 6 + i * 2.6; p.r(x, y, 34, 4, '#fbfdff').r(x, y + 4, 34, 2, '#a8c4e8').r(x + 4, y - 2, 6, 1, '#fff'); } } else for (let i = 0; i < 9; i++) p.r(430 + (i * 23) % 50, 20 + i * 12, 3, 1, '#fff');
      },
      objets(p, s, k, t) {
        if (k > 0) { // l'eau brillante ne sort jamais du contour de la grotte
          const g = p.ctx, haut = Math.round(134 - 34 * k); g.save(); g.beginPath(); for (let y = 76; y < 134; y++) { const w = y < 110 ? Math.floor(39 * Math.sqrt(1 - ((y - 110) / 34) ** 2)) : 39; g.rect(277 - w, y, w * 2, 1); } g.clip();
          p.a(0.75 * k, () => p.r(238, haut, 78, 134 - haut, '#1c5ac0')); p.glow(277, 118, 40 * k, '#0c2a5a', 0.35); for (let i = 0; i < 40; i++) { const x = 240 + (i * 29 + Math.sin(t / 800 + i) * 4) % 74, y = 132 - (i * 17) % Math.max(1, Math.round(32 * k)); if (Math.sin(t / 260 + i * 1.7) > -0.2) p.r(x, y, i % 5 ? 1 : 2, i % 5 ? 1 : 2, i % 3 ? '#8af4ff' : '#fff'); }
          for (let x = 238; x < 316; x += 7) if (Math.sin(t / 420 + x * 0.13) > -0.2) p.r(x, haut, 5, 1, '#bff6ff'); g.restore();
        }
        if (k < 1) p.a(1 - k, () => immerge(p, 500, 26, k, s, t, (p) => {
          p.e(367, 126, 32, 9, '#b8a4a0').e(367, 125, 28, 6, '#7ccad4').r(350, 122, 14, 1, '#d8f4f0'); rocher(p, 340, 132, 16, 10); rocher(p, 386, 133, 14, 9);
          if (!s.f.gotEtoile) { p.e(374, 122, 6, 4, '#9a8ea4').e(373, 121, 4, 2, '#c4b8c8'); etoiler(p, 368, 120, 9, '#ff8ab0', '#ffc0d4'); p.r(365, 118, 2, 2, INK).r(370, 118, 2, 2, INK).r(367, 121, 3, 1, '#a83a5a'); }
        }));
      },
      sol(p, s) { sol(p, 500, s, 'pre'); panneau(p, 14, 136); herbe(p, 228, 141, '#8cc46a', '#5a9a4a'); herbe(p, 330, 142, '#b8e07a', '#74b058'); for (const [x, c] of [[60, '#f4a8c8'], [70, '#f4a8c8'], [196, '#ffe07a'], [404, '#f4a8c8']]) p.r(x, 136, 1, 5, '#5a9a4a').e(x, 135, 2, 2, c); },
      anim(p, s, k, t) { mouette(p, ((t / 40) % 620) - 60, 16, t); if (s.f.escalier) for (let i = 0; i < 14; i++) if (Math.sin(t / 240 + i * 2) > 0.5) p.r(426 + (i * 31) % 66, 8 + (i * 37) % 122, 2, 2, '#fff'); },
    },

    marche: {
      fond(p, s) {
        const W = 520, R = rnd(61); sky(p, W, 62, s); sand(p, W, 60, s); p.poly([0, 62, 70, 40, 150, 52, 210, 62], '#8abcb4').poly([360, 62, 420, 46, 520, 40, 520, 62], '#7ab0a8');
        for (let i = 0; i < 9; i++) { const x = R() * W, y = 78 + R() * 40; p.e(x, y, 5, 3, ['#f4c49a', '#f4a8c8', '#fff'][i % 3]).r(x - 3, y, 6, 1, '#c88a6a'); }
      },
      eau: (p, s, k, t) => nappe(p, 520, 60, k, t, s),
      objets(p0, s, k, t) { const R0 = this; immerge(p0, 520, 10, k, s, t, (p) => {
        rocher(p, 452, 132, 44, 34); const f = Math.round(-6 * k + (k > 0.9 ? Math.sin(t / 900) * 1.2 : 0)); p.r(405, 16, 5, 118, '#8a5a34').r(405, 16, 2, 118, '#b8844c').r(400, 22, 20, 3, '#8a5a34').line(404, 40, 414, 24, '#8a5a34', 2);
        const G = [[70, 26], [410, 24]]; for (let x = 70; x < 410; x += 4) { const v = (x - 70) / 340; p.r(x, 26 + Math.sin(v * Math.PI) * 18, 4, 1, '#f4f0e0'); if (x % 24 < 4) p.poly([x, 27 + Math.sin(v * Math.PI) * 18, x + 10, 27 + Math.sin(v * Math.PI) * 18, x + 5, 38 + Math.sin(v * Math.PI) * 18], ['#f0705a', '#ffe07a', '#5ab4b0', '#f4a8c8'][Math.floor(x / 24) % 4]); } void G; p.r(68, 20, 4, 114, '#8a5a34');
        for (const [x, c, d] of [[84, '#6ab04a', '#fff4e0'], [196, '#f0705a', '#fff4e0'], [304, '#5a84d8', '#fff4e0']]) { p.r(x - 40, 74 + f, 3, 62 - f, '#8a5a34').r(x + 36, 74 + f, 3, 62 - f, '#8a5a34'); for (let i = 0; i < 8; i++) p.poly([x - 42 + i * 10.4, 62 + f, x - 31.6 + i * 10.4, 62 + f, x - 32 + i * 10.6, 80 + f, x - 43 + i * 10.6, 80 + f], i % 2 ? c : d); p.r(x - 43, 60 + f, 84, 3, '#a8744a'); p.r(x - 36, 112 + f, 72, 4, '#c8945a').r(x - 34, 116 + f, 68, 20 - f, '#a8744a'); for (let i = 0; i < 5; i++) p.e(x - 28 + i * 13, 108 + f, 4, 4, ['#f4c49a', '#f4a8c8', '#e8f0ea', '#ffe07a', '#b8a4d8'][(i + x) % 5]).r(x - 30 + i * 13, 108 + f, 5, 1, '#b8844c'); }
        if (!s.f.cloche2) { const y = 44 + 48 * k + (k > 0.9 ? Math.sin(t / 700) * 2 : 0); if (k < 0.2) p.r(407, 25, 1, y - 34, '#6b4228'); p.r(399, y - 16, 18, 3, '#6b5a78').r(400, y - 13, 16, 22, '#ffe9a0').r(400, y - 13, 1, 22, '#6b5a78').r(415, y - 13, 1, 22, '#6b5a78').r(398, y + 9, 20, 4, '#6b5a78').ring(408, y - 19, 3, 3, '#6b5a78'); if (k > 0.5) p.e(408, y + 14, 14, 3, '#c8945a'); lumignon(p, 408, y - 1, t, R0.parle === 'lumignon', 1);}
        }); if (!s.f.cloche2) p0.glow(408, 42 + 48 * k, 28 + Math.sin(t / 200) * 2, '#3a3210', 0.4);
      },
      sol(p, s) { sol(p, 520, s, 'pre'); p.r(10, 92, 3, 46, '#8a5a34').r(44, 92, 3, 46, '#8a5a34').r(4, 58, 50, 36, '#b8844c').r(4, 58, 50, 2, '#e0b070').r(6, 61, 46, 31, '#fff4e0'); label(p, 'MARCHE', 17, 65, '#c8402c'); p.e(29, 82, 10, 7, '#f4c49a').line(29, 76, 22, 84, '#c88a6a').line(29, 76, 29, 88, '#c88a6a').line(29, 76, 36, 84, '#c88a6a'); panneau(p, 502, 136); herbe(p, 470, 141, '#8cc46a', '#5a9a4a'); },
      anim(p, s, k, t) { mouette(p, 560 - ((t / 42) % 640), 20, t); },
    },

    temple3: {
      fond(p, s) {
        const W = 460, R = rnd(81); p.grad(0, 0, W, 134, ['#7a5a9c', '#c88ab4', '#f4c4c0', '#fbe8d8']); for (let i = 0; i < 9; i++) p.ring(230, 150, 90 + i * 22, 70 + i * 18, i % 2 ? '#fbe0dc' : '#e0a8c4', 2); for (const x of [14, 112, 330, 426]) { p.r(x, 12, 18, 122, '#fbeee4').r(x, 12, 6, 122, '#e0c0cc').r(x - 4, 8, 26, 7, '#fff8f0').r(x - 4, 126, 26, 8, '#fff8f0'); for (let y = 24; y < 124; y += 16) p.line(x, y, x + 17, y + 7, '#e8c8d4'); }
        for (let i = 0; i < 40; i++) p.r(R() * W, R() * 126, 2, 2, ['#fff', '#bff4ec', '#ffe8a8'][i % 3]); p.r(90, 124, 226, 10, '#fbeee4').r(90, 124, 226, 2, '#fff'); for (let i = 0; i < 7; i++) p.e(96 + i * 34, 122, 7, 4, i % 2 ? '#f4a8a0' : '#8ad8d0'); cloche(p, 72, 14, 1.05, ['#f4d4dc', '#c898b0', '#fff']);
      },
      objets(p, s, k, t) { colonne(p, 0, 460, 122, k, t); },
      grands(p, s, k, t, talk) { nacre(p, s, t, talk === 'benitier', talk === 'lune'); },
      sol(p, s) { sol(p, 460, s, 'temple'); p.a(0.25, () => p.r(0, 132, 460, 48, '#f4c4c0')); panneau(p, 440, 136); },
    },

    rocher: {
      fond(p, s) {
        const W = 460, R = rnd(37); p.grad(0, 0, W, 134, ['#2a2468', '#5a4a94', '#c87aa0', '#f8b48a', '#fbe0a8']); p.speck(0, 0, W, 70, '#fff', 70, 9).speck(0, 0, W, 50, '#ffe9a0', 20, 13, 2); for (const [x, y, w] of [[40, 82, 50], [58, 86, 70], [280, 92, 56], [170, 76, 34]]) p.e(x + w / 2, y, w / 2, 2, '#f4a8a8').r(x + 8, y - 1, w - 20, 1, '#fbd0b8');
        p.r(0, 108, W, 26, '#e4bc7c').r(0, 107, W, 2, s.f.fini ? '#46c0c4' : '#6ab4d8'); p.poly([250, 126, 300, 108, 360, 102, 430, 108, 460, 116, 460, 134, 250, 134], '#5a9a6a').poly([300, 134, 350, 116, 420, 118, 460, 126, 460, 134], '#74b058'); for (const [x, y, c] of [[322, 114, '#f0705a'], [334, 116, '#fff4e0'], [380, 111, '#b8844c'], [412, 113, '#c8b8d0'], [350, 109, '#2c6a34'], [356, 109, '#2c6a34'], [436, 118, '#8a5a34']]) p.r(x, y, 7, 4, c).r(x, y - 2, 7, 2, '#7a5a48');
        p.poly([0, 134, 0, 122, 80, 116, 200, 112, 320, 118, 380, 130, 390, 134], '#74b058').poly([0, 134, 0, 126, 120, 122, 300, 126, 360, 134], '#5a9a4a');
        const G = ['#a89cb8', '#7e7294', '#d0c4d8']; const pierre = (x, y, w, h, on, f) => { p.poly([x, 136, x + 4, y + 10, x + w * 0.3, y, x + w * 0.8, y + 3, x + w - 2, y + 16, x + w, 136], G[0]).poly([x, 136, x + 4, y + 10, x + w * 0.3, y, x + w * 0.34, 136], G[1]).line(x + w * 0.3, y, x + w * 0.8, y + 3, G[2], 2); for (let i = 0; i < 12; i++) p.r(x + 5 + R() * (w - 12), y + 14 + R() * (120 - y), 3 + R() * 5, 1, G[1]); for (let i = 0; i < 6; i++) p.e(x + R() * w, 128 + R() * 7, 5, 3, '#8cc46a'); f(on ? '#ffe9a0' : '#5a4a74'); };
        const f = s.f; pierre(98, 56, 38, 80, f.ok1, (c) => { p.e(118, 84, 7, 6, c); for (let i = 0; i < 8; i++) p.line(118, 88, 118 + (i - 3.5) * 3.6, 98 + (i % 3) * 4, c, 1); }); pierre(210, 46, 42, 90, f.ok2, (c) => { p.e(231, 84, 12, 9, c); for (const a of [-9, -4, 0, 4, 9]) p.line(231, 92, 231 + a, 76, f.ok2 ? '#b8842c' : '#a89cb8'); }); pierre(328, 56, 38, 80, f.ok0, (c) => { p.e(346, 90, 9, 7, c).poly([355, 90, 361, 84, 361, 96], c).line(340, 84, 336, 74, c, 1).e(335, 73, 3, 3, f.ok0 ? '#fff' : '#e8ecf4'); });
        for (let i = 0; i < 5; i++) p.r(4 + i * 5, 128 - i * 8, 26, 3, '#fbfdff').r(4 + i * 5, 131 - i * 8, 26, 1, '#a8c4e8');
      },
      sol(p, s) { sol(p, 460, s, 'pre'); for (const x of [60, 180, 290, 420]) herbe(p, x, 141, '#8cc46a', '#5a9a4a'); for (const [x, c] of [[150, '#f4a8c8'], [272, '#ffe07a'], [400, '#8ab4f0']]) p.r(x, 137, 1, 5, '#5a9a4a').e(x, 136, 2, 2, c); },
      grands(p, s, k, t) { for (const [q, x, y] of [['ok1', 118, 88], ['ok2', 231, 84], ['ok0', 346, 88]]) if (s.f[q]) p.glow(x, y, 34 + Math.sin(t / 220 + x) * 4, '#2a2008', 0.34); },
      poses(p, s, k, t, talk) {
        const f = s.f;
        if (f.transport && !f.monte) { p.poly([152, 128, 196, 128, 191, 144, 157, 144], '#f4f0e4').poly([152, 128, 163, 128, 165, 144, 157, 144], '#cfc8b4').r(150, 126, 48, 3, '#fffaf0'); for (const x of [162, 186]) p.e(x, 146, 4, 4, '#5a3a24').e(x, 146, 2, 2, '#c89a5a'); lune(p, 174, 107, 20, t, talk === 'lune'); p.poly([153, 128, 195, 128, 193, 134, 155, 134], '#f4f0e4').r(150, 126, 48, 3, '#fffaf0'); }
        else if (f.monte && !f.fini) { p.poly([152, 128, 196, 128, 191, 144, 157, 144], '#f4f0e4').r(150, 126, 48, 3, '#fffaf0'); for (const x of [162, 186]) p.e(x, 146, 4, 4, '#5a3a24').e(x, 146, 2, 2, '#c89a5a'); const v = Math.min(1, (t - (this.t0 = this.t0 || t)) / 5200), e = v * v * (3 - 2 * v); lune(p, 174 + e * 50, 107 - e * 78, 20 + e * 3, t, talk === 'lune'); for (let i = 0; i < 16; i++) p.r(174 + e * 50 + Math.sin(i * 9) * 22, Math.min(130, 112 - e * 78 + ((t / 14 + i * 13) % 60)), 2, 2, i % 2 ? '#fff' : '#ffe9a0'); } else if (f.fini) lune(p, 224, 28, 23, t, talk === 'lune');
      },
    },
  };
  const GL = { A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101', M: '101111111101101', O: '010101101101010', R: '110101110101101', T: '111010010010010', U: '101101101101111', V: '101101101101010' };
  function label(p, str, x, y, c) { for (const ch of str) { const g = GL[ch]; if (g) for (let i = 0; i < 15; i++) if (g[i] === '1') p.r(x + i % 3, y + Math.floor(i / 3), 1, 1, c); x += 4; } }
  function mouette(p, x, y, t) { const w = Math.round(Math.sin(t / 140) * 3); p.line(x - 7, y - w, x, y, '#fff', 2).line(x, y, x + 7, y - w, '#fff', 2).r(x - 1, y, 4, 2, '#e8ecf4').r(x + 3, y, 2, 1, '#f0a03a'); }
  function lumignon(p, x, y, t, talk, d) { p.e(x, y, 5, 4, '#ffd84a').e(x - 1, y - 1, 3, 2, '#fff6c0').poly([x - 5 * d, y, x - 9 * d, y - 4, x - 9 * d, y + 4], '#f0a03a').r(x + 2 * d, y - 2, 2, 2, INK).r(x + 2 * d, y + 1, 2, talk ? 2 : 1, '#a85a1a'); }

  let coque = null, coqueKey = '';
  function navire(s) {
    const key = [s.f.bouche, s.f.gotCorde, s.f.gotPage, s.f.praline].join(); if (coque && key === coqueKey) return coque; coqueKey = key;
    const c = coque = mk(310, 180), p = pen(c.getContext('2d')), B = ['#a86a3c', '#c8864c', '#7a4628', '#5a3220'];
    // coque
    p.poly([18, 80, 44, 78, 200, 84, 290, 96, 304, 98, 292, 124, 270, 136, 70, 136, 40, 116], B[0]).poly([18, 80, 44, 78, 60, 79, 72, 136, 70, 136, 40, 116], B[2]); for (let i = 0; i < 6; i++) p.line(26 + i * 6, 88 + i * 8, 300 - i * 5, 100 + i * 6, i % 2 ? B[2] : B[1], 1); p.line(16, 79, 44, 77, '#f0c45a', 3).line(44, 77, 200, 83, '#f0c45a', 3).line(200, 83, 304, 97, '#f0c45a', 3); const R = rnd(7); for (let i = 0; i < 30; i++) p.r(50 + R() * 230, 96 + R() * 36, 5 + R() * 14, 1, B[3]); for (let i = 0; i < 26; i++) p.e(60 + R() * 220, 122 + R() * 12, 3, 2, i % 3 ? '#5aa844' : '#e8e0e4');
    // cabine ouverte à l'arrière
    p.r(198, 48, 84, 50, B[2]).r(202, 52, 76, 46, '#4a3a5c').r(202, 52, 76, 8, '#5a4a70').r(194, 44, 92, 6, '#f0c45a').r(194, 49, 92, 2, B[3]).r(198, 94, 86, 5, B[1]).r(206, 60, 13, 13, '#8ad0d8').r(212, 60, 1, 13, B[3]).r(206, 66, 13, 1, B[3]); p.r(252, 82, 26, 3, B[1]).r(255, 85, 2, 11, B[1]).r(273, 85, 2, 11, B[1]).poly([254, 80, 265, 78, 265, 82, 254, 82], '#fff4e0').poly([265, 78, 276, 80, 276, 82, 265, 82], s.f.gotPage ? '#c8b088' : '#fffaf0').r(256, 80, 6, 1, INK); p.r(262, 58, 12, 10, '#f0c45a').r(264, 60, 8, 6, '#fff').line(265, 64, 268, 62, INK).line(268, 62, 271, 64, INK); if (s.f.praline) p.r(216, 94, 22, 1, '#fff6'); 
    // mât, voile, cordages
    p.r(88, 6, 7, 76, B[1]).r(88, 6, 2, 76, B[2]).r(52, 18, 80, 4, B[1]).poly([56, 22, 128, 22, 120, 40, 126, 52, 110, 48, 102, 60, 88, 50, 74, 58, 66, 44, 58, 50], '#fbf0d8').poly([56, 22, 76, 22, 74, 58, 66, 44, 58, 50], '#dccaa8').poly([88, 4, 88, 14, 72, 9], '#f0705a'); if (!s.f.gotCorde) { for (let i = 0; i < 4; i++) p.line(94, 28 + i * 3, 74 + i * 10, 84, '#f4e4b8', 1); p.e(92, 66, 7, 9, '#e0c890').ring(92, 66, 5, 7, '#b8965a').ring(92, 66, 2, 4, '#b8965a'); }
    // figure de proue : une vache
    p.poly([18, 80, 30, 78, 38, 92, 26, 92], '#fff').e(22, 66, 11, 9, '#fff').e(18, 64, 5, 5, '#3a2e3a').e(12, 71, 7, 5, '#f4a8b0').r(9, 70, 2, 2, '#b85a6a').r(13, 70, 2, 2, '#b85a6a').r(18, 62, 2, 3, '#fff').r(24, 62, 2, 3, INK).line(26, 58, 31, 52, '#f4e4b8', 3).line(16, 57, 12, 52, '#f4e4b8', 3).e(33, 63, 4, 2, '#f4c8c8').e(25, 84, 5, 4, '#3a2e3a').r(17, 77, 12, 2, '#f0c45a').e(22, 81, 3, 3, '#f0c45a');
    // trou
    if (s.f.bouche) { etoiler(p, 150, 117, 17, '#ff8ab0', '#ffc0d4'); p.r(145, 114, 3, 3, INK).r(152, 114, 3, 3, INK).r(147, 119, 6, 2, '#a83a5a'); } else p.poly([136, 110, 146, 103, 160, 105, 165, 116, 158, 128, 142, 127], '#1c1430').line(136, 110, 146, 103, B[1], 2).line(160, 105, 165, 116, B[1], 2).line(146, 114, 152, 104, B[2], 2);
    return c;
  }
  function octave(p, s, t, talk) {
    const c = '#f07a5a', d = '#c8543c', e = '#ff9a7a', X = 230, w = (i) => Math.sin(t / 700 + i * 1.3);
    const B = [[-104, 66], [-86, 26], [-70, 84], [-40, 90], [40, 90], [72, 84], [88, 26], [106, 64]];
    B.forEach(([a, b], i) => { let x0 = X + (i - 3.5) * 9, y0 = 94; for (let j = 1; j <= 12; j++) { const v = j / 12, x = X + (i - 3.5) * 9 * (1 - v) + a * v + Math.sin(v * 5 + i) * 7 + w(i) * 5 * v, y = 94 * (1 - v) + (34 + b * 0.98) * v + Math.sin(v * Math.PI) * 26 * (b < 40 ? 1 : 0.4) + w(i + 2) * 3 * v, r = 9 - v * 6; p.e(x, y, r, r, i % 2 ? c : d); if (j % 2) p.e(x, y + r * 0.4, r * 0.35, r * 0.35, '#ffd0b8'); x0 = x; y0 = y; } void x0; void y0; });
    if (s.f.cloche1) { const x = X + 106 + w(7) * 5 + Math.sin(5 + 7) * 7, y = 96 + w(9) * 3; p.r(x - 6, y - 12, 11, 14, '#e0483c').e(x, y - 12, 6, 5, '#e0483c').r(x - 9, y - 8, 4, 6, '#c03428').r(x - 6, y + 1, 11, 3, '#fff0e0'); }
    p.e(X, 62, 36, 34, c).e(X - 10, 64, 24, 30, d).e(X + 8, 48, 18, 14, e).e(X, 92, 26, 12, c); for (const [a, b, r] of [[-20, 42, 4], [14, 36, 5], [24, 54, 3], [-4, 34, 3]]) p.e(X + a, b, r, r * 0.8, '#ffb898');
    const cl = Math.sin(t / 1300) > 0.97; for (const q of [-13, 13]) { p.e(X + q, 78, 9, 9, '#fff8e4'); if (cl) p.r(X + q - 9, 74, 18, 8, c); else p.r(X + q - 5 + Math.sin(t / 1700) * 2, 77, 10, 4, INK).r(X + q - 5, 71, 11, 3, d); } p.e(X, 95, talk ? 6 : 5, talk ? 4 : 1, '#7a2530');
  }
  function lophie(p, s, t, talk) {
    const X = 262, Y = 90 + Math.sin(t / 900) * 1.6, c = '#8a5aa4', d = '#643e84', e = '#b484c8'; p.poly([X + 50, Y, X + 78, Y - 26, X + 72, Y, X + 80, Y + 24], d).e(X, Y, 56, 40, c).e(X + 10, Y + 10, 46, 28, d).e(X - 8, Y - 16, 34, 18, e).speck(X - 30, Y - 34, 70, 30, '#d8b0e0', 18, 5, 2); p.poly([X + 6, Y + 6, X + 30, Y + 18, X + 8, Y + 24], e);
    p.e(X - 24, Y + 14, 34, talk ? 20 : 15, '#3a1c4c').e(X - 24, Y + 17, 30, talk ? 14 : 9, '#c85a7a'); for (let i = 0; i < 9; i++) { const x = X - 54 + i * 7.4; p.poly([x, Y + 6 - Math.abs(i - 4) * -0.8, x + 6, Y + 6, x + 3, Y + 15], '#fffaf0').poly([x + 2, Y + 27, x + 8, Y + 27, x + 5, Y + 19], '#fffaf0'); } p.line(X - 58, Y + 5, X + 8, Y + 4, '#e0486a', 2);
    for (const q of [-24, 8]) { p.e(X + q, Y - 14, 9, 9, '#ffe9a0').e(X + q - 1, Y - 13, 4, 5, INK).r(X + q - 3, Y - 17, 2, 2, '#fff').r(X + q - 9, Y - 25, 18, 4, d); for (let i = 0; i < 3; i++) p.line(X + q - 5 + i * 5, Y - 23, X + q - 7 + i * 6, Y - 29, INK); }
    let x = X - 14, y = Y - 32; for (let i = 1; i <= 10; i++) { const v = i / 10, a = X - 14 - v * 62, b = Y - 32 - Math.sin(v * 2.6) * 26 + v * 8; p.line(x, y, a, b, e, 3); x = a; y = b; } if (s.f.cloche2) { p.e(x, y + 6, 8, 8, '#ffe9a0'); lumignon(p, x, y + 6, t, talk, -1); } else p.e(x, y + 4, 4, 4, '#4a3a5c').line(x - 3, y + 2, x + 3, y + 7, '#7a6a8c');
    p.r(X + 16, Y - 40, 12, 6, '#f0705a').r(X + 9, Y - 43, 8, 11, '#f0705a').r(X + 27, Y - 43, 8, 11, '#f0705a').r(X + 18, Y - 40, 6, 6, '#c84a3a');
  }
  function nacre(p, s, t, tb, tl) {
    const X = 202, o = !!s.f.lune, A = ['#7a9ac8', '#a8c0e0', '#5a78a8', '#d4e4f4'];
    if (o) { p.poly([X - 86, 100, X - 78, 40, X - 46, 22, X, 14, X + 46, 22, X + 78, 40, X + 86, 100], A[0]).poly([X - 76, 98, X - 68, 46, X - 40, 30, X, 24, X + 40, 30, X + 68, 46, X + 76, 98], '#f0c4d8').poly([X - 60, 98, X - 54, 54, X, 38, X + 54, 54, X + 60, 98], '#f8d8e4'); for (const a of [-60, -30, 0, 30, 60]) p.line(X, 100, X + a, 30 + Math.abs(a) * 0.3, '#e8a8c4', 2); p.glow(X, 70, 60, '#2a2010', 0.3); if (!s.f.transport) { if (s.f.baignoire) { p.poly([X - 24, 88, X + 24, 88, X + 18, 104, X - 18, 104], '#f4f0e4').r(X - 26, 86, 52, 3, '#fffaf0'); } lune(p, X - 2, 66, 22, t, tl, { sobre: 1 }); if (s.f.baignoire) p.poly([X - 23, 89, X + 23, 89, X + 21, 95, X - 21, 95], '#f4f0e4').r(X - 26, 86, 52, 3, '#fffaf0'); } }
    const y = o ? 0 : 0; p.poly([X - 90, 98 + y, X + 90, 98 + y, X + 78, 122, X + 40, 134, X - 40, 134, X - 78, 122], A[0]).poly([X - 90, 98, X - 40, 98, X - 40, 134, X - 78, 122], A[2]); for (let i = -4; i <= 4; i++) p.poly([X + i * 19 - 10, 98, X + i * 19 + 10, 98, X + i * 15 + 6, 130 - Math.abs(i) * 2, X + i * 15 - 6, 130 - Math.abs(i) * 2], i % 2 ? A[1] : A[0]).line(X + i * 19 - 10, 98, X + i * 15 - 6, 130 - Math.abs(i) * 2, A[2]);
    if (!o) { const b = Math.sin(t / 900) > 0.6 ? 1 : 0; p.poly([X - 90, 98 - b, X - 82, 66, X - 50, 48, X, 42, X + 50, 48, X + 82, 66, X + 90, 98 - b], A[0]).poly([X - 90, 98 - b, X - 82, 66, X - 50, 48, X - 40, 98 - b], A[2]); for (let i = -4; i <= 4; i++) p.poly([X + i * 19 - 10, 98 - b, X + i * 19 + 10, 98 - b, X + i * 11 + 5, 46 + Math.abs(i) * 5, X + i * 11 - 5, 46 + Math.abs(i) * 5], i % 2 ? A[1] : A[0]).line(X + i * 19 - 10, 98 - b, X + i * 11 - 5, 46 + Math.abs(i) * 5, A[2]); for (let i = -90; i < 90; i += 6) p.r(X + i, 96 + (Math.floor(i / 6) % 2 ? 0 : 2), 6, 2, '#fff8d8'); p.glow(X, 98, 60 + Math.sin(t / 500) * 4, '#2a2610', 0.3); }
    else p.r(X - 88, 96, 176, 4, '#f4a8c0').r(X - 88, 96, 176, 1, '#ffd0dc');
    const yy = 110; for (const q of [-16, 16]) { p.e(X + q, yy, 6, 6, '#fff'); if (Math.sin(t / 1200) > 0.96) p.r(X + q - 6, yy - 6, 12, 12, A[1]); else p.r(X + q - 2, yy - 2, 4, 5, INK).r(X + q - 7, yy - 7, 14, 3, A[2]); } p.e(X, yy + 11, tb ? 7 : 6, tb ? 4 : 1, '#8a3a5a'); for (const q of [-28, 28]) p.e(X + q, yy + 7, 5, 3, '#f4a8b8');
  }

  /* -------------------------------------------------------- La carte */
  function carte(p, s) {
    const h = vis(s), eau = h ? '#4cc4c8' : '#ecd09a', bord = h ? '#8ae4dc' : '#f8e4b8', R = rnd(19); p.r(0, 0, 320, 180, '#f0dcb0'); p.grad(0, 0, 320, 180, h ? ['#2a94b0', '#3ab0bc'] : ['#d8b478', '#e4c48c']); for (let i = 0; i < 90; i++) p.r(R() * 320, R() * 180, 5 + R() * 10, 1, h ? '#6ad4d0' : '#c8a064');
    const blob = (c, d) => p.e(120, 92, 96 + d, 68 + d, c).e(196, 84, 82 + d, 62 + d, c).e(150, 140, 60 + d, 24 + d, c).e(206, 162, 22 + d, 12 + d, c); blob(bord, 7); blob(eau, 3);
    p.e(112, 96, 78, 52, '#f4dca4').e(196, 78, 66, 50, '#f4dca4').e(214, 112, 52, 26, '#f4dca4').e(206, 162, 18, 9, '#f4dca4').e(112, 94, 73, 47, '#8cc46a').e(196, 76, 61, 45, '#8cc46a').e(212, 110, 46, 21, '#8cc46a').e(206, 161, 13, 5, '#8cc46a').e(110, 100, 60, 36, '#74b058').e(200, 80, 48, 32, '#74b058');
    for (let i = 0; i < 26; i++) { const x = 60 + R() * 170, y = 62 + R() * 60; p.e(x, y, 5, 4, '#3f8a4a').e(x - 1, y - 2, 3, 2, '#5aa844'); }
    p.poly([196, 78, 212, 40, 226, 26, 246, 26, 258, 44, 266, 76, 236, 88], '#d8bca4').poly([196, 78, 212, 40, 226, 26, 230, 60, 222, 84], '#b8967e').e(236, 27, 14, 5, '#8cc46a'); for (const x of [229, 236, 243]) p.r(x, 17, 3, 9, '#a89cb8');
    for (const [x, y, w] of [[70, 112, 9], [82, 116, 8], [90, 110, 9]]) p.r(x, y, w, 6, '#fff4e0').poly([x - 2, y, x + w / 2, y - 6, x + w + 2, y], '#c8a058'); p.e(118, 40, 17, 9, '#3a8078').e(118, 40, 13, 6, '#24605e'); for (let i = 0; i < 7; i++) p.line(108 + i * 3.4, 44, 107 + i * 3.6, 34, '#5aa844', 1); p.e(42, 70, 11, 9, '#9a8aa8').e(42, 72, 7, 6, '#4a9a98'); if (s.f.vuT2) p.e(92, 22, 9, 6, '#3a4a8a').e(92, 22, 5, 3, '#ffe9a0');
    p.poly([144, 146, 172, 144, 166, 153, 150, 153], '#a86a3c').r(157, 134, 2, 11, '#7a4628').poly([159, 135, 167, 141, 159, 143], '#fbf0d8'); for (const [x, c] of [[226, '#6ab04a'], [235, '#f0705a'], [244, '#5a84d8']]) p.poly([x, 116, x + 4, 111, x + 8, 116], c).r(x + 1, 116, 6, 4, '#fff4e0'); if (s.f.vuFlotte) { p.e(206, 156, 8, 6, '#a8c0e0').e(206, 158, 8, 4, '#7a9ac8'); if (h) p.line(172, 150, 194, 158, '#c8945a', 2); } if (s.f.escalier) for (let i = 0; i < 6; i++) p.r(212 + i * 4, 58 - i * 5, 5, 1, '#fff');
    p.r(0, 0, 320, 3, '#7a4628').r(0, 177, 320, 3, '#7a4628').r(0, 0, 3, 180, '#7a4628').r(317, 0, 3, 180, '#7a4628').ring(292, 30, 14, 14, '#7a4628', 1).poly([292, 17, 295, 30, 289, 30], '#e0483c').poly([292, 43, 295, 30, 289, 30], '#fff4e0');
  }

  /* ------------------------------------------------------------ Icônes */
  const icons = {
    couteau: (p) => p.line(4, 20, 9, 15, '#a83c38', 5).poly([10, 13, 18, 4, 21, 6, 14, 17], '#dfe6f0').line(18, 5, 12, 14, '#fff'),
    bocal: (p) => bocal(p, '#bfe6e4'), bocalbrille: (p) => { bocal(p, '#1c5ac0'); for (const [x, y] of [[8, 10], [13, 9], [16, 13], [9, 16], [13, 18], [11, 13], [16, 18]]) p.r(x, y, 2, 2, x % 2 ? '#8af4ff' : '#fff'); return p; },
    theiere: (p) => p.e(12, 14, 8, 7, '#e8f0ea').e(9, 14, 5, 6, '#c4d4cc').e(12, 14, 3, 3, '#5a9ac8').r(8, 6, 8, 2, '#c4d4cc').line(19, 13, 22, 7, '#e8f0ea', 2).ring(4, 13, 2, 4, '#c4d4cc', 1), moufle: (p) => p.r(7, 9, 10, 11, '#e0483c').e(12, 8, 6, 5, '#e0483c').r(17, 11, 5, 6, '#c03428').r(6, 19, 12, 4, '#fff0e0').r(9, 9, 2, 8, '#ff7a6a'),
    seau: (p) => p.poly([4, 8, 20, 8, 18, 22, 6, 22], '#a8744a').r(5, 11, 14, 1, '#6b4228').r(6, 18, 12, 1, '#6b4228').e(12, 8, 7, 2, '#6ad0dc').ring(12, 7, 8, 6, '#6b5a78'), roues: (p) => { for (const [x, y] of [[7, 7], [17, 7], [7, 17], [17, 17]]) p.e(x, y, 5, 5, '#7a5030').e(x, y, 3, 3, '#c8945a').e(x, y, 1, 1, '#3a2a1c'); return p; },
    corde: (p) => p.ring(12, 13, 8, 7, '#f4e4b8', 2).ring(12, 13, 5, 4, '#d8bc84', 2).line(18, 18, 22, 22, '#f4e4b8', 2), parchemin: (p) => p.r(4, 3, 16, 18, '#fffaf0').r(4, 3, 16, 2, '#dcc8a0').poly([14, 21, 20, 15, 20, 21], '#dcc8a0'), coquille: (p) => coq(p), encre: (p) => coq(p).e(12, 14, 6, 3, '#241a4c').r(9, 13, 3, 1, '#5a4a9c'),
    contrat: (p, s) => { p.r(4, 2, 16, 20, '#fffaf0').r(4, 2, 16, 2, '#dcc8a0'); for (let i = 0; i < 4; i++) p.r(7, 6 + i * 2, 10 - (i % 2) * 3, 1, INK); if (s.f.signe1) p.line(7, 18, 9, 15, '#e0902a').line(9, 15, 11, 18, '#e0902a'); p.r(13, 18, 5, 1, '#b8a884'); return p; }, sardine: (p) => p.e(12, 12, 8, 4, '#b8cce0').r(5, 10, 13, 2, '#5a84b0').poly([4, 12, 0, 8, 1, 16], '#8aa4c4').e(17, 11, 1, 1, INK),
    plume: (p) => p.poly([5, 20, 8, 9, 18, 2, 20, 6, 14, 16], '#fbf8f0').poly([5, 20, 8, 9, 18, 2, 10, 14], '#d0ccc8').line(3, 22, 18, 4, '#22283c'), etoile: (p) => { etoiler(p, 12, 13, 11, '#ff8ab0', '#ffc0d4'); return p.r(9, 11, 2, 2, INK).r(14, 11, 2, 2, INK).r(11, 15, 3, 1, '#a83a5a'); },
    casque: (p) => p.e(12, 11, 9, 9, '#d8913c').e(9, 12, 6, 8, '#a8682a').e(13, 11, 5, 5, '#7a4a1c').e(13, 11, 3, 3, '#8ad0d8').r(3, 19, 18, 3, '#7a4a1c').r(9, 0, 6, 3, '#d8913c'), conque: (p) => p.poly([1, 12, 9, 3, 19, 6, 22, 15, 15, 21, 5, 18], '#f4c49a').poly([1, 12, 9, 3, 11, 9, 8, 17, 5, 18], '#d8946a').e(16, 14, 4, 4, '#f08a8a').line(5, 9, 14, 6, '#fbe4c8'),
    lanterne: (p) => p.ring(12, 4, 3, 3, '#7ab0d0').r(6, 6, 12, 3, '#7ab0d0').r(7, 9, 10, 11, '#d8f8ff').r(9, 11, 6, 7, '#fff').r(7, 9, 1, 11, '#7ab0d0').r(16, 9, 1, 11, '#7ab0d0').r(5, 20, 14, 3, '#7ab0d0'),
  };
  function bocal(p, c) { return p.r(6, 6, 13, 16, c).r(7, 7, 3, 14, '#fff8').r(5, 3, 15, 4, '#6ab04a').r(12, 14, 3, 6, '#5a9a4a'); }
  function coq(p) { p.e(12, 14, 10, 7, '#f4c49a').e(12, 14, 7, 4, '#fbe4c8'); for (const a of [-8, -4, 0, 4, 8]) p.line(12 + a, 8 + Math.abs(a) * 0.4, 12 + a * 0.5, 20, '#d8946a'); return p.e(12, 14, 6, 3, '#fff4e4'); }
  function icon(id, s) { const c = mk(24, 24); icons[id](pen(c.getContext('2d')), s); return c; }

  root.Art = { pen, mk, person, people, rooms, carte, icon, icons, lune, etoiler };
})(window);
