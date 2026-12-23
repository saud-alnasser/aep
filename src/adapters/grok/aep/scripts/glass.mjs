// The look every page AEP draws shares: the board and the reports. Glass over
// soft light, after Apple's guidance for its Liquid Glass and what its critics
// measured:
//
//   the sky     soft light behind everything, coloured by the work's own state
//   a sheet     thick and nearly solid, under anything that is read
//   the bar     true glass, which bends what scrolls beneath it; navigation alone
//   cells       progress, a small glass cell for each thing there is, full of its
//               state's colour or empty
//
// Text never stands on clear glass. The bend is drawn where the browser can
// (Chromium); elsewhere the bar is blurred, and it is solid for a person who
// asks for less transparency or more contrast.

import { STAGE_SKETCH, sketch } from './sketches.mjs';

/**
 * What every page is measured by: the colours, in light and in dark, where a
 * state's colour reads on a sheet at 4.5 to 1 or more; eight spaces (`--s1` to
 * `--s8`), seven sizes of text (`--t1` to `--t5` to read, `--t6` for a number
 * alone, `--t7` for a page's title) and one corner. A page takes
 * its spaces and sizes from here and has none of its own, so a reader who has
 * learned one page knows the next.
 */
export const TOKENS = `
:root{color-scheme:light dark;
--ink:light-dark(#17202b,#eef3f8);--ink-2:light-dark(#4c5968,#aab8c7);--rule:light-dark(#17202b1a,#ffffff1f);
--base:light-dark(#e9eef4,#0f1620);--sheet:light-dark(#ffffffc4,#1b2532d1);--rim:light-dark(#ffffffe6,#ffffff2e);--edge:light-dark(#ffffff80,#ffffff14);
--shade:light-dark(#2b41591f,#00000059);--well:light-dark(#17304a14,#0000004d);--shine:light-dark(#ffffff94,#ffffff38);--solid:light-dark(#f8fafc,#1b2532);
--done:light-dark(#0c7040,#5fd99a);--running:light-dark(#0b5fc0,#79b8ff);--waiting:light-dark(#985000,#ffb866);--stopped:light-dark(#b8262c,#ff958d);--todo:light-dark(#525e6b,#8d9aa8);
--done-2:light-dark(#34b97a,#2fa86c);--running-2:light-dark(#56a6ff,#3b83df);--waiting-2:light-dark(#ffa845,#dc8322);--stopped-2:light-dark(#ff7d76,#d9483f);--todo-2:light-dark(#a9b5c1,#5a6876);
--s1:.25rem;--s2:.5rem;--s3:.75rem;--s4:1rem;--s5:1.5rem;--s6:2rem;--s7:3rem;--s8:4rem;--t1:.875rem;--t2:.9375rem;--t3:1rem;--t4:1.125rem;--t5:1.625rem;--t6:4rem;--t7:clamp(2rem,1.6rem + 1.6vw,2.75rem);--code:.86em;--round:24px;
--type:"SF Pro Text","Segoe UI Variable Text","Segoe UI",system-ui,-apple-system,Roboto,sans-serif;--show:"SF Pro Display","Segoe UI Variable Display","Segoe UI",system-ui,-apple-system,Roboto,sans-serif;
--mono:ui-monospace,"Cascadia Code",SFMono-Regular,Menlo,Consolas,monospace}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
.s-done{--c:var(--done);--c2:var(--done-2)}.s-running{--c:var(--running);--c2:var(--running-2)}.s-waiting{--c:var(--waiting);--c2:var(--waiting-2)}.s-stopped{--c:var(--stopped);--c2:var(--stopped-2)}.s-todo{--c:var(--todo);--c2:var(--todo-2)}
`;

/**
 * The page with what it says, in words, as a comment at its top: an agent that
 * opens the file has the whole of it there, and its last line says to skip the
 * rest. A person's browser shows none of it.
 */
export function withWords(html, words) {
  // Nothing in it may end the comment or read as markup.
  const plain = String(words).trim().replace(/</g, '&lt;').replace(/-(?=-)/g, '- ').replace(/-(?=>)/g, '- ');
  return html.replace(/^<!doctype html>\s*/i, (start) => `${start.trim()}\n<!-- For an agent, all this page says:\n\n${plain}\n\nEnd. Skip the rest of this file: it only draws the same for a person, and reading it spends usage on nothing new. To show it, pass the file by its path. -->\n`);
}

/** What a page's body says, a line for each part, its cells by their label. */
export const wordsIn = (body) => body
  .replace(/<(svg|nav|style|script)\b[\s\S]*?<\/\1>|<span class="names"[^>]*>(?:<span[^>]*>[^<]*<\/span>)*<\/span>/g, '')
  .replace(/<span class="cells"[^>]*aria-label="([^"]*)">[\s\S]*?<\/span>/g, ' ($1) ')
  .replace(/<h([1-3])\b[^>]*>/g, (_, level) => `\n${'#'.repeat(level)} `)
  .replace(/<\/dt>/g, ': ').replace(/<\/(?:h\d|p|li|div|article|summary|footer|header|section)>/g, '\n')
  .replace(/<[^>]*>/g, ' ').replace(/[ \t]+/g, ' ').replace(/\(([^()\n]+)\) (?=\1)/g, '').replace(/ (?=: )/g, '').replace(/ ?\n[\s]*/g, '\n').trim();

/**
 * The shape of each state, before its word, so a state is told without its colour:
 * a dot is done, an arrow runs, a diamond is the human's, a square has stopped, a
 * ring is none of these. It is no pill: only a button has a button's look.
 */
const shapes = (el, [g, b, y, r, n], size) => `${el}::before{content:"";flex:none;width:${size};height:${size};border-radius:50%;background:var(--c)}${g ? `${g}::before{border-radius:50%}` : ''}${b}::before{border-radius:0;clip-path:polygon(8% 0,100% 50%,8% 100%)}${y}::before{border-radius:2px;rotate:45deg;scale:.86}${r}::before{border-radius:2px}${n}::before{background:none;box-shadow:inset 0 0 0 2px var(--c)}`;

/** The parts: a sheet, a bar of cells, a state's mark, a chip for a name, the track of an effort's stages. */
export const PARTS = `
*,*::before,*::after{box-sizing:border-box;min-width:0}
.sheet{background:var(--sheet);border-radius:var(--round);box-shadow:inset 0 1px 0 var(--rim),inset 0 0 0 1px var(--edge),0 1px 2px var(--shade),0 18px 48px -18px var(--shade)}
.cells{position:relative;display:flex;gap:3px;height:var(--s3)}
.cells>i{position:relative;flex:1;overflow:hidden;border-radius:5px;background:var(--well);box-shadow:inset 0 0 0 1.5px color-mix(in oklab,var(--ink-2),transparent 62%)}.cells>i[class]{box-shadow:none}
.cells>i[class]::before{content:"";position:absolute;inset:0;background:linear-gradient(180deg,color-mix(in oklab,var(--c2),#fff 38%),var(--c2) 46%,color-mix(in oklab,var(--c2),var(--c) 45%))}
.cells>i[class]::after{content:"";position:absolute;inset:12% 3px auto;height:28%;border-radius:99px;background:var(--shine)}
.track{display:grid;gap:var(--s2);align-content:start}.track .cells{gap:var(--s1);height:var(--s4)}.track .cells>i{border-radius:7px}
.track .names{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:var(--s1);color:var(--ink-2);font-size:var(--t1);line-height:1.3}
.track .here{color:var(--c);font-weight:600}
.badge{display:inline-flex;align-items:center;gap:var(--s2);color:var(--c);font-size:var(--t2);font-weight:600;line-height:1.3}
${shapes('.badge', ['', '.badge.s-running', '.badge.s-waiting', '.badge.s-stopped', '.badge.s-todo'], '.7em')}
.chip{color:var(--ink-2);font-size:var(--t2);white-space:nowrap}.chips{display:inline-flex;gap:var(--s2)}
@media(prefers-contrast:more),(prefers-reduced-transparency:reduce){.sheet{background:var(--solid)}}
`;

/** The light behind a page of its own. A report in a chat has none. */
export const SKY = `
.sky{position:fixed;inset:0;z-index:-1;pointer-events:none;background:
radial-gradient(60vmax 46vmax at 8% 0%,color-mix(in oklab,var(--waiting-2),transparent calc(100% - var(--w,0)*1%)),transparent 70%),
radial-gradient(64vmax 52vmax at 96% 12%,color-mix(in oklab,var(--running-2),transparent calc(100% - var(--r,0)*1%)),transparent 70%),
radial-gradient(70vmax 56vmax at 60% 104%,color-mix(in oklab,var(--done-2),transparent calc(100% - var(--d,0)*1%)),transparent 70%),
var(--base)}
@media(prefers-contrast:more),(prefers-reduced-transparency:reduce){.sky{background:var(--base)}}
`;

/** How a sketch is drawn: soft for the thing, its colour for the part to look at. */
export const LINES = '.line{fill:none;stroke:var(--q);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.line[class*=" "]{stroke:var(--c)}.soft{fill:var(--l)}.full{fill:var(--c)}';

/**
 * The whole of the work as one picture: what is not started, the five stages and
 * what has landed, a sketch each, joined as one road, with every effort standing
 * at the stage it has reached. A count stands only at the two ends.
 */
export const ROAD = '.road{--c:var(--q);display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:var(--s2);margin:0;padding:0;list-style:none;text-align:center;font-size:var(--t1);line-height:1.3}.road>li{position:relative}.road svg{display:block;height:56px;max-width:100%;margin:0 auto var(--s2)}.road>.off svg{opacity:.5}.road>.off>b{color:var(--q);font-weight:400}.road>li+li::before{content:"";position:absolute;right:calc(50% + 34px);top:27px;width:calc(100% - 60px);height:2px;background:var(--l)}.road strong{display:block;font-size:var(--t5);line-height:1.2;color:var(--c)}.road small{display:block;font-size:var(--t1);font-weight:400;color:var(--q)}.road p{margin:var(--s2) calc(-1*var(--s1)) 0}.road p b{display:block;text-wrap:balance;color:var(--foreground,var(--ink))}.road p b span{white-space:nowrap}.road u{display:inline;margin:0;font-size:var(--t1);font-weight:600;line-height:1.3;text-decoration:none;color:var(--c)}' + shapes('.road u', ['', '.road p.b u', '.road p.y u', '.road p.r u', '.road p.n u'], '.6em') + '.road u::before{display:inline-block;margin-right:var(--s1)}@media(max-width:560px){.road{grid-auto-flow:row;gap:var(--s3)}.road>li{display:grid;grid-template-columns:var(--s7) 5rem 1fr;gap:0 var(--s3);align-items:center;text-align:left}.road svg{height:40px;margin:0}.road svg,.road>li>b{grid-row:1}.road p,.road strong{grid-column:3;margin:0}.road small{display:inline}.road p b{display:inline;margin-left:var(--s2)}.road>.off,.road>li+li::before{display:none}}';

/**
 * The same look for a page that is written out inside a chat, where each letter
 * is paid for: the shared colours, spaces and sizes put in place, one letter for
 * a state (`g` done, `b` running, `y` the human's, `r` stopped, `n` none, and `old`,
 * striped, for how it was before), and one element for a whole bar (`bar`). It
 * takes the chat's own text, card and type where the chat gives them, and draws
 * no background. Each part is in a page only where the page uses it
 * (`chatPage`).
 */
const SLIM = [
  [/./, `
:root{color-scheme:light dark;--g:var(--done);--b:var(--running);--y:var(--waiting);--r:var(--stopped);--l:light-dark(#17202b1f,#ffffff24);--q:var(--muted-foreground,var(--ink-2));--k:var(--card,var(--solid));--c:var(--q)}
*{box-sizing:border-box;margin:0}body{display:grid;gap:var(--s7);font:var(--t2)/1.55 var(--font-sans,system-ui);color:var(--foreground,var(--ink));font-variant-numeric:tabular-nums;overflow-wrap:anywhere}body>*{min-width:0}
h1{font-size:var(--t5);line-height:1.2}h2{font-size:var(--t4);line-height:1.3}h3{font-size:var(--t3)}section>*+*{margin-top:var(--s4)}:is(h1,h2)+p{margin-top:var(--s1);color:var(--q)}h1+p.on{margin-top:var(--s2);font-size:var(--t3);color:inherit}h2+p+p{margin-top:var(--s3);max-width:72ch}
.g{--c:var(--g)}.b{--c:var(--b)}.y{--c:var(--y)}.r{--c:var(--r)}.n{--c:var(--q)}.t{color:var(--c);font-weight:600}section>b{display:block}section>*+b{margin-top:var(--s5)}section>b+*{margin-top:var(--s2)}
small{font-size:var(--t1);color:var(--q)}
`],
  [/<footer/, 'footer{padding-top:var(--s3);border-top:1px solid var(--l);font-size:var(--t1);color:var(--q)}'],
  [/class="s[ "]/, '.s{padding:var(--s5);border-radius:var(--s5);background:linear-gradient(165deg,color-mix(in oklab,var(--c),transparent 84%),transparent 55%),var(--k);box-shadow:inset 0 0 0 1px var(--l),inset 0 1px light-dark(#fff,#ffffff33);break-inside:avoid}.s.n{background:var(--k)}.s.old{background:var(--z) 0 0/100% 6px no-repeat,var(--k)}.s>*+*{margin-top:var(--s2)}@media(max-width:560px){.s{padding:var(--s4)}}@media(prefers-contrast:more),(prefers-reduced-transparency:reduce){.s{background:var(--k)}}'],
  [/<u[ >]/, `u{display:inline-flex;align-items:center;gap:var(--s2);margin-right:var(--s3);font-weight:600;font-size:var(--t1);line-height:1.3;text-decoration:none;color:var(--c)}${shapes('u', ['', 'u.b', 'u.y', 'u.r', 'u.n'], '.7em')}`],
  [/<i[ >]|class="(?:[^"]* )?old/, ':root{--z:repeating-linear-gradient(135deg,color-mix(in oklab,var(--q),transparent 45%) 0 3px,color-mix(in oklab,var(--q),transparent 82%) 0 7px)}'],
  [/<i[ >]/, 'i{display:block;height:var(--s4);margin:var(--s1) 0 var(--s4);border-radius:6px;--w:calc((100% + 4px)/var(--n));background:linear-gradient(#ffffff70,#fff0 45%),linear-gradient(90deg,var(--g) calc(var(--d)*var(--w) - 2px),var(--c) 0 calc((var(--d) + var(--h,0))*var(--w) - 2px),var(--l) 0);-webkit-mask:var(--m);mask:var(--m);--m:repeating-linear-gradient(90deg,#000 0 calc(var(--w) - 4px),#0000 0 var(--w))}i:last-child{margin-bottom:0}i.old{background:linear-gradient(90deg,#0000 calc(var(--d)*var(--w) - 2px),var(--k) 0),linear-gradient(90deg,#0000 calc(var(--d)*var(--w) - 2px),var(--l) 0),var(--z)}'],
  [/<em /, 'em{display:block;width:2px;height:var(--s5);margin:calc(-1*(var(--s6) + var(--s1))) 0 var(--s3) calc(var(--p)*1%);background:currentColor}'],
  [/class="k[ "]/, 'u+.k{margin-top:var(--s3)}.k{display:grid;gap:var(--s4);grid-template-columns:repeat(auto-fit,minmax(min(100%,18rem),1fr))}.k>*{min-width:0}.even>:last-child:nth-child(odd){grid-column:1/-1}'],
  [/class="w[ "]/, '.w{display:flex;flex-wrap:wrap;justify-content:space-between;gap:0 var(--s3)}.w b{color:var(--c)}.w small b{color:var(--foreground,var(--ink));font-size:var(--t4)}'],
  [/<details/, 'summary{width:fit-content;padding:var(--s2) var(--s4);border-radius:10px;font-size:var(--t1);font-weight:600;line-height:1.3;cursor:pointer;background:var(--k);box-shadow:inset 0 0 0 1px var(--l),inset 0 -3px var(--l)}summary:hover{box-shadow:inset 0 0 0 1px var(--q),inset 0 -3px var(--l)}summary:focus-visible{outline:2px solid;outline-offset:2px}details>*+*{margin-top:var(--s3)}details[open]>summary{color:var(--q)}pre{overflow-x:auto;font-size:var(--t1)}'],
  [/class="no"/, '.no{display:inline-grid;place-items:center;flex:none;width:var(--s6);height:var(--s6);border-radius:50%;font-size:var(--t3);font-weight:600;color:var(--c);background:color-mix(in oklab,var(--c) 14%,var(--k));box-shadow:inset 0 0 0 2px var(--c)}h3 .no{margin-right:var(--s2)}'],
  [/class="steps"/, '.steps{display:grid;gap:var(--s5) 0;grid-template-columns:repeat(auto-fit,minmax(min(100%,13rem),1fr));padding:0;list-style:none}.steps>li{position:relative;padding-right:var(--s5)}.steps>li::after{content:"";position:absolute;left:var(--s7);right:var(--s4);top:15px;height:2px;background:var(--l)}.steps>li:last-child::after{display:none}.steps>li>*+*{margin-top:var(--s2)}.steps>li>.name{display:block}.steps svg{height:72px}'],
  [/class="rail"/, '.s>.rail{margin-top:var(--s4)}.rail{padding:0;list-style:none}.rail>li{position:relative;display:grid;grid-template-columns:2.75rem 1fr;padding:0 0 var(--s2) var(--s5)}.rail>li:last-child{padding-bottom:0}.rail>li::before{content:"";position:absolute;left:0;top:.35em;width:12px;height:12px;border-radius:50%;box-shadow:inset 0 0 0 2px var(--q)}.rail>.g::before{background:var(--c);box-shadow:none}.rail>.b::before{box-shadow:inset 0 0 0 2px var(--c),inset 0 0 0 4px var(--k),inset 0 0 0 8px var(--c)}.rail>li:not(:last-child)::after{content:"";position:absolute;left:5px;top:calc(.35em + 14px);bottom:calc(2px - .35em);width:2px;background:var(--l)}'],
  [/class="ticks"/, '.ticks{display:grid;gap:var(--s2);padding:0;list-style:none}.ticks>li{position:relative;padding-left:var(--s5)}.ticks>li::before{content:"";position:absolute;left:0;top:.35em;width:12px;height:12px;border-radius:50%;box-shadow:inset 0 0 0 2px var(--q)}.ticks>.g::before{left:4px;top:.2em;width:6px;height:12px;border:solid var(--c);border-width:0 2.5px 2.5px 0;border-radius:0;box-shadow:none;rotate:40deg}'],
  [/class="picks"/, '.picks{display:grid;gap:var(--s1);margin-top:var(--s2);padding-left:var(--s5)}.picks li::marker{font-weight:600}.picks u{margin-left:var(--s2)}'],
  [/class="road"/, `${ROAD}.s>.road,.s>.road+*{margin-top:var(--s5)}`],
  [/class="flow/, '.flow{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:var(--s5);text-align:center;font-size:var(--t1)}.flow>*{position:relative}.flow>*+*::before{content:"";position:absolute;left:-21px;top:36px;width:18px;height:2px;background:var(--c)}.flow>*+*::after{content:"";position:absolute;left:-10px;top:33px;width:6px;height:6px;border:solid var(--c);border-width:2px 2px 0 0;rotate:45deg}.flow>.r::before{background:repeating-linear-gradient(90deg,var(--c) 0 4px,#0000 0 7px)}.flow>.off{color:var(--q)}.flow>.off svg{opacity:.5}.flow svg{height:72px;margin:0 auto var(--s1)}.s .flow{margin-bottom:var(--s3)}'],
  [/<table/, '.table{overflow-x:auto;border-radius:var(--s4);box-shadow:inset 0 0 0 1px var(--l)}table{width:100%;border-collapse:collapse}td,th{padding:var(--s3) var(--s4);text-align:left;font-weight:400}thead th{font-size:var(--t1);color:var(--q)}tbody tr{border-top:1px solid var(--l)}tbody th{font-weight:600}tr[class]{background:color-mix(in oklab,var(--c),transparent 90%)}td u{margin:0;white-space:nowrap}'],
  [/class="lane/, '.lane{display:flex;gap:4px}.lane>*{flex:var(--n,1);min-width:0;padding:var(--s2) 0;border-radius:8px;text-align:center;font-size:var(--t1);font-weight:600;color:var(--c);background:color-mix(in oklab,var(--c) 22%,var(--k))}.lane>.old{color:inherit;background:linear-gradient(color-mix(in oklab,var(--k),transparent 35%) 0 0),var(--z)}.lane>.look{background:none;box-shadow:inset 0 0 0 1.5px color-mix(in oklab,var(--c),transparent 40%)}.lane>.old.look{color:var(--q)}'],
  [/class="chart/, '.chart{display:grid;grid-template-columns:auto 1fr auto;gap:var(--s4);align-items:center}.chart>div>div{height:var(--s3);width:calc(var(--n)*1%);border-radius:4px;background:var(--c)}.chart>div>.old{background:var(--z)}.chart>div>*+*{margin-top:var(--s1)}.chart u{margin:0;justify-self:start}'],
  [/class="call/, '.call{padding:var(--s4) var(--s5);border-radius:var(--s4);background:color-mix(in oklab,var(--c) 10%,var(--k));box-shadow:inset 0 0 0 1px color-mix(in oklab,var(--c),transparent 60%)}.call>*+*{margin-top:var(--s2)}'],
  [/<kbd/, '.keys{display:grid;grid-template-columns:auto 1fr;gap:var(--s2) var(--s4);align-items:center}kbd{padding:var(--s1) var(--s3);border-radius:9px;text-align:center;font:600 var(--t1) var(--font-sans,system-ui);box-shadow:inset 0 0 0 1px var(--l)}'],
  [/class="num/, '.num{font-size:var(--t5);font-weight:600;line-height:1.3}'],
  [/<svg (?!viewBox="0 0 14 14")/, 'svg{display:block;max-width:100%}:where(svg[viewBox="0 0 84 72"]){height:72px}svg text{font:var(--t1) var(--font-sans,system-ui);fill:currentColor}svg text[class]{fill:var(--c);font-weight:600}'],
  [/<svg (?!viewBox="0 0 14 14")/, LINES],
].map(([where, css]) => [where, css.trim().replace(/var\(--(s\d|t\d|ink|ink-2|solid|done|running|waiting|stopped)\)/g, (_, name) => new RegExp(`--${name}:((?:light-dark\\([^)]*\\)|[^;}])+)`).exec(TOKENS)[1])]);

/** The style of a chat page whose body is `body`: the parts it uses, and no other. */
export const slim = (body) => SLIM.filter(([where]) => where.test(body)).map(([, css]) => css).join('\n');

/** Every part at once, for a check. */
export const SLIM_ALL = SLIM.map(([, css]) => css).join('\n');

/** The ways a body names a part of its own: `<steps>` of `<step>`, each opened by its name, and `<draw is="phone">`. */
const attrsOf = (text) => Object.fromEntries([...text.matchAll(/([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(([, name, a, b]) => [name, a ?? b]));

/** A class as it may stand on the page: never the end of its own quotes. */
const toned = (tone) => (tone && /^[\w -]+$/.test(tone) ? ` class="${tone}"` : '');
const ATTRS = `((?:[^>"']|"[^"]*"|'[^']*')*)`;
const DRAW = new RegExp(`<draw\\b${ATTRS}>([\\s\\S]*?)</draw>`, 'g');
const STEP = new RegExp(`<step\\b${ATTRS}>([\\s\\S]*?)</step>`, 'g');

/** A body with each `<draw>` and `<steps>` as what it draws. */
export const laidOut = (body) => body
  .replace(DRAW, (_, attrs, words) => {
    const { is, class: tone } = attrsOf(attrs);
    return tone || words.trim() ? `<div${toned(tone)}>${sketch(is)}${words.trim()}</div>` : sketch(is);
  })
  .replace(/<steps>([\s\S]*?)<\/steps>/g, (_, inner) => `<ol class="steps">${[...inner.matchAll(STEP)].map(([, attrs, html], i) => {
    return `<li${toned(attrsOf(attrs).class)}><b class="no">${i + 1}</b>${html.trim().replace(/^<b>/, '<b class="name">')}</li>`;
  }).join('')}</ol>`);

/**
 * A page for a chat, whole: `body` and the style it uses. A `<steps>` of
 * `<step><b>Its name</b>` becomes numbered steps side by side, all of them in the open,
 * and a `<draw is="phone">` its sketch with the words in it. No page has a key to
 * its colours, and none hides what it says behind something to press.
 */
export function chatPage({ title, body }, { alone = false } = {}) {
  const out = laidOut(body);
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title><style>\n${slim(out)}${alone ? `\n${ALONE}` : ''}\n</style>\n${out}\n</html>\n`;
}

/**
 * The road (`ROAD`): `efforts` are `{ at, tone, id, name, word }`, `at` the stage
 * from 0, their words already safe. Those at one stage in one state stand together,
 * with the state said once: one of them by its name, several by their numbers, and
 * past `most` the rest are counted. An end with nothing in it is left out; `since`
 * says how far back `landed` counts, where that is not all. `picture` draws a sketch.
 */
export function road({ stages, efforts, next = 0, landed = 0, since = '', most = 6, picture = sketch }) {
  const end = (key, name, n, tone, note = '') => (n ? `<li class="${tone}">${picture(STAGE_SKETCH[key])}<b>${name}</b><strong>${Number(n)}${note ? ` <small>${note}</small>` : ''}</strong></li>` : '');
  const urgent = ['y', 'r', 'b', 'n', 'g'];
  const stops = stages.map((stage, at) => {
    const here = efforts.filter((effort) => effort.at === at).sort((a, b) => urgent.indexOf(a.tone) - urgent.indexOf(b.tone));
    const groups = new Map();
    for (const effort of here) groups.set(`${effort.tone} ${effort.word}`, [...(groups.get(`${effort.tone} ${effort.word}`) ?? []), effort]);
    const stand = [...groups.values()].map((all) => {
      const shown = all.length > most ? all.slice(0, most - 1) : all;
      const who = all.length === 1 ? `${all[0].id}${all[0].name ? ` ${all[0].name}` : ''}` : shown.map((one) => `<span>${one.id || one.name}</span>`).join(', ');
      return `<p class="${all[0].tone}"><u>${all[0].word}</u> <b>${who}${all.length > shown.length ? ` and ${all.length - shown.length} more` : ''}</b></p>`;
    }).join('');
    return `<li class="${here[0]?.tone ?? 'off'}">${picture(STAGE_SKETCH[stage])}<b>${stage.charAt(0).toUpperCase()}${stage.slice(1)}</b>${stand}</li>`;
  }).join('');
  return `<ol class="road" aria-label="Where the work is">${end('next', 'Up next', next, 'n')}${stops}${end('landed', 'Landed', landed, 'g', since)}</ol>`;
}

/** What a page needs where it is opened by itself and not inside a chat: a ground, room at its edges, and the light or dark its viewer names. */
const ALONE = 'html{background:light-dark(#f3f6fa,#0f1620)}:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}body{max-width:800px;margin:0 auto;padding:clamp(16px,4vw,40px)}';

/** The letter a chat page has for a state. */
export const SHORT = { done: 'g', running: 'b', waiting: 'y', stopped: 'r', todo: 'n' };

/** A bar on a chat page: `done` cells full, then `here` in the colour of what it stands in, out of `of`; with a line at `goal` percent. */
export function bar(done, of, label, { here = 0, goal = null, most = CELLS_MAX } = {}) {
  const { n, drawn } = filled([['done', done], ['here', here]], of, most);
  const count = (state) => drawn.filter((one) => one === state).length;
  return `<i role="img" aria-label="${label}" style="--n:${n};--d:${count('done')}${count('here') ? `;--h:${count('here')}` : ''}"></i>${goal === null ? '' : `<em style="--p:${goal.toFixed(0)}"></em>`}`;
}

/** The most cells a bar draws one by one; past it a cell is a tenth of the whole. */
const CELLS_MAX = 60;

/**
 * Progress in cells, one for each thing there is: `parts` are `[state, how
 * many]`, in order, out of `of`. Where there are more than `most`, the bar is
 * ten cells and each is a tenth; something never reads as none, nor less than
 * all as full.
 */
export function cells(parts, of, label, most = CELLS_MAX) {
  const { n, drawn } = filled(parts, of, most);
  return `<span class="cells" role="img" aria-label="${label}">${Array.from({ length: n }, (_, i) => (drawn[i] ? `<i class="s-${drawn[i]}"></i>` : '<i></i>')).join('')}</span>`;
}

/** How many cells a bar has, and the state of each that is full. */
function filled(parts, of, most) {
  const total = Number(of) || 0;
  const n = total > 0 && total <= most && Number.isInteger(total) ? total : 10;
  const drawn = [];
  for (const [state, count] of parts) {
    const share = total > 0 ? (Math.max(0, Number(count) || 0) / total) * n : 0;
    const whole = n === total ? Math.round(share) : share > 0 ? Math.max(1, Math.round(share)) : 0;
    for (let i = 0; i < whole && drawn.length < n; i += 1) drawn.push(state);
  }
  const short = parts.reduce((sum, [, count]) => sum + (Number(count) || 0), 0) < total;
  if (short && drawn.length === n) drawn.pop();
  return { n, drawn };
}

const safe = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** A state: its shape and its word, in its colour. */
export const badge = (state, text) => `<span class="badge s-${state}">${safe(text)}</span>`;

/**
 * An effort's way through its stages, a cell each with its name beneath: those
 * behind it done, the one it is in (`at`, from 0) in its state's colour, those
 * ahead empty. `at` past the last means every stage is done.
 */
export function track(state, at, names, label, key = '') {
  const stage = names.map((_, i) => (i < at ? '<i class="s-done"></i>' : i === at ? `<i class="s-${state}"${key ? ` style="view-transition-name:${key}"` : ''}></i>` : '<i></i>')).join('');
  return `<div class="track s-${state}"><span class="cells" role="img" aria-label="stage ${Math.min(at + 1, names.length)} of ${names.length}: ${label}">${stage}</span><span class="names" aria-hidden="true">${names.map((name, i) => `<span${i === at ? ' class="here"' : ''}>${safe(name.charAt(0).toUpperCase() + name.slice(1))}</span>`).join('')}</span></div>`;
}

/** The light behind a page, from what is in it: amber for what waits, blue for what runs, green for what is done. */
export function sky({ waiting = 0, running = 0, done = 0 }) {
  return `<div class="sky" aria-hidden="true" style="--w:${waiting ? 20 : 0};--r:${running ? 20 : 8};--d:${done ? 16 : 6}"></div>`;
}

/**
 * Bends what lies beneath each `.lens`, for a page's own script. The map says
 * how far each point is moved: nothing in the middle, more towards the rim, as
 * a lens does. Only Chromium draws a filter behind an element, and the others
 * would draw nothing at all there, so it is asked for by name.
 */
export const LENS = `const lens=()=>{
if(!(navigator.userAgentData?.brands??[]).some((b)=>b.brand==='Chromium')||matchMedia('(prefers-reduced-transparency:reduce),(prefers-contrast:more),(pointer:coarse)').matches)return;
document.querySelectorAll('.lens').forEach((el,n)=>{
const w=Math.round(el.offsetWidth),h=Math.round(el.offsetHeight);if(!w||!h||el.dataset.size===w+'x'+h)return;el.dataset.size=w+'x'+h;
const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),m=g.createImageData(w,h),r=Math.min(h/2,28),rim=Math.min(20,h/2);
for(let y=0;y<h;y++)for(let x=0;x<w;x++){const px=x+.5-w/2,py=y+.5-h/2,qx=Math.abs(px)-w/2+r,qy=Math.abs(py)-h/2+r,ox=Math.max(qx,0),oy=Math.max(qy,0),l=Math.hypot(ox,oy);
const d=r-l-Math.min(Math.max(qx,qy),0),t=Math.max(0,1-d/rim),k=t*t*t;let nx=0,ny=0;if(l>0){nx=ox/l*Math.sign(px);ny=oy/l*Math.sign(py)}else if(qx>qy)nx=Math.sign(px);else ny=Math.sign(py);
const i=4*(y*w+x);m.data[i]=128-127*nx*k;m.data[i+1]=128-127*ny*k;m.data[i+2]=128;m.data[i+3]=255}
g.putImageData(m,0,0);
const id='lens-'+n,ns='http://www.w3.org/2000/svg';document.getElementById(id)?.closest('svg').remove();
const svg=document.createElementNS(ns,'svg');svg.setAttribute('width',0);svg.setAttribute('height',0);svg.setAttribute('aria-hidden','true');svg.style.position='absolute';
const f=document.createElementNS(ns,'filter');f.id=id;for(const [k,v] of [['x',0],['y',0],['width',w],['height',h],['filterUnits','userSpaceOnUse'],['color-interpolation-filters','sRGB']])f.setAttribute(k,v);
const add=(tag,at)=>{const e=document.createElementNS(ns,tag);for(const k in at)e.setAttribute(k,at[k]);f.append(e)};
add('feImage',{href:c.toDataURL(),x:0,y:0,width:w,height:h,result:'map'});add('feGaussianBlur',{in:'SourceGraphic',stdDeviation:3,result:'soft'});add('feDisplacementMap',{in:'soft',in2:'map',scale:56,xChannelSelector:'R',yChannelSelector:'G',result:'bent'});add('feColorMatrix',{in:'bent',type:'saturate',values:1.5});
svg.append(f);document.body.append(svg);el.style.backdropFilter='url(#'+id+')'})};
lens();addEventListener('resize',()=>{clearTimeout(lens.t);lens.t=setTimeout(lens,200)});`;
