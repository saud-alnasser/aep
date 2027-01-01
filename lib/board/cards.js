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
  // Its thread works, on another job just now: what comes next here says more than when it was seen.
  if (card.rests && !card.now && !(card.thread === 'works' && card.say) && /^(work|fix)$/.test(card.state)) return `Last seen ${clock(card.rests)}`;
  return card.say || (card.after ? `after ${card.after}` : '');
}
/** The line of a card as it stands there, which is never empty. */
const lineOf = (card) => says(card) || { done: 'Finished', next: 'Waiting' }[card.state] || '';
/** What a card's piece of the line looks like, from the furthest to the one that waits. */
const HUES = ['h-done', 'h-check', 'h-ask', 'h-fix', 'h-work', 'h-still', ''];
const hue = (card) => { const how = mood(card); return answered(card) ? 'h-check' : how === 'done' ? 'h-done' : how === 'needs' ? 'h-ask' : how === 'paused' || how === 'off' ? 'h-still' : { check: 'h-check', fix: 'h-fix', next: '' }[card.state] ?? 'h-work'; };
/** A robot does something else once its movement is round, so that it never jerks. */
function turnTo(its, act) {
  if ((its.then ?? its.dataset.act) === act) return;
  const waits = its.then !== undefined; its.then = act;
  const now = () => { if (its.then !== undefined) its.dataset.act = its.then; its.then = undefined; };
  if (still.matches || !its.isConnected || !its.getAnimations({ subtree: true }).length) now(); else if (!waits) { its.addEventListener('animationiteration', now, { once: true }); setTimeout(now, 4500); }
}
/** The blue dot of what is answered. */
function dotted(el, has) { const dot = el && [...el.querySelectorAll('.dot')].find(lasts); if (has && el && !dot) el.append(make('span', '', 'dot has')); else if (!has) gone(dot); }
/** The agents of a card. Each stays the one it is: a new one drops in, one that is done nods with a tick and leaves, one that fell silent just goes. */
function robots(box, faces, more, live) {
  const old = new Map([...box.querySelectorAll('svg[data-id]:not(.bye,.ghost)')].map((its) => [its.dataset.id, its]));
  faces.forEach((face, i) => {
    let its = old.get(face.id); old.delete(face.id);
    if (!its?.classList.contains(`k-${face.kind}`)) { const now = bot(face, live && !its && face.id !== 'rest' ? 'in' : ''); if (its) its.replaceWith(now); its = now; }
    turnTo(its, face.act ?? WAY[face.kind]);
    const at = box.querySelectorAll('svg[data-id]:not(.bye,.ghost)')[i]; if (at !== its) box.insertBefore(its, at ?? box.querySelector('em'));
  });
  for (const [id, its] of old) {
    if (!live || more > 0 || still.matches || id === 'rest' || its.dataset.act === 'quiet' || faces.length > 2 || box.querySelector('.bye')) { gone(its); continue; }
    its.setAttribute('class', 'bye'); setTimeout(() => its.remove(), 900);
  }
  const rest = more > 0 ? `+${more}` : ''; const em = box.querySelector('em:not(.ghost)');
  if (em && rest) put(em, rest); else if (rest) { box.append(make('em', rest)); come(box.lastChild); } else gone(em);
}
function paint(one, fresh) {
  const { el, card } = one;
  const how = mood(card);
  el.className = `card ${card.state} m-${how}${card.thread ? ` t-${card.thread}` : ''}${card.loose ? ' loose' : ''}${fresh ? ' new' : ''}${one.moved ? ' moved' : ''}${lit && lit !== how ? ' dim' : ''}${paned?.id === card.id ? ` shown ${hue(card)}` : ''}${twin === card.id ? ` twin ${hue(card)}` : ''}`;
  if (one.how !== how) { one.how = how; const its = sign(how); el.firstChild.replaceWith(its); if (how !== 'done') come(its); hints(its, how === 'next' && card.state !== 'next' ? '' : big(SIGN[how][0]) || 'Next'); }
  put(one.title, card.title); hints(one.title, card.about, false);
  hints(one.say, card.look ? card.wants ?? card.asks?.[0]?.text ?? card.say : '', false);
  put(one.say, lineOf(card));
  // Who is at it: three faces at most, first one of each kind. A thread that rests is there with one.
  const live = card.state !== 'next' && card.state !== 'done';
  const crew = live ? card.crew ?? (/^(paused|off)$/.test(card.thread) ? [{ id: 'rest', kind: 'some' }] : []) : [];
  const first = Object.keys(KIND).flatMap((kind) => crew.find((its) => its.kind === kind) ?? []);
  const faces = [...first, ...crew.filter((its) => !first.includes(its))].slice(0, 3).sort((x, y) => first.findIndex((its) => its.kind === x.kind) - first.findIndex((its) => its.kind === y.kind));
  const dev = card.state === 'done' ? card.worked : live && card.thread !== 'done' ? card.thread : undefined;
  // Of several threads the one that waits for the person is opened, else the one that was last at it.
  const page = card.chats?.[0]?.page;
  const look = LOOK[card.look] && card.look;
  const key = JSON.stringify([dev, look, look && [card.title, card.tries, card.files?.length]]);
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
    }
    gone(one.bots.querySelector('.start:not(.ghost)')); if (press) { one.bots.prepend(press); come(press); }
    one.dev.replaceChildren(...(typeof dev === 'number' ? [draw(BOT), String(dev)] : dev ? [computer(dev)] : [])); come(one.dev, {}, 'swap');
    hints(one.dev, typeof dev === 'number' ? `${many(dev, 'agent')} worked on it` : dev ? `${S.computer}, ${{ g: 'connected', y: 'paused', r: 'not running' }[PC[dev]]}` : '');
  }
  dotted(one.bots.querySelector('.start:not(.ghost)'), answered(card));
  robots(one.bots, look ? [] : faces, look ? 0 : crew.length - faces.length, !fresh && el.isConnected && !look);
  hints(one.bots, card.now && !look ? [...crew.reduce((all, { kind, act, task }) => { const its = `${task ? big(task) : big(KIND[kind])}${ACT[act] ? `, ${ACT[act]}` : ''}`; return all.set(its, (all.get(its) ?? 0) + 1); }, new Map())].map(([its, n]) => (n > 1 ? `${n} × ${its}` : its)).join('\n') + (card.helped ? `\n${many(card.helped, 'helper')} so far` : '') : '');
  const said = JSON.stringify([card.jobs, card.over, how === 'works', card.pr, card.pull, card.pulled, card.checks, card.added, card.draft, page, card.title, card.about]);
  if (one.facts.dataset.key !== said) {
    one.facts.dataset.key = said;
    const fact = (svg, text, tip, name, act, more) => { const its = make(act === 'list' ? 'button' : act ? 'a' : 'i', '', name); its.append(svg, text, ...(more ? [more] : [])); hints(its, tip, !act); if (act) { if (act === 'list') its.type = 'button'; else out(its, act); its.dataset.act = act === 'list' ? act : 'pull'; its.setAttribute('aria-label', tip); } return its; };
    const over = card.over ?? 0; const on = how === 'works' && over < card.jobs;
    const held = document.activeElement?.parentNode === one.facts && document.activeElement.dataset.act;
    const old = [...one.facts.children].filter(lasts);
    arrange(one.facts, [
      ...(card.jobs ? [fact(jobSign(over, card.jobs, on), card.col === 0 && !over ? String(card.jobs) : `${over}/${card.jobs}`, over || on ? `${over} of ${many(card.jobs, 'task')} done${on ? ', one in work' : ''}` : `${many(card.jobs, 'task')}, none done yet`, '', 'list')] : []),
      ...(card.pr ? [fact(pullSign(card.pulled), String(card.pr), `Pull request ${card.pr}${card.pulled ? `, ${card.pulled}` : ''}${CHECKS[card.checks] ? `, ${CHECKS[card.checks][0]}` : ''}`, `pr-${card.pulled ?? 'unknown'}`, github(card.pull), checkSign(card.checks))] : []),
      ...(card.added || card.draft ? [fact(draw(OWN), '', card.draft ? 'A suggestion, until you agree to it' : "The agent's own idea", 'own')] : [])].map((its) => old.find((was) => was.isEqualNode(its)) ?? its));
    if (held) one.facts.querySelector(`[data-act=${held}]`)?.focus({ preventScroll: true });
    one.go.replaceChildren(...(page ? [link(make('a', '', 'go'), page)] : []));
    if (page) one.go.firstChild.setAttribute('aria-label', `${card.title}: open its thread`);
    if (card.about) (page ? one.go.firstChild : el).setAttribute('aria-description', card.about);
    if (page) el.removeAttribute('tabindex'); else el.tabIndex = 0;
  }
}
/** What nobody sees does not move. */
const seeing = new IntersectionObserver((list) => { for (const { target, isIntersecting } of list) target.toggleAttribute('data-off', !isIntersecting); }, { rootMargin: '40px' });
function cardOf(card) {
  let one = cards.get(card.id);
  if (!one) {
    const el = make('article');
    const box = make('div');
    const [head, dev, go, title, low, say, bots, list] = [make('span', '', 'ttl'), make('span', '', 'dev'), make('span'), line('b'), make('span', '', 'line'), line('small'), make('span', '', 'bots'), make('span', '', 'facts')];
    low.append(list, bots); head.append(title, dev); box.append(head, say, low, go); el.append(sign('next'), box);
    one = { came: 0, el, title, dev, go, say, bots, facts: list };
    cards.set(card.id, one); seeing.observe(el);
  }
  return one;
}

/** Puts each card in its lane. What needs the person stands on top, then what came last, then the plan before the rest. */
function lay(list) {
  LANES.forEach(({ col, count }, i) => {
    const here = list.filter((card) => card.col === i).map((card, k) => ({ card, one: cards.get(card.id), k: i === 3 && !card.loose ? -k : k }));
    here.sort((a, b) => (mood(b.card) === 'needs') - (mood(a.card) === 'needs') || b.one.came - a.one.came || Boolean(a.card.loose) - Boolean(b.card.loose) || a.k - b.k);
    const els = here.map(({ one }) => one.el);
    for (const el of [...col.children]) if (!els.includes(el) && lasts(el)) el.remove();
    els.forEach((el, k) => { const at = [...col.children].filter(lasts)[k]; if (at !== el) col.insertBefore(el, at ?? null); });
    put(count, String(els.length || ''), true); col.parentNode.classList.toggle('bare', !els.length);
  });
}
/** Where each card is at this moment, also in the middle of a flight. */
const places = () => new Map([...cards].filter(([, one]) => one.el.isConnected).map(([id, one]) => [id, (one.flies ?? one.el).getBoundingClientRect()]));
/** Takes all cards away. They go off to the side from which the new ones don't come. */
function clear(by = 0) { cards.clear(); seeing.disconnect(); LANES.forEach(({ col }) => { copyOff(col, by); col.replaceChildren(); }); }
/** From where each card was to where it is now: the ones that changed lanes fly, the others make room. */
function glide(was, moved) {
  if (still.matches) return;
  for (const one of cards.values()) one.el.getAnimations().filter((its) => its.id === 'glide').forEach((its) => its.cancel());
  let i = 0;
  for (const [id, one] of cards) {
    if (!one.el.isConnected) continue;
    const from = was.get(id);
    const to = one.el.getBoundingClientRect();
    if (!from) { go(one.el, [{ opacity: 0, transform: 'scale(.94)' }, {}], 'pane', { id: 'glide' }); continue; }
    const X = from.left - to.left;
    const Y = from.top - to.top;
    // One in flight goes on, unless where it goes has moved.
    if (!X && !Y) continue;
    if (one.flies && !moved.has(id) && one.lands.left === to.left && one.lands.top === to.top) continue;
    i += 1;
    if (!moved.has(id) && !one.flies) { go(one.el, [{ transform: `translate(${X}px,${Y}px)` }, {}], 'give', { id: 'glide', delay: Math.min(i, 8) * 16, fill: 'backwards' }); continue; }
    // A lane cuts off what is in it: a card in flight is a copy above them all.
    const flies = one.el.cloneNode(true);
    flies.setAttribute('aria-hidden', 'true'); flies.inert = true; flies.classList.add('flies'); flies.style.visibility = ''; flies.removeAttribute('data-off');
    for (const [name, px] of Object.entries({ left: to.left, top: to.top, width: to.width, height: to.height })) flies.style[name] = `${px}px`;
    one.flies?.remove(); one.flies = flies; one.lands = to;
    document.body.append(flies);
    one.el.style.visibility = 'hidden';
    const far = Math.min(26, 8 + Math.abs(X) * 0.05);
    const land = () => { flies.remove(); if (one.flies === flies) { one.flies = null; one.el.style.visibility = ''; } };
    const flight = flies.animate([
      { transform: `translate(${X}px,${Y}px)`, easing: 'cubic-bezier(.3,0,.3,1)' },
      { transform: `translate(${X}px,${Y - 5}px) scale(1.03)`, boxShadow: '0 10px 24px #0002', offset: 0.16, easing: 'cubic-bezier(.45,0,.2,1)' },
      { transform: `translate(${X * 0.4}px,${Y * 0.4 - far}px) scale(1.035) rotate(${X > 0 ? -1.6 : 1.6}deg)`, boxShadow: '0 18px 34px #00000026', offset: 0.5, easing: 'cubic-bezier(.3,0,.3,1)' },
      { transform: 'translate(0,2px) scale(1.012,.965)', boxShadow: '0 2px 4px #0001', offset: 0.8, easing: 'ease-out' },
      { transform: 'translate(0,-1px) scale(.997,1.01)', offset: 0.91 }, { transform: 'none' },
    ], { duration: Math.min(900, 520 + Math.hypot(X, Y) * 0.5) }); // by its way
    flight.onfinish = land;
  }
}

let listed = null; // whose tasks are laid open
const shut = () => { if (listed) listed.facts.querySelector('[data-act=list]')?.setAttribute('aria-expanded', false); listed = null; conceal($('list'), { transform: 'scale(.97)' }); };
const WORD = { done: 'done', works: 'in work', begun: 'begun', next: 'next' };
function fill() {
  $('list').setAttribute('aria-label', `Tasks of ${listed.card.title}`);
  const L = $('list'); const tasks = listed.card.tasks ?? []; const old = L.of === listed ? [...L.children] : [];
  if (L.of === listed && L.key === JSON.stringify(tasks)) return;
  L.of = listed; L.key = JSON.stringify(tasks);
  // A row that says the same stays as it is, and its sign goes on turning.
  L.replaceChildren(...tasks.map(({ title, state }, i) => { if (old[i]?.key === title + state) return old[i]; const row = make('div'); const name = make('span', title); name.dir = 'auto'; row.append(sign(state === 'begun' ? 'next' : state), name, make('em', WORD[state])); row.key = title + state; return row; }));
  if (old.length) for (const row of L.children) if (!old.includes(row)) come(row, {}, 'swap');
}
function unfold(one, press) {
  if (listed === one) { shut(); return; }
  const other = Boolean(listed); shut(); unhint(); listed = one;
  if (other) { conceal($('list')); setTimeout(() => { if (listed === one) laid(one, press); }, still.matches ? 0 : pace('go').duration + 20); } else laid(one, press);
}
function laid(one, press) {
  fill();
  press.setAttribute('aria-expanded', true);
  const L = $('list'); reveal(L, { transform: 'scale(.94)' });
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
