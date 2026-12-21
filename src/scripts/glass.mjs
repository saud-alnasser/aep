// The look every page AEP draws shares: the board and the reports. Glass over
// soft light, after Apple's guidance for its Liquid Glass and what its critics
// measured:
//
//   the sky     soft light behind everything, coloured by the work's own state
//   a sheet     thick and nearly solid, under anything that is read
//   the bar     true glass, which bends what scrolls beneath it; navigation alone
//   a tube      progress, as liquid in a glass tube
//
// Text never stands on clear glass. The bend is drawn where the browser can
// (Chromium); elsewhere the bar is blurred, and it is solid for a person who
// asks for less transparency or more contrast.

/**
 * What every page is measured by: the colours, in light and in dark, where a
 * state's colour reads on a sheet at 4.5 to 1 or more; eight spaces (`--s1` to
 * `--s8`), five sizes of text (`--t1` to `--t5`) and one corner. A page takes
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
--s1:.25rem;--s2:.5rem;--s3:.75rem;--s4:1rem;--s5:1.5rem;--s6:2rem;--s7:3rem;--s8:4rem;--t1:.875rem;--t2:.9375rem;--t3:1rem;--t4:1.125rem;--t5:1.625rem;--round:24px;
--type:"SF Pro Text","Segoe UI Variable Text","Segoe UI",system-ui,-apple-system,Roboto,sans-serif;--show:"SF Pro Display","Segoe UI Variable Display","Segoe UI",system-ui,-apple-system,Roboto,sans-serif;
--mono:ui-monospace,"Cascadia Code",SFMono-Regular,Menlo,Consolas,monospace}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
.s-done{--c:var(--done);--c2:var(--done-2)}.s-running{--c:var(--running);--c2:var(--running-2)}.s-waiting{--c:var(--waiting);--c2:var(--waiting-2)}.s-stopped{--c:var(--stopped);--c2:var(--stopped-2)}.s-todo{--c:var(--todo);--c2:var(--todo-2)}
`;

/** The parts: the sky, a sheet, a tube. */
export const PARTS = `
*,*::before,*::after{box-sizing:border-box;min-width:0}
.sheet{background:var(--sheet);border-radius:var(--round);box-shadow:inset 0 1px 0 var(--rim),inset 0 0 0 1px var(--edge),0 1px 2px var(--shade),0 18px 48px -18px var(--shade)}
.tube{position:relative;display:flex;overflow:hidden;height:10px;border-radius:99px;background:var(--well);box-shadow:inset 0 1px 3px var(--shade),inset 0 0 0 1px var(--rule),0 1px 0 var(--edge)}
.tube>i{height:100%;background:linear-gradient(180deg,color-mix(in oklab,var(--c2),#fff 38%),var(--c2) 46%,color-mix(in oklab,var(--c2),var(--c) 45%))}
.tube>i:last-of-type{border-radius:0 99px 99px 0}
.tube::after{content:"";position:absolute;inset:12% 4px auto;height:26%;border-radius:99px;background:linear-gradient(90deg,#ffffff00,var(--shine) 12%,var(--shine) 88%,#ffffff00);pointer-events:none}
.sky{position:fixed;inset:0;z-index:-1;pointer-events:none;background:
radial-gradient(60vmax 46vmax at 8% 0%,color-mix(in oklab,var(--waiting-2),transparent calc(100% - var(--w,0)*1%)),transparent 70%),
radial-gradient(64vmax 52vmax at 96% 12%,color-mix(in oklab,var(--running-2),transparent calc(100% - var(--r,0)*1%)),transparent 70%),
radial-gradient(70vmax 56vmax at 60% 104%,color-mix(in oklab,var(--done-2),transparent calc(100% - var(--d,0)*1%)),transparent 70%),
radial-gradient(50vmax 44vmax at 0% 84%,light-dark(#b79be04d,#6d4aa84d),transparent 70%),var(--base)}
@media(prefers-contrast:more),(prefers-reduced-transparency:reduce){.sheet{background:var(--solid)}.sky{background:var(--base)}}
`;

/** Progress as liquid in a glass tube: `parts` are `[state, share]`, each a percentage of the tube. */
export function tube(parts, label) {
  const filled = parts.filter(([, share]) => Number(share) > 0).map(([state, share]) => `<i class="s-${state}" style="width:${Math.max(0, Math.min(100, Number(share))).toFixed(1)}%"></i>`).join('');
  return `<span class="tube" role="img" aria-label="${label}">${filled}</span>`;
}

/** The light behind a page, from what is in it: amber for what waits, blue for what runs, green for what is done. */
export function sky({ waiting = 0, running = 0, done = 0 }) {
  return `<div class="sky" aria-hidden="true" style="--w:${waiting ? 46 : 0};--r:${running ? 44 : 14};--d:${done ? 34 : 10}"></div>`;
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
