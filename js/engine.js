/* MECHQUEST engine — line-by-line port of mechquest/engine.py (verified against it by tests/compare_engines). */
(function (root) {
  'use strict';
  const D = root.MQ;
  const clone = o => JSON.parse(JSON.stringify(o));

  function newState(lang) {
    return {
      v: D.SAVE_VERSION, lang: lang || 'tr', screen: 'menu', mission: 0, node: 0,
      integrity: D.START_INTEGRITY, energy: D.START_ENERGY, inventory: D.START_ITEMS.slice(),
      found: [], solved: [], attempts: {}, wrong: {}, aria_hints: [], hint_open: false,
      damage_by_chapter: { '1': 0, '2': 0, '3': 0 }, stasis: 0, streak: 0, best_streak: 0,
      achievements: [], new_achievements: [], feedback: null, explore_msg: null, events: [],
      started: false, finished: false
    };
  }
  function startGame(s) { const n = newState(s.lang || 'tr'); n.screen = 'prologue'; n.started = true; return n; }

  const missionDef = s => D.MISSIONS[s.mission];
  function nodeDef(s) { const m = missionDef(s); return m.nodes[Math.min(s.node, m.nodes.length - 1)]; }
  const chapterOf = s => missionDef(s).chapter;
  function exploreComplete(s, node) { node = node || nodeDef(s); const mid = missionDef(s).id; return node.require.every(h => s.found.includes(mid + '.' + h)); }
  function toolOptions(s) { return s.inventory.filter(i => !D.CORES.includes(i) && i !== 'moth'); }
  function missionFraction(s) {
    const ch = missionDef(s).nodes.filter(n => n.type === 'challenge').map(n => n.id);
    return ch.length ? ch.filter(c => s.solved.includes(c)).length / ch.length : 0;
  }
  function solvedCount(s) { return missionDef(s).nodes.filter(n => n.type === 'challenge' && s.solved.includes(n.id)).length; }

  function parseNumber(x) {
    if (x === null || x === undefined) return null;
    if (typeof x === 'number') return x;
    const t = String(x).replace(/\s/g, '').replace(/,/g, '.');
    if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(t)) return null;
    return parseFloat(t);
  }
  function close(v, target, tol) { return Math.abs(v - target) <= Math.max(Math.abs(target) * tol, target === 0 ? 0.05 : 1e-9); }

  function check(node, answer) {
    const k = node.kind, cid = node.id;
    if (k === 'choice') {
      if (!node.options.includes(answer)) return [false, { invalid: true }];
      return answer === node.correct ? [true, {}] : [false, { specific: cid + '.w.' + answer }];
    }
    if (k === 'tool') {
      if (!answer) return [false, { invalid: true }];
      return answer === node.correct ? [true, {}] : [false, { specific: cid + '.w.' + answer, fallback: cid + '.wrong' }];
    }
    if (k === 'numeric') {
      const v = parseNumber(answer);
      if (v === null) return [false, { invalid: true }];
      if (close(v, node.answer, node.tol)) return [true, { value: v }];
      for (const [target, suffix] of node.mistakes) if (close(v, target, node.tol)) return [false, { specific: cid + '.mk.' + suffix, value: v }];
      return [false, { direction: v > node.answer ? 'high' : 'low', value: v }];
    }
    if (k === 'order') {
      if (!answer || answer.length !== node.correct.length || answer.some(a => a === null || a === undefined || a === '')) return [false, { invalid: true }];
      const right = answer.filter((a, i) => a === node.correct[i]).length;
      if (right === node.correct.length) return [true, {}];
      return [false, { right, total: node.correct.length, dupes: new Set(answer).size !== answer.length }];
    }
    if (k === 'match') {
      if (!answer || answer.length !== node.pairs.length || answer.some(a => a === null || a === undefined || a === '')) return [false, { invalid: true }];
      const right = answer.filter((a, i) => a === node.pairs[i][1]).length;
      if (right === node.pairs.length) return [true, {}];
      return [false, { right, total: node.pairs.length }];
    }
    throw new Error(k);
  }

  let HOTSPOT_TOTAL = 0;
  D.MISSIONS.forEach(m => m.nodes.forEach(n => { if (n.type === 'explore') HOTSPOT_TOTAL += n.hotspots.length; }));

  function grant(s, k) { if (!s.achievements.includes(k)) { s.achievements.push(k); s.new_achievements.push(k); } }
  function checkAch(s, finishedChapter) {
    if (finishedChapter) {
      const k = { 1: 'first_law', 2: 'energy_accountant', 3: 'momentum_master' }[finishedChapter];
      if (s.damage_by_chapter[String(finishedChapter)] === 0) grant(s, k);
    }
    if (s.found.length >= HOTSPOT_TOTAL) grant(s, 'explorer');
    if (D.CORES.every(c => s.inventory.includes(c))) grant(s, 'archivist');
    if (s.best_streak >= 5) grant(s, 'sharp_mind');
    if (s.finished) {
      grant(s, 'escapee');
      if (!s.aria_hints.length) grant(s, 'self_reliant');
      if (s.stasis === 0) grant(s, 'untouchable');
    }
  }

  function advance(s) {
    s.feedback = null; s.explore_msg = null; s.hint_open = false;
    const m = missionDef(s);
    s.node += 1;
    if (s.node < m.nodes.length) return s;
    const chapter = m.chapter;
    const lastOfChapter = D.CHAPTERS[String(chapter)].slice(-1)[0] === m.id;
    if (s.mission + 1 >= D.MISSIONS.length) { s.finished = true; s.screen = 'ending'; checkAch(s, chapter); return s; }
    s.mission += 1; s.node = 0;
    if (lastOfChapter) { s.screen = 'chapter'; s.chapter_done = chapter; checkAch(s, chapter); }
    else checkAch(s);
    return s;
  }

  function act(state, action) {
    const s = clone(state);
    s.events = []; s.new_achievements = [];
    const t = action.type;
    if (t === 'set_lang') { if (['tr', 'en', 'de'].includes(action.lang)) s.lang = action.lang; return s; }
    if (t === 'new_game') return startGame(s);
    if (t === 'to_menu') { s.return_screen = s.screen !== 'menu' ? s.screen : (s.return_screen || 'game'); s.screen = 'menu'; return s; }
    if (t === 'resume') {
      if (s.started && !s.finished) { s.screen = s.return_screen || 'game'; if (s.screen === 'menu') s.screen = 'game'; }
      return s;
    }
    if (t === 'begin') { if (s.screen === 'prologue') s.screen = 'game'; return s; }
    if (t === 'next_chapter') { if (s.screen === 'chapter') s.screen = 'game'; return s; }
    if (t === 'toggle_log') { if (s.screen === 'game') s.screen = 'log'; else if (s.screen === 'log') s.screen = 'game'; return s; }
    if (s.screen !== 'game' || s.finished) return s;
    const node = nodeDef(s), mid = missionDef(s).id;

    if (t === 'continue') {
      if (node.type === 'story') return advance(s);
      if (node.type === 'challenge' && s.solved.includes(node.id)) return advance(s);
      return s;
    }
    if (t === 'investigate') {
      if (node.type !== 'explore') return s;
      const h = node.hotspots.find(x => x.id === action.hotspot);
      if (!h) return s;
      const key = mid + '.' + h.id;
      if (!s.found.includes(key)) {
        s.found.push(key);
        if (h.item && !s.inventory.includes(h.item)) { s.inventory.push(h.item); s.events.push({ kind: 'item', item: h.item }); }
        if (h.energy) {
          const before = s.energy;
          s.energy = Math.min(D.MAX_ENERGY, s.energy + h.energy);
          if (s.energy > before) s.events.push({ kind: 'energy', n: s.energy - before });
        }
      }
      s.explore_msg = { key: node.key + '.r.' + h.id, hotspot: h.id };
      checkAch(s);
      return s;
    }
    if (t === 'proceed') { if (node.type === 'explore' && exploreComplete(s, node)) return advance(s); return s; }
    if (t === 'hint') {
      if (node.type !== 'challenge' || s.solved.includes(node.id) || s.hint_open) return s;
      if (node.id in s.wrong) { s.hint_open = true; return s; }
      if (s.energy <= 0) { s.events.push({ kind: 'no_energy' }); return s; }
      s.energy -= 1; s.hint_open = true;
      if (!s.aria_hints.includes(node.id)) s.aria_hints.push(node.id);
      return s;
    }
    if (t === 'submit') {
      if (node.type !== 'challenge' || s.solved.includes(node.id)) return s;
      const cid = node.id;
      const [ok, detail] = check(node, action.answer);
      if (detail.invalid) { s.feedback = { ok: false, invalid: true, cid, kind: node.kind }; return s; }
      s.attempts[cid] = (s.attempts[cid] || 0) + 1;
      if (ok) {
        s.solved.push(cid);
        const firstTry = s.attempts[cid] === 1;
        s.streak = firstTry ? s.streak + 1 : 0;
        s.best_streak = Math.max(s.best_streak, s.streak);
        const rw = node.reward || {};
        (rw.items || []).forEach(it => { if (!s.inventory.includes(it)) { s.inventory.push(it); s.events.push({ kind: 'item', item: it }); } });
        (rw.consume || []).forEach(it => { const i = s.inventory.indexOf(it); if (i >= 0) s.inventory.splice(i, 1); });
        if (rw.refill) { s.energy = D.MAX_ENERGY; s.integrity = D.START_INTEGRITY; s.events.push({ kind: 'refill' }); }
        s.feedback = { ok: true, cid, kind: node.kind, first_try: firstTry };
        s.hint_open = false;
        checkAch(s);
        return s;
      }
      s.wrong[cid] = (s.wrong[cid] || 0) + 1;
      s.streak = 0;
      const dmg = node.damage;
      s.integrity = Math.max(0, s.integrity - dmg);
      s.damage_by_chapter[String(chapterOf(s))] += dmg;
      let stasis = false;
      if (s.integrity <= 0) {
        stasis = true; s.stasis += 1; s.integrity = D.STASIS_INTEGRITY; s.energy = Math.max(0, s.energy - 1);
        s.events.push({ kind: 'stasis' });
      }
      s.feedback = Object.assign({ ok: false, cid, kind: node.kind, damage: dmg, stasis }, detail);
      s.hint_open = true;
      return s;
    }
    return s;
  }

  function isValidSave(d) {
    try {
      return !!(d && typeof d === 'object' && d.v === D.SAVE_VERSION && d.started && !d.finished &&
        d.mission >= 0 && d.mission < D.MISSIONS.length && d.node >= 0 && d.node < D.MISSIONS[d.mission].nodes.length);
    } catch (e) { return false; }
  }

  function anonymousSummary(s) {
    const out = { app: 'MECHQUEST', save_version: D.SAVE_VERSION, language: s.lang, finished: s.finished, stasis_events: s.stasis,
      aria_analyses: s.aria_hints.length, hotspots_found: s.found.length, challenges: {} };
    D.MISSIONS.forEach(m => m.nodes.forEach(n => {
      if (n.type === 'challenge') out.challenges[n.id] = { solved: s.solved.includes(n.id), attempts: s.attempts[n.id] || 0, wrong: s.wrong[n.id] || 0 };
    }));
    return out;
  }

  root.MQE = { newState, startGame, act, check, missionDef, nodeDef, exploreComplete, toolOptions, missionFraction, solvedCount,
    isValidSave, anonymousSummary, parseNumber, HOTSPOT_TOTAL };
  if (typeof module === 'object' && module.exports) module.exports = root.MQE;
})(typeof window !== 'undefined' ? window : globalThis);
