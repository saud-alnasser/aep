---
use-when: "changing anything that AEP ships: pages, forms, programs, hooks, agents, setup"
---

# Authoring what ships

## Every change moves its tests in the same pass

`node --test "tests/*.test.mjs"`, or the one file for the part you work on. A change that adds a checkable claim without a
test is untested by construction. What people get changes: its page in `.aep/features/` changes with it.

## Confirm a new guard would fire

A guard can match something travelling with the thing it checks rather than the
thing itself, and pass while the defect sits in the tree. Write the guard, break
the subject on purpose, and watch it fail by name.

## Shipped text cites only what resolves where it is read

It is read in whatever repository AEP works in, so it names only what exists there. This repository's
own files do not resolve elsewhere. Where a citation carried a reason, state the
reason instead.

## Write what a current model would not do unasked

Before adding a line to a page, ask what goes wrong without it, and whether a
script, a hook or a tool limit could hold it instead. General craft, emphasis
and steps the model takes anyway cost every repository tokens and change
nothing.

## The simplest repair first

This is for what guides agents, not for a project's own code. A fault gets the smallest change that ends it: a word
taken out, then a line, then a program. The time that AEP adds to a job only shrinks: measure it before and after a
change, and with each new model look at what can go.

## Budgets are real costs

`pages/aep.md` is read at every start and after every shortened chat, and has a limit that a test holds. Every project pays
for every word, so cut before you add.

## Where a new file stands

What any tool could use: `pages/`, `forms/`, `lib/`. What only Claude Code understands: `claude/`; only the programs that
its hooks call stay in `lib/`, since they share their parts with the rest. The list of pages in
`pages/aep.md` is written by `node tools/index.mjs --write`. `look/<hash>.css` is linked by pages that people already have,
so it is never changed or removed.

## `.aep/` here ships nothing

It says how this repository is worked on.

## Borrowed shapes are not copies

Nothing shipped is vendored. If text is ever copied from another project, the
file says so, the licence notice ships beside it, and a test pins the
attribution. A borrowed structure is not a copy and carries no notice.
