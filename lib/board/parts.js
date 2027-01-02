// What is shown comes whole from board.mjs at each change; `take(state)` is the only way in, whoever calls it. Every text from a file is
// set as text. What this person saw last this browser keeps for each project.
const $ = (id) => document.getElementById(id);
const home = /^(localhost|127\.0\.0\.1)$/.test(location.hostname); // served by board.mjs itself
const still = matchMedia('(prefers-reduced-motion:reduce)');
const make = (tag, text, name) => { const one = document.createElement(tag); if (text) one.textContent = text; if (name) one.className = name; return one; };
/** Drawings are written here and never come from a file. */
const draw = (inner, size = 24, name = '') => { const one = document.createElement('template'); one.innerHTML = `<svg viewBox="0 0 ${size} ${size}" class="${name}" aria-hidden="true">${inner}</svg>`; return one.content.firstChild; };
/** Parts that several places use. A button that is only a sign; what it is called is its label too. */
function button(word, path, act = '', name = '') {
  const its = make('button', '', `icon ${name}`.trim()); its.type = 'button'; its.setAttribute('aria-label', word);
  if (act) its.dataset.do = act;
  if (path) its.append(draw(path));
  return its;
}
/** One line of words, cut with dots where there is no room. */
const line = (tag, text, name = '') => { const its = make(tag, text, `one ${name}`.trim()); its.dir = 'auto'; return its; };
/** The top of a pane or a picture: what it is, then its buttons. */
function bar(title, ...more) { const its = make('div', '', 'bar-top'); its.append(line('b', title), ...more.filter(Boolean), button('Close', '<path d="M6 6l12 12M18 6L6 18"/>', 'x')); return its; }
const ARROW = ['<path d="M14.5 6l-6 6 6 6"/>', '<path d="M9.5 6l6 6-6 6"/>'];

/* signs */
const BOT = '<g class="bd"><rect x="4" y="8" width="16" height="12" rx="4"/><path d="M12 8V4"/><path class="eyes" d="M9 13v2M15 13v2"/><path class="tk" d="M8.5 14.2l2.4 2.3 4.6-4.8"/></g><circle class="rg" cx="12" cy="4" r="2"/>';
/** What the agent added by itself: its head with a plus. */
const OWN = '<rect x="2.5" y="9" width="14" height="11.5" rx="3.8"/><path class="ey" d="M7 13.8v2M12 13.8v2"/><path class="pl" d="M19 2.5v7M15.5 6h7"/>';
/** How a card stands. The signs are all here, and what each is called. */
const SIGN = {
  next: ['', '<circle cx="12" cy="12" r="8.5"/>'],
  needs: ['needs you', '<circle class="full" cx="12" cy="12" r="4.5"/><circle class="haze" cx="12" cy="12" r="9"/>'],
  works: ['working', '<g class="spin"><path d="M4.3 9.2A8.2 8.2 0 1 0 19.7 9.2"/><circle class="faint" cx="6.8" cy="5.6" r="1"/><circle class="faint" cx="12" cy="3.8" r="1"/><circle class="faint" cx="17.2" cy="5.6" r="1"/></g>'],
  paused: ['paused', '<circle cx="12" cy="12" r="8.5"/><path d="M10 9.5v5M14 9.5v5"/>'],
  off: ['not running', '<circle cx="12" cy="12" r="8.5" stroke-dasharray="2.6 4.1"/>'],
  done: ['finished', '<circle class="halo" cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="8.5"/><path class="tick" d="M8.3 12.3l2.6 2.6 4.9-5.3"/>'],
};
const sign = (mood) => draw(SIGN[mood][1], 24, `sign s-${mood}`);
/** The computer a thread runs on, with a dot: it runs, it rests, it isn't there. */
const PC = { needs: 'g', works: 'g', paused: 'y', off: 'r' };
const computer = (thread) => draw(`<path d="M13 6.5H6.5a2 2 0 0 0-2 2V16h15v-4M2.5 20h19"/><circle class="pc ${PC[thread]}" cx="19" cy="6" r="3.6"/>`);
/** How an agent of each kind moves where it isn't known what it does at the moment, and what it may be doing. */
const WAY = { build: 'write', research: 'seek', check: 'compare', repair: 'fix', some: '' };
const ACT = { write: 'writing', read: 'reading', run: 'running something', seek: 'looking something up', compare: 'comparing', quiet: 'quiet for a while' };
const bot = ({ id = '', kind, act }, name = '') => { const its = draw(BOT, 24, `k-${kind} ${name}`.trim()); its.dataset.id = id; its.dataset.act = act ?? WAY[kind]; return its; };
const CHECKS = { running: ['checks running', '<circle cx="12" cy="12" r="8.5" stroke-dasharray="2.6 4.1"/>'], passed: ['checks passed', '<path d="M5 12.5l4.5 4.5L19 7.5"/>'], failed: ['checks failed', '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>'], unstarted: ['checks never started', '<path d="M6 12h12"/>'] };
const checkSign = (how) => CHECKS[how] && draw(CHECKS[how][1], 24, `ck-${how}`);
const KIND = { build: 'building', research: 'researching', check: 'checking', repair: 'repairing', some: 'at work' };
/** The checklist fills as tasks get done: its first tick, then the other; blue where one is in work. */
const jobSign = (over, all, on) => draw(`<path class="${over ? 'ok' : on ? 'go-on' : ''}" d="M4 7l2 2 3.5-4"/><path class="${over === all ? 'ok' : over && on ? 'go-on' : ''}" d="M4 17l2 2 3.5-4"/><path d="M13 7h7M13 17h7"/>`);
const PULL = '<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/>';
const pullSign = (how) => draw({ draft: `${PULL}<circle cx="18" cy="18" r="2.5"/><path d="M6 8.5v7M18 6v.1M18 11v.1"/>`, merged: `${PULL}<circle cx="18" cy="13" r="2.5"/><path d="M6 8.5v7M6.3 8.5c.8 3 4 4.5 9.2 4.5"/>`, closed: `${PULL}<circle cx="18" cy="18" r="2.5"/><path d="M6 8.5v7M18 15.5V11M15.5 3.5l5 5M20.5 3.5l-5 5"/>` }[how] ?? `${PULL}<circle cx="18" cy="18" r="2.5"/><path d="M6 8.5v7M18 15.5V10a4 4 0 0 0-4-4h-2.5M13.5 3.5L11 6l2.5 2.5"/>`);
/** What the person is asked to look at, as the sign on its button. */
const LOOK = {
  app: ['Open it to try', '<path class="full" d="M10 7.8v8.4l6.6-4.2z"/>'],
  pic: ['Look at the pictures', '<path class="full" fill-rule="evenodd" d="M8.2 7.3h7.6a1.5 1.5 0 0 1 1.5 1.5v6.4a1.5 1.5 0 0 1-1.5 1.5H8.2a1.5 1.5 0 0 1-1.5-1.5V8.8a1.5 1.5 0 0 1 1.5-1.5zM14.3 9a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2zM8.2 15.2h7.4l-2-2.3-1.3 1.2-1.8-2.3z"/>'],
  doc: ['Read it', '<path class="full" fill-rule="evenodd" d="M9 6.8h4.3l2.9 2.9v6.2a1.3 1.3 0 0 1-1.3 1.3H9a1.3 1.3 0 0 1-1.3-1.3V8.1A1.3 1.3 0 0 1 9 6.8zM9.8 11.3v1.1h4.3v-1.1zM9.8 13.7v1.1h4.3v-1.1z"/>'],
  ask: ['See the question', '<path class="full" d="M8.3 7.5h7.4a1.5 1.5 0 0 1 1.5 1.5v4.3a1.5 1.5 0 0 1-1.5 1.5h-3.3l-2.7 2.3v-2.3H8.3a1.5 1.5 0 0 1-1.5-1.5V9a1.5 1.5 0 0 1 1.5-1.5z"/>'],
};
const FILM = /\.(mp4|webm)$/i;
const sees = ({ files }) => { const films = files.every((one) => FILM.test(one.name)); return `${films ? 'Watch' : 'Look at'} the ${films ? 'film' : 'picture'}${files.length > 1 ? 's' : ''}`; };
const web = (url) => (typeof url === 'string' && /^https?:\/\//i.test(url) ? url : null);
const github = (url) => (/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/\d+$/.test(url) ? url : null);

/* words and links */
/** What the tooltip says of a sign; who can't see the sign hears it. */
const hints = (el, text, heard = true) => { if (text) el.dataset.tip = text; else delete el.dataset.tip; if (heard && text) { el.setAttribute('role', 'img'); el.setAttribute('aria-label', text); } };
const big = (text) => text && text[0].toUpperCase() + text.slice(1);
const many = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const clock = (at) => { const day = new Date(at); return day.toLocaleString([], { ...(day.toDateString() === new Date().toDateString() ? {} : { day: 'numeric', month: 'short' }), hour: '2-digit', minute: '2-digit' }); };
/** A way out is always a real link, since a page inside another one may not open a window. */
function out(el, url) { el.href = url; el.target = '_blank'; el.rel = 'noopener noreferrer'; return el; }
/** Only an address of a thread at Claude is followed. */
function link(el, page) {
  if (/^https:\/\/claude\.ai\/code\/(session_|project\/chan_)\w+$/.test(page)) out(el, page);
  el.dir = 'auto';
  return el;
}

/* the one label */
// The one tooltip. By touch it comes when one holds, and then that press opens nothing.
let tipOn = null; let tipT;
const unhint = () => { clearTimeout(tipT); tipOn = null; $('tip').classList.remove('on'); };
const clipped = (el) => el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight + 1;
/** What its label says: of a title what it is about, of words without room first the words themselves, of a piece of the line its card. */
const saying = (el) => (el.card ? [el.card.title, lineOf(el.card)] : [[el.matches('.card :is(b, small)') && clipped(el) ? el.textContent : '', el.dataset.tip].filter(Boolean).join('\n'), '']);
/** Where it is; of a title only as far as its words go. */
function spot(el) {
  const at = el.getBoundingClientRect();
  if (!el.matches('.card :is(b, small)')) return at;
  const words = document.createRange(); words.selectNodeContents(el);
  const its = words.getBoundingClientRect(); const left = Math.max(at.left, its.left);
  return { left, top: at.top, bottom: at.bottom, width: Math.min(at.right, its.right) - left };
}
function hint(el, after = el.matches('.card b') ? 400 : 250) {
  const [text, more] = saying(el);
  if (!text) { unhint(); return; }
  const T = $('tip');
  if (el === tipOn && T.textContent === text + more) return;
  clearTimeout(tipT);
  const warm = T.classList.contains('on');
  tipOn = el; T.classList.remove('on');
  tipT = setTimeout(() => {
    if (!el.isConnected) { unhint(); return; }
    const at = spot(el);
    T.style.width = ''; T.replaceChildren(text, ...(more ? [make('small', more, hue(el.card))] : []));
    // The box is as wide as its longest line, not as the room it had. It is drawn a little smaller until it shows, so that is taken out.
    const words = document.createRange(); words.selectNodeContents(T); T.style.width = `${Math.ceil(words.getBoundingClientRect().width * T.offsetWidth / T.getBoundingClientRect().width) + 17}px`;
    const [w, h] = [T.offsetWidth, T.offsetHeight];
    T.style.left = `${Math.round(Math.max(8, Math.min(innerWidth - w - 8, at.left + at.width / 2 - w / 2)))}px`;
    T.style.top = `${Math.round(at.top - h - 6 < 4 ? at.bottom + 6 : at.top - h - 6)}px`;
    T.className = 'float on';
    // What moves on takes its label away.
    const watch = () => { if (tipOn !== el) return; const now = spot(el); if (!el.isConnected || Math.abs(now.left - at.left) > 1 || Math.abs(now.top - at.top) > 1) unhint(); else requestAnimationFrame(watch); };
    requestAnimationFrame(watch);
  }, warm ? pace('go').duration : after);
}
document.addEventListener('pointerover', (event) => {
  if (event.pointerType === 'touch' || grab?.on) return;
  const its = event.target.closest('[data-tip], .card small, .main .segs i');
  if (its) hint(its); else unhint();
});
document.addEventListener('focusin', ({ target }) => { if (!target.matches(':focus-visible')) return; const its = target.closest('.card')?.querySelector('b') ?? target; hint(its); });
for (const name of ['focusout', 'pointerdown', 'pointerleave']) document.addEventListener(name, unhint);
document.addEventListener('scroll', unhint, true);
{
  let timer; let at = null; let held = false; let until = 0;
  const off = () => { clearTimeout(timer); at = null; };
  const end = () => { off(); if (!held) return; held = false; until = performance.now() + 120; setTimeout(() => { if (!held) unhint(); }, 1400); };
  document.addEventListener('pointerdown', (event) => {
    off();
    if (event.pointerType !== 'touch' || !event.isPrimary || !event.target.closest) return;
    const its = event.target.closest('[data-tip], .main .segs i') ?? event.target.closest('.card')?.querySelector('b');
    if (!its) return;
    at = [event.clientX, event.clientY];
    timer = setTimeout(() => { if (!its.isConnected || !saying(its)[0]) return; held = true; hint(its, 0); }, 420);
  }, true);
  document.addEventListener('pointermove', (event) => { if (at && Math.hypot(event.clientX - at[0], event.clientY - at[1]) > 8) off(); }, true);
  for (const name of ['pointerup', 'pointercancel']) document.addEventListener(name, end, true);
  document.addEventListener('click', (event) => { if (performance.now() < until) { event.stopPropagation(); event.preventDefault(); } }, true);
  document.addEventListener('contextmenu', (event) => { if (at || held) event.preventDefault(); });
}
