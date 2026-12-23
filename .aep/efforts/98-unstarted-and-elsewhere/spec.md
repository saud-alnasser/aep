---
status: implemented
title: Two fixes for 5.10.1
effort: medium
review: 2 rounds, 7 Important, 1 Pre-existing and 8 Nit; all fixed but one Nit, declined
time: "1h (two small changes in code that has tests, one review round, the release build), then 1h 45m (two review rounds found seven real faults in how the note is written, each fixed and tested)"
merge: auto              # the human's answer on 2026-12-23, written by a hook
bypass: allowed          # the human's answer on 2026-12-23, written by a hook
product: effort          # the human's answer on 2026-12-23, written by a hook
allow: []                # the human's answer on 2026-12-23, written by a hook
reviewed: edd6e1f8e372b378bc121633fa36780dbb823f9a
rounds: 2
took: 52m
---

# Outcome
A merge past checks that GitHub never started for want of credit says so in its spec, also in a
repository that requires no check. The human's usual answer for a project's new efforts can be
asked from a session that sits in another project, and is written where it belongs.

# Context
Both were met on 2026-12-23, bringing six projects to 5.10.0 from one session. In a repository
with no required check, `aep land` saw none and merged past six that billing had stopped, in
silence. `aep grants --new-efforts` left out `--elsewhere`, and the hook refused the question.
The human asked for both in 5.10.1.

# Constraints
- What lets an effort merge does not change: no new stop, no new permission.
- Where a required check passed, land pushes nothing more: a push would run it again.
- The hook still records only the exact question, picked by a person.

# Checks
- [x] With no required check, `aep land` writes the checks GitHub never started under `# Decisions` once, however often it runs, and merges without `--admin`; one that ran and failed is not named as never started: sections `no-credit-unrequired` 6 of 6, `no-credit-note` 4 of 4 and `no-credit-cut` 7 of 7, and `no-credit` and `land` still pass (20, 76)
- [x] `aep grants --new-efforts --elsewhere` names its project, and the hook writes the answer in that project's `settings.local.md` and nowhere else; no agent can answer it: section `standing` passed 23 of 23, `grants` 58 of 58
- [x] Each new test fails with its fix taken out: the old scripts and hook fail 3 of 6 and 3 of 13; the old guard alone fails "no agent answers it"; without the look for an earlier note, "writes it no second time" fails
- [x] `specs.md`, the grants page and the changelog say it; the whole suite and `aep check` pass: the whole suite passed in CI (`integration`) on 7f77401; `aep check`: 102 artifacts, 0 failures, 0 warnings

# Out of scope
How a required check is judged. The project instructions, which effort 97 changes.

# Decisions
- The note goes into the spec only where its push is free: the base's rules can be read, are all of a kind that requires no check, and no review counts there. A push would run a required check again, or take an approval back. Elsewhere land names the checks in its report alone.
- A note a stopped run left uncommitted is taken back by the next only where the file is the commit and that one line of land's own, to the letter, with nothing staged. Anything else may be somebody's words, and land stops on it as before.
- With no `gate:`, unfinished words in the spec are never committed with a note: the note stays out, and a bypass stops.
- The fixes for the second round were tested, not reviewed again: a build has two rounds.
- Declined from the review: asking GitHub about every red check costs up to two calls each, but stopping at the first would leave some unnamed.
- One that ran and failed, where nothing requires it, still stops no merge, as before.
- Asked for another project, the question says "in the project <folder>" in place of "in this project", so nobody reads it as this one.
- The guard knew the question by its words, so it learned the new ones too: otherwise an agent could have answered it.
- No issue for either: the tracker page wants one only where the human named it, and they left it to AEP's rules.
