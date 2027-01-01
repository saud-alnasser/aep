// One picture or film in full: the wheel, two fingers, a double press or the buttons zoom, dragging moves it, the arrows lead to the next.
let lens = { z: 1, x: 0, y: 0, i: 0 };
const fingers = new Map();
const picture = () => $('full').querySelector('.stage:not(.ghost) .media:not(.film)');
function place(soft) {
  const it = picture(); const stage = $('full').querySelector('.stage:not(.ghost)');
  if (!it) return;
  const most = (size, room) => Math.max(0, (size * lens.z - room) / 2 + (lens.z > 1 ? 40 : 0));
  const [X, Y] = [most(it.offsetWidth, stage.clientWidth), most(it.offsetHeight, stage.clientHeight)];
  lens.x = Math.max(-X, Math.min(X, lens.x)); lens.y = Math.max(-Y, Math.min(Y, lens.y));
  it.style.transition = soft && !still.matches ? 'transform var(--swap)' : 'none';
  it.style.setProperty('--z', lens.z);
  it.style.transform = `translate(${lens.x}px,${lens.y}px) scale(${lens.z})`;
  $('full').querySelector('.wide').textContent = `${Math.round(lens.z * 100)}%`;
  stage.classList.toggle('zoomed', lens.z > 1);
}
/** Zooms around a point, counted from the middle. */
function zoom(to, x = 0, y = 0, soft = false) {
  const z = Math.max(1, Math.min(8, to)); const k = z / lens.z;
  Object.assign(lens, z === 1 ? { x: 0, y: 0 } : { x: x - (x - lens.x) * k, y: y - (y - lens.y) * k }, { z });
  place(soft);
}
/** What is said of the picture or film in full. */
let spotAt = -1;
const inFull = () => {
  const card = current(); const name = card?.files?.[lens.i]?.name;
  if (!name) return null;
  const shot = saidOf(card)?.shots[name];
  return { card, name, pins: shot?.pins ?? [], unit: spotAt < 0 ? shot : shot?.pins[spotAt], get shot() { return sayOf(card).shots[name] ??= { text: '', how: '', pins: [] }; } };
};
/** A spot that nothing was said of is gone. */
function tidy() { const its = inFull(); if (its?.pins.some((pin) => !filled(pin))) { its.shot.pins = its.pins.filter(filled); store(); } }
function pins() {
  const its = inFull(); const it = picture();
  if (!its || !it) return;
  const old = [...it.querySelectorAll('.pin')].filter(lasts);
  old.forEach((one) => { if (!its.pins.includes(one.pin)) gone(one); });
  its.pins.forEach((pin, i) => { const was = old.find((one) => one.pin === pin); const one = was ?? make('button'); one.pin = pin; one.textContent = i + 1; one.className = `pin${i === spotAt ? ' at' : ''}`; one.type = 'button'; one.dataset.pin = i; one.style.left = `${pin.x * 100}%`; one.style.top = `${pin.y * 100}%`; one.setAttribute('aria-label', `Spot ${i + 1}`); if (!was) { it.append(one); go(one, [{ opacity: 0, scale: 0.3 }, {}], 'pop'); } });
}
function talk() {
  const its = inFull(); const foot = $('full').querySelector('.foot');
  if (!its || !foot) return;
  const film = $('full').querySelector('.stage:not(.ghost) video'); const pin = its.pins[spotAt]; const of = its.card.files[lens.i]?.at;
  const put = (text) => {
    const unit = pin ?? its.shot;
    if (film && text && !unit.text) { film.pause(); unit.time = Math.round(film.currentTime * 10) / 10; }
    its.shot.of = of;
    change(unit, () => { unit.text = text; });
  };
  const was = foot.querySelector('.say')?.getBoundingClientRect().height;
  const what = JSON.stringify([its.card.id, its.card.files[lens.i]?.name, spotAt]); hear?.back(what);
  foot.replaceChildren(box(what, pin ? `What about spot ${spotAt + 1}?` : film ? 'Say something about this moment' : 'Say something, or press a spot', (pin ?? its.unit)?.text ?? '', put, async () => {
    const which = JSON.stringify([its.card.id, lens.i, spotAt]);
    if (hear) { await hear.stop(); await seen(); if (!$('full').open || JSON.stringify([current()?.id, lens.i, spotAt]) !== which) return; }
    const unit = inFull()?.unit;
    if (unit) save(its.card, unit);
    if (spotAt >= 0) point(-1); else closeFull();
  }));
  foot.firstChild.ready(was);
  if (typing()) foot.querySelector('textarea').focus({ preventScroll: true });
}
/** Goes to one spot, or with -1 to the whole. */
function point(i) { const its = inFull(); const pin = its?.pins[i]; if (hear && its?.unit) save(its.card, its.unit); tidy(); spotAt = pin ? inFull().pins.indexOf(pin) : -1; pins(); talk(); }
/** From the small picture to the large one, and back. */
function small() {
  const one = $('pane').querySelector(`[data-shot="${lens.i}"]>:is(img,video)`); const it = $('full').querySelector('.media');
  if (!one || !it || lens.z > 1) return null;
  const [a, b] = [one.getBoundingClientRect(), it.getBoundingClientRect()];
  return b.width && a.width ? `translate(${a.left + a.width / 2 - b.left - b.width / 2}px,${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${a.width / b.width})` : null;
}
let closing = false;
function closeFull(from = 'none') {
  const F = $('full');
  if (closing || !F.open) return;
  const end = () => { closing = false; F.close(); };
  const its = go(F, [{}, { opacity: 0 }], 'unfull', { fill: 'forwards' });
  if (!its) { end(); return; }
  closing = true;
  const to = small(); if (to) go(F.querySelector('.media'), [{ transform: from }, { transform: to }], 'unfull', { fill: 'forwards' });
  its.onfinish = () => { end(); its.cancel(); };
}
$('full').oncancel = (event) => { event.preventDefault(); closeFull(); };
function full(to, way = 0) {
  if (closing) return;
  if ($('full').open) { const its = inFull(); if (hear && its?.unit) save(its.card, its.unit); tidy(); }
  spotAt = -1;
  const F = $('full'); const card = current();
  if (!card?.files) { closeFull(); return; }
  const n = card.files.length; const i = (to + n) % n;
  lens = { z: 1, x: 0, y: 0, i, of: `${card.id} ${card.files[i].name}` }; fingers.clear();
  const film = FILM.test(card.files[i].name); const word = called(card.files)[i];
  const head = bar(word, make('span', n > 1 ? `${i + 1} of ${n}` : ''));
  const stage = make('div', '', 'stage'); stage.tabIndex = -1; const box = make('div', '', `media${film ? ' film' : ''}`); stage.append(box);
  const one = make(film ? 'video' : 'img'); one.src = where(card, i);
  if (film) one.controls = one.loop = one.autoplay = true; else { one.alt = word; one.draggable = false; }
  box.append(one);
  const whole = button('Whole picture', '', 'fit', 'wide'); whole.textContent = '100%';
  const nav = make('nav');
  nav.append(...(n > 1 ? [button('Previous', ARROW[0], '-1')] : []), ...(film ? [] : [button('Zoom out', '<path d="M6 12h12"/>', 'out'), whole, button('Zoom in', '<path d="M6 12h12M12 6v12"/>', 'in')]), ...(n > 1 ? [button('Next', ARROW[1], '1')] : []));
  // The picture that was here goes off itself: a copy of it would have to load first.
  const old = way && F.querySelector('.stage:not(.ghost)'); if (old) gone(old, { transform: `translateX(${-30 * way}px)` }, 'off');
  [...F.children].forEach((one) => { if (lasts(one)) one.remove(); });
  F.prepend(head, stage, make('div', '', 'foot'), ...(nav.firstChild ? [nav] : []));
  F.setAttribute('aria-label', word);
  const first = !F.open;
  if (first) F.showModal();
  stage.focus();
  const show = () => { const from = first && small(); if (from) go(box, [{ transform: from }, {}], 'full'); else go(box, [{ opacity: 0, transform: `translateX(${30 * way}px)` }, {}], 'swap'); };
  if (first) go(F, [{ opacity: 0 }, {}], 'swap');
  if (film || one.complete) show(); else { box.style.opacity = 0; one.onload = one.onerror = () => { box.style.opacity = ''; show(); }; }
  pins(); talk();
}
/** At its whole size a finger takes the picture along: sideways to the next one, down to close. */
let sway = null; let swayed = 0;
function pull(x, y, time) {
  if (!sway) { if (Math.hypot(x, y) < 9) return; sway = { side: Math.abs(x) > Math.abs(y), by: 0, time, speed: 0 }; }
  const F = $('full'); const several = F.querySelector('[data-do="1"]');
  const by = sway.side ? (several ? x : x / 5) : y < 0 ? y / 5 : y;
  Object.assign(sway, { speed: sway.speed * 0.5 + (by - sway.by) / Math.max(1, time - sway.time) * 0.5, by, time });
  F.querySelector('.stage:not(.ghost) .media').style.transform = sway.side ? `translateX(${by}px)` : `translateY(${by}px) scale(${1 - Math.max(0, by) / 1400})`;
  if (!sway.side) F.style.background = `rgb(18 18 18/${Math.max(0.35, 0.96 - Math.max(0, by) / 420)})`;
}
function letGo(ends) {
  const its = sway; sway = null;
  if (!its) return false;
  const F = $('full'); const it = F.querySelector('.stage:not(.ghost) .media'); const from = it.style.transform; const { by, speed, side } = its;
  it.style.transform = '';
  if (ends && !side && (by > 110 || (speed > 0.5 && by > 20))) { closeFull(from); return true; }
  F.style.background = '';
  if (ends && side && F.querySelector('[data-do="1"]') && (Math.abs(by) > innerWidth * 0.28 || (Math.abs(speed) > 0.45 && speed * by > 0))) { it.style.transform = from; full(lens.i + (by < 0 ? 1 : -1), by < 0 ? 1 : -1); } else go(it, [{ transform: from }, { transform: 'none' }], 'room');
  return true;
}
$('full').onclick = (event) => {
  if (closing || performance.now() < swayed) return;
  const act = event.target.closest('[data-do]')?.dataset.do;
  if (event.target.closest('.pin')) { point(Number(event.target.closest('.pin').dataset.pin)); return; }
  if (act === 'x' || (!act && event.target.classList.contains('stage') && lens.z === 1)) closeFull();
  else if (act === 'in') zoom(lens.z * 1.5, 0, 0, true);
  else if (act === 'out') zoom(lens.z / 1.5, 0, 0, true);
  else if (act === 'fit') zoom(1, 0, 0, true);
  else if (act) full(lens.i + Number(act), Number(act));
};
$('full').onclose = () => { $('full').style.background = ''; sway = null; $('pane').querySelector('.say')?.carry?.(); tidy(); spotAt = -1; $('full').replaceChildren(); count(); $('pane').querySelector(typing() ? 'textarea' : `[data-shot="${lens.i}"]`)?.focus({ preventScroll: true }); };
$('full').onkeydown = (event) => {
  const { key, target } = event;
  if (target.value) return;
  if (/^Arrow(Left|Right)$/.test(key) && !target.matches('video')) { if ($('full').querySelector('[data-do="1"]')) full(lens.i + (key === 'ArrowRight' ? 1 : -1), key === 'ArrowRight' ? 1 : -1); return; }
  const to = { '+': lens.z * 1.5, '=': lens.z * 1.5, '-': lens.z / 1.5, 0: 1 }[key];
  if (to && picture()) { event.preventDefault(); zoom(to, 0, 0, true); }
};
const middle = (x, y) => { const at = $('full').querySelector('.stage:not(.ghost)').getBoundingClientRect(); return [x - at.left - at.width / 2, y - at.top - at.height / 2]; };
$('full').addEventListener('wheel', (event) => { if (!picture()) return; event.preventDefault(); zoom(lens.z * Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.0022)), ...middle(event.clientX, event.clientY)); }, { passive: false });
$('full').ondblclick = (event) => { if (picture() && event.target.closest('.stage')) { point(-1); zoom(lens.z > 1 ? 1 : 2.5, ...middle(event.clientX, event.clientY), true); } };
let down = null;
$('full').onpointerdown = (event) => { if (closing || !$('full').querySelector('.media') || !event.target.closest('.stage') || event.target.closest('.pin')) return; if (!picture() && event.pointerType !== 'touch') return; fingers.set(event.pointerId, [event.clientX, event.clientY]); if (fingers.size > 1) letGo(false); down = fingers.size > 1 ? null : [event.clientX, event.clientY]; if (lens.z > 1 || fingers.size > 1) event.target.setPointerCapture(event.pointerId); };
$('full').onpointermove = (event) => {
  const old = fingers.get(event.pointerId); if (!old) return;
  const now = [event.clientX, event.clientY]; const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  if (fingers.size === 2 && picture()) { const other = [...fingers].find(([id]) => id !== event.pointerId)[1]; zoom(lens.z * far(now, other) / (far(old, other) || 1), ...middle((now[0] + other[0]) / 2, (now[1] + other[1]) / 2)); } else if (lens.z > 1) { lens.x += now[0] - old[0]; lens.y += now[1] - old[1]; place(); } else if (event.pointerType === 'touch' && down) pull(now[0] - down[0], now[1] - down[1], event.timeStamp);
  fingers.set(event.pointerId, now);
};
$('full').onpointercancel = (event) => { fingers.delete(event.pointerId); down = null; letGo(false); };
// A press that didn't move marks the spot.
$('full').onpointerup = (event) => {
  fingers.delete(event.pointerId);
  if (letGo(true)) { down = null; swayed = performance.now() + 80; return; }
  if (!down || !picture() || Math.hypot(event.clientX - down[0], event.clientY - down[1]) > 5) return;
  down = null;
  const at = picture().getBoundingClientRect(); const [x, y] = [(event.clientX - at.left) / at.width, (event.clientY - at.top) / at.height];
  if (x < 0 || y < 0 || x > 1 || y > 1) return;
  const its = inFull(); if (hear && its.unit) save(its.card, its.unit);
  tidy(); inFull().shot.pins.push({ x, y, text: '', how: '' });
  setTimeout(() => { const now = inFull(); if (now) { spotAt = now.pins.length - 1; pins(); talk(); } });
};
addEventListener('resize', () => { if ($('full').open) place(); });
