/* how things come, go and move */
// Each situation has its own time and curve, and all of them stand at the top of look.css: `--come`, `--go` and so on. What follows the
// hand or the voice has none. What is interrupted goes on from where it is. For whoever wants it still, nothing of this happens.
const paces = {};
function pace(name) {
  const [, s, easing] = paces[name] ??= /^([\d.]+)s\s+([\s\S]+)$/.exec(getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim());
  return { duration: s * 1000, easing };
}
const go = (el, frames, name, more = {}) => (el?.isConnected && !still.matches ? el.animate(frames, { ...pace(name), ...more }) : null);
/** Something small has come. */
const come = (el, from = { transform: 'scale(.6)' }, name = 'come') => go(el, [{ opacity: 0, ...from }, {}], name);
/** Something goes: it leaves its room to the others at once and fades where it stood. */
function gone(el, to = {}, name = 'go') {
  if (!el) return;
  const host = el.parentElement; const base = host && (getComputedStyle(host).position === 'static' ? el.offsetParent ?? host.offsetParent : host);
  const at = el.getBoundingClientRect();
  if (still.matches || !base || !at.width) { el.remove(); return; }
  const from = base.getBoundingClientRect();
  el.classList.add('ghost'); el.setAttribute('aria-hidden', true); el.inert = true;
  Object.assign(el.style, { position: 'absolute', inset: 'auto', margin: 0, left: `${at.left - from.left - base.clientLeft + base.scrollLeft}px`, top: `${at.top - from.top - base.clientTop + base.scrollTop}px`, width: `${at.width}px`, height: `${at.height}px` });
  el.animate([{}, { opacity: 0, ...to }], { ...pace(name), fill: 'forwards' }).onfinish = () => el.remove();
}
const lasts = (el) => !el.classList.contains('ghost');
/** A surface that is only hidden: it comes, and it goes. */
function reveal(el, from = {}, name = 'come') {
  const old = el.getAnimations().find((its) => its.id === 'hide'); const opacity = old || !el.hidden ? getComputedStyle(el).opacity : 0;
  if (!el.hidden && !old) return;
  old?.cancel(); el.hidden = false; el.inert = false;
  go(el, [{ opacity, ...(old ? {} : from) }, {}], name);
}
function conceal(el, to = {}, name = 'go') {
  if (el.hidden || el.getAnimations().some((its) => its.id === 'hide')) return;
  const its = go(el, [{}, { opacity: 0, ...to }], name, { id: 'hide', fill: 'forwards' });
  if (!its) { el.hidden = true; return; }
  el.inert = true;
  its.onfinish = () => { el.hidden = true; el.inert = false; its.cancel(); };
}
/** What stood here glides off as a picture of itself, while the new comes. */
function copyOff(el, by) {
  if (still.matches || !el?.isConnected || !el.childElementCount) return;
  const at = el.getBoundingClientRect(); const its = el.cloneNode(true);
  its.inert = true; its.setAttribute('aria-hidden', true); its.classList.add('ghost');
  const from = el.parentElement.getBoundingClientRect();
  Object.assign(its.style, { position: 'absolute', margin: 0, left: `${at.left - from.left}px`, top: `${at.top - from.top}px`, width: `${at.width}px`, height: `${at.height}px`, overflow: 'hidden', pointerEvents: 'none' });
  el.parentElement.append(its); its.scrollTop = el.scrollTop;
  its.animate([{}, { opacity: 0, transform: `translateX(${by}px)` }], { ...pace('off'), fill: 'forwards' }).onfinish = () => its.remove();
}
/** Other words in the same place: they rise a little. A number rolls the way it goes. */
function put(el, text, rolls = false) {
  const was = el.textContent;
  if (was === text) return;
  el.textContent = text;
  if (was && text) go(el, [{ opacity: 0, transform: rolls ? `translateY(${Number(text) < Number(was) ? -60 : 60}%)` : 'translateY(5px)' }, {}], 'swap');
}
/** A row: what lasts slides to its new place, a new one comes, and one that is gone fades. `next` are the elements as they shall stand. */
function arrange(host, next) {
  const old = [...host.children].filter(lasts);
  if (old.length === next.length && old.every((one, i) => one === next[i])) return;
  const was = new Map(old.map((one) => [one, one.getBoundingClientRect().left])); const fresh = !old.length; const at = host.getBoundingClientRect().left;
  for (const one of old) if (!next.includes(one)) gone(one);
  next.forEach((one, i) => { const at = [...host.children].filter(lasts)[i]; if (at !== one) host.insertBefore(one, at ?? null); });
  // A host that is narrower now stands elsewhere: what fades in it stays where it was.
  const off = at - host.getBoundingClientRect().left;
  if (off) for (const one of host.children) if (!lasts(one)) one.style.left = `${parseFloat(one.style.left) + off}px`;
  for (const one of next) {
    if (!was.has(one)) { if (!fresh) come(one); continue; }
    const by = was.get(one) - one.getBoundingClientRect().left;
    if (Math.abs(by) > 0.5) go(one, [{ transform: `translateX(${by}px)` }, {}], 'room');
  }
}
