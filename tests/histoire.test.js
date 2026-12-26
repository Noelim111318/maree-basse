'use strict';
const test = require('node:test');
const assert = require('node:assert');
require('../data.js'); require('../game.js');
const D = globalThis.APP_DATA, A = globalThis.Aventure.create(D);

function play(s, cmds, pick) {
  const g = A.run(s, cmds); let r = g.next(), end = false, k = 0;
  while (!r.done) {
    const c = r.value;
    assert.ok(c && typeof c === 'object', 'commande inconnue : ' + c);
    if (c.say) assert.ok(typeof c.t === 'string' && c.t.length > 0 && c.t.length < 200 && !/undefined|\[object/.test(c.t), 'réplique invalide : ' + JSON.stringify(c));
    if (c.choose) for (const o of c.choose) assert.ok(typeof o.t === 'string', 'choix invalide');
    if (c.end) end = true;
    assert.ok(k++ < 3000, 'boucle');
    r = g.next(c.choose ? pick(c) : undefined);
  }
  return end;
}
const bye = (c) => c.choose.length - 1;
const say = (...txt) => { let n = 0; return (c) => { const i = txt[n] ? c.choose.findIndex((o) => o.t.includes(txt[n])) : -1; if (i >= 0) { n++; return i; } return bye(c); }; };

/* Un joueur qui connaît la solution, et qui reprend n'importe quelle partie en cours. */
function solver(s) {
  let end = false; const f = s.f, n = 'nolwenn', c = 'crabe', p = 'praline';
  const mer = (t) => { if (s.tide !== t) { assert.ok(A.canTide(s), 'pas de marée'); play(s, A.tide(s), bye); } };
  const va = (room) => {
    if (s.room === room) return;
    if (s.room === 'temple2') { mer('basse'); play(s, A.act(s, 'sortie', 'exit'), bye); }
    if (s.room === room) return;
    if (room === 'temple2' && !A.places(s).find((q) => q.id === room)) { va('foret'); mer('basse'); play(s, A.act(s, 'entree', 'exit'), bye); } else {
      if (room === 'temple2') mer('basse'); if (room === 'temple3') mer('haute');
      play(s, A.travel(s, room), bye);
    }
    assert.strictEqual(s.room, room);
  };
  const at = (w, room, id, v, it, pk) => {
    va(room); s.who = w; if (it) assert.ok(A.has(s, it), 'objet manquant : ' + it);
    const h = A.spot(s, id); assert.ok(h, id + ' absent de ' + s.room + ' (' + s.tide + ')');
    if (v !== 'with' && v !== 'exit') assert.ok(A.verbs(s, h).some(([q]) => q === v), v + ' impossible sur ' + id + ' avec ' + w);
    end = play(s, A.act(s, id, v, it), pk || bye) || end;
  };
  const steps = [
    [() => !f.carte, () => at(n, 'port', 'azenor', 'talk')], [() => !f.gotCouteau, () => at(n, 'port', 'couteau', 'take')], [() => !f.casier, () => at(n, 'port', 'casier', 'with', 'couteau', say('Mes respects'))], [() => !f.crabe, () => at(n, 'port', 'casier', 'talk', null, say('Mes respects'))],
    [() => !f.gotMoufle, () => at(n, 'port', 'linge', 'take')], [() => !f.gotTheiere, () => at(n, 'port', 'theiere', 'take')], [() => !f.gotBocal, () => at(n, 'port', 'bocal', 'take')], [() => !f.eau && !A.has(s, 'seau'), () => at(n, 'port', 'puits', 'use')],
    [() => !f.canon, () => { if (s.tide === 'haute') mer('basse'); at(c, 'epave', 'canon', 'force'); }], [() => !f.gotRoues, () => { if (s.tide === 'haute') mer('basse'); at(c, 'epave', 'canon', 'pince'); }], [() => !f.roule, () => at(n, 'epave', 'cabine', 'with', 'roues')], [() => !f.eau, () => at(n, 'epave', 'cabine', 'with', 'seau')], [() => true, () => assert.ok(f.praline)],
    [() => !f.gotCorde, () => at(n, 'epave', 'cordage', 'with', 'couteau')], [() => !f.gotPage, () => at(n, 'epave', 'journal', 'take')],
    [() => !f.propre, () => at(c, 'temple1', 'porte', 'pince')], [() => !f.porte1, () => at(p, 'temple1', 'porte', 'chante', null, say('Ferme-toi'))], [() => !f.cloche1, () => at(n, 'temple1', 'octave', 'with', 'moufle')],
    [() => !f.attachees, () => { va('foret'); mer('haute'); at(p, 'foret', 'algues', 'nage'); }], [() => !f.gotCoquille, () => { va('foret'); mer('basse'); at(c, 'foret', 'sable', 'force'); }], [() => !f.gotEncre, () => at(c, 'temple1', 'octave', 'pince')],
    [() => A.has(s, 'bocal'), () => { va('falaise'); mer('haute'); at(n, 'falaise', 'grotte', 'with', 'bocal'); }], [() => !f.lumiere, () => at(n, 'temple2', 'socle', 'with', 'bocalbrille')],
    [() => !f.knowConge, () => { va('marche'); mer('haute'); at(n, 'marche', 'lumignon', 'talk', null, say('ferait revenir')); }], [() => A.has(s, 'encre'), () => play(s, A.combine(s, 'encre', 'parchemin'), bye)],
    [() => !f.signe1, () => { va('marche'); mer('haute'); at(n, 'marche', 'lumignon', 'with', 'contrat'); }], [() => !f.cloche2, () => at(n, 'temple2', 'lophie', 'with', 'contrat')], [() => !f.escalier, () => at(n, 'falaise', 'paroi', 'with', 'lanterne')],
    [() => !f.gotEtoile, () => { va('falaise'); mer('basse'); at(n, 'falaise', 'flaque', 'talk', null, say('venir avec nous')); }], [() => !f.bouche, () => { va('epave'); mer('basse'); at(n, 'epave', 'trou', 'with', 'etoile'); }], [() => !f.chaine, () => { va('epave'); mer('basse'); at(c, 'epave', 'chaine', 'pince'); }], [() => !f.vuFlotte, () => { va('epave'); mer('haute'); }],
    [() => !f.gotPlume && !A.has(s, 'sardine'), () => { va('epave'); mer('haute'); at(p, 'epave', 'sardines', 'nage'); }], [() => !f.gotPlume, () => at(n, 'falaise', 'macareux', 'with', 'sardine')], [() => !f.lune, () => at(n, 'temple3', 'benitier', 'with', 'plume')],
    [() => !f.troc1, () => at(n, 'marche', 'bernadette', 'with', 'theiere')], [() => !f.troc2, () => at(n, 'marche', 'bernardo', 'with', 'casque')], [() => !f.accordMer, () => { va('port'); mer('haute'); at(n, 'port', 'mer', 'with', 'conque', say('un peu plus mince')); }],
    [() => !f.accordLune, () => at(n, 'temple3', 'lune', 'talk', null, say('si vous la prévenez'))], [() => !f.baignoire, () => at(p, 'temple3', 'lune', 'nage')], [() => !f.transport, () => at(c, 'temple3', 'lune', 'force')],
    [() => !f.accord3, () => { for (const q of ['p3', 'p1', 'p2']) if (f.seq !== undefined || q === 'p3' || true) at(n, 'rocher', q, 'use'); if (!f.accord3) for (const q of ['p3', 'p1', 'p2']) at(n, 'rocher', q, 'use'); }], [() => !f.fini, () => at(p, 'rocher', 'lune', 'chante', null, say('Reste ici'))],
  ];
  for (const [need, go] of steps) if (need()) { assert.ok(A.goals(s).length, 'aucun objectif affiché : ' + Object.keys(f)); go(); }
  assert.ok(end, 'fin non atteinte'); assert.deepStrictEqual(A.goals(s).map((x) => x.id), []);
}
const depart = () => { const s = A.newState(); play(s, D.intro, bye); return s; };
test('la solution mène à la fin', () => solver(depart()));

test('aucune impasse : 400 débuts de partie au hasard peuvent tous être terminés', () => {
  let q = 1; const rnd = (n) => { q = (q + 0x6D2B79F5) | 0; let t = Math.imul(q ^ (q >>> 15), 1 | q); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) % n; };
  const vus = {}, lieux = {}; let finis = 0;
  for (let p = 0; p < 400; p++) {
    const s = depart(); let end = false;
    for (let n = rnd(4) ? rnd(6000) : 40000; n > 0 && !end; n--) {
      const inv = s.inv, r = rnd(14); lieux[s.room + s.tide] = 1;
      if (r === 0) { const t = A.party(s); s.who = t[rnd(t.length)]; continue; }
      if (r === 1 && inv.length > 1) { const a = inv[rnd(inv.length)], b = inv[rnd(inv.length)]; if (a !== b) play(s, A.combine(s, a, b), bye); continue; }
      if (r === 2 && A.canTide(s)) { play(s, A.tide(s), bye); continue; }
      if (r === 3 && inv.length) { play(s, A.lookItem(s, inv[rnd(inv.length)]), bye); continue; }
      if (r === 4 && s.f.carte && s.room !== 'temple2') { const m = A.places(s); play(s, A.travel(s, m[rnd(m.length)].id), bye); continue; }
      const h = A.spots(s), x = h[rnd(h.length)]; if (x.exit === 'carte') { if (rnd(2)) play(s, A.act(s, x.id, 'look'), bye); continue; }
      const vs = A.verbs(s, x).map((v) => v[0]); let v = rnd(3) && inv.length ? 'with' : vs[rnd(vs.length)], k = 0; if (x.exit && v === 'with') v = 'exit';
      end = play(s, A.act(s, x.id, v, inv[rnd(inv.length || 1)]), (c) => (c.loop && k++ > 3 ? bye(c) : rnd(c.choose.length)));
      assert.ok(D.rooms[s.room], 'lieu inconnu'); assert.ok(A.party(s).includes(s.who), 'personnage absent');
      if (!end) assert.ok(A.goals(s).length, 'aucun objectif : ' + JSON.stringify(s.f));
      for (const i of s.inv) vus[i] = 1; assert.strictEqual(new Set(s.inv).size, s.inv.length);
    }
    if (end) finis++; else solver(s);
  }
  console.log('parties finies au hasard :', finis, '· objets :', Object.keys(vus).length, '/', Object.keys(D.items).length, '· lieux et marées :', Object.keys(lieux).length, '/ 18');
});

test('objets, emplacements, carte et objectifs sont complets', () => {
  const s = A.newState();
  for (const [k, o] of Object.entries(D.items)) { assert.ok(A.name(o, s), k); assert.ok(A.lookItem(s, k)[0], k); }
  for (const [id, r] of Object.entries(D.rooms)) for (const h of r.spots) { assert.ok(h.x >= 0 && h.x + h.w <= r.w, id + '.' + h.id); assert.ok(h.look, id + '.' + h.id); if (h.exit && h.exit !== 'carte') assert.ok(D.rooms[h.exit], h.exit); }
  assert.deepStrictEqual(D.map.map((p) => p.id).sort(), Object.keys(D.rooms).sort());
  for (const g of D.goals) assert.ok(g.h.length >= 2, g.id);
});
