/* Beyond Similarity — companion site
   Page behaviour: pipeline figure, taxonomy grid, study explorer, tabs, dialogs. */

(function () {
  'use strict';

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  const byId = new Map(STUDIES.map((s) => [s.id, s]));
  const OBJ_CLASS = { Robustness: 'rob', Safety: 'saf', Explainability: 'exp', Fairness: 'fai' };
  const BASIS_COLOR = {
    'Interv.': 'var(--b-interv)', 'Graph': 'var(--b-graph)', 'Pert.': 'var(--b-pert)',
    'Inv.': 'var(--b-inv)', 'Other': 'var(--b-other)'
  };

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([k, v]) => {
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = v;
      else if (k === 'html') node.innerHTML = v;
      else node.setAttribute(k, v);
    });
    (children || []).forEach((c) => node.append(c));
    return node;
  }

  /* ---------------------------------------------------------------- links */
  function setLink(id, url) {
    const a = document.getElementById(id);
    if (a && url) { a.href = url; a.hidden = false; }
    return Boolean(a && url);
  }
  setLink('repoLink', SITE.repoUrl);
  if (SITE.status) document.getElementById('status').textContent = SITE.status;
  if (setLink('supplementLink', SITE.supplementUrl)) document.getElementById('supplementNote').hidden = false;
  setLink('preprintLink', SITE.preprintUrl);
  if (setLink('paperLink', SITE.paperUrl)) {
    const cta = document.getElementById('taxonomyCta');
    cta.classList.replace('btn-primary', 'btn-ghost');
  }

  /* ---------------------------------------------------------------- theme */
  $('#themeToggle').addEventListener('click', () => {
    const root = document.documentElement;
    const dark = root.getAttribute('data-theme') === 'dark';
    if (dark) root.removeAttribute('data-theme'); else root.setAttribute('data-theme', 'dark');
    try { localStorage.setItem('theme', dark ? 'light' : 'dark'); } catch (e) { /* storage unavailable */ }
  });

  /* ------------------------------------------------------ section tracking */
  const navLinks = $$('.nav a');
  const sections = navLinks.map((a) => document.getElementById(a.getAttribute('href').slice(1)));
  const toTop = $('#toTop');

  function onScroll() {
    const y = window.scrollY + 120;
    let current = -1;
    sections.forEach((s, i) => { if (s && s.offsetTop <= y) current = i; });
    navLinks.forEach((a, i) => {
      const on = i === current;
      if (on && !a.classList.contains('is-current')) {
        const nav = a.closest('.nav');
        nav.scrollTo({ left: a.offsetLeft - nav.clientWidth / 2 + a.clientWidth / 2, behavior: 'smooth' });
      }
      a.classList.toggle('is-current', on);
    });
    toTop.classList.toggle('show', window.scrollY > 900);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  toTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  onScroll();

  /* -------------------------------------------------------- study dialog */
  const studyDialog = $('#studyDialog');

  function pill(text, cls) {
    return el('span', { class: 'pill', style: `--c:var(--${cls});--soft:var(--${cls}-soft)`, text });
  }

  function formatAuthors(authors) {
    const names = authors.split(' and ').map((n) => {
      const parts = n.split(',').map((p) => p.trim());
      return parts.length > 1 ? `${parts[1]} ${parts[0]}` : parts[0];
    });
    if (names.length > 6) return names.slice(0, 6).join(', ') + ', et al.';
    return names.join(', ');
  }

  function openStudy(id) {
    const s = byId.get(id);
    if (!s) return;
    $('#sdName').textContent = s.name;

    const ref = $('#sdRef');
    ref.textContent = '';
    if (s.authors) ref.append(formatAuthors(s.authors).replace(/\.$/, '') + '. ');
    if (s.title) ref.append(el('i', { text: s.title + '.' }), ' ');
    ref.append([s.venue, s.year].filter(Boolean).join(', ') + '.');
    ref.append(el('span', { class: 'cited', text: ' Version cited in the survey.' }));

    const pub = $('#sdPub');
    pub.hidden = !s.published;
    pub.textContent = '';
    if (s.published) {
      pub.append(s.publishedLabel || 'Published version: ');
      pub.append(s.publishedUrl ? el('a', { href: s.publishedUrl, target: '_blank', rel: 'noopener', text: s.published }) : s.published);
      pub.append('.');
    }

    const meta = $('#sdMeta');
    meta.textContent = '';
    s.objectives.forEach((o) => meta.append(pill(o, OBJ_CLASS[o])));
    meta.append(el('span', { class: 'pill basis', style: `--c:${BASIS_COLOR[s.basis]}`, text: BASIS[s.basis].name }));

    const rows = [
      ['Intervention', s.levels.join(' + ')],
      ['Method family', s.family],
      ['Domain', s.domain],
      ['Metric', s.metric],
      ['Reported result', s.gain]
    ];
    // Table 12 sometimes gives the result in more detail than Tables 7 and 8
    if (s.result && s.result !== s.gain) rows.push(['Result in Table 12', s.result]);
    rows.push(['Evidence maturity', s.evidenceCoded
      ? `${s.evidence} (published version). Coded ${s.evidenceCoded} in Tables 7 and 8 from the cited preprint.`
      : s.evidence]);
    const dl = $('#sdFields');
    dl.textContent = '';
    rows.forEach(([k, v]) => dl.append(el('dt', { text: k }), el('dd', { html: v })));

    $('#sdCtx').hidden = s.basis !== 'Other';
    const link = $('#sdLink');
    link.hidden = !s.url;
    if (s.url) link.href = s.url;
    studyDialog.showModal();
  }

  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-study]');
    if (trigger) { openStudy(trigger.dataset.study); return; }
    const close = e.target.closest('[data-close]');
    if (close) close.closest('dialog').close();
  });
  $$('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));

  /* ------------------------------------------------- hero pipeline figure */
  const hint = $('#pipeHint');
  const swarms = $$('#pipeTrack .swarm');

  function highlight(id) {
    $$('.swarm').forEach((sw) => sw.classList.toggle('is-dim', Boolean(id)));
    $$('#pipeTrack [data-study], #tgrid [data-study]').forEach((b) => b.classList.toggle('is-hot', b.dataset.study === id));
    if (!id) { hint.textContent = ''; return; }
    const s = byId.get(id);
    hint.textContent = `${s.name}: ${s.family}`;
  }

  (function buildPipeline() {
    let i = 0;
    $$('#pipeTrack .stage').forEach((stage) => {
      const level = Number(stage.dataset.level);
      const swarm = $('.swarm', stage);
      let all = 0, core = 0;
      OBJECTIVES.forEach((obj) => {
        GRID[obj][level].forEach(([id, ctx]) => {
          const s = byId.get(id);
          const b = el('button', {
            type: 'button', 'data-study': id, class: ctx ? 'ctx' : '',
            style: `--c:var(--${OBJ_CLASS[obj]});--i:${i++}`,
            'aria-label': `${s.name}, ${obj.toLowerCase()}, ${LEVELS[level].toLowerCase()} level`
          });
          b.addEventListener('mouseenter', () => highlight(id));
          b.addEventListener('focus', () => highlight(id));
          swarm.append(b);
          all += 1; if (!ctx) core += 1;
        });
      });
      $('.stage-name small', stage).textContent = core === all ? `${all}` : `${core} (${all})`;
    });
    $('#pipeTrack').addEventListener('mouseleave', () => highlight(null));
    $('#pipeTrack').addEventListener('focusout', (e) => { if (!e.currentTarget.contains(e.relatedTarget)) highlight(null); });
  })();

  /* -------------------------------------------------------- taxonomy grid */
  const tgrid = $('#tgrid');
  const gridState = { view: 'studies', context: true };

  function cellCounts(cell) {
    return { all: cell.length, core: cell.filter(([, ctx]) => !ctx).length };
  }
  function label(n) { return n.core === n.all ? `${n.all}` : `${n.core} (${n.all})`; }

  function renderGrid() {
    tgrid.textContent = '';
    tgrid.classList.toggle('counts', gridState.view === 'counts');
    tgrid.append(el('div', { class: 'corner', text: 'Core studies (all 51 in parentheses)' }));

    LEVELS.forEach((lvl, j) => {
      const n = OBJECTIVES.reduce((acc, o) => {
        const c = cellCounts(GRID[o][j]); return { all: acc.all + c.all, core: acc.core + c.core };
      }, { all: 0, core: 0 });
      const name = lvl === 'Evaluation' ? lvl : `${lvl} level`;
      tgrid.append(el('div', { class: 'colhead', html: `${name}<small>${label(n)}</small>` }));
    });

    const max = Math.max(...OBJECTIVES.flatMap((o) => GRID[o].map((c) => cellCounts(c).core)));

    OBJECTIVES.forEach((obj) => {
      const cls = OBJ_CLASS[obj];
      const tone = `--c:var(--${cls});--soft:var(--${cls}-soft)`;
      const n = GRID[obj].reduce((acc, cell) => {
        const c = cellCounts(cell); return { all: acc.all + c.all, core: acc.core + c.core };
      }, { all: 0, core: 0 });
      tgrid.append(el('div', { class: 'rowhead', style: tone, html: `${obj}<small>${label(n)}</small>` }));

      GRID[obj].forEach((cell) => {
        const c = cellCounts(cell);
        if (gridState.view === 'counts') {
          const heat = c.core / max;
          const node = el('div', { class: 'cell' + (heat > 0.55 ? ' hot' : ''), style: `--heat:${(heat * 0.92).toFixed(3)}` });
          node.append(el('span', { class: 'num', text: String(c.core) }));
          if (c.all !== c.core) node.append(el('span', { class: 'all', text: `(${c.all})` }));
          tgrid.append(node);
          return;
        }
        const shown = cell.filter(([, ctx]) => gridState.context || !ctx);
        const node = el('div', { class: 'cell' + (shown.length ? '' : ' empty'), style: tone });
        if (!shown.length) node.textContent = '—';
        shown.forEach(([id, ctx]) => {
          const b = el('button', { type: 'button', class: 'chip' + (ctx ? ' ctx' : ''), 'data-study': id, text: byId.get(id).name });
          if (ctx) b.append(el('span', { class: 'mark', text: '*' }));
          b.addEventListener('mouseenter', () => highlight(id));
          b.addEventListener('mouseleave', () => highlight(null));
          node.append(b);
        });
        tgrid.append(node);
      });
    });

    $$('#gridNote [data-view]').forEach((n) => { n.hidden = n.dataset.view !== gridState.view; });
    $('#viewStudies').setAttribute('aria-pressed', String(gridState.view === 'studies'));
    $('#viewCounts').setAttribute('aria-pressed', String(gridState.view === 'counts'));
    $('#ctxToggle').closest('.switch').style.visibility = gridState.view === 'studies' ? '' : 'hidden';
  }
  $('#viewStudies').addEventListener('click', () => { gridState.view = 'studies'; renderGrid(); });
  $('#viewCounts').addEventListener('click', () => { gridState.view = 'counts'; renderGrid(); });
  $('#ctxToggle').addEventListener('change', (e) => { gridState.context = e.target.checked; renderGrid(); });
  renderGrid();

  /* -------------------------------------------------------- study explorer */
  const filters = { q: '', levels: new Set(), objectives: new Set(), basis: new Set(), evidence: new Set() };
  const sort = { key: null, dir: 1 };
  const options = {
    levels: LEVELS.map((v) => [v, v]),
    objectives: OBJECTIVES.map((v) => [v, v]),
    basis: Object.keys(BASIS).map((k) => [k, BASIS[k].name]),
    evidence: ['A', 'B', 'C'].map((v) => [v, v])
  };

  $$('.fopts').forEach((box) => {
    const key = box.dataset.filter;
    options[key].forEach(([value, text]) => {
      const b = el('button', { type: 'button', 'aria-pressed': 'false', 'data-value': value, text });
      b.addEventListener('click', () => {
        if (filters[key].has(value)) filters[key].delete(value); else filters[key].add(value);
        renderStudies();
      });
      box.append(b);
    });
  });

  function matches(s) {
    if (filters.levels.size && !s.levels.some((v) => filters.levels.has(v))) return false;
    if (filters.objectives.size && !s.objectives.some((v) => filters.objectives.has(v))) return false;
    if (filters.basis.size && !filters.basis.has(s.basis)) return false;
    if (filters.evidence.size && !filters.evidence.has(s.evidence)) return false;
    if (filters.q) {
      const hay = [s.name, s.family, s.domain, s.metric, s.gain, s.title, s.authors, BASIS[s.basis].name].join(' ').toLowerCase();
      return filters.q.split(/\s+/).every((w) => hay.includes(w));
    }
    return true;
  }

  function sortValue(s, key) {
    const v = s[key];
    return (Array.isArray(v) ? v.join(' ') : String(v)).toLowerCase();
  }

  function renderStudies() {
    let list = STUDIES.filter(matches);
    if (sort.key) {
      list = list.slice().sort((a, b) => sortValue(a, sort.key).localeCompare(sortValue(b, sort.key)) * sort.dir);
    }
    const body = $('#studyTable tbody');
    body.textContent = '';
    list.forEach((s) => {
      const tr = el('tr', { 'data-study': s.id });
      const name = el('td');
      name.append(el('button', { type: 'button', class: 'name-btn', text: s.name }));
      const lv = el('td', { 'data-l': 'Intervention', text: s.levels.join(' + ') });
      const ob = el('td', { 'data-l': 'Objective' });
      s.objectives.forEach((o) => ob.append(pill(o, OBJ_CLASS[o])));
      const ba = el('td', { 'data-l': 'Causal basis' });
      ba.append(el('span', { class: 'pill basis', style: `--c:${BASIS_COLOR[s.basis]}`, title: BASIS[s.basis].name, text: s.basis }));
      const evd = el('td', { class: 'c', 'data-l': 'Evidence' });
      evd.append(el('span', { class: 'ev ' + s.evidence, text: s.evidence }));
      tr.append(
        name, lv, ob,
        el('td', { 'data-l': 'Method family', text: s.family }), ba,
        el('td', { 'data-l': 'Domain', text: s.domain }),
        el('td', { 'data-l': 'Metric', text: s.metric }),
        el('td', { 'data-l': 'Reported result', html: s.gain }), evd
      );
      body.append(tr);
    });

    $('#empty').hidden = list.length > 0;
    $('#count').textContent = list.length === STUDIES.length
      ? `${STUDIES.length} studies`
      : `${list.length} of ${STUDIES.length} studies`;
    const active = filters.q || ['levels', 'objectives', 'basis', 'evidence'].some((k) => filters[k].size);
    $('#reset').hidden = !active;
    $$('.fopts').forEach((box) => {
      $$('button', box).forEach((b) => b.setAttribute('aria-pressed', String(filters[box.dataset.filter].has(b.dataset.value))));
    });
    $$('.basis-bar button').forEach((b) => b.setAttribute('aria-pressed', String(filters.basis.has(b.dataset.basis))));
    $$('#studyTable th[data-sort]').forEach((th) => {
      if (th.dataset.sort === sort.key) th.setAttribute('aria-sort', sort.dir === 1 ? 'ascending' : 'descending');
      else th.removeAttribute('aria-sort');
    });
  }

  $('#q').addEventListener('input', (e) => { filters.q = e.target.value.trim().toLowerCase(); renderStudies(); });
  $('#reset').addEventListener('click', () => {
    filters.q = ''; $('#q').value = '';
    ['levels', 'objectives', 'basis', 'evidence'].forEach((k) => filters[k].clear());
    renderStudies();
  });
  $$('#studyTable th[data-sort] button').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.parentElement.dataset.sort;
      if (sort.key === key) { if (sort.dir === 1) sort.dir = -1; else { sort.key = null; sort.dir = 1; } }
      else { sort.key = key; sort.dir = 1; }
      renderStudies();
    });
  });
  // the bar in the foundations section filters the table by causal basis
  $$('.basis-bar button').forEach((b) => {
    b.addEventListener('click', () => {
      const only = filters.basis.size === 1 && filters.basis.has(b.dataset.basis);
      filters.basis.clear();
      if (!only) filters.basis.add(b.dataset.basis);
      renderStudies();
      if (!only) document.getElementById('studies').scrollIntoView();
    });
  });
  renderStudies();

  /* ----------------------------------------------------------------- tabs */
  $$('[role="tablist"]').forEach((list) => {
    const tabs = $$('[role="tab"]', list);
    function select(tab) {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
      });
    }
    tabs.forEach((t, i) => {
      t.tabIndex = t.getAttribute('aria-selected') === 'true' ? 0 : -1;
      t.addEventListener('click', () => select(t));
      t.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
        select(next); next.focus();
      });
    });
  });

  /* -------------------------------------------------------------- figures */
  const figDialog = $('#figDialog');
  $$('[data-figure]').forEach((b) => {
    b.addEventListener('click', () => {
      const fig = b.closest('figure');
      $('#fdImg').src = b.dataset.figure;
      $('#fdImg').alt = $('img', b).alt;
      $('#fdTitle').textContent = b.dataset.title;
      $('#fdCap').innerHTML = $('.clamp', fig).innerHTML;
      figDialog.showModal();
    });
  });

  /* ------------------------------------------------------------- citation */
  $('#copyBib').addEventListener('click', async () => {
    const text = $('#bib').textContent;
    const btn = $('#copyBib');
    try {
      await navigator.clipboard.writeText(text);
    } catch (e) {
      const range = document.createRange();
      range.selectNodeContents($('#bib'));
      const sel = window.getSelection();
      sel.removeAllRanges(); sel.addRange(range);
      document.execCommand('copy');
      sel.removeAllRanges();
    }
    btn.textContent = 'Copied';
    $('#copyStatus').textContent = 'BibTeX copied to the clipboard';
    setTimeout(() => { btn.textContent = 'Copy BibTeX'; }, 1800);
  });
})();
