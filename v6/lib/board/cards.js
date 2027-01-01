const LANES = ['Next', 'Working', 'Checking', 'Done'].map((name) => { const lane = make('section', '', 'lane'); const head = make('h2', name); const count = make('span'); const col = make('div', '', 'col'); head.append(count); lane.append(head, col); $('cols').append(lane); return { count, col }; });

/** The cards that are on the board with an iteration: its own, and now also what goes on beside the plan. */
const all = (version) => (version.name === S.current ? [...version.cards, ...S.loose] : version.cards);
/** How a card stands. A ring without more where that isn't known. */
const mood = (card) => (answered(card) ? 'works' : /^(done|next)$/.test(card.state) ? card.state : card.thread === 'needs' || card.state === 'need' ? 'needs' : PC[card.thread] ? card.thread : card.now ? 'works' : 'next');
/** The small line of a card. */
function says(card) {
  if (answered(card)) return 'Answered';
  if (card.ask) return card.ask;
  if (card.look || card.state === 'need') return card.look === 'ask' ? 'Has a question for you' : 'Needs your feedback';
  if (card.thread === 'needs') return card.say;
  if (!card.now && card.thread === 'paused' && /^(work|fix)$/.test(card.state)) return 'Paused';
  if (!card.now && card.thread === 'off' && /^(work|fix)$/.test(card.state)) return 'Not running';
  if (card.rests && !card.now && /^(work|fix)$/.test(card.state)) return `Last seen ${clock(card.rests)}`;
  return card.say || (card.after ? `after ${card.after}` : '');
}
/** The line of a card as it stands there, which is never empty. */
const lineOf = (card) => says(card) || { done: 'Finished', next: 'Waiting' }[card.state] || '';
/** What a card's piece of the line looks like, from the furthest to the one that waits. */
const HUES = ['h-done', 'h-check', 'h-ask', 'h-fix', 'h-work', 'h-still', ''];
const hue = (card) => { const how = mood(card); return answered(card) ? 'h-check' : how === 'done' ? 'h-done' : how === 'needs' ? 'h-ask' : how === 'paused' || how === 'off' ? 'h-still' : { check: 'h-check', fix: 'h-fix', next: '' }[card.state] ?? 'h-work'; };
/** The agents of a card. Each stays the one it is: a new one drops in, one that is done nods with a tick and leaves, one that fell silent just goes. */
function robots(box, faces, more, live) {
  const old = new Map([...box.querySelectorAll('svg[data-id]:not(.bye)')].map((its) => [its.dataset.id, its]));
  faces.forEach((face, i) => {
    let its = old.get(face.id); old.delete(face.id);
    if (!its?.classList.contains(`k-${face.kind}`)) { const now = bot(face, live && !its && face.id !== 'rest' ? 'in' : ''); if (its) its.replaceWith(now); its = now; }
    const act = face.act ?? WAY[face.kind]; if (its.dataset.act !== act) its.dataset.act = act;
    const at = box.querySelectorAll('svg[data-id]:not(.bye)')[i]; if (at !== its) box.insertBefore(its, at ?? box.querySelector('em'));
  });
  for (const [id, its] of old) {
    its.remove();
    if (!live || more > 0 || still.matches || id === 'rest' || its.dataset.act === 'quiet' || faces.length > 2 || box.querySelector('.bye')) continue;
    its.setAttribute('class', 'bye'); box.append(its); setTimeout(() => its.remove(), 900);
  }
  const rest = more > 0 ? `+${more}` : ''; const em = box.querySelector('em');
  if ((em?.textContent ?? '') !== rest) { em?.remove(); if (rest) box.append(make('em', rest)); }
}
function paint(one, fresh) {
  const { el, card } = one;
  const how = mood(card);
  el.className = `card ${card.state} m-${how}${card.thread ? ` t-${card.thread}` : ''}${card.loose ? ' loose' : ''}${fresh ? ' new' : ''}${one.moved ? ' moved' : ''}${lit && lit !== how ? ' dim' : ''}${paned?.id === card.id ? ` shown ${hue(card)}` : ''}${twin === card.id ? ` twin ${hue(card)}` : ''}`;
  if (one.how !== how) { one.how = how; const its = sign(how); el.firstChild.replaceWith(its); hints(its, how === 'next' && card.state !== 'next' ? '' : big(SIGN[how][0]) || 'Next'); }
  const set = (at, text) => { if (at.textContent !== text) at.textContent = text; };
  set(one.title, card.title); hints(one.title, card.about, false);
  hints(one.say, card.look ? card.wants ?? card.asks?.[0]?.text ?? card.say : '', false);
  set(one.say, lineOf(card));
  // Who is at it: three faces at most, first one of each kind. A thread that rests is there with one.
  const live = card.state !== 'next' && card.state !== 'done';
  const crew = live ? card.crew ?? (/^(paused|off)$/.test(card.thread) ? [{ id: 'rest', kind: 'some' }] : []) : [];
  const first = Object.keys(KIND).flatMap((kind) => crew.find((its) => its.kind === kind) ?? []);
  const faces = [...first, ...crew.filter((its) => !first.includes(its))].slice(0, 3).sort((x, y) => first.findIndex((its) => its.kind === x.kind) - first.findIndex((its) => its.kind === y.kind));
  const dev = card.state === 'done' ? card.worked : live && card.thread !== 'done' ? card.thread : undefined;
  // Of several threads the one that waits for the person is opened, else the one that was last at it.
  const page = card.chats?.[0]?.page;
  const look = LOOK[card.look] && card.look;
  const key = JSON.stringify([dev, look, look && [card.title, card.tries, card.files?.length, answered(card)]]);
  if (one.key !== key) {
    one.key = key;
    // A file of the project can be had only where board.mjs gives the page.
    const away = !home && look !== 'ask' && !(look === 'app' && web(card.tries));
    const press = look && make('button', '', 'start');
    if (press) {
      press.type = 'button';
      const word = away ? 'Only on the computer' : look === 'pic' ? sees(card) : LOOK[look][0];
      press.append(draw(`<circle cx="12" cy="12" r="10"/>${LOOK[look][1]}`)); hints(press, word, false);
      press.setAttribute('aria-label', `${word}: ${card.title}`); if (away) press.setAttribute('aria-disabled', true);
      if (answered(card)) press.append(make('span', '', 'dot has'));
    }
    one.bots.querySelector('.start')?.remove(); if (press) one.bots.prepend(press);
    one.dev.replaceChildren(...(typeof dev === 'number' ? [draw(BOT), String(dev)] : dev ? [computer(dev)] : []));
    hints(one.dev, typeof dev === 'number' ? `${many(dev, 'agent')} worked on it` : dev ? `${S.computer}, ${{ g: 'connected', y: 'paused', r: 'not running' }[PC[dev]]}` : '');
  }
  robots(one.bots, look ? [] : faces, look ? 0 : crew.length - faces.length, !fresh && el.isConnected && !look);
  hints(one.bots, card.now && !look ? [...crew.reduce((all, { kind, act }) => { const its = `${big(KIND[kind])}${ACT[act] ? `, ${ACT[act]}` : ''}`; return all.set(its, (all.get(its) ?? 0) + 1); }, new Map())].map(([its, n]) => (n > 1 ? `${n} × ${its}` : its)).join('\n') : '');
  const said = JSON.stringify([card.jobs, card.over, how === 'works', card.pr, card.pull, card.pulled, card.added, page, card.title, card.about]);
  if (one.facts.dataset.key !== said) {
    one.facts.dataset.key = said;
    const fact = (svg, text, tip, name, act) => { const its = make(act === 'list' ? 'button' : act ? 'a' : 'i', '', name); its.append(svg, text); hints(its, tip, !act); if (act) { if (act === 'list') its.type = 'button'; else out(its, act); its.dataset.act = act === 'list' ? act : 'pull'; its.setAttribute('aria-label', tip); } return its; };
    const over = card.over ?? 0; const on = how === 'works' && over < card.jobs;
    const held = document.activeElement?.parentNode === one.facts && document.activeElement.dataset.act;
    one.facts.replaceChildren(
      ...(card.jobs ? [fact(jobSign(over, card.jobs, on), card.col === 0 && !over ? String(card.jobs) : `${over}/${card.jobs}`, over || on ? `${over} of ${many(card.jobs, 'task')} done${on ? ', one in work' : ''}` : `${many(card.jobs, 'task')}, none done yet`, '', 'list')] : []),
      ...(card.pr ? [fact(pullSign(card.pulled), String(card.pr), `Pull request ${card.pr}${card.pulled ? `, ${card.pulled}` : ''}`, `pr-${card.pulled ?? 'unknown'}`, github(card.pull))] : []),
      ...(card.added ? [fact(draw(OWN), '', "The agent's own idea", 'own')] : []));
    if (held) one.facts.querySelector(`[data-act=${held}]`)?.focus({ preventScroll: true });
    one.go.replaceChildren(...(page ? [link(make('a', '', 'go'), page)] : []));
    if (page) one.go.firstChild.setAttribute('aria-label', `${card.title}: open its thread`);
    if (card.about) (page ? one.go.firstChild : el).setAttribute('aria-description', card.about);
    if (page) el.removeAttribute('tabindex'); else el.tabIndex = 0;
  }
}
function cardOf(card) {
  let one = cards.get(card.id);
  if (!one) {
    const el = make('article');
    const box = make('div');
    const [head, dev, go, title, low, say, bots, list] = [make('span', '', 'ttl'), make('span', '', 'dev'), make('span'), line('b'), make('span', '', 'line'), line('small'), make('span', '', 'bots'), make('span', '', 'facts')];
    low.append(list, bots); head.append(title, dev); box.append(head, say, low, go); el.append(sign('next'), box);
    one = { came: 0, el, title, dev, go, say, bots, facts: list };
    cards.set(card.id, one);
  }
  return one;
}

/** Puts each card in its lane. What needs the person stands on top, then what came last, then the plan before the rest. */
function lay(list) {
  LANES.forEach(({ col, count }, i) => {
    const here = list.filter((card) => card.col === i).map((card, k) => ({ card, one: cards.get(card.id), k: i === 3 && !card.loose ? -k : k }));
    here.sort((a, b) => (mood(b.card) === 'needs') - (mood(a.card) === 'needs') || b.one.came - a.one.came || Boolean(a.card.loose) - Boolean(b.card.loose) || a.k - b.k);
    const els = here.map(({ one }) => one.el);
    for (const el of [...col.children]) if (!els.includes(el)) el.remove();
    els.forEach((el, k) => { if (col.children[k] !== el) col.insertBefore(el, col.children[k] ?? null); });
    count.textContent = els.length || ''; col.parentNode.classList.toggle('bare', !els.length);
  });
}
const places = () => new Map([...cards].filter(([, one]) => one.el.isConnected).map(([id, one]) => [id, one.el.getBoundingClientRect()]));
/** From where each card was to where it is now: the ones that changed lanes fly, the others make room. */
function glide(was, moved) {
  if (still.matches) return;
  for (const one of cards.values()) one.el.getAnimations().filter((its) => its.id === 'glide').forEach((its) => its.cancel());
  let i = 0;
  for (const [id, one] of cards) {
    if (!one.el.isConnected) continue;
    const from = was.get(id);
    const to = one.el.getBoundingClientRect();
    if (!from) { one.el.animate([{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'ease-out', id: 'glide' }); continue; }
    const X = from.left - to.left;
    const Y = from.top - to.top;
    if (!X && !Y) continue;
    i += 1;
    if (!moved.has(id)) { one.el.animate([{ transform: `translate(${X}px,${Y}px)` }, { transform: 'none' }], { id: 'glide', duration: 650, delay: 60 + Math.min(i, 12) * 25, fill: 'backwards', easing: getComputedStyle(document.documentElement).getPropertyValue('--spring') || 'ease-out' }); continue; }
    // A lane cuts off what is in it: a card in flight is a copy above them all.
    const flies = one.el.cloneNode(true);
    flies.setAttribute('aria-hidden', 'true'); flies.inert = true; flies.classList.add('flies');
    for (const [name, px] of Object.entries({ left: to.left, top: to.top, width: to.width, height: to.height })) flies.style[name] = `${px}px`;
    document.body.append(flies);
    one.el.style.visibility = 'hidden';
    const far = Math.min(26, 8 + Math.abs(X) * 0.05);
    const gone = () => { flies.remove(); one.el.style.visibility = ''; };
    const flight = flies.animate([
      { transform: `translate(${X}px,${Y}px)`, easing: 'cubic-bezier(.3,0,.3,1)' },
      { transform: `translate(${X}px,${Y - 5}px) scale(1.03)`, boxShadow: '0 10px 24px #0002', offset: 0.16, easing: 'cubic-bezier(.45,0,.2,1)' },
      { transform: `translate(${X * 0.4}px,${Y * 0.4 - far}px) scale(1.035) rotate(${X > 0 ? -1.6 : 1.6}deg)`, boxShadow: '0 18px 34px #00000026', offset: 0.5, easing: 'cubic-bezier(.3,0,.3,1)' },
      { transform: 'translate(0,2px) scale(1.012,.965)', boxShadow: '0 2px 4px #0001', offset: 0.8, easing: 'ease-out' },
      { transform: 'translate(0,-1px) scale(.997,1.01)', offset: 0.91 }, { transform: 'none' },
    ], { id: 'glide', duration: 900 });
    flight.onfinish = gone; flight.oncancel = gone;
  }
}

let listed = null; // whose tasks are laid open
const shut = () => { if (listed) listed.facts.querySelector('[data-act=list]')?.setAttribute('aria-expanded', false); listed = null; $('list').hidden = true; };
const WORD = { done: 'done', works: 'in work', begun: 'begun', next: 'next' };
function fill() {
  $('list').setAttribute('aria-label', `Tasks of ${listed.card.title}`);
  $('list').replaceChildren(...(listed.card.tasks ?? []).map(({ title, state }) => { const row = make('div'); const name = make('span', title); name.dir = 'auto'; row.append(sign(state === 'begun' ? 'next' : state), name, make('em', WORD[state])); return row; }));
}
function unfold(one, press) {
  if (listed === one) { shut(); return; }
  shut(); unhint(); listed = one; fill();
  press.setAttribute('aria-expanded', true);
  const L = $('list'); L.hidden = false;
  const at = press.getBoundingClientRect(); const was = one.el.getBoundingClientRect(); const h = L.offsetHeight;
  L.style.left = `${Math.max(8, Math.min(innerWidth - L.offsetWidth - 8, at.left - 9))}px`;
  L.style.top = `${at.bottom + h + 14 > innerHeight ? Math.max(8, at.top - h - 8) : at.bottom + 8}px`;
  const watch = () => { if (listed !== one) return; const now = one.el.getBoundingClientRect(); if (!one.el.isConnected || Math.abs(now.top - was.top) > 2 || Math.abs(now.left - was.left) > 2) shut(); else requestAnimationFrame(watch); };
  requestAnimationFrame(watch);
}
// Each sign that can be pressed opens its own; the rest of the card opens its thread.
document.addEventListener('click', (event) => {
  const el = event.target.closest('.card'); const press = event.target.closest('.card :is(button, .facts a, a.start)');
  const one = el && [...cards.values()].find((its) => its.el === el);
  if (listed && !event.target.closest('#list') && press?.dataset.act !== 'list') shut();
  if (!one) return;
  const { card } = one;
  if (press?.dataset.act === 'list') unfold(one, press);
  else if (press) { if (press.localName === 'button' && !press.hasAttribute('aria-disabled')) pane(card, paned?.id !== card.id); }
  else if (event.target.closest('.card :is([data-tip], b, small)')) el.querySelector('a.go')?.click();
});
