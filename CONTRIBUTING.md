# Contributing to AEP

Thank you for helping. This page covers what you need to check a change and open
a pull request.

## Prerequisites

- Node.js 24 or later
- `git`

There is no package manager and no dependency. Every script is plain Node ESM.

## Getting started

```bash
git clone https://github.com/saud-alnasser/aep.git
cd aep
```

## Where a change goes

`src/` is what ships. `.aep/` is this repository's own installation, produced
from `src/`. Change `src/`, then reinstall: an edit made only under `.aep/` is
overwritten by the next install.

```mermaid
flowchart LR
  A["Change <b>src/</b><br/>and specs.md"] --> B["manifest.mjs"] --> C["install.mjs<br/>into this repository"]
  C --> D["plugins.mjs"] --> E["index.mjs"] --> F["verify.mjs<br/>and aep check"]
```

[The page on version 5](VERSION-5.md#this-repository) draws every folder here.

`specs.md` is the specification. A change that alters behaviour updates it in
the same pull request.

## Checking a change

Regenerate what is derived from `src/`, then run what CI runs (the last two
lines) before you push:

```bash
node src/scripts/manifest.mjs
node src/scripts/install.mjs --into . --update
node src/scripts/plugins.mjs
node .aep/scripts/index.mjs
node src/scripts/verify.mjs
node .aep/scripts/aep.mjs check
```

The suite prints one line per section and exits non-zero on any failure. It
takes about ten minutes on Windows. While you work, run the part you changed:
`node src/scripts/verify.mjs --section readme`.

[`src/scripts/`](src/scripts) by what each one is for:

```
src/scripts/
├── aep.mjs                    every aep command; the files below do the work
├── contract.mjs               what AEP's files are, hold and allow, read by all
├── catchup.mjs                the report, as a page and as Markdown
├── board.mjs  board-render.mjs   the progress board
├── style.mjs                  the colours, bars, times and names all of them use
├── settings.mjs               the three settings files, and the move to them
├── upgrade.mjs                what an older release left
├── gate.mjs  disk.mjs         the repository's own check; worktrees and disk
├── check.mjs  validate.mjs  index.mjs   what aep check runs
├── usage.mjs  reconcile.mjs   tokens spent; tracker labels
├── install.mjs  payload.mjs   what an install writes
├── plugins.mjs  adapters.mjs   the plugins, and the pointers they are made of
├── manifest.mjs  release.mjs  the list of what ships, and versions
├── guard.mjs                  the hook that asks before a merge or a release
└── verify.mjs                 the suite
```

A change that people using AEP will notice adds a line to `CHANGELOG.md`, under
the next release.

## Pull requests

- Branch from `main` and open the pull request against it.
- Pull requests are squash-merged, so the title becomes the commit on `main`. It
  follows Conventional Commits: `type(scope): summary`, where `type` is one of
  `build`, `chore`, `ci`, `docs`, `feat`, `fix`, `perf`, `refactor`, `revert`,
  `style` or `test`. A breaking change adds `!` before the colon, as in
  `feat!: drop Node 20`.
- The title check flags a title that does not follow this; fix it before
  merging.
- Link the issue the pull request closes with `Closes #<number>`.

## Working with an AI agent

Agents start from `AGENTS.md` at the repository root, which says how work is
done here.
