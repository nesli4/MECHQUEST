/* MECHQUEST web — rendering (port of mechquest/render.py) and the interface. Runs entirely in the browser. */
(function () {
  'use strict';
  const D = window.MQ, E = window.MQE, CFG = window.MQ_CONFIG || {};
  const SAVE_KEY = 'mechquest_save_v1', LANG_KEY = 'mechquest_lang';
  const $ = s => document.querySelector(s);
  const esc = x => String(x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const has = k => Object.prototype.hasOwnProperty.call(D.TEXT, k);
  function t(key, L, p) {
    const e = D.TEXT[key];
    if (!e) return key;
    let s = e[L] || e.tr || '';
    if (p) s = s.replace(/\{(\w+)\}/g, (m, k) => (p[k] === undefined ? m : String(p[k])));
    return s;
  }
  const P = text => text.split('\n\n').filter(x => x.trim()).map(x => `<p>${esc(x)}</p>`).join('');
  const art = (key, label) => (D.ART[key] || '').replace('aria-label=""', `aria-label="${esc(label)}"`);

  /* ------------------------------------------------------------------ storage (this browser only) */
  let storageOK = true;
  function store(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { storageOK = false; } }
  function load(k) { try { const r = localStorage.getItem(k); return r ? JSON.parse(r) : null; } catch (e) { storageOK = false; return null; } }

  /* ------------------------------------------------------------------ state */
  let S = E.newState(load(LANG_KEY) || 'tr');
  let confirmNew = false;
  let ui = { node: null, values: {} };

  function dispatch(action) {
    S = E.act(S, action);
    render();
  }
  function persist() {
    if (!S.started) return;
    const keep = {};
    for (const k in S) if (!k.startsWith('_') && !['events', 'new_achievements'].includes(k)) keep[k] = S[k];
    store(SAVE_KEY, keep);
  }

  /* ------------------------------------------------------------------ static chrome */
  function chrome() {
    const L = S.lang;
    document.documentElement.lang = L;
    document.title = 'MECHQUEST — ' + t('ui.subtitle', L);
    document.querySelectorAll('.lang-btn').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === L)));
    $('#lang').setAttribute('aria-label', t('ui.language', L));
  }

  /* ------------------------------------------------------------------ screens */
  function saveSummary(L) {
    const sv = load(SAVE_KEY);
    if (!E.isValidSave(sv)) return null;
    const m = D.MISSIONS[sv.mission];
    return t('ui.saved_at', L, { ch: m.chapter, mission: t(m.id + '.title', L) });
  }

  function menu() {
    const L = S.lang, info = saveSummary(L), canResume = S.started && !S.finished;
    return `<section class="screen" id="screen-menu">
      <div class="menu-hero"><div class="menu-art">${art('title', 'MECHQUEST')}</div>
        <div class="menu-copy"><p class="kicker">TETHYS · 03:12</p><h1 class="wordmark">MECH<span>QUEST</span></h1>
        <p class="subtitle">${esc(t('ui.subtitle', L))}</p><p class="tagline">${esc(t('ui.tagline', L))}</p>
        ${info ? `<p class="save-note">${esc(info)}</p>` : ''}</div></div>
      <div class="menu-actions">
        <button class="btn primary" id="btn-new" data-act="new">${esc(t('ui.new_game', L))}</button>
        <button class="btn" id="btn-continue" data-act="continue-save" ${info ? '' : 'disabled'}>${esc(t('ui.continue', L))}</button>
        ${canResume ? `<button class="btn" id="btn-resume" data-act="resume">${esc(t('ui.resume', L))}</button>` : ''}
      </div>
      ${confirmNew ? `<p class="confirm" role="alert">${esc(t('ui.confirm_new', L))}</p>` : ''}
      <p class="privacy">${esc(t('ui.privacy', L))}</p><p class="credits">${esc(t('ui.credits', L))}</p>
      ${storageOK ? '' : '<p class="confirm">localStorage unavailable — progress will not be saved.</p>'}
    </section>`;
  }

  function prologue() {
    const L = S.lang;
    return `<section class="screen" id="screen-prologue"><div class="cine">
      <div class="cine-art">${art('0:0', t('prologue.title', L))}</div>
      <div class="cine-text"><p class="kicker">${esc(t('prologue.title', L))}</p>${P(t('prologue.text', L))}
      <p class="chapter-tag">${esc(t('ui.chapter', L, { n: 1 }))} · ${esc(t('ch1.title', L))} — ${esc(t('ch1.sub', L))}</p></div></div>
      <div class="row"><button class="btn primary" id="btn-begin" data-act="begin">${esc(t('ui.begin', L))}</button></div></section>`;
  }

  function hud() {
    const L = S.lang, m = E.missionDef(S), ch = m.chapter, integ = S.integrity;
    const level = integ > 60 ? 'ok' : integ > 30 ? 'warn' : 'crit';
    const cells = Array.from({ length: D.MAX_ENERGY }, (_, i) => `<i class="${i < S.energy ? 'on' : ''}"></i>`).join('');
    const inv = S.inventory.map(it => `<li class="inv-${it}${D.CORES.includes(it) ? ' core' : ''}">${esc(t('item.' + it, L))}</li>`).join('') || `<li>${esc(t('ui.empty', L))}</li>`;
    const prog = Math.round(100 * S.mission / D.MISSIONS.length);
    return `<div class="hud">
      <div class="hud-mission"><p class="kicker">${esc(t('ui.chapter', L, { n: ch }))} · ${esc(t('ch' + ch + '.title', L))} — ${esc(t('ui.mission', L, { n: S.mission + 1 }))}/12</p>
        <h2 id="mission-title">${esc(t(m.id + '.title', L))}</h2>
        <p class="objective"><span>${esc(t('ui.objective', L))}:</span> ${esc(t(m.id + '.goal', L))}</p>
        <div class="progress" role="progressbar" aria-valuenow="${prog}" aria-valuemin="0" aria-valuemax="100" aria-label="${esc(t('ui.progress', L))}"><i style="width:${prog}%"></i></div></div>
      <div class="hud-stats">
        <div class="stat"><span class="lbl">${esc(t('ui.integrity', L))}</span><div class="bar ${level}" role="meter" aria-valuenow="${integ}" aria-valuemin="0" aria-valuemax="100" aria-label="${esc(t('ui.integrity', L))}"><i style="width:${integ}%"></i></div><span class="val">${integ}%</span></div>
        <div class="stat"><span class="lbl">${esc(t('ui.energy', L))}</span><div class="cells" role="img" aria-label="${esc(t('ui.energy', L))}: ${S.energy}/${D.MAX_ENERGY}">${cells}</div><span class="val">${S.energy}/${D.MAX_ENERGY}</span></div>
        <div class="stat inv"><span class="lbl">${esc(t('ui.inventory', L))}</span><ul class="inventory">${inv}</ul></div>
        <div class="stat"><span class="lbl">${esc(t('ui.achievements', L))}</span><span class="val">★ ${S.achievements.length}/${D.ACHIEVEMENTS.length}</span></div>
      </div></div>`;
  }

  const KIND = { numeric: 'ui.keypad', choice: 'ui.decision', tool: 'ui.toolpick', order: 'ui.sequence', match: 'ui.matching' };

  function sceneBox() {
    const L = S.lang, m = E.missionDef(S), node = E.nodeDef(S);
    const svg = art(S.mission + ':' + E.solvedCount(S), t(m.id + '.title', L));
    let box;
    if (node.type === 'story') {
      const sp = node.speaker || 'narrator';
      box = `<div class="dialogue sp-${sp}">${sp === 'narrator' ? '' : `<p class="speaker">${esc(t('sp.' + sp, L))}</p>`}${P(t(node.key, L))}</div>`;
    } else if (node.type === 'explore') {
      const found = node.require.filter(h => S.found.includes(m.id + '.' + h)).length;
      box = `<div class="dialogue explore"><p class="speaker">${esc(t('ui.look_around', L))}</p>${P(t(node.key + '.intro', L))}<p class="clues">${esc(t('ui.proceed_locked', L, { n: found, t: node.require.length }))}</p></div>`;
    } else {
      const solved = S.solved.includes(node.id);
      box = `<div class="dialogue terminal ${solved ? 'solved' : ''}"><p class="term-label">${esc(t(KIND[node.kind], L))} · ${esc(node.id.toUpperCase())}</p>${P(t(node.id + '.q', L))}</div>`;
    }
    return `<div class="scene"><div class="scene-art">${svg}</div>${box}</div>`;
  }

  function events() {
    const L = S.lang, out = [];
    (S.events || []).forEach(ev => {
      if (ev.kind === 'item') out.push(`<li class="ev item">${esc(t('ev.item', L, { item: t('item.' + ev.item, L) }))}</li>`);
      else if (ev.kind === 'energy') out.push(`<li class="ev energy">${esc(t('ev.energy', L, { n: ev.n }))}</li>`);
      else if (ev.kind === 'refill') out.push(`<li class="ev energy">${esc(t('ev.refill', L))}</li>`);
      else if (ev.kind === 'no_energy') out.push(`<li class="ev warn">${esc(t('ui.no_energy', L))}</li>`);
    });
    (S.new_achievements || []).forEach(a => out.push(`<li class="ev ach">★ ${esc(t('ev.achievement', L, { name: t('ach.' + a + '.name', L) }))}</li>`));
    return out.length ? `<ul class="events">${out.join('')}</ul>` : '';
  }

  function feedback() {
    const L = S.lang, node = E.nodeDef(S), parts = [];
    if (S.explore_msg && node.type === 'explore') parts.push(`<div class="found-msg">${P(t(S.explore_msg.key, L))}</div>`);
    const fb = S.feedback;
    if (fb && node.type === 'challenge' && fb.cid === node.id) {
      const cid = fb.cid;
      if (fb.invalid) {
        const k = { numeric: 'ui.enter_number', order: 'ui.fill_all', match: 'ui.fill_all' }[fb.kind] || 'ui.select_option';
        parts.push(`<div class="fb invalid" role="alert">${esc(t(k, L))}</div>`);
      } else if (fb.ok) {
        parts.push(`<div class="fb ok"><p class="fb-h">✓ ${esc(t('fb.ok', L))}</p>${P(t(cid + '.ok', L))}</div>`);
      } else {
        const spec = fb.specific;
        let consequence, mistake = '';
        if (fb.kind === 'choice' || fb.kind === 'tool') consequence = spec && has(spec) ? t(spec, L) : t(cid + '.wrong', L);
        else { consequence = t(cid + '.wrong', L); mistake = spec && has(spec) ? t(spec, L) : ''; }
        let extra = '';
        if (fb.direction) extra = `<p class="dir">${esc(t('fb.' + fb.direction, L))}</p>`;
        if (fb.right !== undefined) {
          extra = `<p class="dir">${esc(t('fb.partial', L, { right: fb.right, total: fb.total }))}</p>`;
          if (fb.dupes) extra += `<p class="dir">${esc(t('fb.dupes', L))}</p>`;
        }
        parts.push(`<div class="fb bad">
          <p class="fb-h">✕ ${esc(t('fb.wrong', L))} <span class="dmg">${esc(t('fb.damage', L, { n: fb.damage }))}</span></p>
          <p class="consequence">${esc(consequence)}</p>${extra}${fb.stasis ? `<p class="stasis">${esc(t('fb.stasis', L))}</p>` : ''}
          <div class="fb-sec"><p class="fb-k">${esc(t('fb.principle', L))}</p>${P(t(cid + '.principle', L))}</div>
          ${mistake ? `<div class="fb-sec mistake"><p class="fb-k">${esc(t('fb.mistake', L))}</p>${P(mistake)}</div>` : ''}
          <p class="retry">${esc(t('fb.retry', L, { n: S.attempts[cid] || 0 }))}</p></div>`);
      }
    }
    if (node.type === 'challenge' && S.hint_open && !S.solved.includes(node.id))
      parts.push(`<div class="fb hint"><p class="fb-k">${esc(t('fb.hint', L))}</p>${P(t(node.id + '.hint', L))}</div>`);
    parts.push(events());
    return parts.join('');
  }

  function controls() {
    const L = S.lang, node = E.nodeDef(S), mid = E.missionDef(S).id;
    const key = S.mission + ':' + S.node;
    if (ui.node !== key) ui = { node: key, values: {} };
    const V = ui.values;
    if (node.type === 'story') return `<button class="btn primary wide" id="btn-continue-story" data-act="continue">${esc(t('ui.continue_story', L))}</button>`;
    if (node.type === 'explore') {
      const hs = node.hotspots.map(h => {
        const done = S.found.includes(mid + '.' + h.id);
        return `<button class="hotspot ${done ? 'done' : ''} ${S.explore_msg && S.explore_msg.hotspot === h.id ? 'current' : ''}" data-hotspot="${h.id}"><span class="hs-ic" aria-hidden="true">${done ? '✓' : '◎'}</span><span>${esc(t(node.key + '.h.' + h.id, L))}</span>${done ? `<span class="sr-only">(${esc(t('ui.found', L))})</span>` : ''}</button>`;
      }).join('');
      const ok = E.exploreComplete(S, node);
      return `<fieldset class="panel"><legend>${esc(t('ui.hotspot', L))}</legend><div class="hotspots" id="hotspots">${hs}</div></fieldset>
        <button class="btn primary wide" id="btn-proceed" data-act="proceed" ${ok ? '' : 'disabled'}>${esc(t('ui.proceed', L))}</button>`;
    }
    const cid = node.id;
    if (S.solved.includes(cid)) return `<button class="btn primary wide" id="btn-continue-story" data-act="continue">${esc(t('ui.continue_story', L))}</button>`;
    let inputs = '';
    if (node.kind === 'choice' || node.kind === 'tool') {
      const opts = node.kind === 'choice' ? node.options.map(o => [t(cid + '.o.' + o, L), o]) : E.toolOptions(S).map(i => [t('item.' + i, L), i]);
      inputs = `<fieldset class="panel choice" id="choice"><legend>${esc(t(node.kind === 'tool' ? 'ui.toolpick' : 'ui.decision', L))}</legend>` +
        opts.map(([lab, val]) => `<label class="opt"><input type="radio" name="choice" value="${esc(val)}" ${V.choice === val ? 'checked' : ''}><span>${esc(lab)}</span></label>`).join('') + '</fieldset>';
    } else if (node.kind === 'numeric') {
      inputs = `<div class="panel"><label class="num-label" for="number">${esc(t('ui.your_answer', L, { unit: node.unit }))}</label>
        <input id="number" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" value="${esc(V.number || '')}" placeholder="0"></div>`;
    } else {
      const rows = node.kind === 'order'
        ? node.correct.map((_, i) => [t('ui.step', L, { n: i + 1 }), node.order_options.map(o => [t(cid + '.i.' + o, L), o])])
        : node.pairs.map(([left]) => [t(cid + '.l.' + left, L), node.options.map(o => [t(cid + '.o.' + o, L), o])]);
      inputs = `<div class="panel selects">` + rows.map(([lab, opts], i) => `<label class="sel"><span>${esc(lab)}</span>
        <select id="dd${i}" data-row="${i}"><option value="">${esc(t('ui.choose', L))}</option>${opts.map(([ol, ov]) => `<option value="${esc(ov)}" ${V['dd' + i] === ov ? 'selected' : ''}>${esc(ol)}</option>`).join('')}</select></label>`).join('') + '</div>';
    }
    const hintFree = cid in S.wrong;
    const hintBtn = S.hint_open ? '' : `<button class="btn" id="btn-hint" data-act="hint">${esc(t(hintFree ? 'ui.aria_free' : 'ui.aria_hint', L))}</button>`;
    return `${inputs}<div class="row"><button class="btn primary" id="btn-submit" data-act="submit">${esc(t('ui.submit', L))}</button>${hintBtn}</div>`;
  }

  function game() {
    const L = S.lang;
    return `<section class="screen" id="screen-game">${hud()}
      <div class="game-row"><div class="scene-col">${sceneBox()}</div>
      <div class="action-col"><div id="controls">${controls()}</div><div id="feedback" aria-live="polite">${feedback()}</div></div></div>
      <div class="row foot"><button class="btn sm" id="btn-log" data-act="toggle_log">${esc(t('ui.log', L))}</button>
      <button class="btn sm" id="btn-menu" data-act="to_menu">${esc(t('ui.menu', L))}</button></div></section>`;
  }

  function logScreen() {
    const L = S.lang;
    const rows = Object.entries(D.CHAPTERS).map(([ch, mids]) => {
      const items = mids.map(mid => {
        const i = D.MISSIONS.findIndex(m => m.id === mid);
        const st = i < S.mission || S.finished ? 'done' : i === S.mission ? 'current' : 'locked';
        return `<li class="lg-${st}"><span class="n">${String(i + 1).padStart(2, '0')}</span><span class="t">${st !== 'locked' ? esc(t(mid + '.title', L)) : '· · ·'}</span><span class="s">${esc(t('log.' + st, L))}</span></li>`;
      }).join('');
      return `<section><h3>${esc(t('ui.chapter', L, { n: ch }))} · ${esc(t('ch' + ch + '.title', L))}</h3><p class="sub">${esc(t('ch' + ch + '.sub', L))}</p><ol>${items}</ol></section>`;
    }).join('');
    const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
    const stats = t('log.stats', L, { a: sum(S.attempts), w: sum(S.wrong), s: S.stasis, f: S.found.length, ft: E.HOTSPOT_TOTAL });
    return `<section class="screen" id="screen-log"><div class="log"><h2>${esc(t('log.title', L))}</h2><div class="log-grid">${rows}</div>
      <p class="log-stats">${esc(stats)}</p><h3>${esc(t('ui.achievements', L))}</h3>${achList()}</div>
      <div class="row"><button class="btn primary" id="btn-close-log" data-act="toggle_log">${esc(t('ui.close_log', L))}</button></div></section>`;
  }

  function achList() {
    const L = S.lang;
    return `<ul class="achs">${D.ACHIEVEMENTS.map(a => `<li class="${S.achievements.includes(a) ? 'got' : ''}"><b>${esc(t('ach.' + a + '.name', L))}</b><span>${esc(t('ach.' + a + '.desc', L))}</span>${S.achievements.includes(a) ? '' : '<span class="sr-only">—</span>'}</li>`).join('')}</ul>`;
  }

  function chapterScreen() {
    const L = S.lang, done = S.chapter_done || 1, nxt = done + 1;
    return `<section class="screen" id="screen-chapter"><div class="cine">
      <div class="cine-art">${art(S.mission + ':0', t('ch' + nxt + '.title', L))}</div>
      <div class="cine-text"><p class="kicker">${esc(t('ui.chapter', L, { n: done }))} · ${esc(t('ch' + done + '.title', L))} ✓</p>${P(t('ch' + done + '.done', L))}
      <p class="chapter-tag">${esc(t('ui.chapter', L, { n: nxt }))} · ${esc(t('ch' + nxt + '.title', L))} — ${esc(t('ch' + nxt + '.sub', L))}</p></div></div>
      <div class="row"><button class="btn primary" id="btn-next-chapter" data-act="next_chapter">${esc(t('ui.next_chapter', L))}</button></div></section>`;
  }

  function ending() {
    const L = S.lang;
    const archive = D.CORES.every(c => S.inventory.includes(c));
    const dmg = Object.values(S.damage_by_chapter).reduce((a, b) => a + b, 0);
    const nCh = D.MISSIONS.reduce((a, m) => a + m.nodes.filter(n => n.type === 'challenge').length, 0);
    const first = S.solved.filter(c => S.attempts[c] === 1).length;
    const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
    const stats = [['end.s_attempts', sum(S.attempts)], ['end.s_first', `${first}/${nCh}`], ['end.s_damage', dmg + ' %'], ['end.s_stasis', S.stasis],
      ['end.s_found', `${S.found.length}/${E.HOTSPOT_TOTAL}`], ['end.s_cores', `${D.CORES.filter(c => S.inventory.includes(c)).length}/3`], ['end.s_aria', S.aria_hints.length]];
    return `<section class="screen" id="screen-ending"><div class="ending">
      <div class="cine-art">${art(archive ? 'end_archive' : 'end_escape', 'KESTREL')}</div>
      <div class="cine-text"><p class="kicker">${esc(t('end.title', L))}</p>${P(t(archive ? 'end.archive' : 'end.escape', L))}<p class="end-line">${esc(t(dmg <= 30 ? 'end.intact' : 'end.scarred', L))}</p></div>
      <div class="pad"><h3>${esc(t('end.stats', L))}</h3><div class="tiles">${stats.map(([k, v]) => `<div class="tile"><span class="v">${esc(v)}</span><span class="l">${esc(t(k, L))}</span></div>`).join('')}</div>
      <h3>${esc(t('ui.achievements', L))}</h3>${achList()}</div></div>
      <div class="row"><button class="btn primary" id="btn-again" data-act="again">${esc(t('ui.play_again', L))}</button>
      ${CFG.researchExport ? `<button class="btn" id="btn-export" data-act="export">${esc(t('end.export', L))}</button></div><p class="small">${esc(t('end.export_note', L))}</p>` : '</div>'}</section>`;
  }

  /* ------------------------------------------------------------------ render */
  function render() {
    chrome();
    const scr = S.screen;
    const html = scr === 'menu' ? menu() : scr === 'prologue' ? prologue() : scr === 'game' ? game()
      : scr === 'log' ? logScreen() : scr === 'chapter' ? chapterScreen() : ending();
    const prevScreen = $('#main').dataset.screen;
    $('#main').innerHTML = html;
    $('#main').dataset.screen = scr;
    document.body.dataset.screen = scr;
    if (prevScreen !== scr) { const sec = $('#main .screen'); if (sec) sec.classList.add('enter'); }
    persist();
    if (prevScreen !== scr) { window.scrollTo(0, 0); const h = $('#main h1, #main h2'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); } }
  }

  function collectAnswer() {
    const node = E.nodeDef(S);
    if (node.kind === 'choice' || node.kind === 'tool') { const c = document.querySelector('input[name="choice"]:checked'); return c ? c.value : null; }
    if (node.kind === 'numeric') return $('#number').value;
    const n = node.kind === 'order' ? node.correct.length : node.pairs.length;
    return Array.from({ length: n }, (_, i) => $('#dd' + i).value || null);
  }

  /* ------------------------------------------------------------------ events */
  document.addEventListener('input', e => {
    if (e.target.id === 'number') ui.values.number = e.target.value;
    if (e.target.name === 'choice') ui.values.choice = e.target.value;
  });
  document.addEventListener('change', e => {
    if (e.target.tagName === 'SELECT' && e.target.id.startsWith('dd')) ui.values[e.target.id] = e.target.value;
    if (e.target.name === 'choice') ui.values.choice = e.target.value;
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.id === 'number') { e.preventDefault(); $('#btn-submit').click(); }
  });
  document.addEventListener('click', e => {
    const lb = e.target.closest('.lang-btn');
    if (lb) { store(LANG_KEY, lb.dataset.lang); dispatch({ type: 'set_lang', lang: lb.dataset.lang }); const b = document.querySelector(`.lang-btn[data-lang="${lb.dataset.lang}"]`); if (b) b.focus(); return; }
    const hs = e.target.closest('[data-hotspot]');
    if (hs) { const id = hs.dataset.hotspot; dispatch({ type: 'investigate', hotspot: id }); const b = document.querySelector(`[data-hotspot="${id}"]`); if (b) b.focus(); return; }
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    const a = b.dataset.act;
    if (a === 'new') {
      if (E.isValidSave(load(SAVE_KEY)) && !confirmNew) { confirmNew = true; render(); return; }
      confirmNew = false; dispatch({ type: 'new_game' }); return;
    }
    confirmNew = false;
    if (a === 'continue-save') {
      const sv = load(SAVE_KEY);
      if (!E.isValidSave(sv)) { render(); return; }
      const ns = E.newState(S.lang);
      for (const k in ns) if (k in sv) ns[k] = sv[k];
      ns.lang = S.lang; ns.screen = sv.screen === 'chapter' ? 'chapter' : 'game';
      ns.events = []; ns.new_achievements = []; ns.feedback = null;
      S = ns; render(); return;
    }
    if (a === 'again') { S = E.act(E.newState(S.lang), { type: 'new_game' }); render(); return; }
    if (a === 'export') {
      const blob = new Blob([JSON.stringify(E.anonymousSummary(S), null, 2)], { type: 'application/json' });
      const l = document.createElement('a'); l.href = URL.createObjectURL(blob); l.download = 'mechquest-summary.json';
      document.body.appendChild(l); l.click(); setTimeout(() => { URL.revokeObjectURL(l.href); l.remove(); }, 300); return;
    }
    if (a === 'submit') {
      dispatch({ type: 'submit', answer: collectAnswer() });
      const f = $('#feedback .fb'); if (f) f.scrollIntoView({ block: 'nearest' });
      const nb = $('#btn-continue-story') || $('#btn-submit'); if (nb) nb.focus({ preventScroll: true });
      return;
    }
    dispatch({ type: a });
    const next = $('#btn-continue-story') || $('#btn-submit') || $('#hotspots button');
    if (next && ['continue', 'proceed', 'begin', 'next_chapter'].includes(a)) next.focus({ preventScroll: true });
  });

  render();
  window.MQApp = { get state() { return S; } };
})();
