---
paths:
  - src/**
  - v6/**
use-when: "changing anything under src/ or v6/, the files AEP ships"
---

# Authoring what ships

## Every change to `src/` moves the suite in the same pass

`node src/scripts/verify.mjs` is the only thing that catches a broken build
here. A change that adds a checkable claim without an assertion is untested by
construction. The full run takes about eleven minutes on Windows, so run it in the background,
and one section (`--section <name>`) while you work.

## Confirm a new guard would fire

A guard can match something travelling with the thing it checks rather than the
thing itself, and pass while the defect sits in the tree. Write the guard, break
the subject on purpose, and watch it fail by name.

## Shipped text cites only what resolves where it is read

A file under `src/` is read in whatever repository AEP is installed in, so it
names only what exists there. `specs.md`, a section number, or this repository's
own files do not resolve elsewhere. Where a citation carried a reason, state the
reason instead.

## Write what a current model would not do unasked

Before adding a line to a skill, ask what goes wrong without it, and whether a
script, a hook or a tool limit could hold it instead. General craft, emphasis
and steps the model takes anyway cost every repository tokens and change
nothing.

## The simplest repair first

This is for what guides agents, not for a project's own code. A fault gets the smallest change that ends it: a word
taken out, then a line, then a program. The time that AEP adds to a job only shrinks: measure it before and after a
change, and with each new model look at what can go.

## Budgets are real costs

`protocol.md`, every skill and every agent has a word budget (`specs.md`
section 15), enforced by `aep check` and the suite. Every repository pays for
every word on every run, so cut before raising a budget.

## Generated files

| Run | When |
| --- | --- |
| `node src/scripts/manifest.mjs` | a file enters or leaves the payload; a stale manifest fails open |
| `node src/scripts/plugins.mjs` | anything under `src/` changes: each plugin carries a copy; `src/adapters/` is never hand-edited. It also writes `look/<hash>.css`, which pages people already have link to, so a released one is never deleted |
| `node src/scripts/release.mjs <version>` | cutting a release: version in `protocol.md`, the plugins, and `src/stamps.json` |

## `.aep/` here is output

Change AEP in `src/`, then reinstall with
`node src/scripts/install.mjs --into . --update`. Editing AEP's files under
`.aep/` changes nothing that ships.

## Borrowed shapes are not copies

Nothing shipped is vendored. If text is ever copied from another project, the
file says so, the licence notice ships beside it, and the suite pins the
attribution. A borrowed structure is not a copy and carries no notice.
