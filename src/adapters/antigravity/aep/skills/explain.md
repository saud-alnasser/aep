---
use-when: "an answer teaches the human something: how or why a thing works, what a change does, options, a plan; always when they say explain or did not follow. Not for a yes or no, a fact, a status, or done"
---

# /aep:explain: anything, in words and drawn

`/aep:explain <anything>`: an idea, a change, a plan, a part of this project.
Without one, it is what was just said. Read the source before you draw it: a
clear picture of a guess misleads more than a paragraph would.

## When, and how much

| The answer | Give |
| --- | --- |
| yes or no, one fact, a status, "done" | words alone |
| one idea they did not know | one small drawing: a single `<section>`, without a `<header>` |
| several, options, a plan, or they said "explain" | a page |

Explain a thing once; later messages name it. A page is written once too: no
draft, no preview, and nothing told again in words after it. Say then only what
it does not: what it costs, what you left out, the one question. A status is
drawn by `aep catchup`; a landed effort, a question, a block or an effort's plan
by `aep page` (`[[skills/write/reports]]`).

## One idea, always in this order

1. **A heading**: the idea in everyday words, numbered where they may answer by
   number.
2. **One soft line**: what they will notice.
3. **A short explanation**, two or three plain sentences: why it matters and
   how it works.
4. **One drawing**, of the kind that fits the idea, all of it in the open.
5. **A footnote**, one sentence, where something is left: a limit, what comes
   next, that numbers are an example.

Seven are the most. A fourth sentence is a second idea.

## Show it

Where the chat renders HTML and takes it as text (`[[skills/effort/runtimes]]`),
write this straight into the call. The first line is the look and all the
sketches, so you write what it says and nothing else:

```html
<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/saud-alnasser/aep@main/look/8f7ed124.css">
<header class="s"><h1>What changes</h1><p>One line on all of it.</p></header>
<section><h2>1. What you do not mark stays</h2><p>Only the part you circle changes.</p>
<p>What a small request leaves out counts as "keep it". The reviewer checks it.</p>
<div class="k"><div class="s old"><b class="t">Before</b><p>All of it could move.</p></div>
<div class="s g"><b class="t">Now</b><p>One part moves.</p></div></div>
<footer>What else it noticed is a note to you.</footer></section>
```

Where a page is shown from a file or opens by itself, or `aep settings` says
`pages: whole`, give the same without the first line to `node .aep/scripts/aep.mjs
page explain --input -`: it checks it and says how to show it. Without HTML at all, write the same blocks in Markdown: a table with
*Before* and *After*, or a small sketch in a fenced block.

## The parts

Pick by what the idea is about, change one, join two, or draw your own: this is
a start, never a limit. Different ideas usually need different drawings.
**Reach for sketches first.** `forecast → bookings it meets → one message` is read
in a second.

```html
<!-- before and after, or choices: cards -->
<div class="k"><div class="s old"><b class="t">Before</b>…</div><div class="s g"><b class="t">Now</b>…</div></div>
<!-- handed on, or where it breaks (r) and what is never reached (n off): a flow, five at most -->
<div class="flow g"><draw is="person">You book</draw><draw is="data" class="r">It is lost</draw><draw is="map" class="n off">Your map</draw></div>
<!-- an order, or one picture that changes: steps -->
<steps><step><b>Before</b><draw is="page"></draw><p>…</p></step><step class="y"><b>You mark</b><p>…</p></step></steps>
<!-- options or sources compared: a table, its verdict last -->
<div class="table"><table><thead><tr><th></th><th>Issue</th><th></th></tr></thead><tbody><tr class="y"><th>Warn from</th><td>22</td><td><u class="y">You decide</u></td></tr></tbody></table></div>
<!-- how long each part takes: a lane, --n its length, look an outline -->
<div class="lane"><span class="b" style="--n:2">Rough</span><span class="b look">Look</span></div>
<!-- amounts: a chart, --n a percent of the longest; cells, --n of them, --d done, --h more in the colour around them -->
<div class="chart"><b>Images</b><div><div class="old" style="--n:100"></div><div class="g" style="--n:13"></div></div><u class="g">3.1 → 0.4 s</u></div>
<div class="b"><span class="num">4 of 5</span> checks<i style="--n:5;--d:0;--h:4"></i></div>
<!-- a limit, a warning, a question: a callout -->
<div class="call y"><b class="t">Yours to decide</b><p>…</p></div>
<!-- your own, 300 to 340 wide: line an outline, soft a quiet fill, full its colour -->
<svg viewBox="0 0 300 60"><rect class="line" x="1" y="1" width="120" height="58" rx="8"/><rect class="full g" x="12" y="30" width="98" height="18" rx="4"/><text x="140" y="35">what moved</text></svg>
```

The 35 sketches, alone in a card or a step too:

`agent` `branch` `build` `calendar` `card` `chart` `check` `clock` `cloud`
`code` `data` `flag` `forecast` `globe` `key` `land` `list` `lock` `map`
`message` `package` `page` `people` `person` `phone` `plan` `question`
`review` `screen` `search` `server` `stack` `stop` `test` `warning`.

## What the look says by itself

- **A colour has one meaning**, and always its word beside it: `old` striped,
  how it was; `g` green, new, better or finished; `b` blue, an agent at work;
  `y` amber, the human's; `r` red, stopped, failed or lost; `n` plain, none of
  these. Inside an element `var(--c)` is its colour; name no other.
- **The same thing looks the same** wherever it comes back. *Before* stands
  first, a verdict last. Empty or outlined is not done yet.
- **It needs no key and no press.** What would go behind a button is laid out,
  or cut; only a long log folds, in `<details>` with a `<pre>`.
- **Amounts** are to scale, and made-up numbers are called examples.
- **Few words on a drawing**, about ten, and real names from their own project.
