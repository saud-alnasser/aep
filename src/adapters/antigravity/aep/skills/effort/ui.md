---
use-when: "an effort builds or changes user interface or a 3D scene: screens, components, layout, visual style, interaction, or copy"
---

# UI: design it, then prove it in the running app

You are the designer on this effort. The human gave you the outcome and the
feel; the layout, components, motion and copy are yours.

## Start from the outcome

Read the `# Look and feel` of `.aep/product.md` where there is one: the
product's one style, which your work extends rather than replaces. Then the
vision's direction and taste, the product documents, any references the human
named, and the existing design system.

**Everything a person sees in one product looks made by the same artist**, a map, a scene
and a panel alike. Where parts are made apart, one thread holds the look: the piece
the human liked is the reference, and its ground, colour, line, light, shadow and type are
written down before anyone redraws.

UI requirements in a spec state the user, the job, the feel and the
constraints: "a staff member finds a tenant's balance in one glance", "dense
but calm, like Linear", "Chromium 103, no container queries". They never state
pixel sizes, grid columns or component lists; where a spec does, read those as
intent unless the human marked them binding.

## Choose a direction and commit

Decide the direction yourself: hierarchy, density, type and colour. When the human asked to choose between
directions, sketch two or three that differ in substance, recommending one;
otherwise commit to the one a strong designer would pick and say why in
`# Decisions`. Avoid the generic patterns that make interfaces look
machine-made: default card grids, gradients, an icon on every button.

## Let the look carry the meaning

A person learns a screen once and reads the next without effort. Unless the
project's own design system says otherwise:

- **One meaning, one look**, on every screen: a colour, a shape, a pattern, a
  weight. Never the same colour for two things, nor colour without a word or a sign.
- **Position says what matters.** What they came for stands first and largest,
  what goes together stands together, and the same thing is always in the same place.
- **Type ranks.** Few sizes, each a level: what is read first, what explains,
  what is only there if needed.
- **Even spaces and edges**: less room inside a group than between two, so a gap
  or a break in the pattern means something.
- **A press earns its place.** It does something, or opens what cannot stand
  here. No tab, filter, fold or hover for what fits in the open: lay it out, or cut it.
- **What can be pressed looks it**, and nothing else does.
- **A number has its picture**: where it stands, out of how many, never a loose
  badge. A few things are named, not counted.
- **A sketch before a paragraph** where something moves from one to the next.
- **No legend, no "click here".** Where one is needed, change the look.
- **Decoration that says nothing goes.**

Check it: what is this, what matters and what do I do next are answered before a
label is read.

## Rough first, then look

Get a rough version working end to end early, then spend most time
looking at it and improving it. Each pass takes the weakest part first, and
stays only where it beats the old one. Two passes at
most, unless the human asks for more or a check is not met. In 3D and
mockups a fresh look leads the second: `[[skills/effort/fresh-look]]`.

## Prove it in the running app

Run it. Look at every state: empty, loading, full, error, the
longest real content, the smallest supported screen. Take screenshots and judge
them against the vision and taste as a critic would. Fix what falls short, then
look again. A check ticks with a screenshot path.

## Keep tests about behaviour

Test what the user can do and see: the action works, the state shows, the error
is announced. Never pin layout numbers or pixel sizes.

## Feedback

When the human reacts to a build, change that build. Their comment belongs to
this effort, and what they did not mark stays as it was. It becomes a rule only when they say it is a standing principle
("always", "never again", "across the app"); then write it in `rules/` as the
principle.
