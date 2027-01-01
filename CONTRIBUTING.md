# Contributing to AEP

Thank you for helping. You need Node.js 24 or later and `git`. There is no package
manager and no dependency: every script is plain Node ESM.

```bash
git clone https://github.com/saud-alnasser/aep.git
cd aep
node --test "tests/*.test.mjs"
```

## Where a change goes

```
pages/  forms/       what an agent reads, for any tool
lib/  board.mjs      the programs
claude/              what only Claude Code understands: its hooks, its agents, the page for its chats
setup.mjs            puts all of it into Claude Code, and takes it out
tests/               one file for each part
.aep/features/       what AEP does, a page for each thing
.aep/                how this repository is worked on; nothing in it ships
```

A change to what AEP does updates its page in `.aep/features/` and brings its test, seen failing first. One that
people notice adds a line to `CHANGELOG.md`, under the next release. A page is added or its moment
changes: `node tools/index.mjs --write`.

## Pull requests

- Branch from `main` and open the pull request against it.
- Pull requests are squash-merged, so the title becomes the commit on `main`. It
  follows Conventional Commits: `type(scope): summary`, where `type` is one of
  `build`, `chore`, `ci`, `docs`, `feat`, `fix`, `perf`, `refactor`, `revert`,
  `style` or `test`. A breaking change adds `!` before the colon, as in
  `feat!: drop Node 20`. The title check flags one that does not.
- Link the issue the pull request closes with `Closes #<number>`.

## Working with an AI agent

Agents start from `AGENTS.md` at the repository root, which says how work is
done here.
