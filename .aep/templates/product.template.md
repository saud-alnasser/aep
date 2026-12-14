---
use-when: "writing the product's own vision, the optional page above the milestone visions"
---

# Template: product

Copy to `.aep/product.md`. It is optional: one page that says what the app or
game is for its whole life, above the visions, each of which is one milestone
of it. Visions link it, and agents read it when it exists; nothing needs it.
Install and the upgrade to 5.4 draft it for the human, who confirms it before
it is written.
Where the project already keeps its design in a document of its own, this page
is a paragraph and a link to it.

```markdown
---
use-when: "starting a vision or an effort, to judge it against what the product is for its whole life"
---

# Product
What the app or game is, for its whole life, and who it is for, in a
paragraph. Or: the design lives in [specs/specs.md](../specs/specs.md).

# North star
The one outcome every milestone moves toward, and how you would see it.

# Core rules
The few truths every change keeps, one line each, with why.

# Look and feel
The one style of the whole product: palette, type, spacing, motion, art
direction, tone of voice. Or: the design system is
[docs/design-system.md](../docs/design-system.md).
```

Agents read `# Look and feel` before any visual or UI work, and review holds
new UI to it. It guides and does not restrict: no layouts, no steps, no plan. The plan is in
the visions; the words of the problem are in `contexts/`.
