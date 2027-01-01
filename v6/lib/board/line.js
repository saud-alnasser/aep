/** The iterations in a line: folded, one before, the one that is looked at, one after, folded. At either end the place stays, dotted, so that the middle never jumps. */
function road(version) {
  const R = $('road');
  const key = JSON.stringify(S.iterations.map((one) => [one.name, one.label, one.tag, one.cards.length]));
  if (R.dataset.key !== key) {
    R.dataset.key = key;
    const fold = (side) => { const its = make('div', '', `fold ${side}`); const press = make('button'); const pile = make('span', '', 'pile'); press.type = 'button'; press.dataset.fold = side; pile.append(make('i'), make('i'), make('i')); press.append(pile, make('span')); its.append(press); return its; };
    const gap = () => { const its = make('div', '', 'gap'); its.append(make('span', '', 'none')); return its; };
    R.replaceChildren(fold('l'), gap(), ...S.iterations.map((one) => {
      const its = make('button'); its.type = 'button'; its.dataset.name = one.name;
      const segs = make('span', '', `segs${one.cards.length > 12 ? ' many' : ''}`);
      segs.append(...one.cards.map(() => make('i')), ...(one.cards.length ? [] : [make('span', '', 'none')]));
      const [, before, last] = /^(.* )?(\S+)$/.exec(one.label) ?? [, '', one.label];
      const word = make('span', '', 'it'); word.append(make('em', before ?? ''), last);
      its.append(segs, ...(one.between ? [] : [word]), ...(one.tag ? [make('span', one.tag, 'tag')] : []));
      its.setAttribute('aria-label', one.between || !one.tag ? one.label : `${one.label}, ${one.out ? 'out as' : 'becomes'} ${one.tag}`);
      if (one.tag) hints(its, its.getAttribute('aria-label'), false);
      const box = make('div'); box.append(its); return box;
    }), gap(), fold('r'));
  }
  const at = S.iterations.indexOf(version); const cur = S.iterations.findIndex((one) => one.name === S.current);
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
    if (list.length) [...its.firstChild.children].forEach((seg, k) => { const [card, tone] = list[k]; const name = `${card.may ? 'may ' : ''}${tone}`; if (seg.className !== name) seg.className = name; seg.card = i === at ? card : null; });
  });
  const [before, after] = R.querySelectorAll('.gap'); before.hidden = at > 0; after.hidden = at < S.iterations.length - 1;
  for (const press of R.querySelectorAll('[data-fold]')) {
    const left = press.dataset.fold === 'l'; const n = Math.max(0, left ? at - 1 : S.iterations.length - 2 - at); const laid = open === press.dataset.fold;
    press.parentNode.classList.toggle('no', !n); press.firstChild.classList.toggle('none', !n); press.parentNode.classList.toggle('hid', laid);
    press.parentNode.classList.toggle('live', !laid && (left ? cur < at - 1 : cur > at + 1));
    press.lastChild.textContent = n ? `${n} ${left ? 'older' : 'later'}` : left ? '\u00a0' : 'Later';
    press.setAttribute('aria-expanded', laid); press.tabIndex = n && !laid ? 0 : -1;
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

// Laid out, the line starts where one is. From there it is held and pulled, runs on a little when let go, and the wheel moves it too.
let pull = 0; let settles = 0; let grab = null; let pulled = false; let run = 0;
/** It fades where it goes on. */
function fade() { const R = $('road'); R.style.setProperty('--fl', `${Math.min(56, R.scrollLeft)}px`); R.style.setProperty('--fr', `${Math.min(56, Math.max(0, R.scrollWidth - R.clientWidth - R.scrollLeft))}px`); }
function stay() {
  const R = $('road');
  if (!open) return;
  R.scrollLeft = (open === 'l' ? R.scrollWidth - R.clientWidth : 0) - pull;
  fade();
  if (performance.now() < settles) requestAnimationFrame(stay);
}
/** Lays a fold out, or puts it back. */
function lie(side) {
  open = side; pull = 0; cancelAnimationFrame(run); settles = performance.now() + (still.matches ? 30 : 660);
  frame();
  if (open) requestAnimationFrame(stay); else $('road').scrollLeft = 0;
}
{
  const R = $('road');
  const by = (x) => { if (performance.now() < settles) pull += x; else R.scrollLeft -= x; };
  R.ondragstart = () => false;
  R.addEventListener('scroll', fade, { passive: true });
  // Pressing anywhere else folds it again.
  document.addEventListener('click', (event) => { if (open && !pulled && !R.contains(event.target)) lie(''); });
  R.onpointerdown = (event) => { pulled = false; cancelAnimationFrame(run); if (event.pointerType === 'mouse' && !event.button) grab = { from: event.clientX, at: event.clientX, time: event.timeStamp, speed: 0, on: false }; };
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
  const was = shown().name; const laid = open !== '';
  won = null;
  if (laid) lie('');
  if (one.dataset.name !== was) show(one.dataset.name, index(one.dataset.name) < index(was) ? -1 : 1);
};
