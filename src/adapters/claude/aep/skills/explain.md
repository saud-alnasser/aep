---
use-when: "the human asks what something means, how it works or what a change does, or did not follow an answer; or a plan, a change they will notice or options go to them"
---

# /aep:explain: anything, in words and drawn

`/aep:explain <anything>`: an idea, a change, a plan, a part of this project.
Without one, it is what was just said. Read the source before you draw it: a
clear picture of a guess misleads more than a paragraph would.

What you explain and how you draw it is yours. The look is not: it is the same
in every page AEP shows, so what the human learned from one, they read in the
next.

## One idea, always in this order

1. **A heading**: the idea in everyday words, numbered where they may answer by
   number.
2. **One soft line**: what they will notice.
3. **A short explanation**, two or three plain sentences: why it matters and
   how it works. Someone who skips the drawing still understands.
4. **One drawing**, of the kind that fits the idea, all of it in the open.
5. **A footnote**, one sentence: what neither of them says, such as a limit,
   what happens next, or that the numbers are an example.

Leave more room between two ideas than inside one. Seven are the most; past
that, group them. An explanation that needs a fourth sentence is a second idea.

## Pick the drawing by what the idea is about

| It is about | Draw |
| --- | --- |
| a plain before and after, or two choices | two cards |
| something handed from one to the next, or where it breaks | a flow of sketches |
| sources or options compared | a table, its verdict last |
| one picture that changes in steps | steps, side by side |
| order, or how long each part takes | a lane |
| amounts | bars or cells, to scale |
| a limit, a warning, a question | a callout |
| something else | your own drawing, in the same colours |

**Reach for sketches first.** `forecast → bookings it meets → one message` is
read in a second. `<draw is="phone">You book</draw>` draws one of 35 by its name.

`[[skills/explain/components]]` has each one written out. It is a place to start,
never a limit: mix them, change them or draw something new where the idea asks
for it. Different ideas on a page usually need different drawings.

## What the look says by itself

- **A colour has one meaning**, and always its word beside it:

  | Class | Looks | Means |
  | --- | --- | --- |
  | `old` | striped grey | how it was before |
  | `g` | green | new, better or finished |
  | `b` | blue | an agent at work |
  | `y` | amber | yours: the human gave it or decides it |
  | `r` | red | stopped, failed or lost |
  | `n` | plain | none of these |

- **Empty or outlined** is not done yet, or only looked at.
- **The same thing looks the same** wherever it comes back, so the eye lands on
  what differs. Give what the human should follow one colour, all the way
  through.
- **Before** stands first, on the left or on top, and the new way second. A
  verdict stands last, on the right.
- **It needs no key and no press.** A page that has to say what its colours mean
  is not clear yet: put the word beside the colour. What would go behind a button
  is laid out, or cut.
- **Amounts** are to scale. Made-up numbers are called examples.
- **Few words on a drawing**, about ten, and real names from their own project.
- *Before* says what could go wrong, never that it always did.

## Make the page

Where the runtime renders HTML in the chat (`[[skills/effort/runtimes]]`), write
the body alone. The script adds the style, and names what breaks the look:

```
node .aep/scripts/aep.mjs page explain --input - <<'EOF'
<header><h1>What changes</h1><p>One line on all of it.</p></header>
<section><h2>1. What you do not mark stays</h2>
<p>Only the part you circle changes.</p>
<p>What a small request leaves out counts as "keep it". The reviewer checks it.</p>
<div class="k"><div class="s old"><b class="t">Before</b><p>All of it could move.</p></div>
<div class="s g"><b class="t">Now</b><p>One part moves.</p></div></div>
<footer>What else it noticed is a note to you.</footer></section>
EOF
```

Look at it once before you show it, where you can.

Elsewhere, write the same blocks in Markdown: the heading, the line, the
explanation, then a table with a *Before* and an *After* column, or a small
sketch in a fenced block where the shape matters, and the footnote.

## When

Asked or not, explain a thing once: later messages name it. Words alone do
for an answer, a reason or a single small fact. Status is drawn by `aep
catchup`, and a landed effort, a question, a block or a plan by `aep page`
(`[[skills/write/reports]]`).

After it, say only what it does not: what it costs, what you left out, and
the one question. Never tell again in words what the page says.
