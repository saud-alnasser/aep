/** The cards whose thing stands in the pane, of whichever iteration: first those in the lanes, in their order. */
const asking = () => [...S.iterations.flatMap((one) => one.cards), ...S.loose].filter((card) => card.look && (home || card.look === 'ask' || (card.look === 'app' && web(card.tries)))).map((card) => [cards.get(card.id)?.el.offsetTop ?? 1e9, card]).sort((a, b) => a[0] - b[0]).map(([, card]) => card);
/** Its card, as long as it still wants something, or as it was while somebody still answers that. */
const current = () => paned?.held ?? asking().find((one) => one.id === paned?.id);
/** Whether somebody is writing or talking in one of its boxes. */
const busy = () => Boolean(hear || document.activeElement?.closest?.(':is(#pane,#full) .say')?.querySelector('textarea').value.trim());
/** What waits still, but for what is looked at. */
const unsaid = () => asking().filter((card) => !answered(card) && card.id !== paned?.id);
/** What they are called, so that they can be named by voice. */
const called = (files) => { const n = { Film: 0, Draft: 0 }; return files.map(({ name }) => { if (files.length === 1) return name; const kind = FILM.test(name) ? 'Film' : 'Draft'; n[kind] += 1; return `${kind} ${n[kind]}`; }); };
const where = (card, i) => `/file?${encodeURIComponent(card.id)}&${i}&${card.files[i].at}`;
const question = (text) => { const its = make('p', text, `q${text.length > 160 ? ' long' : ''}`); its.dir = 'auto'; return its; };
// A film is fetched only when it comes into view; a picture does that by itself.
const inView = new IntersectionObserver((list) => { for (const { target, isIntersecting } of list) if (isIntersecting) { inView.unobserve(target); target.src = target.dataset.src; } });
const GONE = 'It is not there any more.';
const VIEW = {
  // Claude's own question, as its card in the chat shows it.
  ask: (card) => card.asks.flatMap(({ text, options }, q) => {
    const list = make('div', '', 'opts'); list.setAttribute('role', 'group'); list.setAttribute('aria-label', text);
    list.append(...options.map(({ label, about: more, best }, i) => {
      const its = make('button', '', 'opt'); its.type = 'button'; its.dir = 'auto'; its.dataset.q = q; its.dataset.pick = i; its.setAttribute('aria-pressed', saidOf(card)?.picks[q] === label);
      const words = make('span'); words.append(make('b', label), ...(best ? [make('em', 'Recommended')] : []), ...(more ? [make('small', more)] : []));
      its.append(make('span', String(i + 1), 'nr'), words, draw('<path d="M5 12h13M13 6.5l5.5 5.5-5.5 5.5"/>'));
      return its;
    }));
    return options.length ? [question(text), list] : [question(text)];
  }),
  pic: (card) => {
    const list = make('div', '', 'two'); const names = called(card.files);
    list.append(...card.files.map(({ name }, i) => {
      const film = FILM.test(name); const its = make('button', '', `shot${film ? ' film' : ''}`); its.type = 'button'; its.dataset.shot = i; its.setAttribute('aria-label', `Open ${names[i]}`);
      const one = make(film ? 'video' : 'img');
      if (film) { one.muted = true; one.preload = 'metadata'; one.dataset.src = where(card, i); inView.observe(one); } else { one.loading = 'lazy'; one.alt = ''; one.src = where(card, i); one.onload = () => come(one, {}, 'swap'); }
      const word = line('span', names[i]); if (card.files.length > 1) hints(word, name, false);
      its.append(one, ...(film ? [draw('<path class="full" d="M9 6.5v11l9-5.5z"/>')] : /\.gif$/i.test(name) ? [make('em', 'GIF')] : []), word);
      return its;
    }));
    return [list];
  },
  doc: (card) => card.files.flatMap(({ name }, i) => {
    if (/\.pdf$/i.test(name)) return [out(make('a', name), where(card, i))];
    const text = make('pre'); text.dir = 'auto';
    fetch(where(card, i)).then((its) => (its.ok ? its.text() : GONE), () => GONE).then((its) => { text.textContent = its; come(text, {}, 'swap'); });
    return [...(card.files.length > 1 ? [make('h3', name)] : []), text];
  }),
  app: (card) => {
    if (card.cant) return [make('p', card.cant, 'why')];
    const url = web(card.tries); const at = `/view?${encodeURIComponent(card.id)}`;
    if (!home) return [out(make('a', 'Open it'), url)];
    const its = make('p', 'Opening…', 'why');
    fetch(at).then(({ ok, status }) => {
      if (!its.isConnected) return;
      if (ok) { const one = make('iframe'); one.title = card.title; one.src = at; its.replaceWith(one); come(one, {}, 'pane'); } else if (status === 409 && url) { its.textContent = 'This one opens only in a window of its own.'; its.after(out(make('a', 'Open it'), url)); } else its.textContent = GONE;
    }, () => { its.textContent = GONE; });
    return [its];
  },
};
const HINT = { ask: 'Or say it in your own words', pic: 'Say something, or press a picture', doc: 'What do you think?', app: 'What do you think?' };
const remember = (id) => { try { if (id) sessionStorage.setItem(`pane ${S.id}`, id); else sessionStorage.removeItem(`pane ${S.id}`); } catch { /* a browser that keeps nothing */ } };
/** Shows what a card wants looked at, or puts it away where it stands there already. */
function pane(card, on = false) {
  unhint(); shut();
  const was = current();
  if (was?.id === card.id) { if (!on) unpane(); return; }
  // Another card ends the talk. Its last words still go to the one they were said of.
  hear?.stop();
  // The next one comes from the side where its dot stands.
  const P = $('pane'); const list = asking(); const way = paned && (list.indexOf(card) < paned.n ? -1 : 1); const tall = paned && P.offsetHeight;
  if (way) gone(P.querySelector('.body:not(.ghost)'), { transform: `translateX(${-14 * way}px)` }, 'off');
  paned = { id: card.id, top: way ? paned.top : undefined };
  fillPane(card);
  P.classList.remove('shut'); P.inert = false;
  if (way) go(P.querySelector('.body:not(.ghost)'), [{ opacity: 0, transform: `translateX(${18 * way}px)` }, {}], 'turn', { delay: 60, fill: 'backwards' });
  if (tall && tall !== P.offsetHeight) go(P, [{ height: `${tall}px` }, { height: `${P.offsetHeight}px` }], 'turn');
  $('heard').textContent = `${card.title}: ${card.wants ?? card.asks?.[0]?.text ?? ''}`;
  for (const one of cards.values()) one.el.classList.toggle('shown', one.card.id === card.id);
  remember(card.id);
  if (on && typing()) P.querySelector('textarea').focus({ preventScroll: true });
}
function unpane(forget = true) {
  if (!paned) return;
  deliver();
  const back = $('pane').contains(document.activeElement) && cards.get(paned.id)?.el.querySelector('.start');
  paned = null;
  const P = $('pane'); P.classList.add('shut'); P.inert = true;
  // It keeps what it shows until it is out of sight.
  setTimeout(() => { if (!paned) { P.replaceChildren(); P.classList.remove('big'); } }, still.matches ? 0 : pace('unpane').duration);
  for (const one of cards.values()) one.el.classList.remove('shown');
  if (forget) remember(null);
  if (back) back.focus({ preventScroll: true });
}
function fillPane(card) {
  const P = $('pane'); const list = asking(); const at = list.findIndex((one) => one.id === card.id);
  paned.n = at < 0 ? paned.n ?? 0 : at; paned.card = card;
  const key = JSON.stringify([card.title, card.look, card.wants, card.asks, card.files, card.tries, card.cant]);
  const kind = JSON.stringify([about(card), card.look, Boolean(door?.listen)]);
  const top = JSON.stringify([card.title, card.tries, list.map((one) => [one.id, one.title])]);
  // How many wait may change beside a thing that is being looked at: that one stays as it is.
  if (paned.top !== top) { if (!paned.top) P.replaceChildren(); paneBar(card, list, P); paned.top = top; }
  if (paned.key !== key) {
    const other = Boolean(paned.key); paned.key = key;
    const body = make('div', '', 'body');
    if (card.wants) body.append(question(big(card.wants)));
    body.append(...VIEW[card.look](card));
    P.querySelectorAll(':scope>.body:not(.ghost)').forEach((its) => its.remove()); P.querySelector('.bar-top').after(body);
    if (other) come(body, {}, 'swap');
    P.setAttribute('aria-label', card.title);
  }
  // The box somebody writes in stays, whatever else is made anew.
  if (paned.box !== kind && !(paned.about === about(card) && P.querySelector(':scope>.say') && busy())) {
    paned.box = kind; paned.about = about(card);
    const words = P.querySelector('textarea') === document.activeElement;
    hear?.back(card.id);
    const say = box(card.id, HINT[card.look], saidOf(card)?.text ?? '', (text) => change(sayOf(card), (its) => { its.text = text; }), onward);
    const old = P.querySelector(':scope>.say'); const was = old?.getBoundingClientRect().height;
    old?.remove(); P.querySelector('.body:not(.ghost)').after(say);
    say.ready(was);
    if (words) say.querySelector('textarea').focus({ preventScroll: true });
  }
  leftover(card);
  count();
}
/** What they said before the card asked this, or of a card that asks nothing any more: nothing of it goes or stays away unseen. */
function leftover(card) {
  const P = $('pane'); const body = P.querySelector('.body:not(.ghost)'); if (!paned || !body) return;
  const list = lefts().filter(({ id, its, alone }) => unitsIn(its).some(unsent) && (id === card.id || (alone && long(its)))).sort((a, b) => (b.id === card.id) - (a.id === card.id));
  const key = JSON.stringify([Boolean(paned.held), list.map(({ id, key: its, its: { text, shots, picks, how } }) => [id, its, text, shots, picks, how])]);
  if (body.dataset.left === key) return;
  body.dataset.left = key; body.querySelector('.lefts')?.remove();
  if (!list.length && !paned.held) return;
  const all = make('div', '', 'lefts'); all.setAttribute('role', 'status');
  if (paned.held) all.append(make('p', 'It no longer asks this. What you write still goes with it.'));
  for (const one of list) {
    const own = one.id === card.id; const draft = unitsIn(one.its).some((unit) => unsent(unit) && !unit.how);
    const row = make('div', '', 'left'); Object.assign(row.dataset, { id: one.id, key: one.key });
    const text = make('p', `${draft ? 'You had written' : 'You had answered'}${own ? '' : ` about “${one.its.card.title}”`}: “${brevity(one.its)}”${draft ? '' : '. It goes along.'}`); text.dir = 'auto';
    const act = (word, go) => { const its = make('button', word); its.type = 'button'; its.onclick = () => { go(); store(); leftover(card); count(); }; return its; };
    row.append(text);
    if (own && !paned.held) row.append(act('Use it here', () => {
      const area = P.querySelector(':scope>.say textarea'); const more = spoken(one.its, unsent).join('\n'); unsay(one);
      area.value = [area.value.trim(), more].filter(Boolean).join('\n'); area.setSelectionRange(area.value.length, area.value.length); area.dispatchEvent(new Event('input'));
      if (typing()) area.focus({ preventScroll: true });
    })); else if (draft && !own) row.append(act('Send it along', () => along(one)));
    row.append(act('Drop it', () => unsay(one)));
    all.append(row);
  }
  body.prepend(all); come(all, {}, 'swap');
}
/** The way to a window of its own. */
function aside(card) {
  const its = card.look === 'app' && !card.cant && web(card.tries) && out(make('a', '', 'icon'), card.tries);
  if (its) { its.setAttribute('aria-label', 'Open in a window of its own'); its.append(draw('<path d="M13 5h6v6M19 5l-8 8M11 6H6v12h12v-5"/>')); }
  return its;
}
/** A dot for each thing that waits, blue once it is answered; where they are too many for that, how many. */
function paneBar(card, list, P) {
  const old = P.querySelector('.bar-top'); const ids = JSON.stringify(list.map((one) => [one.id, one.title])); const away = aside(card);
  // The same things wait: it stays, and only what it says of this one changes.
  if (old?.dataset.ids === ids) {
    put(old.firstChild, card.title); const row = old.querySelector('.row'); const was = old.querySelector('a');
    if (list.length > 9) put(row, `${paned.n + 1} of ${list.length}`); else [...row?.children ?? []].forEach((its, i) => its.setAttribute('aria-current', i === paned.n));
    if (away && !was) { old.querySelector('[data-do=big]').before(away); come(away); } else if (away) was.href = away.href; else gone(was);
    return;
  }
  const row = make('span', list.length > 9 ? `${paned.n + 1} of ${list.length}` : '', 'row');
  if (list.length <= 9) row.append(...list.map((one, i) => { const its = make('button'); its.type = 'button'; its.dataset.at = i; its.setAttribute('aria-label', one.title); its.setAttribute('aria-current', i === paned.n); hints(its, one.title, false); its.append(make('span', '', 'dot')); return its; }));
  const several = list.length > 1;
  const its = bar(card.title, ...(several ? [button('Previous', ARROW[0], '-1'), row, button('Next', ARROW[1], '1')] : []), away, button($('pane').classList.contains('big') ? 'Smaller' : 'Larger', '<path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/>', 'big'));
  // Who stands on a button of it stays on it.
  const held = document.activeElement?.closest('#pane .bar-top') && document.activeElement.dataset.do;
  if (held) requestAnimationFrame(() => its.querySelector(`[data-do="${held}"]`)?.focus({ preventScroll: true }));
  its.dataset.ids = ids;
  if (old) { old.replaceWith(its); come(row, {}, 'swap'); } else P.prepend(its);
}
/** What is answered shows its dot, and the arrow stands there as long as there is an answer. */
function count() {
  const card = current(); const whole = $('full').open;
  const arrow = $(whole ? 'full' : 'pane').querySelector('.send'); const list = asking(); const its = card && saidOf(card);
  if (!card) return;
  const units = whole ? [inFull()?.unit] : unitsOf(card);
  // While somebody talks it is there already, pale, and waits for the first word.
  if (arrow) { const none = !units.some(filled); arrow.hidden = none && !arrow.closest('.say.live'); arrow.classList.toggle('idle', none); }
  $('pane').querySelectorAll('.row .dot').forEach((dot, i) => dot.classList.toggle('has', Boolean(list[i] && answered(list[i]))));
  $('pane').querySelectorAll('.body:not(.ghost) .shot').forEach((el, i) => { const shot = its?.shots[card.files[i]?.name]; const has = Boolean(shot && [shot, ...shot.pins].some(settled)); dotted(el, has); });
}
/** Saves what was said and goes on to the next thing that waits. After the last one all of it is on its way. */
async function onward() {
  const card = current();
  if (hear) { await hear.stop(); await seen(); if (!card || current()?.id !== card.id) return; }
  const list = asking(); const rest = unsaid();
  if (!card) return;
  save(card);
  // It was an answer to what the card asked before: now comes what it asks today.
  if (paned.held) { paned.held = null; follow(true); return; }
  if (rest.length) pane(rest.find((one) => list.indexOf(one) > paned.n) ?? rest[0], true); else if (answered(card)) unpane();
}
/** Picks an option, or takes that back. Once each question has one, that is the answer. */
function pick(q, i) {
  const card = current();
  if (!card?.asks?.[q]?.options[i]) return false;
  const its = sayOf(card); const { label } = card.asks[q].options[i];
  change(its, () => { if (its.picks[q] === label) delete its.picks[q]; else its.picks[q] = label; });
  $('pane').querySelectorAll(`.body:not(.ghost) .opt[data-q="${q}"]`).forEach((one, k) => one.setAttribute('aria-pressed', its.picks[q] === card.asks[q].options[k]?.label));
  const whole = card.asks.every((one, k) => !one.options.length || its.picks[k] !== undefined);
  if (whole) { save(card); setTimeout(() => { if (current()?.id === card.id && saidOf(card)?.picks[q] === label) onward(); }, unsaid().length ? 420 : 900); } else mark();
  return true;
}
/** What stands beside goes along with its card: once that waits no more, the next one that does comes, or it closes. */
/** Whoever still writes keeps what they answer before them, until they leave the box. */
function hold() {
  const mine = paned; mine.held = mine.card; let idle = 0;
  const watch = setInterval(() => {
    if (paned !== mine || !mine.held) { clearInterval(watch); return; }
    idle = busy() ? 0 : idle + 1;
    if (idle > 1) { clearInterval(watch); mine.held = null; follow(true); }
  }, 300);
}
function follow(now = false) {
  if (!paned) { if ($('full').open) closeFull(); return; }
  const list = asking(); const live = list.find((one) => one.id === paned.id); const asks = (one) => Boolean(live && one && about(live) === about(one));
  if (paned.held && asks(paned.held)) paned.held = null; else if (!now && !paned.held && paned.card && !asks(paned.card) && busy()) hold();
  const card = current();
  // A picture in full goes too, where it is no longer the one that was opened.
  if ($('full').open && lens.of !== `${card?.id} ${card?.files?.[lens.i]?.name}`) closeFull();
  const other = card && paned.about && paned.about !== about(card);
  if (card) fillPane(card); else if (list.length) pane(list[Math.max(0, Math.min(paned.n, list.length - 1))]); else unpane();
  // A picture in full stands with what is asked of it now.
  if (other && $('full').open) { spotAt = -1; pins(); talk(); }
}
$('pane').onclick = (event) => {
  const its = event.target.closest('[data-do], [data-shot], [data-pick], [data-at]');
  if (!its || !paned) return;
  const act = its.dataset.do;
  if (its.dataset.pick) { pick(Number(its.dataset.q), Number(its.dataset.pick)); return; }
  if (its.dataset.shot) full(Number(its.dataset.shot));
  else if (act === 'x') unpane();
  else if (its.dataset.at) { const to = asking()[its.dataset.at]; if (to && to.id !== paned.id) pane(to); }
  else if (act === 'big') its.setAttribute('aria-label', $('pane').classList.toggle('big') ? 'Smaller' : 'Larger');
  else { const list = asking(); pane(list[(paned.n + Number(act) + list.length) % list.length]); }
};
// It takes no focus, yet the next Tab from its button leads into it, and back.
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !$('full').open) { unpane(); return; }
  if (event.key !== 'Tab' || !paned || $('full').open) return;
  const from = cards.get(paned.id)?.el.querySelector('.start'); const first = $('pane').querySelector('[data-do], a');
  const to = !from ? null : !event.shiftKey && document.activeElement === from ? first : event.shiftKey && document.activeElement === first ? from : null;
  if (to) { event.preventDefault(); to.focus(); }
});
// On a phone it is pulled down to close it, by its way or by its speed; upwards it gives only a little.
{
  const P = $('pane'); let drag = null;
  P.addEventListener('pointerdown', (event) => {
    if (!matchMedia('(max-width:560px)').matches || !paned || !event.isPrimary || !event.target.closest('.bar-top') || event.target.closest('button, a')) return;
    drag = { from: event.clientY, at: event.clientY, time: event.timeStamp, speed: 0, by: 0, id: event.pointerId };
    P.setPointerCapture(event.pointerId);
  });
  P.addEventListener('pointermove', (event) => {
    if (drag?.id !== event.pointerId) return;
    const by = event.clientY - drag.from;
    Object.assign(drag, { speed: drag.speed * 0.5 + (event.clientY - drag.at) / Math.max(1, event.timeStamp - drag.time) * 0.5, at: event.clientY, time: event.timeStamp, by: by < 0 ? by / 6 : by });
    P.classList.add('drag'); P.style.transform = `translateY(${drag.by}px)`;
  });
  const up = (event) => {
    if (drag?.id !== event.pointerId) return;
    const { by, speed, time } = drag; drag = null;
    P.classList.remove('drag'); P.style.transform = '';
    const away = event.type === 'pointerup' && (by > P.offsetHeight * 0.3 || (event.timeStamp - time < 90 && speed > 0.5 && by > 16));
    if (by) go(P, [{ transform: `translateY(${by}px)`, opacity: 1 }, away ? { transform: `translateY(${P.offsetHeight}px)`, opacity: 1 } : { transform: 'none' }], away ? 'unpane' : 'room');
    if (away) unpane();
  };
  P.addEventListener('pointerup', up); P.addEventListener('pointercancel', up);
}
