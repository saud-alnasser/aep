---
status: accepted
effort: medium
merge: human
bypass: never
allow: []
reviewed: 60798df8d21b09c7701946a0ad128f9823f79416
rounds: 2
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

- [x] No `CLAUDE.md`: an install and an upgrade write `@AGENTS.md\n`; with adapters named and `claude` not among them, they write none: suite section entrypoint passes (105 assertions), run end to end through `install.mjs`
- [x] Only a pointer (5.6.0's text, "Read `AGENTS.md`.", either in CRLF, or an empty file): replaced by the one line, and the run says so: section entrypoint: 9 pointer texts replaced, 5.6.0's also through the installer; a copy of Worldline's `main` ("Read `AGENTS.md`.") upgraded to the one line
- [x] Its own text and no import: an upgrade changes no byte and prints one line naming the grant; `--claude-md` appends the import after a blank line, and so does `--adapters claude` where `AGENTS.md` is not mentioned: section entrypoint: 17 texts kept without a grant and added to once with one, Latin-1 bytes included; loosening the pattern or the grant fails 24 and 18 assertions
- [x] Already importing `AGENTS.md`: byte for byte the same through `--update`, and nothing printed about it; an import inside code does not count: section entrypoint; a copy of Worldline's `149-aep-5-6-0` kept the same SHA-256 through `--update`; a fresh Claude Code 2.1.353 session here was given `AGENTS.md`'s text
- [x] `.claude/CLAUDE.md` standing in for it is treated the same, with the path from there; a symlink is never written through: section entrypoint: a link git checked out as text, to `AGENTS.md`, to another file, and from `AGENTS.md` back; a `.claude` folder linked from outside the repository; a real file link where the system lets the suite make one
- [x] A second run of each changes nothing; `--dry-run` writes nothing: section entrypoint: second runs and dry runs compared by content
- [x] The template, skills, specs, README, changelog and this repository's own `CLAUDE.md` say and do the same: sections entrypoint, version, stamps, budgets and links pass; a search for the old wording finds it only in the tests and history
- [x] The release steps ran in order, `node src/scripts/verify.mjs` passes whole, and `node .aep/scripts/aep.mjs check` reports no failures: 2512 passed, 0 failed, 871.7s at cee4952, on Windows; later commits touch only the changelog and this spec; `aep check`: 70 artifacts, 0 failures

# Out of scope

Any other behaviour: gate, trimming, hooks, review rules, the content of
`AGENTS.md`. Other repositories and `~/.aep/`. Merging, and updating the
installed plugin.

# Decisions

- A pointer-only `CLAUDE.md` is replaced, not only reported: the human's word over the brief's. "Only a pointer" is a narrow pattern, since what matches is lost; any other word, a heading's included, makes it the repository's.
- The file is written with or without `--adapters claude`, since a repository on the plugin never asks for the adapter. Adapters named without `claude` mean no `CLAUDE.md`.
- The grant is a flag, `--claude-md`, so the agent asks the human first and the installer never guesses. `--adapters claude` keeps its 5.6.0 reach: it adds the import only where `AGENTS.md` is not mentioned.
- What a text calls for is a pure function beside the runtime targets, so the suite tests 30 texts without 30 installs.
- `.claude/CLAUDE.md` counts as the same file: writing a second one beside it would load both.
- What an upgrade cannot edit safely (a link, a UTF-16 file, a fence or comment left open, a file it may not write) it leaves, and says so in one line unless it is a link. Code by indentation is not told apart from a list's text: such a file is taken to import already, and nothing in it changes.

# Needs you

- A limit of the import itself, measured with Claude Code 2.1.353: a `claude -p` session started in a subfolder does not load `AGENTS.md`, since an import outside the working folder needs approval; an interactive one asks once, per the documentation. With no `CLAUDE.md` at all, current versions read `AGENTS.md` by themselves. I kept the one line you asked for; say so if you would rather have no file.
- Merge the pull request, then update the installed plugin as `AGENTS.md` says.
