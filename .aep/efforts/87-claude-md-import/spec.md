---
status: accepted
effort: medium
merge: human
bypass: never
allow: []
---

# Outcome

AEP 5.6.1: in a repository on AEP, Claude Code loads `AGENTS.md` itself at
session start, through a `CLAUDE.md` that is the one line `@AGENTS.md`. Before,
AEP wrote a sentence asking the agent to read it, and only with the adapter.

# Context

The human gave a brief written by another agent, and their own idea above it,
which wins where the two differ: 5.6.1 writes the project's `CLAUDE.md` when it
is not there, when the human granted changing it, or when it holds only a
pointer, such as the old template's. The brief only suggested the last one.

Claude Code's documentation, read 2026-12-20,
https://code.claude.com/docs/en/memory: an imported file is expanded and loaded
with the `CLAUDE.md` that names it, which loads at launch; a relative path
resolves from the file holding the import; and Claude Code reads `AGENTS.md` by
itself only where there is no `CLAUDE.md`. So a `CLAUDE.md` without the import
hides `AGENTS.md`.

# Constraints

- The file AEP writes is `@AGENTS.md` and a newline, nothing else.
- A `CLAUDE.md` with anything of its own is never changed without a grant, and
  with one only gains the import; every other byte stays.
- The `@` form is Claude Code's. No other runtime's entry file gets it.
- Word budgets are not raised.

# Checks

- [ ] No `CLAUDE.md`: an install and an upgrade write `@AGENTS.md\n`; with adapters named and `claude` not among them, they write none
- [ ] Only a pointer (5.6.0's text, "Read `AGENTS.md`.", either in CRLF, or an empty file): replaced by the one line, and the run says so
- [ ] Its own text and no import: an upgrade changes no byte and prints one line naming the grant; `--claude-md` appends the import after a blank line, and so does `--adapters claude` where `AGENTS.md` is not mentioned
- [ ] Already importing `AGENTS.md`: byte for byte the same through `--update`, and nothing printed about it; an import inside code does not count
- [ ] `.claude/CLAUDE.md` standing in for it is treated the same, with the path from there; a symlink is never written through
- [ ] A second run of each changes nothing; `--dry-run` writes nothing
- [ ] The template, skills, specs, README, changelog and this repository's own `CLAUDE.md` say and do the same
- [ ] The release steps ran in order, `node src/scripts/verify.mjs` passes whole, and `node .aep/scripts/aep.mjs check` reports no failures

# Out of scope

Any other behaviour: gate, trimming, hooks, review rules, the content of
`AGENTS.md`. Other repositories and `~/.aep/`. Merging, and updating the
installed plugin.

# Decisions

# Needs you
