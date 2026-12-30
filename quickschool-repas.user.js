// ==UserScript==
// @name         QuickSchool Repas — vue propre + import menu PDF
// @namespace    quickschool-repas
// @version      4.5
// @description  Réorganise la page repas de Quickschool (cartes semaine/jour, un seul repas par jour, totaux) et permet d'importer le menu mensuel Sodexo en PDF pour l'afficher proprement, avec un (i) au survol de chaque jour.
// @author       Hichiro
// @license      MIT
// @match        https://quickschool.be/repasinfo*
// @require      https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js
// @grant        none
// @run-at       document-end
// ==/UserScript==

(function () {
  'use strict';

  if (window.__qsClean) return;
  window.__qsClean = true;

  const LS_KEY = 'qs-repas-enhanced';

  /* ---------- utilitaires ---------- */
  const norm = s => (s || '').replace(/\s+/g, ' ').trim();
  const txt = el => norm(el ? el.textContent : '');
  const make = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const fmtLong = d => d.toLocaleDateString('fr-BE', { weekday: 'long', day: 'numeric', month: 'long' });
  const fmtShort = d => d.toLocaleDateString('fr-BE', { day: 'numeric', month: 'long' });
  const fmtPrice = n => (n == null ? '' : n.toFixed(2).replace('.', ',') + ' €');
  const toIso = d => d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : '';
  const MONTHS = { janvier: 1, 'février': 2, fevrier: 2, mars: 3, avril: 4, mai: 5, juin: 6,
    juillet: 7, 'août': 8, aout: 8, septembre: 9, octobre: 10, novembre: 11,
    'décembre': 12, decembre: 12 };

  /* ---------- styles ---------- */
  const CSS = `
.qsc { font: 14px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: #1f2328;
       background: #f6f8fa; border: 1px solid #d0d7de; border-radius: 10px; padding: 16px; margin: 16px 0; }
.qsc-head { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin: 0 0 12px; }
.qsc-head h2 { margin: 0; font-size: 16px; flex: 1 1 auto; }
.qsc-toggle { padding: 5px 12px; border: 1px solid #c9d1d9; border-radius: 6px; background: #fff; cursor: pointer; font: inherit; font-size: 13px; }
.qsc-toggle:hover { background: #eaeef2; }
.qsc-float { position: fixed; right: 16px; bottom: 16px; z-index: 2147483000;
       display: flex; align-items: center; gap: 10px; padding: 8px 14px;
       background: #fff; border: 1px solid #d0d7de; border-radius: 999px;
       box-shadow: 0 2px 10px rgba(0,0,0,.18);
       font: 13px/1 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: #1f2328; }
.qsc-float button { padding: 4px 10px; border: 1px solid #c9d1d9; border-radius: 6px; background: #fff; cursor: pointer; font: inherit; }
.qsc-float button:hover { background: #eaeef2; }
.qsc-switch { display: inline-flex; align-items: center; gap: 8px; font-size: 13px; color: #24292f;
              cursor: pointer; user-select: none; }
.qsc-switch input { appearance: none; -moz-appearance: none; width: 38px; height: 22px; margin: 0;
              border-radius: 11px; background: #c9d1d9; position: relative; cursor: pointer;
              transition: background .15s; flex: 0 0 auto; outline-offset: 2px; }
.qsc-switch input::after { content: ''; position: absolute; top: 2px; left: 2px; width: 18px; height: 18px;
              border-radius: 50%; background: #fff; box-shadow: 0 1px 2px rgba(0,0,0,.3);
              transition: transform .15s; }
.qsc-switch input:checked { background: #1f883d; }
.qsc-switch input:checked::after { transform: translateX(16px); }
.qsc-switch input:focus-visible { outline: 2px solid #0969da; }
.qsc-week { background: #fff; border: 1px solid #d0d7de; border-radius: 8px; padding: 12px; margin-bottom: 12px; }
.qsc-week:last-child { margin-bottom: 0; }
.qsc-week h3 { margin: 0 0 10px; font-size: 14px; font-weight: 600; display: flex; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.qsc-count { font-weight: 400; color: #57606a; }
.qsc-days { display: grid; gap: 8px; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); }
.qsc-day { border: 1px solid #e4e8ed; border-radius: 6px; padding: 8px 10px; }
.qsc-daydate { font-weight: 600; font-size: 13px; margin-bottom: 6px; text-transform: capitalize;
       display: flex; align-items: center; gap: 6px; }
.qsc-meals { list-style: none; margin: 0; padding: 0; }
.qsc-meal { display: flex; align-items: center; gap: 8px; padding: 3px 0; }
.qsc-meal + .qsc-meal { border-top: 1px dashed #e4e8ed; }
.qsc-meal.is-booked .qsc-name { font-weight: 600; }
.qsc-name { flex: 1 1 auto; }
.qsc-price { color: #57606a; font-variant-numeric: tabular-nums; }
.qsc-state { font-size: 11px; padding: 1px 6px; border-radius: 10px; background: #eaeef2; color: #57606a; white-space: nowrap; }
.qsc-meal.is-booked .qsc-state { background: #dafbe1; color: #1a7f37; }
.qsc-meal.is-locked .qsc-state { background: #ececec; }
.qsc-meal input[type=checkbox] { appearance: none; -moz-appearance: none; width: 15px; height: 15px; margin: 0; padding: 0;
              border: 1px solid #8c959f; border-radius: 50%; background: #fff; flex: 0 0 auto;
              cursor: pointer; position: relative; }
.qsc-meal input[type=checkbox]:checked { border-color: #1f883d; background: #1f883d; }
.qsc-meal input[type=checkbox]:checked::after { content: ''; position: absolute; inset: 3px; border-radius: 50%; background: #fff; }
.qsc-meal input[type=checkbox]:focus-visible { outline: 2px solid #0969da; outline-offset: 1px; }
.qsc-meal input[type=checkbox]:disabled { opacity: .45; cursor: not-allowed; }
.qsc-note { margin: 10px 0 0; color: #57606a; font-size: 12px; }
.qsc-menu-day { border: 1px solid #e4e8ed; border-radius: 6px; padding: 8px 10px; }
.qsc-menu-day h4 { margin: 0 0 6px; font-size: 13px; text-transform: capitalize; }
.qsc-menu-part { font-size: 12px; margin: 2px 0; }
.qsc-menu-part b { font-weight: 600; color: #57606a; }
.qsc-menu-al { font-size: 11px; color: #8a4b00; margin-top: 4px; }
.qsc-menu-day.is-empty { opacity: .55; font-style: italic; }
.qsc-info { display: inline-flex; align-items: center; justify-content: center; width: 15px; height: 15px;
       border-radius: 50%; border: 1px solid #8c959f; color: #57606a; font-size: 10px; font-weight: 700;
       cursor: help; position: relative; flex: 0 0 auto; line-height: 1; }
.qsc-info:hover, .qsc-info:focus { border-color: #0969da; color: #0969da; }
.qsc-info .qsc-tip { display: none; position: absolute; left: 50%; transform: translateX(-50%); bottom: calc(100% + 6px);
       z-index: 50; background: #24292f; color: #fff; padding: 6px 8px; border-radius: 6px;
       font-size: 11px; font-weight: 400; line-height: 1.4; width: max-content; max-width: 280px;
       white-space: pre-line; text-align: left; box-shadow: 0 2px 8px rgba(0,0,0,.3); }
.qsc-info:hover .qsc-tip, .qsc-info:focus .qsc-tip { display: block; }
`;

  const style = make('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  /* =========================================================
     PARTIE 1 — vue améliorée de la page QuickSchool
     ========================================================= */

  const inputs = [...document.querySelectorAll('input.validday')];
  let section = null;          // section vue améliorée (null si aucun repas)
  let originals = [], extras = [];
  let clean = true;
  let swInput = null;
  const dayCards = [];         // { el, date } pour attacher le (i) après import
  const menuByDate = {};       // date -> { soup, main, dessert, allergènes }

  if (inputs.length) {
    const weekLabels = [...document.querySelectorAll('label.blue')]
      .filter(l => /semaine du/i.test(l.textContent));
    if (!weekLabels.length) {
      [...document.querySelectorAll('label')].forEach(l => {
        if (/semaine du/i.test(l.textContent) && !weekLabels.includes(l)) weekLabels.push(l);
      });
    }

    const weekOf = el => {
      let found = null;
      for (const l of weekLabels) {
        if (l.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) found = l;
      }
      return found;
    };

    const meals = inputs.map(inp => {
      const td = inp.closest('td') || inp.parentElement;
      // Le site alterne deux marquages : <font class="pl-4"> (repas clôturé) et
      // <label class="pl-4" for="jrID"> / <label class="pl-10" id="lbID"> (repas encore réservable).
      const dateEl = td.querySelector('font.pl-4') || td.querySelector('label.pl-4')
        || td.querySelector('[id^="jr"]') || td.querySelector('font');
      const mealEl = td.querySelector('font.pl-10') || td.querySelector('label.pl-10')
        || td.querySelector('[id^="lb"]');
      const dm = txt(dateEl).match(/(\d{2})\/(\d{2})\/(\d{4})/);
      const date = dm ? new Date(+dm[3], +dm[2] - 1, +dm[1]) : null;
      const raw = txt(mealEl);
      const mm = raw.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
      return {
        inp, td, date,
        name: mm ? mm[1].trim() : raw,
        price: mm ? parseFloat(mm[2].replace(',', '.').replace(/[^\d.]/g, '')) : null,
        booked: inp.checked,
        locked: inp.disabled,
        week: weekOf(inp),
      };
    }).filter(m => m.name);

    const groups = new Map();
    for (const m of meals) {
      const wk = m.week || null;
      if (!groups.has(wk)) groups.set(wk, new Map());
      const byDate = groups.get(wk);
      const key = m.date ? m.date.getTime() : 'x';
      if (!byDate.has(key)) byDate.set(key, { date: m.date, items: [] });
      byDate.get(key).items.push(m);
    }

    const dayGroups = [];
    for (const [, byDate] of groups) {
      for (const [, entry] of byDate) {
        if (entry.items.length < 2) continue;
        const g = { items: entry.items, wv: null };
        entry.items.forEach(it => { it.group = g; });
        dayGroups.push(g);
      }
    }

    const weekTitle = labelEl => {
      const t = txt(labelEl);
      const m = t.match(/du\s+(\d{2})\/(\d{2})\/(\d{4})\s+au\s+(\d{2})\/(\d{2})\/(\d{4})/i);
      if (!m) return t || 'Semaine';
      const a = new Date(+m[3], +m[2] - 1, +m[1]);
      const b = new Date(+m[6], +m[5] - 1, +m[4]);
      return `Semaine du ${fmtShort(a)} au ${fmtShort(b)} ${b.getFullYear()}`;
    };

    section = make('section', 'qsc');
    const head = make('div', 'qsc-head');
    const h3 = txt(document.querySelector('h3')).replace(/^gestion des repas de\s*/i, '');
    head.appendChild(make('h2', null, 'Repas — ' + (h3 || 'QuickSchool')));
    section.appendChild(head);

    const weekViews = [];

    for (const [wk, byDate] of groups) {
      const wv = { el: make('div', 'qsc-week'), items: [] };
      wv.el.appendChild(make('h3', null, wk ? weekTitle(wk) : 'Semaine'));
      const counter = make('span', 'qsc-count');
      wv.el.firstChild.appendChild(counter);
      wv.counter = counter;

      const days = make('div', 'qsc-days');
      const dates = [...byDate.values()].sort((a, b) => (a.date || 0) - (b.date || 0));

      for (const { date, items } of dates) {
        const day = make('div', 'qsc-day');
        const dayHead = make('div', 'qsc-daydate', date ? fmtLong(date) : 'Date inconnue');
        day.appendChild(dayHead);
        dayCards.push({ el: dayHead, date: date ? toIso(date) : '' });
        const list = make('ul', 'qsc-meals');

        for (const it of items) {
          wv.items.push(it);
          it.wv = wv;
          const li = make('li', 'qsc-meal');
          const cb = document.createElement('input');
          cb.type = 'checkbox';
          cb.checked = it.booked;
          cb.disabled = it.locked;
          cb.title = it.locked ? 'Réservation clôturée' : 'Choisir ce repas (un seul par jour)';

          const state = make('span', 'qsc-state');
          const paint = () => {
            li.classList.toggle('is-booked', it.booked);
            li.classList.toggle('is-locked', it.locked);
            state.textContent = it.booked ? 'réservé' : (it.locked ? 'fermé' : 'à réserver');
            cb.checked = it.booked;
          };
          it.paint = paint;

          cb.addEventListener('change', () => {
            it.booked = cb.checked;
            it.inp.checked = cb.checked;
            it.inp.dispatchEvent(new Event('change', { bubbles: true }));
            paint();
            if (it.booked) enforceExclusive(it);
            refresh(wv);
          });

          li.append(cb, make('span', 'qsc-name', it.name), make('span', 'qsc-price', fmtPrice(it.price)), state);
          paint();
          list.appendChild(li);
        }

        day.appendChild(list);
        days.appendChild(day);
      }

      wv.el.appendChild(days);
      section.appendChild(wv.el);
      weekViews.push(wv);
    }

    dayGroups.forEach(g => { g.wv = g.items[0].wv; });

    function enforceExclusive(it) {
      const g = it.group;
      if (!g || !it.booked) return;
      for (const o of g.items) {
        if (o !== it && o.booked) { o.booked = false; o.inp.checked = false; o.paint(); }
      }
      refresh(g.wv);
    }

    function refresh(wv) {
      if (!wv) return;
      const sel = wv.items.filter(i => i.booked);
      const total = sel.reduce((s, i) => s + (i.price || 0), 0);
      wv.counter.textContent = `${sel.length} repas${sel.length > 1 ? 's' : ''} · ${fmtPrice(total)}`;
    }
    weekViews.forEach(refresh);

    document.addEventListener('change', ev => {
      const t = ev.target;
      if (!t || !t.classList || !t.classList.contains('validday')) return;
      const it = meals.find(m => m.inp === t);
      if (!it) return;
      it.booked = t.checked;
      it.paint();
      if (it.booked) enforceExclusive(it);
      refresh(it.wv);
    });

    const validall = document.getElementById('validall');
    if (validall) {
      validall.addEventListener('change', () => {
        meals.forEach(it => { it.booked = it.inp.checked; it.paint(); });
        for (const g of dayGroups) {
          const booked = g.items.filter(i => i.booked);
          for (let k = 1; k < booked.length; k++) {
            booked[k].booked = false;
            booked[k].inp.checked = false;
            booked[k].paint();
          }
        }
        weekViews.forEach(refresh);
      });
    }

    section.appendChild(make('p', 'qsc-note',
      'Un seul repas par jour : cocher tartines puis potage remplace le premier choix. Cases actives uniquement pour les repas encore modifiables.'));

    originals = [...new Set(meals.map(m => m.inp.closest('table')).filter(Boolean))];
    extras = [...weekLabels, ...document.querySelectorAll('img[src*="activite"]')];

    const firstTable = originals[0];
    if (firstTable && firstTable.parentNode) firstTable.parentNode.insertBefore(section, firstTable);
    else document.body.appendChild(section);

    try {
      if (localStorage.getItem(LS_KEY) === '0') clean = false;
    } catch (e) { /* localStorage indisponible : on garde le défaut */ }
  }

  const apply = () => {
    originals.forEach(t => { t.style.display = clean ? 'none' : ''; });
    extras.forEach(e => { e.style.display = clean ? 'none' : ''; });
    if (section) section.style.display = clean ? '' : 'none';
    if (swInput) swInput.checked = clean;
  };

  /* =========================================================
     PARTIE 2 — import du menu Sodexo (PDF) et affichage
     ========================================================= */

  /* ===== PARSER:BEGIN =====
     Fonctions pures (aucun accès au DOM) : testées par tests/parser.test.mjs */
  const STOP_MARKERS = ['Recette belge', 'Recette ', 'Plat contenant', 'Repas végétarien',
    'Produit issu', 'Nos préparations', 'CONSERVATION', 'DE SAISON', 'Légumes produits',
    'Fruits produits', 'Fruits européens', 'Fournisseurs locaux', 'Produits de saison',
    'Agriculture responsable', 'Calendrier des fruits', 'Saviez-vous', 'Les viandes',
    'La volaille', 'Les pommes de terre', 'Le lait provient'];

  const WEEKDAYS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi'];
  const ALLERGEN_RE = /(céleri|celeri|gluten|blé|blé|seigle|orge|avoine|épeautre|lait|oeuf|œuf|poissons?|crustacés|mollusques|soja|moutarde|sulfites|sésame|amandes?|arachides?|lupin|noisettes?|noix|pistaches?|macadamia|pécan|cajou|coque|anhydride)/i;

  const stripPunct = t => t.replace(/^[,;()\s]+|[,;()\s]+$/g, '');

  const sanitize = s => {
    let out = s;
    for (const m of STOP_MARKERS) {
      const i = out.indexOf(m);
      if (i >= 0) out = out.slice(0, i);
    }
    out = out.trim().replace(/^[,;\s]+|[,;\s]+$/g, '');
    return (out === '0' || out === '') ? '' : out;
  };

  /** une ligne est-elle une ligne d'allergènes ? (au moins la moitié de tokens connus) */
  function isAllergenLine(line) {
    const toks = line.text.split(/\s+/).filter(Boolean);
    if (!toks.length || line.text === '0') return false;
    let hit = 0, known = 0;
    for (const raw of toks) {
      const t = stripPunct(raw);
      if (!t) continue;
      known++;
      if (ALLERGEN_RE.test(t)) hit++;
    }
    if (!known) return false;
    const hasComma = /,/.test(line.text);
    return (hit / known >= 0.5) || (hasComma && hit / known >= 0.3);
  }

  /** regroupe les mots en lignes (y0 à ±3 pt) puis texte par ligne */
  function groupLines(words) {
    const sorted = words.slice().sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0);
    const lines = [];
    for (const w of sorted) {
      const last = lines[lines.length - 1];
      if (last && Math.abs(w.y0 - last.y) <= 3) {
        last.words.push(w);
        last.y = (last.y * (last.words.length - 1) + w.y0) / last.words.length;
      } else {
        lines.push({ y: w.y0, words: [w] });
      }
    }
    for (const l of lines) {
      l.words.sort((a, b) => a.x0 - b.x0);
      l.text = norm(l.words.map(w => w.t).join(' '));
    }
    return lines;
  }

  function findHeaders(W) {
    const heads = [];
    for (const w of W) {
      if (!WEEKDAYS.includes(w.t.toLowerCase())) continue;
      const same = W.filter(u => Math.abs(u.y0 - w.y0) < 1.5 && u.x0 >= w.x0 - 1)
        .sort((a, b) => a.x0 - b.x0);
      const parts = [];
      let last = null;
      for (const u of same) {
        if (last != null && u.x0 - last > 12) break;
        parts.push(u);
        last = u.x1;
      }
      const m = (' ' + parts.map(p => p.t).join(' '))
        .match(/([A-Za-zÀ-ÿ]+)\s+(\d{1,2})\s+([A-Za-zÀ-ÿ]+)\s+(\d{4})/);
      if (m && MONTHS[m[3].toLowerCase()] != null) {
        heads.push({
          x0: w.x0, x1: last, y: w.y0,
          date: `${m[4]}-${String(MONTHS[m[3].toLowerCase()]).padStart(2, '0')}-${String(Number(m[2])).padStart(2, '0')}`
        });
      }
    }
    heads.sort((a, b) => Math.round(a.y) - Math.round(b.y) || a.x0 - b.x0);
    return heads;
  }

  function splitWeeks(heads) {
    const weeks = []; let cur = [];
    for (const h of heads) {
      if (cur.length && Math.abs(h.y - cur[cur.length - 1].y) > 2) { weeks.push(cur); cur = []; }
      cur.push(h);
    }
    if (cur.length) weeks.push(cur);
    return weeks;
  }

  function parseMenu(words) {
    const W = words.filter(w => w.t != null);
    const heads = findHeaders(W);
    if (!heads.length) return [];
    const weeks = splitWeeks(heads);

    // pas vertical entre semaines : médiane des écarts entre lignes d'en-tête
    const ys = [...new Set(weeks.map(w => Math.round(w[0].y)))].sort((a, b) => a - b);
    const gaps = [];
    for (let i = 1; i < ys.length; i++) gaps.push(ys[i] - ys[i - 1]);
    gaps.sort((a, b) => a - b);
    const pitch = gaps.length ? gaps[Math.floor(gaps.length / 2)] : 80;

    const doc = [];
    for (const wk of weeks) {
      const centers = wk.map(h => (h.x0 + h.x1) / 2);
      const colPitch = centers.length > 1
        ? (centers[centers.length - 1] - centers[0]) / (centers.length - 1)
        : 110;
      const bounds = [wk[0].x0 - 30]
        .concat(centers.slice(1).map((c, i) => (centers[i] + c) / 2))
        .concat([centers[centers.length - 1] + colPitch * 0.55]);
      const y0 = wk[0].y;
      const nextYs = weeks.filter(w2 => w2[0].y > y0 + 2).map(w2 => w2[0].y);
      const yend = nextYs.length ? Math.min(...nextYs) - 1.5 : y0 + pitch * 1.05;

      wk.forEach((h, ci) => {
        const lo = bounds[ci], hi = bounds[ci + 1];
        const cellWords = W.filter(w => w.x0 >= lo && w.x0 < hi && w.y0 > y0 + 2 && w.y0 < yend);
        const lines = groupLines(cellWords).filter(l => l.text);

        // segments : contenu (potage/plat/dessert) vs allergènes
        const segs = [];
        for (const l of lines) {
          const kind = isAllergenLine(l) ? 'al' : (l.text === '0' ? 'zero' : 'content');
          const prev = segs[segs.length - 1];
          if (prev && prev.kind === kind) prev.text = norm(prev.text + ' ' + l.text);
          else segs.push({ kind, text: l.text });
        }
        const content = segs.filter(s => s.kind === 'content');
        const pick = i => content[i] ? sanitize(content[i].text) : '';
        const alAfter = i => {
          if (!content[i]) return '';
          const nxt = segs[segs.indexOf(content[i]) + 1];
          return nxt && nxt.kind === 'al' ? sanitize(nxt.text) : '';
        };
        doc.push({
          date: h.date,
          soup: pick(0), soup_allergens: alAfter(0),
          main: pick(1), main_allergens: alAfter(1),
          dessert: pick(2), dessert_allergens: alAfter(2),
        });
      });
    }
    doc.sort((a, b) => a.date.localeCompare(b.date));
    return doc;
  }
  /* ===== PARSER:END ===== */

  /* ---------- (i) au survol : potage + plat du jour ---------- */
  function attachMenuInfo() {
    for (const { el, date } of dayCards) {
      const old = el.querySelector('.qsc-info');
      if (old) old.remove();
      const m = date && menuByDate[date];
      if (!m || (!m.soup && !m.main)) continue;

      const info = document.createElement('span');
      info.className = 'qsc-info';
      info.tabIndex = 0;
      info.setAttribute('role', 'note');
      info.setAttribute('aria-label', 'Menu du jour');
      info.textContent = 'i';

      const tip = make('span', 'qsc-tip');
      tip.textContent = (m.soup ? 'Potage : ' + m.soup : '')
        + (m.soup && m.main ? '\n' : '')
        + (m.main ? 'Plat : ' + m.main : '');
      info.appendChild(tip);
      el.appendChild(info);
    }
  }

  function feedMenuByDate(rows) {
    for (const k of Object.keys(menuByDate)) delete menuByDate[k];
    for (const r of rows) menuByDate[r.date] = r;
    attachMenuInfo();
  }

  /* ---------- rendu du menu importé ---------- */
  function isoMonday(dateStr) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const x = new Date(y, m - 1, d);
    const day = (x.getDay() + 6) % 7;       // lundi = 0 … dimanche = 6
    x.setDate(x.getDate() - day);
    return x;
  }

  function renderMenu(rows, sourceName) {
    const old = document.getElementById('qsc-menu-view');
    if (old) old.remove();

    const sec = make('section', 'qsc');
    sec.id = 'qsc-menu-view';

    const head = make('div', 'qsc-head');
    head.appendChild(make('h2', null, 'Menu — ' + (sourceName || 'PDF')));
    const dl = make('button', 'qsc-toggle', 'JSON');
    dl.addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(rows, null, 1)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = (sourceName || 'menu').replace(/\.pdf$/i, '') + '.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    });
    const close = make('button', 'qsc-toggle', 'Fermer');
    close.addEventListener('click', () => sec.remove());
    head.append(dl, close);
    sec.appendChild(head);

    // regroupement par semaine (lundi de la semaine comme clé)
    const groups = new Map();
    for (const r of rows) {
      const key = isoMonday(r.date).getTime();
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(r);
    }

    for (const [, days] of [...groups.entries()].sort((a, b) => a[0] - b[0])) {
      const wk = make('div', 'qsc-week');
      const first = new Date(days[0].date + 'T00:00:00');
      const last = new Date(days[days.length - 1].date + 'T00:00:00');
      wk.appendChild(make('h3', null, `Semaine du ${fmtShort(first)} au ${fmtShort(last)} ${last.getFullYear()}`));

      const grid = make('div', 'qsc-days');
      for (const r of days) {
        const d = new Date(r.date + 'T00:00:00');
        const day = make('div', 'qsc-menu-day');
        day.appendChild(make('h4', null, fmtLong(d)));

        if (!r.soup && !r.main && !r.dessert) {
          day.classList.add('is-empty');
          day.appendChild(make('div', 'qsc-menu-part', 'Pas de repas (férié / vacances)'));
        } else {
          const part = (label, val, al) => {
            if (!val) return;
            const p = make('div', 'qsc-menu-part');
            p.appendChild(make('b', null, label + ' : '));
            p.appendChild(document.createTextNode(val));
            day.appendChild(p);
            if (al) day.appendChild(make('div', 'qsc-menu-al', '⚠ ' + al));
          };
          part('Potage', r.soup, r.soup_allergens);
          part('Plat', r.main, r.main_allergens);
          part('Dessert', r.dessert, r.dessert_allergens);
        }

        grid.appendChild(day);
      }

      wk.appendChild(grid);
      sec.appendChild(wk);
    }

    sec.appendChild(make('p', 'qsc-note',
      'Menu importé localement depuis le PDF — rien n’est envoyé sur le réseau.'));

    if (section && section.parentNode) {
      section.parentNode.insertBefore(sec, section.nextSibling);
    } else {
      document.body.appendChild(sec);
    }
  }

  /* ---------- barre flottante : switch + import ---------- */
  const float = make('div', 'qsc-float');

  if (section) {
    const sw = make('label', 'qsc-switch');
    swInput = document.createElement('input');
    swInput.type = 'checkbox';
    swInput.setAttribute('role', 'switch');
    swInput.setAttribute('aria-label', 'Vue améliorée');
    sw.appendChild(swInput);
    sw.appendChild(make('span', null, 'Vue améliorée'));
    swInput.addEventListener('change', () => {
      clean = swInput.checked;
      try { localStorage.setItem(LS_KEY, clean ? '1' : '0'); } catch (e) {}
      apply();
    });
    float.appendChild(sw);
  }

  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = 'application/pdf,.pdf';
  fileInput.style.display = 'none';
  float.appendChild(fileInput);

  const importBtn = make('button', null, 'Importer menu PDF');
  importBtn.addEventListener('click', () => fileInput.click());
  float.appendChild(importBtn);

  fileInput.addEventListener('change', async () => {
    const f = fileInput.files && fileInput.files[0];
    if (!f) return;
    importBtn.textContent = 'Analyse…';
    importBtn.disabled = true;
    try {
      const buf = await f.arrayBuffer();
      const words = await wordsFromPdf(buf);
      const rows = parseMenu(words);
      if (!rows.length) {
        alert('Aucun jour trouvé dans ce PDF — vérifie que c’est bien le menu mensuel Sodexo.');
      } else {
        feedMenuByDate(rows);
        renderMenu(rows, f.name);
      }
    } catch (e) {
      console.error('[QuickSchool Repas] échec lecture PDF', e);
      alert('Lecture du PDF impossible : ' + (e && e.message ? e.message : e));
    } finally {
      importBtn.textContent = 'Importer menu PDF';
      importBtn.disabled = false;
      fileInput.value = '';
    }
  });

  document.body.appendChild(float);
  apply();
})();
