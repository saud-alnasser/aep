---
when: orienting in this repository for the first time in a session, or looking for something of version 5
checked: 2027-01-02
---
# This repository

It builds AEP and is one of its users, and almost every mistake made here comes from mixing up the two: what stands under
`.aep/` only says how this repository is worked on. None of it ships.

- There is no package manifest and no dependency. Every program is `.mjs`, so that no project's `package.json` changes how it is read.
- Version 5 left on 2027-01-01. Its last state is commit `267d7f73`, 5.14.0: its source in `src/`, its specification in
  `specs.md`, its page in `VERSION-5.md`. `git show 267d7f73:<path>` reads one file.
- `.claude-plugin/marketplace.json` points there, so that an installed plugin of version 5 works on. Without it Claude Code
  still loads what is installed, but can't install it anew.
- What was done with version 5 stands in `.aep/jobs/done/`, 70 to 108, each shortened on 2027-01-02 and with the command that shows its whole record.
