---
status: implemented
title: AEP 5.7 release
effort: high
build: 3
merge: human
bypass: never
allow: []
reviewed: 823db5aca5e80f79704d623915c939ef2199a0e6
rounds: 2
review: build 3, 2 rounds, 13 Important and 8 Nit, all fixed
---

# Outcome

AEP 5.7.0, the changes the human joined in one pull request:

1. In a repository on AEP, Claude Code loads `AGENTS.md` itself at session
   start, through a `CLAUDE.md` that is the one line `@AGENTS.md`. Before, AEP
   wrote a sentence asking the agent to read it, and only with the adapter.
2. Settings and preferences have one shape and one file name in three places,
   read in this order, the later winning: `~/.aep/settings.md` (the human,
   every project; was `profile.md`), `.aep/settings.md` (the team, this
   project, committed) and `.aep/settings.local.md` (the human, this project,
   gitignored). Values sit in the frontmatter, dated one-line preferences below.
3. The human can ask where things are at any time, `/aep:catchup`, and gets the
   same short report each time. A heartbeat is that report on a timer, which may
   also act: relay merges, launch what is ready, wake a thread that stopped.
4. Work carries on by itself after a usage limit resets, in T3 Code, Claude Code
   and Codex, by each tool's own means, with the heartbeat behind them.
5. Everything AEP itself shows a person (reports, the board, `aep` output, its
   pull request and issue text) uses one style: the same colours with a word,
   bars, time and headings. A project's own documents are not touched.
6. A thread's name says which effort or vision it is and what it is about, in one
   form, `#87 · AEP 5.7 release`, so a list of threads reads at a glance.
7. `/aep:manage` brings along everything an older release left, not only AEP's
   own files: contexts, rules, references, open pull requests and issues, and
   the human's own files, what earlier upgrades missed included. It shows one
   list, asks once, and updates what the human approves.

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

The human also asked that this release, and every later one, follow Claude Code's
best practices, https://code.claude.com/docs/en/best-practices, as the page
stands at the time; their dated post of 2026-12-16 is second to it. This is a
rule of this repository, not of AEP.

The second part came from the human on 2026-12-20: `~/.aep/profile.md` held
lines about one project, since a project had no home for a person's own
preferences. They chose this structure over a folder per project under `~/.aep/`
and over a separate preferences file, asked that everything that can be
overridden look the same in each place, and that a project always has its
`.aep/.gitignore`.

Parts 3 to 5 came from the human on 2026-12-20: "a heartbeat is a catchup within
an automation", "flexible solution with great defaults", "don't have diff styles".
A T3 Code thread is one effort or one vision's coordinator, so each carries
itself on; the human turned on T3's "Resume after usage limits". Claude Code's
documentation, read that day: an open session waits for its reset by itself
(https://code.claude.com/docs/en/interactive-mode, "Wait for a usage limit to
reset"), and `claude -p` waits with `CLAUDE_CODE_RETRY_WATCHDOG=1`
(https://code.claude.com/docs/en/errors, "Tune retry behavior").

Part 6 came from the human the same day: thread names should be "simple and
represent" what is worked on "on a general way", and "contain vision or effort
number and be [systematic]".

Part 7 came from the human the same day: "make sure aep:manage it updates
everything and things to the user asks if approved it updates like current
prs/issues and so on contexts/ and so on things that was not updated before".

# Constraints

- The file AEP writes is `@AGENTS.md` and a newline, nothing else.
- A `CLAUDE.md` with anything of its own is never changed without a grant, and
  with one only gains the import; every other byte stays.
- The `@` form is Claude Code's. No other runtime's entry file gets it.
- Word budgets are not raised.
- Nothing a repository or a person already has stops working: `profile.md`, and
  settings in `rules/version-control.md` and `rules/agents.md`, are read until 6.0.
- An upgrade moves no file of the repository's or the human's by itself: a
  command shows the moves, and makes them when asked.
- The local file is the person's, never a way around the team: it cannot set
  `tracker`, `base`, `setup`, `gate`, `stack`, `outside` or `long-paths`, raise
  the cap, or grant anything. It is never committed, indexed or sent anywhere.
- The gate, `base` and `outside` are still judged by the base branch's copy.
- A catch-up the human asks for reads and reports: it wakes, starts and changes nothing.
- A heartbeat never wakes a thread the human stopped, never one its own vision or
  effort did not launch, and never moves one to another provider.
- No percentage is shown that nobody measured. A colour never stands without its word.
- The report's page loads nothing from the network.
- The agent gives the words, never HTML or CSS: one script draws both forms.

# Checks

- [x] No `CLAUDE.md`: an install and an upgrade write `@AGENTS.md\n`; with adapters named and `claude` not among them, they write none: suite section entrypoint passes (123 assertions), run end to end through `install.mjs`
- [x] Only a pointer (5.6.0's text, "Read `AGENTS.md`.", either in CRLF, or an empty file): replaced by the one line, and the run says so: section entrypoint: 9 pointer texts replaced, 5.6.0's also through the installer; a copy of Worldline's `main` ("Read `AGENTS.md`.") upgraded to the one line
- [x] Its own text and no import: an upgrade changes no byte and prints one line naming the grant; `--claude-md` appends the import after a blank line, and so does `--adapters claude` where `AGENTS.md` is not mentioned: section entrypoint: 17 texts kept without a grant and added to once with one, Latin-1 bytes included
- [x] Already importing `AGENTS.md`: byte for byte the same through `--update`, and nothing printed about it; an import inside code does not count: section entrypoint; a copy of Worldline's `149-aep-5-6-0` kept the same SHA-256 through `--update`; a fresh Claude Code 2.1.353 session here was given `AGENTS.md`'s text
- [x] `.claude/CLAUDE.md` standing in for it is treated the same, with the path from there; a symlink is never written through: section entrypoint: a link git checked out as text, to `AGENTS.md`, to another file, and from `AGENTS.md` back; a `.claude` folder linked from outside the repository; a real file link where the system lets the suite make one
- [x] A second run of each changes nothing; `--dry-run` writes nothing: section entrypoint: second runs and dry runs compared by content
- [x] The template, skills, specs, README, changelog and this repository's own `CLAUDE.md` say and do the same: sections entrypoint, version, stamps, budgets and links pass; a search for the old wording finds it only in the tests and history
- [x] The three files are read in order, the later winning, values and preference lines alike; the local one is the main checkout's, also from a worktree: section settings (83 assertions), read from a worktree too
- [x] What a local file may not set is ignored and named by `aep status`, and `aep check` warns of it: section settings: each key tried in a local file, and a misspelt one
- [x] With only the old files, every setting reads as in 5.6: gate, guard base and outside, tracker, cap, default tier, roster, disk limits: section settings: a 5.6 repository's files read to the same values; section gate (37) and guard (362) on both shapes
- [x] `aep settings` shows each value in force and where it comes from; `aep settings --move` moves a project's old settings with their comments, `--home` moves `profile.md`, each a dry run until `--apply`, and a second run changes nothing: section settings: dry run, write, comments kept, second run unchanged
- [x] `.aep/.gitignore` is written by every install and upgrade and ignores `*.local.md`; `aep check` fails where it is missing or does not, or where a local file is committed: sections settings, install and payload
- [x] A fresh install seeds `.aep/settings.md`; an upgrade seeds nothing over old settings and says how to move them: sections install (32) and settings
- [x] The session hook shows all three files' preferences, and says which file a new one goes in: section hooks (36); this session's own start showed them
- [x] This repository's own rule, not shipped, has an effort here read Claude Code's best practices page as it stands before its spec settles, and says how to tell that the page changed: `.aep/rules/claude-code.md`, with the page's hash as read on 2026-12-20; it is not under `src/`
- [x] `aep catchup` shows each effort's state, stage, checks and measures, what changed since the last report, the vision's bar, what waits on the human and what stopped, as a page and as Markdown from the same data; tested for a running, waiting, stopped, failed and landed effort, an at-most measure, no measures, and nothing changed: section catchup (81): each state, an at-most measure, none, and nothing changed
- [x] The page reads well in light, in dark and at 390 px: looked at: rendered headless on 2026-12-20 at 820 px light, and at 390 px dark; looked at
- [x] `heartbeat:` works short (`1h`) and long (`{ every: 1h, wake: off, report: always }`) in a vision, a spec and each settings file, the nearest winning key by key; `aep check` rejects anything else, and `aep settings` shows it: sections catchup and settings
- [x] A beat where nothing changed is one line; a beat says which threads to wake and which not, by the rules above, and what to do with the timer; a second run in the same minutes reports the same; a session that starts after a missed beat is told: section catchup: the timer and waking cases, a wait on a limit or on checks beside a note for the human included; a repeated beat; the hook after a missed one
- [x] `aep catchup <name> --timer` gives the timer's title, interval and message from one template, for a vision and for an effort, naming nothing that changes as the work goes; what the project, the person or the vision adds is named by each beat, and is never in the message: section catchup: the message for a vision and an effort, and the additions named by a beat
- [x] A fresh agent given only `/aep:vision <slug>: heartbeat` produces the report untold: three fresh agents: the first two reworded the report, so the skill and the message now say to copy it; the third, given only the timer's message, printed it as it stands, did the project's extra step and named what was ready
- [x] The runtime pages say how each tool carries on after a limit, each fact from its documentation or its own help, with the date: `skills/catchup/timers.md`, with its sources and 2026-12-20
- [x] One style: defined once in code, used by the board, `aep status`, `aep catchup`, the reports and the templates; a test fails on another colour, bar or heading mark: section style (25)
- [x] An effort's or vision's name is made by code from its number and its `title:`, or its slug; `aep open`, `aep status`, the session hook and the reports give the same one, the runtime pages say how to set it on a thread, and `aep check` rejects a title that is too long or repeats the number: section effort (328) and frontmatter (63); this thread and the board carry the same name
- [x] `aep upgrade` lists what still has an older release's shape in the repository, on the forge and on the machine, with no regard to which upgrade left it; it changes nothing, a second run says the same, a settled item is gone, and a body AEP did not write is never listed; `/aep:manage` shows it once and updates only what is approved: section leftovers (59); run on this repository it listed two items and changed nothing
- [x] a project's `AGENTS.md` and `CLAUDE.md` and each global instructions file that is out of date is listed with a diff, old to new; `aep upgrade --apply` writes exactly that text for the files named, keeps every other line and the line endings, refuses a bare `--apply`, and has nothing left to write the second time: section leftovers: the diff, the write, the refusals, links, and eleven texts of a person's own that are never offered to go
- [x] A problem in the human's own settings never puts their home path on the shared board: section board (50)
- [x] The protocol, skills, templates, specs, README, changelog and this repository's own settings say and do the same: sections version, budgets, links, woven, readme and stamps
- [x] The release steps ran in order, the whole suite passes on the final code, and `aep check` reports no failures: 2877 passed, 0 failed on b64b317; `aep check` 76 artifacts, 0 failures, 0 warnings

# Out of scope

Any other behaviour: gate, trimming, hooks, review rules, the content of
`AGENTS.md`. Other repositories and `~/.aep/`. Merging, and updating the
installed plugin. Moving the human's own `~/.aep/profile.md` and the Worldline
lines in it: both wait until every project in use runs 5.7.

# Decisions

- `build: 2`: the human extended this effort on 2026-12-20, after build 1's first review, with the settings files ("same pr, same effort, extended").
- `build: 3`: the human extended this effort again on 2026-12-20 with the catch-up, the heartbeat, resets and the one style ("i want to include in 5.7", "activated resume … begin your refined plan until the effort is done").
- A thread's name is made by `aep`, not worded by each agent: one `title:` in the spec or vision, with the number in front, so the thread, the reports and the board cannot drift apart. It changes only when the title does, never with a step or a state.
- `aep upgrade` looks at what is there and never at which release the repository came from, so what an earlier upgrade left is found the same way. It only lists: each kind is updated by its own command or by hand, so one yes never sets off a write the human did not see.
- An entrypoint or a global instructions file holds the human's own words, so the list prints the change itself, and `--apply` takes the names of the files accepted. Nothing is cut from a global file: the first two review rounds each found texts where a pattern took a person's own rule for AEP's words, and AEP never gave out wording to compare with, so such lines are only named. A pointer to `~/.aep/` in a global file is no longer called a repeat: in a runtime with no AEP hook it is what leads an agent there.
- A heartbeat timer's message is general, filled from a template ("created automations needs to be general for the vision or effort … a template with alterations for the project specifics"). The alterations stand in files a beat reads, not in the message, so changing one needs no new timer and a forgotten timer is never wrong about the work.
- What only a reader can judge (a context whose code moved on, a kit file edited since) is listed apart and unnumbered, so the numbered list can reach nothing.
- A pointer-only `CLAUDE.md` is replaced, not only reported: the human's word over the brief's. "Only a pointer" is a narrow pattern, since what matches is lost; any other word, a heading's included, makes it the repository's.
- The file is written with or without `--adapters claude`, since a repository on the plugin never asks for the adapter. Adapters named without `claude` mean no `CLAUDE.md`.
- The grant is a flag, `--claude-md`, so the agent asks the human first and the installer never guesses. `--adapters claude` keeps its 5.6.0 reach: it adds the import only where `AGENTS.md` is not mentioned.
- What a text calls for is a pure function beside the runtime targets, so the suite tests 30 texts without 30 installs.
- `.claude/CLAUDE.md` counts as the same file: writing a second one beside it would load both.
- What an upgrade cannot edit safely (a link, a UTF-16 file, a fence or comment left open, a file it may not write) it leaves, and says so in one line unless it is a link. Code by indentation is not told apart from a list's text: such a file is taken to import already, and nothing in it changes.

- One file name, `settings.md`, in three places, rather than a preferences file beside the settings: a person's project file then has a shared twin, and everything that can be overridden looks the same everywhere.
- Claude Code's `CLAUDE.local.md`, its own place for a person's project preferences, is not used: only Claude Code reads it, and `.aep/settings.local.md` is read the same in every runtime.
- `words.md` and `cache/` in `~/.aep/` stay as they are, made only when something uses them. The commands `aep remember` and `aep recall`, proposed along the way, were dropped: editing one short file needs no command.
- Where both `settings.md` and `profile.md` exist in `~/.aep/`, only the first is read, and `aep status` says so: reading both would leave two homes for one setting.

# Needs you

- A limit of the import itself, measured with Claude Code 2.1.353: a `claude -p` session started in a subfolder does not load `AGENTS.md`, since an import outside the working folder needs approval; an interactive one asks once, per the documentation. With no `CLAUDE.md` at all, current versions read `AGENTS.md` by themselves. I kept the one line you asked for; say so if you would rather have no file.
- Say "merge". On that word I merge, update the plugin marketplace and the plugin, and remove this worktree, as you asked.
- Later, once every repository you work in runs 5.7, Worldline's open worktrees included: `aep settings --move --home --apply` renames `~/.aep/profile.md`, and its two Worldline lines move to Worldline's `.aep/settings.local.md`.
