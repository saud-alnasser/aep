let S = null; // what is shown
let see = null; // the version that is looked at
let keep = { cols: null, outs: null }; // `outs`: the versions this browser has seen as out
let waiting = null; // what came while nobody looked
let offline = 0;
let said = null; // what has just happened, in words, with something to press or without
let noteT;
let lit = ''; // the state whose cards are lit
let came = 0;
let open = ''; // the folded iterations that are laid out: older ones, 'l', or later ones, 'r'
let paned = null; // what stands beside the board: of which card, where among those that wait, and how it was last drawn
let won = null; // the iteration whose version goes out just now: `line`, its parts are one; `out`, its version is solid
const cards = new Map();
/** Its version is out, and the moment that shows it is not there yet. */
const waits = (one) => won?.name === one.name && !won.out;
const keepSeen = () => { try { localStorage.setItem(`board ${S.id}`, JSON.stringify(keep)); } catch { /* a browser that keeps nothing */ } };
const shown = () => S.iterations.find((one) => one.name === see) ?? S.iterations.find((one) => one.name === S.current) ?? S.iterations[0];

function note(text, ms = 6000, act = null) { clearTimeout(noteT); said = text ? [text, act] : null; tell(); noteT = setTimeout(() => { said = null; tell(); }, ms); }
/** What has just happened, or else what one should know about what is shown. */
function tell() {
  const [text, act] = said ?? [offline ? `Not live since ${clock(offline)}. Ask for the board again.` : S?.torn ? `${S.torn.file} can't be read. This is how it stood at ${clock(S.torn.at)}.` : S?.draft && shown()?.kind === 'now' ? 'A draft, not agreed yet.' : ''];
  const N = $('note'); const key = text + Boolean(act);
  if (N.dataset.key === key && (N.act === act || !act)) return;
  N.dataset.key = key; N.act = act; N.getAnimations().forEach((one) => one.cancel());
  const put = () => N.replaceChildren(text, ...(act ? [act] : []));
  if (text) { put(); go(N, [{ opacity: 0, transform: 'translateY(5px)' }, {}], 'swap'); return; }
  const its = go(N, [{}, { opacity: 0 }], 'swap', { fill: 'forwards' }); if (its) its.onfinish = () => { put(); its.cancel(); }; else put();
}
function frame() {
  const version = shown();
  document.title = `${S.name} · Board`;
  road(version);
  staged(version);
  tryButton(version);
  const text = (!version ? '' : version.kind === 'none' || version.empty ? 'Nothing planned yet' : version.kind === 'next' ? many(version.cards.length, 'wish').replace('wishs', 'wishes') : version.kind === 'later' ? many(version.cards.length, 'idea') : waits(version) ? `${version.done} of ${version.all} done` : version.kind === 'was' && version.out ? `Version ${version.tag} is out` : version.kind === 'was' && /\d$/.test(version.label) ? `${version.label} is finished` : `${version.done} of ${version.all} done`);
  const num = $('num'); if (!num.querySelector('b')) num.prepend(make('b'), make('small'));
  put(num.firstChild, text); put(num.children[1], version?.today ? `${version.today} today` : '');
  threads();
  tell();
  if (listed) fill();
  follow();
}

/** How many cards stand how, in words. */
function threads() {
  const list = S.iterations.length ? all(S.iterations.find((one) => one.name === S.current)) : [];
  const counts = Object.keys(SIGN).slice(1).map((state) => [state, list.filter((card) => mood(card) === state).length]).filter(([state, n]) => n || state === lit);
  const key = JSON.stringify([counts, lit]);
  if ($('thr').dataset.key === key) return;
  $('thr').dataset.key = key;
  // Each stays the button it is: the counts roll, and the others make room.
  const T = $('thr');
  arrange(T, counts.map(([state, n]) => {
    let its = [...T.children].find((one) => one.dataset.state === state && lasts(one));
    if (!its) { its = make('button', '', `m-${state}`); its.type = 'button'; its.dataset.state = state; its.append(sign(state), make('b', String(n)), make('em')); }
    its.setAttribute('aria-pressed', lit === state);
    put(its.children[1], String(n), true); const word = state === 'needs' && n > 1 ? 'need you' : SIGN[state][0]; its.lastChild.textContent = word; its.setAttribute('aria-label', `${n} ${word}`);
    return its;
  }));
}
function light(state) {
  lit = state;
  if (lit && shown().name !== S.current) show(S.current);
  for (const one of cards.values()) paint(one);
  threads();
  if (!lit) return;
  const seen = new Set();
  [...document.querySelectorAll('.col .card')].filter((el) => !el.classList.contains('dim')).forEach((el, i) => {
    const col = el.parentNode;
    if (!seen.has(col)) { seen.add(col); if (el.offsetTop < col.scrollTop || el.offsetTop + el.offsetHeight > col.scrollTop + col.clientHeight - 20) col.scrollTo({ top: el.offsetTop - 4, behavior: still.matches ? 'auto' : 'smooth' }); }
    if (!still.matches) el.animate([{ transform: 'none' }, { transform: 'translateY(-4px) scale(1.015)' }, { transform: 'none' }], { ...pace('nod'), delay: Math.min(i, 8) * 16 });
  });
}
document.addEventListener('click', (event) => { const one = event.target.closest('#thr button'); if (one) light(lit === one.dataset.state ? '' : one.dataset.state); else if (lit && !event.target.closest('.card, #pane, #full')) light(''); });
document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && lit) light(''); });
/** A word whose part in `u` a phone leaves out. */
const brief = (before, word, after) => { const its = make('i'); its.append(...(before ? [make('u', before)] : []), word, ...(after ? [make('u', after)] : [])); return its; };
const idea = make('span', '', 'own'); idea.append(draw(OWN), brief('its ', 'own idea'));
$('key').append(...Object.entries(KIND).slice(0, 4).map(([kind, word]) => { const its = make('span'); its.append(bot({ kind }), brief('', word.replace(/ing$/, ''), 'ing')); return its; }), idea);

/** Nothing stands here yet: a new project, or nothing planned after what is there. */
function empty() {
  const none = Boolean(shown()?.empty);
  const fresh = S.iterations.length === 1;
  $('cols').classList.toggle('still', none);
  if (!none) { conceal($('none')); return; }
  reveal($('none'), { transform: 'translateY(5px)' }, 'pane');
  put($('none').firstChild, fresh ? 'What should this become?' : 'Nothing planned yet');
  put($('none').lastChild, fresh ? 'Tell Claude in the chat, as loosely as you like. The plan appears here by itself.' : 'Tell Claude in the chat what should come next. It lands here by itself.');
}

/** Opens a version: its cards come in from the side where it lies. */
function show(name, way = 1) {
  see = name;
  clear(-22 * way);
  const version = shown();
  if (version) {
    for (const card of all(version)) { const one = cardOf(card); one.card = card; paint(one); }
    lay(all(version));
    LANES.forEach(({ col }, i) => [...col.children].forEach((el, k) => go(el, [{ opacity: 0, transform: `translateX(${36 * way}px)` }, {}], 'pane', { delay: 50 + Math.min(i + k, 8) * 20, fill: 'backwards' })));
  }
  empty(); frame();
}

/** The cards go to where they are now. `some`: only these yet. */
function move(version, some) {
  const was = places();
  const moved = new Set();
  const list = all(version);
  for (const card of list) {
    if (some && !some.has(card.id)) continue;
    const old = cards.get(card.id)?.card;
    const one = cardOf(card);
    one.card = card;
    if (old && old.col !== card.col) { moved.add(card.id); one.came = came += 1; LANES[card.col].col.scrollTop = 0; }
    paint(one, old && old.state !== card.state);
  }
  const here = list.map((card) => cards.get(card.id)?.card ?? card);
  for (const [id, one] of cards) if (!list.some((card) => card.id === id)) { seeing.unobserve(one.el); gone(one.el, { transform: 'scale(.94)' }); cards.delete(id); }
  for (const card of here) if (!cards.has(card.id)) { const one = cardOf(card); one.card = card; paint(one); }
  lay(here);
  glide(was, moved);
}

/** The one way in: the whole board as it is now. */
function take(next) {
  // Elsewhere only an address can be opened: a page of the project is opened by board.mjs.
  if (!home) for (const one of next.iterations) if (one.tries === true) { delete one.tries; one.cant = `Opens only on ${next.computer}`; }
  if (document.hidden && S) { waiting = next; return; }
  if (S && next.id !== S.id) {
    // Another project: nothing of this one goes along.
    shut(); unhint(); unpane(false); if ($('full').open) closeFull(); clearTimeout(noteT);
    S = see = won = waiting = null; lit = open = ''; said = null; twin = null; offline = 0;
    keep = { cols: null, outs: null };
    clear();
  }
  const first = !S;
  const before = S?.current;
  // No finish line: what goes on is shown all the same.
  S = next.iterations.length || !next.loose.length ? next : { ...next, current: '', iterations: [{ name: '', label: 'Next', kind: 'none', cards: [], all: 0, done: 0 }] };
  // Where nothing is planned after the last one, an empty place says so.
  if (!S.iterations.some((one) => /^(next|later|none)$/.test(one.kind))) S = { ...S, current: S.current ?? 'later', iterations: [...S.iterations, { name: 'later', label: 'Next', kind: 'later', empty: true, cards: [], all: 0, done: 0, cant: 'Nothing planned yet' }] };
  if (first) recall();
  if (first) { try { keep = { ...keep, ...JSON.parse(localStorage.getItem(`board ${S.id}`)) }; } catch { /* nothing kept */ } }
  put(document.querySelector('h1'), S.name);
  const version = shown();
  const last = keep.cols;
  const cols = Object.fromEntries(S.iterations.flatMap((one) => one.cards).map((card) => [card.id, card.col]));
  const away = first || waiting;
  waiting = null;
  const gone = away && last && version ? version.cards.filter((card) => last[card.id] !== undefined && last[card.id] !== card.col) : [];
  keep.cols = cols;
  keepSeen();
  forget();
  if (!version) { staged(); show(null); return; }
  // The next version has begun: the look follows, if it was on the one before.
  const fresh = S.iterations.filter((one) => one.out && !(keep.outs ?? []).includes(one.name));
  const gift = keep.outs && fresh.filter((one) => one.kind === 'was' && !one.between).at(-1)?.name;
  if (fresh.length || !keep.outs) { keep.outs = [...(keep.outs ?? []), ...fresh.map((one) => one.name)]; keepSeen(); }
  if (gift) celebrate(gift);
  const on = won && S.iterations.some((one) => one.name === won.name) ? won.name : before !== S.current && (see === before || see === null) ? S.current : see;
  if (first) {
    // They see it as they left it, and then how it became what it is.
    const now = S;
    const STATE = ['next', 'work', 'check', 'done'];
    if (gone.length) S = { ...S, iterations: S.iterations.map((one) => (one === version ? { ...one, cards: one.cards.map((card) => (gone.includes(card) ? { id: card.id, title: card.title, col: last[card.id], state: STATE[last[card.id]], say: '' } : card)) } : one)) };
    show(S.current); S = now;
    if (gone.length) catchUp(gone, 900); else frame();
    // What stood open in this tab stands there again.
    try { const id = sessionStorage.getItem(`pane ${S.id}`); const card = asking().find((one) => one.id === id); if (card) pane(card); } catch { /* nothing kept */ }
    return;
  }
  if (see === null || on !== see || !cards.size) { const index = (name) => S.iterations.findIndex((one) => one.name === name); show(on, index(on) < index(see) ? -1 : 1); return; }
  if (gone.length) { catchUp(gone, 300); return; }
  move(version);
  empty(); frame();
}
/** One after the other, so that the eye can follow. */
function catchUp(gone, from) {
  const step = Math.min(420, 3000 / gone.length);
  gone.forEach((card, i) => setTimeout(() => { const version = shown(); if (!version.cards.some((one) => one.id === card.id) || !cards.has(card.id)) return; cards.get(card.id).moved = true; move(version, new Set([card.id])); frame(); }, from + i * step));
  setTimeout(() => { if (shown()) { move(shown()); frame(); } }, from + gone.length * step + 100);
}

// The play button opens the iteration that is looked at: one that is out, that very version; the one being worked on, what of it is
// in main. Never a single line that isn't: that opens from its own card. Where nothing can be opened, its label says why.
const T = make('a'); T.id = 'try'; T.tabIndex = 0;
T.append(draw('<circle class="base" cx="22" cy="22" r="19"/><circle class="bar" cx="22" cy="22" r="19" pathLength="100"/><path class="play" d="M18 14.5v15l12-7.5z"/>', 44));
function tryButton(version) {
  if (!version || version.kind === 'none' || (version.empty && S.iterations.length === 1)) { T.remove(); return; }
  if (!T.isConnected) { document.querySelector('header').prepend(T); if (T.dataset.seen) come(T); T.dataset.seen = 1; }
  const can = version.tries; const its = version.app?.at;
  T.setAttribute('aria-disabled', !can && !version.how && !its);
  halt(version.app);
  if (web(can)) { out(T, can); T.removeAttribute('role'); } else { T.removeAttribute('href'); T.setAttribute('role', 'button'); }
  T.className = won?.out && won.name === version.name ? 'won' : its === 'starts' ? 'starts' : '';
  T.querySelector('.bar').style.strokeDashoffset = 100 - (version.all ? 100 * version.done / version.all : 0);
  const name = version.tag ?? version.label;
  const text = its && !can ? { off: 'Start the app', starts: 'Starting…', failed: 'It did not start. Press to see why' }[its] ?? 'Starting…' : can ? version.kind === 'now' ? `Open ${name} as far as it is` : `Open ${version.tag ? 'version ' : ''}${name}` : version.how ? `Copy how to start it:\n${version.how}` : version.cant ?? 'Nothing to open yet';
  hints(T, text, false);
  T.setAttribute('aria-label', text);
}
/** A page of the project: only board.mjs can open it. */
const start = (id) => fetch('/try', { method: 'POST', body: id }).then((its) => { if (!its.ok) note('That page is not there any more.'); }, () => {});
T.onclick = () => {
  const version = shown();
  if (T.hasAttribute('href')) return;
  if (version.app && !version.tries) press(version);
  else if (version.tries) start(`iteration ${version.name}`);
  else if (version.how) navigator.clipboard.writeText(version.how).then(() => note(`Copied: ${version.how}`), () => note(version.how));
};
T.onkeydown = (event) => { if (/^( |Enter)$/.test(event.key) && !T.hasAttribute('href')) { event.preventDefault(); T.click(); } };

// The app itself: started here only after they saw the command and its folder, and allowed it. Only board.mjs can do it.
const halted = make('button', 'Stop the app', 'halt'); halted.type = 'button'; halted.onclick = () => { halted.hidden = true; fetch('/stop', { method: 'POST' }).catch(() => {}); };
function halt(its) {
  const on = /^(starts|runs)$/.test(its?.at); if (!halted.isConnected) $('num').append(halted);
  halted.hidden = !on;
  if (its?.at !== halted.at) { if (its?.at === 'failed' && halted.at === 'starts') failed(shown()); else if (its?.at !== 'off') away(); halted.at = its?.at; }
}
const away = () => conceal($('app'), { transform: 'scale(.97)' });
/** The stage of the version that is looked at, as its number on the line looks: green once it is out, dashed before. */
const STAGES = { 'pre-alpha': 'An early try-out, only for you', alpha: 'A few people try it, it may break', beta: 'People begin to rely on it, faults go first', production: 'In real use, changes go in with care' };
function staged(version) {
  const el = $('stage'); const stage = version?.stage; const out = Boolean(version?.out) && !waits(version);
  el.hidden = stage === undefined; // nothing is claimed of an old version whose stage nobody wrote, nor of a wish
  if (el.hidden) { el.textContent = ''; return; }
  put(el, stage ? big(stage) : 'No stage yet'); el.className = `tag${out ? ` out${won?.name === version.name ? ' settle' : ''}` : ''}`;
  hints(el, [version.tag && `Version ${version.tag} is ${out ? 'out' : 'not out yet'}.`, stage ? STAGES[stage] : 'Nobody set it, so it is treated like production'].filter(Boolean).join('\n'), false);
}

/** A few words, what they are about as it is, and what can be done. */
function sheet(title, text, more, word, act) {
  const A = $('app'); const [yes, no] = [make('button', word, 'yes'), make('button', 'Cancel')]; yes.type = no.type = 'button';
  const code = make('pre', text); code.dir = 'ltr'; const acts = make('div'); acts.append(no, yes);
  A.replaceChildren(make('b', title), ...(text ? [code] : []), ...(more ? [make('small', more)] : []), acts);
  no.onclick = () => { away(); T.focus(); }; yes.onclick = () => { away(); T.focus(); act(); };
  reveal(A, { transform: 'scale(.94)' });
  const at = T.getBoundingClientRect(); A.style.left = `${Math.max(8, Math.min(at.left, innerWidth - A.offsetWidth - 8))}px`; A.style.top = `${at.bottom + 8}px`;
  yes.focus({ preventScroll: true });
}
const failed = (version) => sheet(version.app.why, version.app.rows.join('\n').trim(), '', 'Try again', () => press(version, true));
/** `word` says yes to exactly what was shown. */
async function press(version, again = false, word = '') {
  if (version.app.at === 'starts') return;
  if (version.app.at === 'failed' && !again) { failed(version); return; }
  let its = null;
  try { const answer = await fetch('/start', { method: 'POST', body: `iteration ${version.name}\n${word}` }); its = answer.ok ? await answer.json() : null; } catch { /* the board is gone, and says so itself */ }
  if (!its) note('It can’t be started from here any more.'); else if (its.ask) sheet('Start it on this computer?', its.ask.command, `in ${its.ask.folder}`, 'Start it', () => press(version, true, its.ask.word));
}
document.addEventListener('click', (event) => { if (!$('app').hidden && !event.target.closest('#app, #try')) away(); });
document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !$('app').hidden) { event.stopImmediatePropagation(); away(); T.focus(); } }, true);

/** A version went out: shown once, and then the look goes on to what is worked on now. */
function celebrate(name) {
  won = { name };
  const on = (ms, go) => setTimeout(() => { if (won?.name === name) go(); }, still.matches ? 0 : ms);
  on(900, () => { won.line = true; frame(); });
  on(2050, () => { won.out = true; frame(); });
  setTimeout(() => { if (won?.name !== name) return; won = null; if (see === name && S.current !== name) show(S.current); else frame(); }, 5200);
}

document.addEventListener('keydown', (event) => { if (event.key === 'Escape') { unhint(); shut(); if (open && !paned) lie(''); } });
// What moved while they were away keeps its dot until they leave again.
document.addEventListener('visibilitychange', () => { if (document.hidden) for (const one of cards.values()) { one.moved = false; one.el.classList.remove('moved'); } else if (waiting) take(waiting); });
setInterval(() => { if (!document.hidden) for (const one of cards.values()) paint(one, one.el.classList.contains('new')); }, 30000);

// A phone's keyboard lies over the page.
if (window.visualViewport) {
  const room = () => { const high = innerHeight - visualViewport.height - visualViewport.offsetTop; document.documentElement.style.setProperty('--kb', high > 80 && visualViewport.scale < 1.05 ? `${Math.round(high)}px` : '0px'); };
  visualViewport.addEventListener('resize', room); visualViewport.addEventListener('scroll', room);
}

function connect() {
  const line = new EventSource('/live');
  let late = null;
  line.onopen = () => { clearTimeout(late); late = null; if (offline) { offline = 0; tell(); } };
  line.onmessage = (event) => take(JSON.parse(event.data));
  line.onerror = () => { const at = Date.now(); if (!offline) late ??= setTimeout(() => { offline = at; tell(); }, 3000); if (line.readyState === 2) { line.close(); setTimeout(connect, 5000); } };
}
if (home) connect();
