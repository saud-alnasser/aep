/** The iterations in a line: folded, one before, the one that is looked at, one after, folded. At either end the place stays, dotted, so that the middle never jumps. */
function road(version) {
  const R = $('road');
  const key = JSON.stringify(S.iterations.map((one) => [one.name, one.label, one.tag]));
  const at = S.iterations.indexOf(version); const cur = S.iterations.findIndex((one) => one.name === S.current);
  const place = `${at} ${open}`; const was = R.dataset.key && R.dataset.project === String(S.id) && (R.dataset.key !== key || R.dataset.place !== place) && !still.matches ? spots() : null;
  const laidOut = R.dataset.open !== open;
  if (R.dataset.project !== String(S.id)) go(R, [{ opacity: 0 }, {}], 'pane');
  Object.assign(R.dataset, { place, open, project: S.id });
  if (R.dataset.key !== key) {
    R.dataset.key = key;
    const fold = (side) => { const its = make('div', '', `fold ${side}`); const press = make('button'); const pile = make('span', '', 'pile'); press.type = 'button'; press.dataset.fold = side; pile.append(make('i'), make('i'), make('i')); press.append(pile, make('span')); its.append(press); return its; };
    const gap = () => { const its = make('div', '', 'gap'); its.append(make('span', '', 'none')); return its; };
    R.replaceChildren(fold('l'), gap(), ...S.iterations.map((one) => {
      const its = make('button'); its.type = 'button'; its.dataset.name = one.name;
      const segs = make('span', '', 'segs');
      const [, before, last] = /^(.* )?(\S+)$/.exec(one.label) ?? [, '', one.label];
      const word = make('span', '', 'it'); word.append(make('em', before ?? ''), last);
      its.append(segs, ...(one.between ? [] : [word]), ...(one.tag ? [make('span', one.tag, 'tag')] : []));
      its.setAttribute('aria-label', one.between || !one.tag ? one.label : `${one.label}, ${one.out ? 'out as' : 'becomes'} ${one.tag}`);
      if (one.tag) hints(its, its.getAttribute('aria-label'), false);
      const box = make('div'); box.append(its); return box;
    }), gap(), fold('r'));
  }
  R.classList.toggle('open', open !== '');
  [...R.querySelectorAll('[data-name]')].forEach((its, i) => {
    const one = S.iterations[i];
    const hid = (i < at - 1 && open !== 'l') || (i > at + 1 && open !== 'r');
    its.parentNode.className = `${i === at ? 'main' : ''}${hid ? ' hid' : ''}${won?.line && won.name === one.name ? ' won' : ''}${i === cur ? ' live' : ''}`;
    its.tabIndex = hid ? -1 : 0;
    its.setAttribute('aria-pressed', i === at);
    const tag = its.querySelector('.tag');
    if (tag) tag.className = `tag${one.out && !waits(one) ? ` out${won?.name === one.name ? ' settle' : ''}` : ''}`;
    // One piece for each line, in the colour of its card: the furthest first, the optional ones at the end.
    const list = [false, true].flatMap((may) => one.cards.filter((card) => Boolean(card.may) === may).map((card) => [card, i === cur || card.state === 'done' ? hue(card) : '']).sort((a, b) => HUES.indexOf(a[1]) - HUES.indexOf(b[1])));
    // A line more or less opens or closes its piece.
    const segs = its.firstChild; const there = [...segs.querySelectorAll('i:not(.gone)')]; const fresh = !segs.childElementCount;
    segs.classList.toggle('many', list.length > 12);
    if (Boolean(segs.querySelector('.none')) !== !list.length) { if (list.length) segs.querySelector('.none').remove(); else segs.append(make('span', '', 'none')); }
    while (there.length < list.length) { const seg = make('i'); there.push(seg); segs.append(seg); if (!fresh) go(seg, [{ flexGrow: 0.01, opacity: 0 }, {}], 'give'); }
    for (const seg of there.splice(list.length)) { seg.classList.add('gone'); seg.card = null; const end = go(seg, [{}, { flexGrow: 0.01, opacity: 0 }], 'room', { fill: 'forwards' }); if (end) end.onfinish = () => seg.remove(); else seg.remove(); }
    there.forEach((seg, k) => { const [card, tone] = list[k]; const name = `${card.may ? 'may ' : ''}${tone}`; if (seg.className !== name) seg.className = name; seg.card = i === at ? card : null; });
  });
  const [before, after] = R.querySelectorAll('.gap'); before.hidden = at > 0; after.hidden = at < S.iterations.length - 1;
  for (const press of R.querySelectorAll('[data-fold]')) {
    const left = press.dataset.fold === 'l'; const n = Math.max(0, left ? at - 1 : S.iterations.length - 2 - at); const laid = open === press.dataset.fold;
    press.parentNode.classList.toggle('no', !n); press.firstChild.classList.toggle('none', !n); press.parentNode.classList.toggle('hid', laid);
    press.parentNode.classList.toggle('live', !laid && (left ? cur < at - 1 : cur > at + 1));
    put(press.lastChild, n ? `${n} ${left ? 'older' : 'later'}` : left ? '\u00a0' : 'Later');
    press.setAttribute('aria-expanded', laid); press.tabIndex = n && !laid ? 0 : -1;
  }
  // Laid out, it starts where one is.
  if (laidOut) R.scrollLeft = open === 'l' ? R.scrollWidth : 0;
  fade();
  if (was) slide(was, laidOut ? 'lay' : 'road');
}

/** Every change of the line is one movement: each part glides from where it was to where it belongs, what folds slips into its pile, and
 * what unfolds comes out of it. Measured is only before all has changed and after. */
let slides = [];
const nameOf = (el) => el.firstElementChild?.dataset.name ?? (el.classList.contains('gap') ? `gap ${el.nextElementSibling ? 'l' : 'r'}` : el.classList[1]);
function spots() {
  const R = $('road'); const edge = R.getBoundingClientRect(); const its = new Map();
  R.querySelectorAll(':scope>div').forEach((el, i) => { const { left, right, width } = el.getBoundingClientRect(); if (width > 4) its.set(nameOf(el), { el, i, tag: el.querySelector('.tag')?.getBoundingClientRect().left - left, x: left, w: width, main: el.classList.contains('main'), far: right < edge.left - 40 || left > edge.right + 40 }); });
  return its;
}
function slide(was, name) {
  const R = $('road'); const edge = R.getBoundingClientRect();
  slides.forEach((one) => one.cancel()); slides = []; R.querySelectorAll('.ghost').forEach((one) => one.remove());
  const now = spots(); const main = [...now.keys()].find((one) => now.get(one).main);
  const move = (el, frames, pace = name, more = { fill: 'backwards' }) => { const its = go(el, frames, pace, more); slides.push(its); return its; };
  const from = (x) => ({ transform: `translateX(${x}px)` }); const home = { transform: 'none' };
  const by = was.has(main) ? was.get(main).x - now.get(main).x : 0;
  for (const [id, to] of now) {
    const { el } = to; const old = was.get(id);
    if (old && !(old.far && to.far)) {
      if (Math.abs(old.x - to.x) > 0.5) move(el, [from(old.x - to.x), home]);
      const bar = el.querySelector('.segs, .pile, .none');
      if (bar && Math.abs(old.w - to.w) > 1) move(bar, [{ transform: `scaleX(${old.w / to.w})`, transformOrigin: '0 50%' }, { ...home, transformOrigin: '0 50%' }]);
      if (Math.abs(old.tag - to.tag) > 1) move(el.querySelector('.tag'), [from(old.tag - to.tag), home]);
      if (to.main && !old.main) move(el.querySelector('.it') ?? el, [{ opacity: 0 }, { opacity: 1 }]);
    } else if (!old && !to.far) {
      const x = was.has(open) ? was.get(open).x - to.x : by;
      move(el, [{ ...from(Math.max(-edge.width, Math.min(edge.width, x))), opacity: 0 }, { opacity: 1, offset: 0.6 }, { ...home, opacity: 1 }]);
    }
  }
  for (const [id, old] of was) {
    const { el } = old;
    if (now.has(id) || old.far || !el.firstElementChild) continue;
    const ghost = make('span', '', 'ghost'); const copy = el.firstElementChild.cloneNode(true);
    const to = old.i < (now.get(main)?.i ?? 0) ? now.get('l')?.x ?? edge.left : now.get('r')?.x ?? edge.right;
    ghost.setAttribute('aria-hidden', 'true'); ghost.inert = true; copy.removeAttribute('data-name'); copy.removeAttribute('data-fold');
    ghost.style.left = `${old.x - edge.left + R.scrollLeft}px`; ghost.style.width = `${old.w}px`; ghost.append(copy); R.append(ghost);
    move(ghost, [{ ...home, opacity: 1 }, { ...from(to - old.x), opacity: 0 }], 'fold', { fill: 'forwards' }).onfinish = () => ghost.remove();
  }
}

// A piece of the line belongs to a card: pointing at it lights the card, pressing it leads there. Never the other way round.
let twin = null; let twinT; let stays = 0; // until when a card that was led to stays lit
function pair(card, ms = 100) {
  clearTimeout(twinT);
  twinT = setTimeout(() => {
    const was = twin && cards.get(twin); twin = card?.id ?? null; const now = twin && cards.get(twin);
    if (was) paint(was); if (now) paint(now);
  }, card ? ms : Math.max(ms, stays - performance.now()));
}
function leadTo(card) {
  const one = cards.get(card.id);
  if (!one) return;
  unhint();
  const col = one.el.parentNode; const at = col.parentNode.getBoundingClientRect(); const behavior = still.matches ? 'auto' : 'smooth';
  if (col.scrollHeight > col.clientHeight) col.scrollTo({ top: one.el.offsetTop - (col.clientHeight - one.el.offsetHeight) / 2, behavior });
  if (at.top < 0 || at.bottom > innerHeight) col.parentNode.scrollIntoView({ block: 'center', behavior });
  stays = 0; pair(card, 0);
  setTimeout(() => { stays = performance.now() + 2000; pair(null); }, 10);
}
$('road').addEventListener('pointerover', (event) => { if (event.pointerType !== 'touch' && !grab?.on) { const card = event.target.closest('.main .segs i')?.card; if (card?.id !== twin) pair(card); } });
$('road').addEventListener('pointerleave', () => { if (twin) pair(null, 100); });

// Laid out, the line is held and pulled, runs on a little when let go, and the wheel moves it too.
let grab = null; let pulled = false; let run = 0;
/** It fades where it goes on. */
function fade() { const R = $('road'); const [left, right] = open ? [R.scrollLeft, R.scrollWidth - R.clientWidth - R.scrollLeft] : [0, 0]; R.style.setProperty('--fl', `${Math.max(0, Math.min(56, left))}px`); R.style.setProperty('--fr', `${Math.max(0, Math.min(56, right))}px`); }
/** Lays a fold out, or puts it back. */
function lie(side) { open = side; cancelAnimationFrame(run); frame(); }
{
  const R = $('road');
  const by = (x) => { R.scrollLeft -= x; };
  R.ondragstart = () => false;
  R.addEventListener('scroll', fade, { passive: true });
  // Pressing anywhere else folds it again.
  document.addEventListener('click', (event) => { if (open && !pulled && !R.contains(event.target)) lie(''); });
  R.onpointerdown = (event) => { pulled = false; cancelAnimationFrame(run); if (event.isPrimary && !event.button && (event.pointerType === 'mouse' || !open)) grab = { from: event.clientX, at: event.clientX, time: event.timeStamp, speed: 0, on: false }; };
  addEventListener('pointermove', (event) => {
    if (!grab) return;
    if (!event.buttons) { grab = null; R.classList.remove('held'); return; }
    const x = event.clientX - grab.at;
    if (!grab.on) {
      if (Math.abs(event.clientX - grab.from) < 6) return;
      if (!open) { const side = x > 0 ? 'l' : 'r'; if (R.querySelector(`.fold.${side}`).classList.contains('no')) return; lie(side); }
      grab.on = true; R.classList.add('held'); getSelection()?.removeAllRanges();
    }
    by(x);
    const time = Math.max(1, event.timeStamp - grab.time);
    Object.assign(grab, { speed: grab.speed * 0.6 + (x / time) * 0.4, at: event.clientX, time: event.timeStamp });
  });
  // A finger that goes on to scroll the page lets go of it.
  addEventListener('pointercancel', () => { grab = null; R.classList.remove('held'); });
  addEventListener('pointerup', (event) => {
    const its = grab; grab = null; R.classList.remove('held');
    if (!its?.on) return;
    // The press that ends a pull opens nothing.
    pulled = true; setTimeout(() => { pulled = false; }, 60);
    if (still.matches || event.timeStamp - its.time > 80) return;
    let speed = its.speed * 1.25; let last = performance.now();
    const on = (now) => { const time = Math.min(40, now - last); last = now; by(speed * time); speed *= 0.996 ** time; if (Math.abs(speed) > 0.03 && open) run = requestAnimationFrame(on); };
    run = requestAnimationFrame(on);
  });
  R.addEventListener('wheel', (event) => { if (!open || event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return; event.preventDefault(); cancelAnimationFrame(run); by(-event.deltaY); }, { passive: false });
}
$('road').onclick = (event) => {
  const one = event.target.closest('button');
  if (pulled || !one) return;
  const piece = !open && event.target.closest('.main .segs i')?.card;
  if (piece) { leadTo(piece); return; }
  if (one.dataset.fold) { lie(open === one.dataset.fold ? '' : one.dataset.fold); return; }
  const index = (name) => S.iterations.findIndex((its) => its.name === name);
  const was = shown().name;
  won = null;
  if (one.dataset.name === was) { if (open) lie(''); return; }
  open = ''; show(one.dataset.name, index(one.dataset.name) < index(was) ? -1 : 1);
};
