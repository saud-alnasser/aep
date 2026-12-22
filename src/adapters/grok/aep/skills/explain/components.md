---
use-when: "drawing an idea for `/aep:explain`: the parts a page can have, each written out, to start from and change"
---

# Components to start from

Parts that already fit the look. Nothing here is a limit: change one, join two,
or draw your own in SVG. Any element takes a colour's class, and inside it
`var(--c)` is that colour. A `<style>` of your own may lay things out, and never
names a colour. The spaces are `.25`, `.5`, `.75`, `1`, `1.5`, `2` and `3rem`.

## Two or more cards

```html
<div class="k"><div class="s old"><b class="t">Before</b>…</div><div class="s g"><b class="t">Now</b>…</div></div>
```

## A flow: handed from one to the next

```html
<b class="t">Before</b><div class="flow"><draw is="person">You book</draw><draw is="data">The harbour knows</draw><draw is="map" class="r">Your map is old</draw></div>
<b class="t g">Now</b><div class="flow g"><draw is="person">You book</draw><draw is="map">Every map shows it</draw></div>
```

`class="r"` is where it breaks, `class="n off"` what is never reached. Five are the
most in a row. The sketches, which also stand alone in a card or a step:

`agent` `branch` `build` `calendar` `card` `chart` `check` `clock` `cloud` `code`
`data` `flag` `forecast` `globe` `key` `land` `list` `lock` `map` `message`
`package` `page` `people` `person` `phone` `plan` `question` `review` `screen`
`search` `server` `stack` `stop` `test` `warning`

None fits? Draw one in `viewBox="0 0 84 72"`: `line` for the thing, `line c` or
`full` for the one part to look at.

## A table with a verdict

```html
<div class="table"><table><thead><tr><th></th><th>Issue</th><th>Code</th><th></th></tr></thead>
<tbody><tr class="y"><th>Warn from</th><td>22</td><td>28</td><td><u class="y">You decide</u></td></tr></tbody></table></div>
```

`<u class="g">Matches</u>` is a state, its shape and its word, anywhere. Colour the
one row that needs them.

## Steps, side by side

```html
<steps><step name="Before"><draw is="page"></draw><p>…</p></step><step class="y" name="You mark">…</step><step class="g" name="You get">…</step></steps>
```

For one picture in up to seven states, or things in an order: they are numbered
and all stay in sight. Each has the same drawing, and a line that says what changed.

## A lane: order and length

```html
<b class="t">Before</b><div class="lane"><span class="old" style="--n:7">Build</span><span class="old look">Look</span></div>
<b class="t g">Now</b><div class="lane"><span class="b" style="--n:2">Rough</span><span class="b look">Look</span><span class="g" style="--n:2">Improve</span></div>
```

`--n` is how long, and `look` an outline.

## Amounts

```html
<div class="chart"><b>Images</b><div><div class="old" style="--n:100"></div><div class="g" style="--n:13"></div></div><u class="g">3.1 → 0.4 s, keep</u></div>
<div class="b"><span class="num">4 of 5</span> checks<i role="img" aria-label="4 of 5 checks" style="--n:5;--d:0;--h:4"></i></div>
```

A chart's `--n` is a percentage of the longest. In cells `--n` is how many there
are, `--d` how many are finished and `--h` how many more in the element's
colour; `<i class="old">` is striped.

## A callout, and keys

```html
<div class="call y"><b class="t">Yours to decide.</b><p>…</p></div>
<div class="keys"><kbd>Drag</kbd><span>moves a piece</span></div>
```

## A long log

```html
<details><summary>What the build printed</summary><pre>…</pre></details>
```

The one thing that folds. All else is in the open, or left out.

## Your own drawing

```html
<svg viewBox="0 0 300 90"><rect class="line" x="1" y="1" width="120" height="88" rx="8"/><rect class="soft" x="12" y="12" width="98" height="20" rx="4"/><rect class="full g" x="12" y="60" width="98" height="18" rx="4"/><text x="140" y="50">what stays</text><text class="g" x="140" y="74">what moved</text></svg>
```

`line` is an outline, `soft` a quiet fill, `full` its colour. A drawing 300 to
340 wide keeps its labels readable on a phone. Draw a thing as few shapes as
say it, and reuse one with `<defs>` and `<use href="#name"/>`.
