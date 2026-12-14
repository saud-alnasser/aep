---
use-when: "writing the product's own vision, the optional page above the milestone visions"
---

# Template: product

Copy to `.aep/product.md`. It is optional: the project's design document
minified to its stable core, the things least likely to change, in about a
page. Detail that changes often stays in the design document or the specs, and
this page links to it. It sits above the visions, each one milestone of the
product; visions link it, and agents read it when it exists; nothing needs it.
Install and the upgrade to 5.4 draft it for the human, who confirms it before
it is written.

```markdown
---
use-when: "starting a vision or an effort, to judge it against what the product is for its whole life"
---

# Product
What the app or game is for, and who it is for, in a paragraph. The detail is
in [specs/specs.md](../specs/specs.md).

# Pillars
The three to five design pillars every milestone builds on, one line each.

# Core rules
The few truths every change keeps, one line each, with why.

# Non-goals
What the product will not be or do, one line each.

# Look and feel
The principles of its one style: palette, type, spacing, motion, art
direction, tone of voice. The detail is in the design system,
[docs/design-system.md](../docs/design-system.md).

Changes to this page are rare and the human's call: an agent proposes one in
its report and never edits the page itself.
```

Keep it to the stable core: when a line would change with the next milestone,
it belongs in the design document or a spec, linked from here. Agents read
`# Look and feel` before any visual or UI work, and review holds new UI to it.
It guides and does not restrict: no layouts, no steps, no plan. The plan is in
the visions; the words of the problem are in `contexts/`.
