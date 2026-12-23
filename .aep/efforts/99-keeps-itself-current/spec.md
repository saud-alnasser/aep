---
status: implemented
title: AEP keeps itself current
effort: medium
time: "3h (three small changes in code that has tests, pages, two review rounds and one sweep of the suite)"
merge: auto             # the human's usual answer for this project, written by aep open
bypass: allowed          # the human's usual answer for this project, written by aep open
product: effort           # the human's usual answer for this project, written by aep open
reviewed: 7ca368cf852c93d9651f04bb1df24d8f24b4d4d3
rounds: 2
review: 2 rounds, 5 Important, 1 Pre-existing and 7 Nit; all fixed
took: 51m
---

# Outcome
A project that runs AEP says when AEP itself is at fault, and the project that builds AEP judges
it, fixes it, releases it and tells the others, which upgrade themselves. The human hears of it
only where something is theirs. A Claude project's saved instructions renew themselves as its cards do.

# Context
The human, 2026-12-23, in the Claude project: "i'm tired of updating [AEP] again and again"; "they only
mention real bugs real things that stop the intentional workflow"; "it will make AEP too much
features"; "good small changes and feedback and fixes that don't contradict the initial choices I
made"; "one optimization sweep after all things are implemented"; "you don't update any other
project. You just tell them"; "find a mechanical way to really know [...] if they need an upgrade".
Then: "you don't release too much updates at a time"; "the frequency is based on its criticality,
priority"; "a release every 3 days if it's not critical".

Also met that day: `aep land` refused six times over `sleep.exe 5` programs of another project's
thread. A command of this effort's had begun with `sleep 5`, so for ten minutes each new one
looked like its own, and each answer held for one program only.

# Constraints
- Nothing shipped names this human's projects, or sends anything anywhere by itself.
- The human's own words in saved instructions are never replaced, and never count as a change.
- No new permission: an upgrade merges only under the answer that project has.
- What an effort did leave running is still listed.
- The sweep changes nothing AEP does, and drops no assertion.

# Checks
- [x] A thread's report names a fault of AEP's own in one line of a set form, apart from friction, with nothing private; the guide card says where the conversation passes it: section `projects` passed 63 of 63; the form is in `skills/effort/in-a-project.md`, the guide card and `specs.md`
- [x] Told of a new release, a project knows from its cards and the upgrade page what to do: at a pause between efforts, without waiting for the human where nothing is theirs, and its open efforts take it in: read in the guide card ("A new release of AEP") and `skills/manage/upgrade.md`; section `upgrade` and `projects` pass
- [x] Saved instructions carry a stamp; where AEP's text changed a thread hands over the new text once, and not for the human's own words, a second project's folder, or a thread that began before: section `projects` passed 63 of 63, with each of those cases, two folders' parts and a third offer never made
- [x] A program of another session is not listed by its words alone; one this effort left still is, with its shell alive or gone: section `footprint` passed 127 of 127; the reviewer saw the same on programs really running here
- [x] This repository's own page says how a fault is judged, when a release is due, and every step to the message that tells the others: read `.aep/rules/releases.md`; `aep check` passes
- [x] The whole suite takes less time than before, measured on this computer, with every assertion kept: 836 s with 4,645 assertions before, 652 s with 4,663 after, both with other work beside it, so part of the gain may be a quieter computer; `aep status` went from 22 starts of git and 2.1 s to 16 and 1.3 s (middle of 7), with the same output
- [x] Each new test fails with its fix taken out; `specs.md` and the changelog say it; the whole suite and `aep check` pass: with the fixes out, sections `footprint`, `projects` and `speed` fail on the new tests; the whole suite passed 4,663 of 4,663 on 7ca368c, and what came after it is one line and its test in `footprint`, run whole again; `aep check`: 107 artifacts, 0 failures, 0 warnings

# Out of scope
Answering a permission question in the project's chat. Any new kind of grant.

# Decisions

- The human settled when they are asked: only for an idea worth having that goes against AEP's intent or general way, or adds an entirely new process. Judging, timing and releases are the agents'.
- AEP itself never sends a fault anywhere. Where it goes is a line in the human's own settings, since AEP is public and other people's faults are no business of this repository's by default.
- Instructions that were never saved are offered a second time, a week later at the soonest, and never a third: a lost message costs one more ask, and one left out on purpose is let be.
- A program is told apart by the session above it, which only Claude Code names. Under other apps the words alone decide, as before.
- The best practices page of Claude Code had not changed since the last release, so nothing of it came in.
- The fixes for the second round, both Nits, were tested and not reviewed again: a build has two rounds.

# Needs you
