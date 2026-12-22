---
use-when: "an effort builds or changes user interface: screens, components, layout, visual style, interaction, or copy"
---

# UI: design it, then prove it in the running app

You are the designer on this effort. The human gave you the outcome and the
feel; the layout, components, hierarchy, motion and copy are yours. Make
something with a point of view that you would show a demanding designer, not a
safe template.

## Start from the outcome

Read the `# Look and feel` of `.aep/product.md` where there is one: the
product's one style, which your work extends rather than replaces. Then the
vision's direction and taste, the product documents, any references the human
named, and the existing design system or components. Know who uses
this screen, what they came to do, and what they must never miss.

UI requirements in a spec state the user, the job, the feel and the
constraints: "a staff member finds a tenant's balance in one glance", "dense
but calm, like Linear", "Chromium 103, no container queries". They never state
pixel sizes, grid columns or component lists. If a spec you inherit does,
treat those as an illustration of intent unless the human marked them binding.

## Choose a direction and commit

Decide the direction yourself: the hierarchy, the density, the type and colour
system, the signature moment. When the human asked to choose between
directions, sketch two or three that differ in substance and recommend one;
otherwise commit to the one a strong designer would pick and say why in
`# Decisions`. Name what you are deliberately avoiding: the generic patterns
that make interfaces look machine-made (default card grids, gratuitous
gradients, icon on every button, centred everything).

Use real data, or data shaped like it: a layout that suits invented short
names often breaks on a long title.

## Let the look carry the meaning

A person should learn a screen once and read the next one without effort. Unless
the project's own design system says otherwise:

- **One meaning, one look**, on every screen: a colour, a shape, a pattern, a
  weight. Never the same colour for two things, nor colour without a word or a sign.
- **Position says what matters.** What they came for stands first and largest,
  what goes together stands together, and the same thing is always in the same place.
- **Type ranks.** Few sizes, each a level: what is read first, what explains,
  what is only there if needed.
- **Even spaces and edges**: less room inside a group than between two, so a gap
  or a break in the pattern means something.
- **What can be pressed looks it**, and the next step stands out.
- **No legend, no "click here".** Where one is needed, change the look.
- **Decoration that says nothing goes.**

Check it with someone's eyes, or yours after a pause: what is this, what
matters, what do I do next, answered before a label is read.

## Rough first, then look

Get a rough version working end to end early, and spend most of the time
looking at it and improving it. Each pass takes the weakest part first, and
its new version stays only where it beats the old one beside it. Two passes at
most, unless the human asks for more or a check is not met.

## Prove it in the running app

Run the app. Look at every state you touched: empty, loading, full, error, the
longest real content, the smallest supported screen. Take screenshots and judge
them against the vision and taste as a critic would. Fix what you would fix if
it were your product, then look again. A check like "the balance is visible
above the fold at 1280x720" ticks with a screenshot path.

## Keep tests about behaviour

Test what the user can do and see: the action works, the state shows, the error
is announced. Never pin layout numbers, pixel sizes, or grid columns in tests;
they freeze today's look and turn every redesign into test churn.

## Feedback

When the human reacts to a build, change that build. Their comment belongs to
this effort, and what they did not mark stays as it was. It becomes a rule only when they say it is a standing principle
("always", "never again", "across the app"); then write it in `rules/` as the
principle, not as the pixel fix.
