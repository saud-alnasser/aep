---
use-when: "an effort builds or changes user interface or a 3D scene: screens, components, layout, visual style, interaction, or copy"
---

# UI: design it, then prove it in the running app

## Start from the outcome

Read the `# Look and feel` of `.aep/product.md` first: the
product's one style, to extend. Then the vision's taste, the product documents,
their references, and the design system.

**Everything a person sees in one product looks made by the same artist**. Where parts are made
apart, one thread holds the look: the piece
the human liked is the reference, and its ground, colour, line, light, shadow and type are
written down before anyone redraws.

A spec states the user, the job and the feel; pixel sizes in one are intent, unless marked binding.

## Choose a direction and commit

Say why in `# Decisions`. Asked for a choice, or before a large redesign, sketch two or
three that differ in structure and recommend one. Avoid what looks machine-made: default card grids, boxes in
boxes, coloured left edges, gradients, glows, sparkles, "01", icons on every button.

## Let the look carry the meaning

Unless the project's own design system says otherwise:

- **One meaning, one look**, on every screen: a colour, a shape, a weight.
- **Position says what matters.** What they came for stands first and largest,
  always in the same place.
- **Everything has its group.** Each text and figure is in a group or a list, none
  floats loose, and a control stands beside what it changes. Spaces and edges are even, with
  less room inside a group than between two.
- **Type ranks.** Few sizes, each a level.
- **Before words, a sign, a colour, a bar or a place.** A colour comes with a sign or a
  word, and a screen reader gets the word. An
  explanation too long for the open comes by press or focus, never by hover alone.
- **A number stands alone**, with its unit, a short label and its picture. "Seats 3 / 10" over a bar, never "You have used 3 of your 10 seats".
- **A sketch before a paragraph** where something moves from one to the next.
- **A press earns its place.** No tab, filter, fold or hover for what fits in the open: lay it out, or cut it. What can be pressed
  looks it, and nothing else does.
- **One main button a view**, and each names its act: "Create invoice". A dialog never
  opens another.
- **A thing appears when it can be used.** One busy for a moment keeps its place, and nothing
  jumps on loading, hover or selection.
- **Empty says what to do**, where they can fill it, and never shows while loading. A part that does not apply is left out.
- **A long list** shows its first, the rest on a press. On the web, the address keeps tab and filter.
- **Every word and ornament says something**, or goes. No legend, no "click here":
  change the look instead. An article or an error stays sentences.
- **One word for one thing**, the users' own. A fact stands once on a page, a badge only on an exception. A
  field has one label, and a hint only where people get it wrong.
- **A change reaches every sibling screen**, from the parts that exist.
- **A redesign takes the old design out**, its menus and styles too. What the new one does not
  cover stays, and your report names it.

Then take out once more, before you show it.

## Rough first, then look

Get a rough version working end to end early. Each pass takes the weakest part first, and
stays only where it beats the old one. Two passes at
most, unless the human asks for more. On 3D and mockups a fresh look leads the
second, on another new or redesigned screen its reading alone, on a small change neither: `[[skills/effort/fresh-look]]`.

## Prove it in the running app

Look at every state: empty, loading, full, error, the longest real content, a list with one item and with fifty, the smallest supported screen.
Judge screenshots against the vision and taste, and fix what falls short.

Test what the user can do and see, never layout numbers.

## Feedback

Their comment belongs to this effort, and what they did not mark stays as it was. It goes into `rules/`
only where they state a standing principle.
