---
use-when: "an effort builds or changes user interface or a 3D scene: screens, components, layout, visual style, interaction, or copy"
---

# UI: design it, then prove it in the running app

The human gave you the outcome and the feel; layout, components, motion and copy are yours.

## Start from the outcome

Read the `# Look and feel` of `.aep/product.md` where there is one: the
product's one style, which your work extends rather than replaces. Then the
vision's taste, the product documents, what the human pointed to, and the design system.

**Everything a person sees in one product looks made by the same artist**, a map, a scene
and a panel alike. Where parts are made apart, one thread holds the look: the piece
the human liked is the reference, and its ground, colour, line, light, shadow and type are
written down before anyone redraws.

UI requirements in a spec state the user, the job, the feel and the
constraints: "a staff member finds a tenant's balance in one glance". Pixel sizes, columns
or component lists are intent, unless the human marked them binding.

## Choose a direction and commit

Decide hierarchy, density, type and colour yourself. When the human asked to choose,
sketch two or three directions that differ in substance, recommending one;
otherwise commit to one and say why in `# Decisions`. Avoid what looks machine-made: default card grids, gradients, an icon on every button.

## Let the look carry the meaning

Unless the project's own design system says otherwise:

- **One meaning, one look**, on every screen: a colour, a shape, a weight. Never the same
  colour for two things.
- **Position says what matters.** What they came for stands first and largest,
  and the same thing is always in the same place.
- **Everything has its group.** Each text and figure belongs to a group or a list, none
  floats loose. Edges line up, with less room inside a group than between two.
- **Type ranks.** Few sizes, each a level: read first, explains, there if needed.
- **Before words, a sign, a colour, a bar or a place.** A colour comes with a sign or a
  word, and a screen reader gets the word. Words that only explain come
  on demand, by press or focus, never by hover alone.
- **A number stands alone**, with its unit, a short label and its picture: how many, out of
  how many. "Seats 3 / 10" over a bar, never "You have used 3 of your 10 seats". A few things
  are named, not counted.
- **A sketch before a paragraph** where something moves from one to the next.
- **A press earns its place.** It does something, or opens what cannot stand
  here, never what fits in the open. What can be pressed looks it, and nothing else does.
- **A thing appears when it can be used**, not before. One busy for a moment keeps its place.
- **Every word and ornament says something**, or goes: no legend, no "click here". An
  article or an error stays sentences.
- **A redesign takes the old design out**, its menus and styles too. What the new one does not
  cover stays, and your report names it.

Check it: what is this, what matters and what comes next are clear before a
label is read.

## Rough first, then look

Get a rough version working end to end early, then improve what you see. Each pass takes the weakest part first, and
stays only where it beats the old one. Two passes at
most, unless the human asks for more or a check is not met. A
fresh look leads the second, on a new screen its reading alone: `[[skills/effort/fresh-look]]`.

## Prove it in the running app

Look at every state: empty, loading, full, error, the
longest real content, a list with one item and with fifty, the smallest supported screen.
Judge screenshots against the vision and taste as a critic would, fix what falls short, and
look again. A check ticks with a screenshot path.

## Keep tests about behaviour

Test what the user can do and see, never layout numbers or pixel sizes.

## Feedback

When the human reacts to a build, change that build. Their comment belongs to
this effort, and what they did not mark stays as it was. It goes
into `rules/` only when they state a standing principle ("always", "never again", "across the app").
