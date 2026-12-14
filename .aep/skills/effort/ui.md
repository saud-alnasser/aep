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
gradients, icon on every button, centred everything), not a vague "avoid AI
look".

Use real data, or data shaped like it. A layout that works on invented short
names often breaks on a real government ID or a long title.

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
this effort. It becomes a rule only when they say it is a standing principle
("always", "never again", "across the app"); then write it in `rules/` as the
principle, not as the pixel fix.
