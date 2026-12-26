/* Règles du jeu, sans aucun affichage : trois compagnons qui voyagent ensemble, et la marée.
 * Un script est une liste de commandes. run() est un générateur : il modifie
 * l'état et rend la main (yield) pour tout ce qui doit se voir ou s'entendre.
 */
(function (root) {
  'use strict';

  function create(data) {
    const cast = Object.keys(data.cast), chef = cast[0];

    function newState() {
      const s = { v: 1, who: chef, n: 0, f: {}, seen: {}, hints: {}, room: data.start.room, tide: 'basse', pos: {}, inv: [] };
      for (const w of cast) s.pos[w] = data.start.pos.slice();
      return s;
    }
    const party = (s) => cast.filter((w) => w === chef || s.f[w]);
    // Un contenu : une valeur, une fonction de l'état, un nom de scène, ou un objet par personnage.
    function val(v, s) {
      for (let i = 0; i < 9; i++) {
        if (typeof v === 'function') v = v(s);
        else if (typeof v === 'string' && data.scenes[v]) v = data.scenes[v];
        else if (v && !Array.isArray(v) && typeof v === 'object' && cast.some((w) => w in v)) v = v[s.who];
        else break;
      }
      return v;
    }
    const list = (v, s) => { v = val(v, s); return v == null ? null : Array.isArray(v) ? v : [v]; };
    const name = (o, s) => val(o.n, s);
    const has = (s, it) => s.inv.includes(it);
    const spots = (s) => data.rooms[s.room].spots.filter((h) => !h.if || h.if(s));
    const spot = (s, id) => spots(s).find((h) => h.id === id);
    const box = (h, s) => ({ x: h.x, y: h.y + (h.dy ? h.dy(s) : 0), w: h.w, h: h.h });
    const npcs = (s) => (data.rooms[s.room].npcs ? data.rooms[s.room].npcs(s) : []);

    // Chaque personnage a ses propres gestes.
    function verbs(s, h) {
      if (h.exit) return [['look', 'Regarder'], ['exit', h.go || 'Y aller']];
      const person = val(h.person, s);
      return data.cast[s.who].verbs.filter(([v]) => v !== 'talk' || person || (h.talk && list(h.talk, s))).filter(([v]) => !(person && v === 'take'))
        .map(([v, n]) => [v, (h.mots && h.mots[v] && val(h.mots[v], s)) || n]);
    }
    function fallback(s, kind) {
      const l = data.fallback[s.who][kind];
      return [l[s.n++ % l.length]];
    }
    function act(s, id, verb, item) {
      if (verb === 'with') s.who = chef;           // les objets, c'est le rayon de Nolwenn
      const h = spot(s, id);
      if (!h) return [];
      if (verb === 'exit') return (h.no && list(h.no, s)) || [{ go: h.exit }];
      if (verb === 'with') return (h.with && list(h.with[item], s)) || (h.with && list(h.with['*'], s)) || fallback(s, 'with');
      return list(h[verb], s) || fallback(s, verb);
    }
    function combine(s, a, b) {
      s.who = chef;
      const c = data.combine[[a, b].sort().join('+')];
      return (c && list(c, s)) || fallback(s, 'with');
    }
    const lookItem = (s, it) => list(data.items[it].look, s);

    // La marée, une fois la première cloche obtenue.
    const canTide = (s) => !!s.f.cloche1 && !s.f.transport;
    function tide(s) {
      const v = s.tide === 'basse' ? 'haute' : 'basse', r = data.rooms[s.room];
      return [{ maree: v }, (z) => (r.maree ? list(r.maree, z) : null)];
    }
    // La carte de l'île.
    const places = (s) => data.map.filter((p) => p.when(s));
    function travel(s, id) {
      const p = places(s).find((q) => q.id === id);
      if (!p || id === s.room) return [];
      const no = s.f.transport ? [{ say: chef, t: "Pas maintenant. La lune nous attend." }] : (data.rooms[s.room].retenu && list(data.rooms[s.room].retenu, s)) || p.no && list(p.no, s);
      return no || [{ go: id }];
    }

    function* run(s, cmds) {
      for (let c of cmds || []) {
        if (typeof c === 'function' || data.scenes[c]) { yield* run(s, list(c, s)); continue; }
        if (c == null || c === false) continue;
        if (Array.isArray(c)) { yield* run(s, c); continue; }
        if (typeof c === 'string') c = { say: s.who, t: c };
        if (c.peek) {               // montrer un autre lieu au moment où il change
          yield { peek: c.peek, x: c.x, tide: c.tide };
          if (c.set) for (const k of [].concat(c.set)) s.f[k] = 1;
          yield { poof: 1, x: c.x, y: c.y || 80 };
          if (c.t) yield { say: 'narr', t: c.t };
          yield { unpeek: 1 };
        } else if (c.set) { for (const k of [].concat(c.set)) s.f[k] = 1; yield { flag: 1 }; }
        else if (c.unset) delete s.f[c.unset];
        else if (c.val) Object.assign(s.f, c.val);
        else if (c.give) { if (!has(s, c.give)) s.inv.push(c.give); yield c; }
        else if (c.drop) { s.inv = s.inv.filter((i) => i !== c.drop); yield c; }
        else if (c.maree) { s.tide = c.maree; yield c; }
        else if (c.joue) { s.who = c.joue; yield c; }
        else if (c.go) {
          s.room = c.go; const at = c.at || data.rooms[c.go].at;
          cast.forEach((w, i) => { s.pos[w] = [at[0] + [0, -42, 46][i], at[1] + [0, 8, 4][i]]; });
          yield c;
          const e = data.rooms[c.go].enter;
          if (e && !c.quiet) yield* run(s, list(e, s));
        } else if (c.talk) yield* talk(s, c.talk);
        else if (c.choose) {
          const o = c.choose.filter((x) => !x.if || x.if(s));
          const i = yield { choose: o.map((x) => ({ t: val(x.t, s) })) };
          if (!c.mute) yield { say: s.who, t: val(o[i].t, s) };
          yield* run(s, list(o[i].do, s));
        } else yield c;
      }
    }
    function* talk(s, id) {
      const d = data.talks[id];
      if (d.hello) yield* run(s, list(d.hello, s));
      for (;;) {
        const o = d.topics.filter((x) => !x.if || x.if(s));
        o.push({ id: 'bye', t: d.byeText || data.cast[s.who].bye, bye: true, do: d.bye });
        const i = yield { choose: o.map((x) => ({ t: val(x.t, s), seen: !x.bye && !!s.seen[id + '.' + x.id], bye: x.bye })), loop: true };
        const x = o[i];
        s.seen[id + '.' + x.id] = 1;
        yield { say: s.who, t: val(x.t, s) };
        yield* run(s, list(x.do, s));
        if (x.bye || x.end) return;
      }
    }
    const goals = (s) => data.goals.filter((g) => g.when(s) && !g.done(s));

    return { newState, cast, chef, party, spots, spot, box, npcs, verbs, act, combine, lookItem, canTide, tide, places, travel, run, goals, name, has, val, data };
  }
  root.Aventure = { create };
})(typeof window !== 'undefined' ? window : globalThis);
