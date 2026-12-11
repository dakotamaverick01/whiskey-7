// Boarding gate, About & credits overlay, shared CREDITS.md parser, and ?chapters review menu.
// Module contract: export function create(ctx) -> { update(dt, t) }. Read-only on ctx.

const CREW_COUNT = 19;
const LOAD_TIMEOUT = 12;   // seconds before enabling #go even if crew hasn't finished loading
const CHAPTERS = [
  ['Channel', 0],
  ['Cloud', 105],
  ['Coast', 128],
  ['Flak', 135],
  ['Red light', 200],
  ['Stand up', 204],
  ['Hook up', 216],
  ['Green', 264],
];

let creditsPromise = null;

function parseCreditsMarkdown(md) {
  const rows = [];
  for (const raw of md.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line.startsWith('|')) continue;
    const cells = line.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
    if (cells.length < 4) continue;
    if (/^file$/i.test(cells[0]) || /^:?-{2,}:?$/.test(cells[0])) continue;
    const clean = (s) => s.replace(/`/g, '').trim();
    const what = clean(cells[0]);
    const author = clean(cells[2]);
    const licence = clean(cells[3]);
    if (what && author && licence) rows.push(`${what} — ${author} — ${licence}`);
  }
  return rows;
}

function fetchCreditRows() {
  if (!creditsPromise) {
    creditsPromise = fetch('assets/CREDITS.md')
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((text) => {
        const rows = parseCreditsMarkdown(text);
        if (!rows.length) throw new Error('No credit rows parsed');
        return rows;
      })
      .catch(() => ['Asset credits are listed in assets/CREDITS.md (CC0 and author-permitted works).']);
  }
  return creditsPromise;
}

export function buildCreditsBlock() {
  const section = document.createElement('section');
  section.className = 'w7-credits';

  const heading = document.createElement('h3');
  heading.textContent = 'Credits';
  const intro = document.createElement('p');
  intro.className = 'w7-credits-intro';
  intro.textContent = 'Built with Claude and helper agents. Figures generated with Meshy AI.';

  const list = document.createElement('ul');
  list.className = 'w7-credits-list';
  const loading = document.createElement('li');
  loading.textContent = 'Loading asset credits…';
  list.append(loading);

  section.append(heading, intro, list);

  fetchCreditRows().then((rows) => {
    list.innerHTML = '';
    for (const text of rows) {
      const li = document.createElement('li');
      li.textContent = text;
      list.append(li);
    }
  });

  return section;
}

function buildChapterHref(sec) {
  const p = new URLSearchParams(location.search);
  p.set('t', String(sec));
  const qs = p.toString().replace(/=(?=&|$)/g, '');
  return `${location.pathname}?${qs}`;
}

function mountAboutOverlay() {
  const aboutBtn = document.getElementById('about-btn');
  if (!aboutBtn) return;

  let panel = null;
  const close = () => panel?.classList.remove('open');

  const open = () => {
    if (!panel) {
      panel = document.createElement('div');
      panel.className = 'w7-card w7-card-about';
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-label', 'About and credits');
      panel.addEventListener('pointerdown', (e) => e.stopPropagation());

      const inner = document.createElement('div');
      inner.className = 'w7-card-inner';

      const title = document.createElement('h2');
      title.textContent = 'Whiskey 7';

      const history = document.createElement('div');
      history.className = 'w7-history';
      const p = document.createElement('p');
      p.textContent = 'An interactive ride inside the cabin of C-47 Skytrain Whiskey 7 on the night of 5–6 June 1944, crossing the Channel to Drop Zone O near Sainte-Mère-Église.';
      history.append(p);

      const rule = document.createElement('hr');
      rule.className = 'rule';

      const actions = document.createElement('div');
      actions.className = 'w7-actions';
      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'w7-btn';
      closeBtn.textContent = 'Close';
      closeBtn.addEventListener('click', close);
      actions.append(closeBtn);

      inner.append(title, history, rule, buildCreditsBlock(), actions);
      panel.append(inner);
      document.body.append(panel);
    }
    panel.scrollTop = 0;
    panel.classList.add('open');
  };

  aboutBtn.addEventListener('click', open);
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
}

function mountChaptersMenu(params) {
  if (!params.has('chapters')) return;
  const nav = document.createElement('nav');
  nav.id = 'chapters';
  nav.setAttribute('aria-label', 'Chapters');
  nav.addEventListener('pointerdown', (e) => e.stopPropagation());

  const title = document.createElement('div');
  title.className = 'ch-title';
  title.textContent = 'Chapters';
  nav.append(title);

  const curT = params.has('t') ? Number(params.get('t')) : null;
  for (const [label, sec] of CHAPTERS) {
    const a = document.createElement('a');
    a.href = buildChapterHref(sec);
    if (curT === sec) a.className = 'active';
    const name = document.createTextNode(label);
    const num = document.createElement('span');
    num.textContent = String(sec);
    a.append(name, num);
    nav.append(a);
  }
  document.body.append(nav);
}

export function create(ctx) {
  const params = new URLSearchParams(location.search);
  const goBtn = document.getElementById('go');
  let waiting = false;
  let timerId = null;

  const ready = () => {
    if (!waiting) return;
    waiting = false;
    if (timerId !== null) { clearTimeout(timerId); timerId = null; }
    if (!ctx.started && goBtn) {
      goBtn.disabled = false;
      goBtn.textContent = 'Tap to board';
    }
  };

  if (goBtn && params.has('crew')) {
    waiting = true;
    goBtn.disabled = true;
    goBtn.textContent = 'Loading the stick…';
    timerId = setTimeout(ready, LOAD_TIMEOUT * 1000);
  }

  mountAboutOverlay();
  mountChaptersMenu(params);

  return {
    update() {
      if (!waiting || ctx.started) return;
      if ((ctx.crew?.men?.length ?? 0) >= CREW_COUNT) ready();
    },
  };
}
