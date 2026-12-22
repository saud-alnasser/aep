// The small drawings AEP's pages explain with, each known by a plain name, so
// an agent picks one by its name and never draws it, and the same thing looks
// the same on every page. All stand in one frame, 84 by 72, in one line: soft
// for the thing, and the colour of what it means (`c`, `full`) for the part to
// look at.
//
// `flow` puts them in a row, each handed to the next. An explanation may draw
// one of its own in the same frame and classes.

const DRAWN = {
  agent: '<path class="line" d="M42 10v12"/><circle class="full" cx="42" cy="9" r="4"/><rect class="line" x="18" y="22" width="48" height="36" rx="10"/><circle class="full" cx="33" cy="39" r="4"/><circle class="full" cx="51" cy="39" r="4"/>',
  branch: '<path class="line" d="M26 18v36M26 46c0-16 32-8 32-24"/><circle class="line" cx="26" cy="12" r="6"/><circle class="line" cx="26" cy="60" r="6"/><circle class="full" cx="58" cy="15" r="7"/>',
  build: '<rect class="line" x="12" y="38" width="28" height="24" rx="4"/><rect class="line" x="44" y="38" width="28" height="24" rx="4"/><rect class="full" x="28" y="10" width="28" height="24" rx="4"/>',
  calendar: '<rect class="line" x="12" y="10" width="60" height="52" rx="6"/><path class="line" d="M12 26h60M28 10v52M44 10v52"/><rect class="full" x="47" y="30" width="22" height="14" rx="3"/>',
  card: '<rect class="line" x="10" y="14" width="64" height="44" rx="7"/><path class="line" d="M10 28h64"/><rect class="full" x="18" y="40" width="20" height="9" rx="3"/>',
  chart: '<path class="line" d="M12 10v52h62"/><rect class="soft" x="22" y="40" width="12" height="18" rx="2"/><rect class="soft" x="40" y="30" width="12" height="28" rx="2"/><rect class="full" x="58" y="16" width="12" height="42" rx="2"/>',
  check: '<circle class="line" cx="42" cy="36" r="26"/><path class="line c" d="M30 37l9 9 16-18"/>',
  clock: '<circle class="line" cx="42" cy="36" r="26"/><path class="line c" d="M42 20v17l11 7"/>',
  cloud: '<path class="line" d="M24 56h36a14 14 0 0 0 2-28 20 20 0 0 0-38-4 16 16 0 0 0 0 32z"/>',
  code: '<rect class="line" x="8" y="12" width="68" height="48" rx="7"/><path class="line c" d="M30 28l-9 8 9 8M54 28l9 8-9 8M46 25l-8 22"/>',
  data: '<path class="line" d="M18 17v38c0 5 11 9 24 9s24-4 24-9V17M18 36c0 5 11 9 24 9s24-4 24-9"/><ellipse class="full" cx="42" cy="17" rx="24" ry="9"/>',
  flag: '<path class="line" d="M24 8v56"/><path class="full" d="M24 11h38l-9 12 9 12H24z"/>',
  forecast: '<path class="line" d="M8 26h44a10 10 0 1 0-10-10M8 40h60a10 10 0 1 1-10 10M8 54h30"/>',
  globe: '<circle class="line" cx="42" cy="36" r="26"/><path class="line" d="M16 36h52M42 10c-16 14-16 38 0 52M42 10c16 14 16 38 0 52"/>',
  key: '<circle class="line" cx="26" cy="36" r="13"/><path class="line" d="M39 36h34v11M60 36v9"/><circle class="full" cx="26" cy="36" r="4"/>',
  land: '<path class="line" d="M14 42v18h56V42"/><path class="line c" d="M42 8v34M29 30l13 13 13-13"/>',
  list: '<path class="line" d="M34 18h38M34 36h38M34 54h38"/><path class="line c" d="M12 18l5 5 8-10M12 36l5 5 8-10"/><circle class="line" cx="18" cy="54" r="5"/>',
  lock: '<path class="line" d="M29 32V23a13 13 0 0 1 26 0v9"/><rect class="line" x="20" y="32" width="44" height="31" rx="6"/><circle class="full" cx="42" cy="47" r="5"/>',
  map: '<path class="line" d="M10 18l21-8 22 8 21-8v44l-21 8-22-8-21 8zM31 10v44M53 18v44"/><circle class="full" cx="42" cy="33" r="6"/>',
  message: '<path class="line" d="M16 12h52a6 6 0 0 1 6 6v26a6 6 0 0 1-6 6H40L26 63V50H16a6 6 0 0 1-6-6V18a6 6 0 0 1 6-6z"/><path class="line c" d="M22 26h40M22 37h24"/>',
  package: '<path class="line" d="M42 8l28 14v30L42 66 14 52V22zM42 36v30"/><path class="line c" d="M14 22l28 14 28-14"/>',
  page: '<path class="line" d="M22 8h28l14 14v42H22zM50 8v14h14"/><path class="line c" d="M31 34h24M31 44h24M31 54h14"/>',
  people: '<circle class="line" cx="30" cy="24" r="10"/><path class="line" d="M10 62c1-15 9-22 20-22s19 7 20 22M56 15a10 10 0 0 1 0 18M60 41c9 2 14 9 14 21"/>',
  person: '<circle class="full" cx="42" cy="22" r="11"/><path class="line" d="M20 63c1-17 10-24 22-24s21 7 22 24"/>',
  phone: '<rect class="line" x="25" y="4" width="34" height="64" rx="7"/><rect class="full" x="31" y="16" width="22" height="14" rx="3"/><path class="line" d="M38 60h8"/>',
  plan: '<circle class="line" cx="42" cy="36" r="27"/><path class="full" d="M55 23l-8 18-18 8 8-18z"/>',
  question: '<path class="line" d="M16 8h52a6 6 0 0 1 6 6v32a6 6 0 0 1-6 6H40L26 65V52H16a6 6 0 0 1-6-6V14a6 6 0 0 1 6-6z"/><path class="line c" d="M35 24a7 7 0 1 1 10 6c-3 2-3 3-3 6"/><circle class="full" cx="42" cy="43" r="2.5"/>',
  review: '<path class="line" d="M8 36c10-16 22-22 34-22s24 6 34 22c-10 16-22 22-34 22S18 52 8 36z"/><circle class="full" cx="42" cy="36" r="10"/>',
  screen: '<rect class="line" x="8" y="8" width="68" height="44" rx="7"/><path class="line" d="M42 52v12M26 64h32"/><rect class="full" x="18" y="18" width="24" height="12" rx="3"/>',
  search: '<circle class="line" cx="36" cy="31" r="20"/><path class="line c" d="M51 46l18 18"/>',
  server: '<rect class="line" x="12" y="10" width="60" height="23" rx="6"/><rect class="line" x="12" y="39" width="60" height="23" rx="6"/><circle class="full" cx="24" cy="21.5" r="4"/><circle class="full" cx="24" cy="50.5" r="4"/><path class="line" d="M44 21.5h18M44 50.5h18"/>',
  stack: '<path class="line" d="M14 38l28 13 28-13M14 51l28 13 28-13"/><path class="line c" d="M42 10l28 14-28 14-28-14z"/>',
  stop: '<circle class="line" cx="42" cy="36" r="26"/><path class="line c" d="M32 26l20 20M52 26L32 46"/>',
  test: '<path class="full" d="M29 44h26l8 15a3 3 0 0 1-3 4H24a3 3 0 0 1-3-4z"/><path class="line" d="M32 9h20M36 9v20L19 58a5 5 0 0 0 4 7h38a5 5 0 0 0 4-7L48 29V9"/>',
  warning: '<path class="line" d="M42 9l33 54H9z"/><path class="line c" d="M42 29v15"/><circle class="full" cx="42" cy="53" r="3"/>',
};

/** Every sketch there is, by name. */
export const SKETCHES = Object.keys(DRAWN);

/** The sketch of each stage, and of what stands before the first and after the last. */
export const STAGE_SKETCH = { next: 'stack', plan: 'plan', build: 'build', prove: 'test', review: 'review', land: 'land', landed: 'flag' };

/** One sketch. The words beside it say what it is, so a reader aloud skips it. */
export const sketch = (name) => (Object.hasOwn(DRAWN, name) ? `<svg viewBox="0 0 84 72" aria-hidden="true">${DRAWN[name]}</svg>` : '');

/** The tag a chat page's body has for one; `laidOut` and the linked look (`look.mjs`) draw it. */
export const draw = (name, words = '', tone = '') => (name ? `<draw is="${name}"${tone ? ` class="${tone}"` : ''}>${words}</draw>` : '');

/** Sketches in a row, each handed to the next: `steps` are `{ draw, label, tone }`, their words already safe. */
export const flow = (steps, tone = 'n') => `<div class="flow ${tone}">${steps.map((step) => draw(step.draw, step.label, step.tone)).join('')}</div>`;
