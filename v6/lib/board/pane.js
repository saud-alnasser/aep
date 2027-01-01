/** The cards whose thing stands in the pane, in the order of the lane. */
const asking = () => all(S.iterations.find((one) => one.name === S.current) ?? shown()).filter((card) => card.look && (home || card.look === 'ask' || (card.look === 'app' && web(card.tries)))).sort((a, b) => (cards.get(a.id)?.el.offsetTop ?? 0) - (cards.get(b.id)?.el.offsetTop ?? 0));
/** Its card, as long as it still wants something. */
const current = () => asking().find((one) => one.id === paned?.id);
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
      const its = make('button', '', 'opt'); its.type = 'button'; its.dir = 'auto'; its.dataset.q = q; its.dataset.pick = i; its.setAttribute('aria-pressed', saidOf(card)?.picks[q] === i);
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
      if (film) { one.muted = true; one.preload = 'metadata'; one.dataset.src = where(card, i); inView.observe(one); } else { one.loading = 'lazy'; one.alt = ''; one.src = where(card, i); }
      const word = line('span', names[i]); if (card.files.length > 1) hints(word, name, false);
      its.append(one, ...(film ? [draw('<path class="full" d="M9 6.5v11l9-5.5z"/>')] : /\.gif$/i.test(name) ? [make('em', 'GIF')] : []), word);
      return its;
    }));
    return [list];
  },
  doc: (card) => card.files.flatMap(({ name }, i) => {
    if (/\.pdf$/i.test(name)) return [out(make('a', name), where(card, i))];
    const text = make('pre'); text.dir = 'auto';
    fetch(where(card, i)).then((its) => (its.ok ? its.text() : GONE), () => GONE).then((its) => { text.textContent = its; });
    return [...(card.files.length > 1 ? [make('h3', name)] : []), text];
  }),
  app: (card) => {
    if (card.cant) return [make('p', card.cant, 'why')];
    const url = web(card.tries); const at = `/view?${encodeURIComponent(card.id)}`;
    if (!home) return [out(make('a', 'Open it'), url)];
    const its = make('p', 'Opening…', 'why');
    fetch(at).then(({ ok, status }) => {
      if (!its.isConnected) return;
      if (ok) { const one = make('iframe'); one.title = card.title; one.src = at; its.replaceWith(one); } else if (status === 409 && url) { its.textContent = 'This one opens only in a window of its own.'; its.after(out(make('a', 'Open it'), url)); } else its.textContent = GONE;
    }, () => { its.textContent = GONE; });
    return [its];
  },
};
const HINT = { ask: 'Or say it in your own words', pic: 'Say something, or press a picture', doc: 'What do you think?', app: 'What do you think?' };
const remember = (id) => { try { if (id) sessionStorage.setItem(`pane ${S.id}`, id); else sessionStorage.removeItem(`pane ${S.id}`); } catch { /* a browser that keeps nothing */ } };
/** Shows what a card wants looked at, or puts it away where it stands there already. */
function pane(card, go = false) {
  unhint(); shut();
  const was = current();
  if (was?.id === card.id) { if (!go) unpane(); return; }
  // Another card ends the talk. Its last words still go to the one they were said of.
  hear?.stop();
  const turns = Boolean(paned);
  paned = { id: card.id };
  fillPane(card);
  const P = $('pane'); P.classList.remove('shut', 'turn'); P.inert = false;
  if (turns) { void P.offsetWidth; P.classList.add('turn'); }
  $('heard').textContent = `${card.title}: ${card.wants ?? card.asks?.[0]?.text ?? ''}`;
  for (const one of cards.values()) one.el.classList.toggle('shown', one.card.id === card.id);
  remember(card.id);
  if (go && typing()) P.querySelector('textarea').focus({ preventScroll: true });
}
function unpane(forget = true) {
  if (!paned) return;
  deliver();
  const back = $('pane').contains(document.activeElement) && cards.get(paned.id)?.el.querySelector('.start');
  paned = null;
  $('pane').className = 'float shut'; $('pane').inert = true; $('pane').replaceChildren();
  for (const one of cards.values()) one.el.classList.remove('shown');
  if (forget) remember(null);
  if (back) back.focus({ preventScroll: true });
}
function fillPane(card) {
  const P = $('pane'); const list = asking();
  paned.n = list.findIndex((one) => one.id === card.id);
  const key = JSON.stringify([card.title, card.look, card.wants, card.asks, card.files, card.tries, card.cant, Boolean(door?.listen)]);
  const top = JSON.stringify([card.title, card.tries, list.map((one) => [one.id, one.title])]);
  // How many wait may change beside a thing that is being looked at: that one stays as it is.
  if (paned.top !== top) { const its = paneBar(card, list); if (paned.top) P.querySelector('.bar-top').replaceWith(its); else P.replaceChildren(its); paned.top = top; }
  if (paned.key !== key) {
    paned.key = key;
    const words = P.querySelector('textarea') === document.activeElement;
    const body = make('div', '', 'body');
    if (card.wants) body.append(question(big(card.wants)));
    body.append(...VIEW[card.look](card));
    const say = box(HINT[card.look], saidOf(card)?.text ?? '', (text) => change(sayOf(card), (its) => { its.text = text; }), onward);
    P.replaceChildren(P.querySelector('.bar-top'), body, say);
    say.ready();
    if (words) say.querySelector('textarea').focus({ preventScroll: true });
    P.setAttribute('aria-label', card.title);
  }
  count();
}
/** A dot for each thing that waits, blue once it is answered; where they are too many for that, how many. */
function paneBar(card, list) {
  const row = make('span', list.length > 9 ? `${paned.n + 1} of ${list.length}` : '', 'row');
  if (list.length <= 9) row.append(...list.map((one, i) => { const its = make('button'); its.type = 'button'; its.dataset.at = i; its.setAttribute('aria-label', one.title); its.setAttribute('aria-current', i === paned.n); hints(its, one.title, false); its.append(make('span', '', 'dot')); return its; }));
  const several = list.length > 1;
  const away = card.look === 'app' && !card.cant && web(card.tries) && out(make('a', '', 'icon'), card.tries);
  if (away) { away.setAttribute('aria-label', 'Open in a window of its own'); away.append(draw('<path d="M13 5h6v6M19 5l-8 8M11 6H6v12h12v-5"/>')); }
  const its = bar(card.title, ...(several ? [button('Previous', ARROW[0], '-1'), row, button('Next', ARROW[1], '1')] : []), away, button($('pane').classList.contains('big') ? 'Smaller' : 'Larger', '<path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/>', 'big'));
  // Who stands on a button of it stays on it.
  const held = document.activeElement?.closest('#pane .bar-top') && document.activeElement.dataset.do;
  if (held) requestAnimationFrame(() => its.querySelector(`[data-do="${held}"]`)?.focus({ preventScroll: true }));
  return its;
}
/** What is answered shows its dot, and the arrow stands there as long as there is an answer. */
function count() {
  const card = current(); const whole = $('full').open;
  const go = $(whole ? 'full' : 'pane').querySelector('.send'); const list = asking(); const its = card && saidOf(card);
  if (!card) return;
  const units = whole ? [inFull()?.unit] : unitsOf(card);
  if (go) go.hidden = !units.some(filled);
  $('pane').querySelectorAll('.row .dot').forEach((dot, i) => dot.classList.toggle('has', Boolean(list[i] && answered(list[i]))));
  $('pane').querySelectorAll('.shot').forEach((el, i) => { const shot = its?.shots[card.files[i]?.name]; const has = Boolean(shot && [shot, ...shot.pins].some(settled)); const dot = el.querySelector('.dot'); if (has && !dot) el.append(make('span', '', 'dot has')); else if (!has) dot?.remove(); });
}
/** Saves what was said and goes on to the next thing that waits. After the last one all of it is on its way. */
async function onward() {
  const card = current();
  if (hear) { await hear.stop(); if (!card || current()?.id !== card.id) return; }
  const list = asking(); const rest = unsaid();
  if (!card) return;
  save(card);
  if (rest.length) pane(rest.find((one) => list.indexOf(one) > paned.n) ?? rest[0], true); else if (answered(card)) unpane();
}
/** Picks an option, or takes that back. Once each question has one, that is the answer. */
function pick(q, i) {
  const card = current();
  if (!card?.asks?.[q]?.options[i]) return false;
  const its = sayOf(card);
  change(its, () => { if (its.picks[q] === i) delete its.picks[q]; else its.picks[q] = i; });
  $('pane').querySelectorAll(`.opt[data-q="${q}"]`).forEach((one, k) => one.setAttribute('aria-pressed', its.picks[q] === k));
  const whole = card.asks.every((one, k) => !one.options.length || its.picks[k] !== undefined);
  if (whole) { save(card); setTimeout(() => { if (current()?.id === card.id && saidOf(card)?.picks[q] === i) onward(); }, unsaid().length ? 420 : 900); } else mark();
  return true;
}
/** What stands beside goes along with its card: once that waits no more, the next one that does comes, or it closes. */
function follow() {
  if (!paned) return;
  const list = asking(); const card = current();
  if (card) fillPane(card); else if (list.length) pane(list[Math.min(paned.n, list.length - 1)]); else unpane();
}
$('pane').onclick = (event) => {
  const its = event.target.closest('[data-do], [data-shot], [data-pick], [data-at]');
  if (!its) return;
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
