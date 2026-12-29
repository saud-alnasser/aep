---
status: implemented
title: A README people like to look at
prototype: readme-look
effort: medium
time: "1h (the look is picked, the words and pictures are finished here)"
merge: auto             # the human's usual answer for this project, written by aep open
bypass: allowed          # the human's usual answer for this project, written by aep open
product: effort           # the human's usual answer for this project, written by aep open
allow: []
---

# Outcome
A stranger who opens the repository sees within seconds what AEP is, whom it is for and how to start, in the look the human picked: the three letters.

# Context
The human on the old one: "Readme needs to be beautiful. It's not beautiful." On the three tries: "It should not just say Claude Code." and "In terms of style, 1 is better." It goes out within 6.0.1: the thread that builds 6.0.1 takes this branch into its pull request, so this effort opens none.

# Constraints
- Every claim is true of version 6 as 6.0.1 ships it; no number that today's README does not have.
- What today's README tells stays findable, shorter where it can be.
- The pictures work in GitHub's light and dark mode and have their words as text for a screen reader.

# Checks
- [x] Rendered by GitHub's own Markdown service, light, dark and at a phone's width, it reads and nothing is cut: (rendered through `gh api markdown` with GitHub's style, at 838 and 342 pixels, folds shut and open: all pictures load and nothing is wider than the page)
- [x] Each fact of the old README is in the new one, or named here as left out with why: (laid side by side; only "Claude works its own way" is left out, which told a stranger nothing)
- [x] Each claim is laid beside the programs and pages of version 6, and every link and command in it exists: (all 6 links and 4 pictures exist; the 7 flags stand in `v6/setup.mjs`; the line on failed checks is the one of branch `107-failed-check` and is true only together with it)
- [x] The tests of `v6/` pass, and the parts of `verify.mjs` that read the README: (87 of 87; sections `readme` 58 of 58 and `woven` 79 of 79)
- [x] human: the finished page pleases, its words too: (merged with pull request 107 on their word)

# Out of scope
The other pages (`VERSION-5.md`, `INSTALL.md`), a logo elsewhere, a site.

# Decisions
- The headline speaks of AI agents, and Claude Code is named under Start, where version 6 runs today.

- Taken from the prototype: the drawing of the letters and of the job, since both were finished; its page and notes were cleaned.
- The pictures are PNGs beside their source, `.github/readme/pictures.html`: a drawing with live text would fall back to another font on GitHub.
- It opens no pull request and merges nothing by itself, whatever the lines above allow: 6.0.1 takes the branch in once the human likes the finished page.
- The table of places became a small tree, and long lists were sorted, since the human likes no long tables.

# Needs you
- A look at the finished page, its words too.
