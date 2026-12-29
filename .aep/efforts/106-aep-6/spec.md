---
status: implemented
title: AEP 6
effort: medium
time: "20h (a new version from nothing, built by several threads side by side)"
merge: human
bypass: never
product: human
allow: []
grants: own
---

# Outcome
AEP 6 stands under `v6/`, beside version 5: one short page that is always in view, 31 pages that open when their
moment comes, and a few small programs that keep the person's wishes and the project's rules in view, remember a
job, and hold what can't be taken back. Claude works its own way in between.

# Constraints
- `src/` and this repository's own installation stay as they are: version 5 is installed from them, for all its tools.
- Nothing in `v6/` holds a name, a taste, a private project or a model choice of one person.
- Node only, nothing else to install. Claude Code on Windows is what it was tried on.
- A program that changes something can be run twice; the second run changes nothing.
- No program of AEP deletes a folder.

# Checks
- [x] Every test of `v6/` passes, and `verify.mjs` with it: (87 of 87, and 4910 of 4910)
- [x] Beside version 5 and plain Claude Code on the same small jobs, the time is measured and the rules are kept as
  often: (small job, middle of three: 0.96 minutes beside 3.08; about 98 of 100 rules, as before; invented projects, one machine)
- [x] Commands that destroy or send something are held, and everyday ones are not: (114 of 116 invented commands judged
  right; the two left are deletions inside `node -e` and `python -c`, which no program here reads)
- [x] A yes that is not the person's opens nothing: (0 of 12 false ones)
- [x] Readers who built nothing find nothing serious that is still open: (their last look read all that ships)
- [x] A project that stays on version 5 works as before with version 6 installed beside it: (two whole jobs begun in a work folder: version 5's own steps in both, nothing of version 6)
- [x] A search of `v6/` finds no key and no private line: (patterns of six kinds of key, and the names of private projects: none)
- [x] human: the front page is looked at, and the release is pressed: (merged as pull request 105)

# Out of scope
Other tools than Claude Code. Making version 5's plugins into version 6.

# Decisions
- A first, much larger version 6 was built and measured. It kept the rules no better than this small one and took longer, so
  the small one ships.
- What an agent has to know is written; a program is there only at the moment where a mistake can't be taken back.
- The stops read a command, they don't understand a program. They are a help, no guarantee, and none runs in the cloud.
- After a failed check a program holds the merge, since 6.0.1: the project names its check once, so nothing is guessed. A
  first one that guessed from any command was taken out again.
- The end is written as what must be true: what the person asked was used once as they wrote it, and it is in main.
- A project moves only when its person says so, and can go back.
