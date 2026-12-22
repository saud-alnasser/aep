---
use-when: "explaining to the human an idea, a change, a plan with several parts, how something works, or options that differ in kind"
---

# Explain it drawn: before, after, and a footnote

The human sees the difference before reading about it. Each idea is one block,
and all blocks have the same shape:

1. **A heading** that says the idea in everyday words, numbered where the human
   may answer by number.
2. **One sentence** under it: what they will notice.
3. **Two cards** side by side: *Before* in grey and *After* in green. Other pairs
   work too: *You mark* and *You get*, *Measure* and *Decide*, one option and the
   other.

## Inside a card

- One small drawing: the thing itself (a page, a file, a queue), as few
  shapes as say it. The same thing looks the same in both cards, so the eye
  lands on what differs.
- About ten words on the drawing, as labels where they apply. The words that matter take the
  colour of their state, and the word says it too.
- An amount is cells or bars to scale. Made-up numbers are called examples.
- **A footnote** under a thin line, one or two sentences in soft text: what the
  drawing cannot show, such as why it matters, how it works, or where it stops.
  *Before* says what could go wrong, never that it always did.
- Real names from the human's own project where you have them.

Leave more room between two blocks than inside one. Seven blocks are the most;
past that, group them. A footnote that needs a third
sentence is a second idea.

## When

The human asks what something means or how it works; a plan or proposal has
parts they must judge; behaviour they know is about to change; options
differ in kind. Explain a thing once: later messages name it. Words alone do
for an answer, a reason or a single small fact, and status is drawn by
`aep catchup`.

After it, say only what it does not: what it costs, what you left out, and
the one question. Never tell again in words what the cards show.

## On a page

Where the runtime renders HTML in the chat (`[[skills/effort/runtimes]]`), start
from this, whose colours are the shared ones, and look at it once before you
show it:

```html
<!doctype html><meta charset="utf-8"><title>What changes</title><style>
:root{color-scheme:light dark;--g:light-dark(#0c7040,#5fd99a);--b:light-dark(#0b5fc0,#79b8ff);--y:light-dark(#985000,#ffb866);--r:light-dark(#b8262c,#ff958d);--l:light-dark(#17202b26,#ffffff2e);--q:var(--muted-foreground,light-dark(#4c5968,#aab8c7));--c:var(--q)}
body{display:grid;gap:44px;margin:0;font:15px/1.5 var(--font-sans,system-ui)}h2{font-size:19px;margin:0}section>p{margin:4px 0 14px;color:var(--q)}
.k{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr))}
.s{display:flex;flex-direction:column;padding:18px 20px;border-radius:20px;background:linear-gradient(165deg,color-mix(in oklab,var(--c),transparent 84%),transparent 55%),var(--card,light-dark(#f8fafc,#1b2532));box-shadow:inset 0 0 0 1px var(--l)}.s b{color:var(--c)}
.g{--c:var(--g)}.y{--c:var(--y)}.r{--c:var(--r)}.b{--c:var(--b)}
svg{display:block;width:100%;margin:12px 0 16px}small{margin-top:auto;padding-top:12px;border-top:1px solid var(--l);font-size:14px;color:var(--q)}text{font:14px var(--font-sans,system-ui);fill:currentColor}text[class]{fill:var(--c);font-weight:600}
.line{fill:none;stroke:var(--q);stroke-width:1.6}.soft{fill:var(--l)}.full{fill:var(--c)}
</style>
<section><h2>1. What you do not mark stays</h2><p>Only the part you circle changes.</p><div class="k">
<div class="s"><b>Before</b><svg viewBox="0 0 300 70"><rect class="soft" width="90" height="60" rx="8"/><text x="104" y="35">all of it moves</text></svg><small>An agent could tidy the rest on the way.</small></div>
<div class="s g"><b>After</b><svg viewBox="0 0 300 70"><rect class="full" width="90" height="60" rx="8"/><text class="g" x="104" y="35">one part moves</text></svg><small>What else it noticed is a note to you.</small></div>
</div></section>
```

A drawing 300 wide keeps 14-point labels readable, and the cards stack on a phone.

## Without a page

The same blocks in Markdown: the heading, the sentence, then a table with a
*Before* and an *After* column, a row for what happens and a row for the
footnotes; or two small sketches in a fenced block where the shape matters.
