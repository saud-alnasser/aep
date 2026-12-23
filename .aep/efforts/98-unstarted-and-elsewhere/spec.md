---
status: accepted
title: Two fixes for 5.10.1
effort: medium
time: "1h (two small changes in code that has tests, one review round, the release build)"
merge: human
bypass: never
product: human
allow: []
reviewed: 853efb9a641029fc7eeef311b793f81a14551ce9
rounds: 1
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
- [x] With no required check, `aep land` writes the checks GitHub never started under `# Decisions` once, however often it runs, and merges without `--admin`; one that ran and failed is not named as never started: sections `no-credit-unrequired` 6 of 6 and `no-credit-note` 8 of 8, and `no-credit` and `land` still pass (20, 76)
- [x] `aep grants --new-efforts --elsewhere` names its project, and the hook writes the answer in that project's `settings.local.md` and nowhere else; no agent can answer it: section `standing` passed 23 of 23, `grants` 58 of 58
- [x] Each new test fails with its fix taken out: the old scripts and hook fail 3 of 6 and 3 of 13; the old guard alone fails "no agent answers it"; without the look for an earlier note, "writes it no second time" fails
- [ ] `specs.md`, the grants page and the changelog say it; the whole suite and `aep check` pass

# Out of scope
How a required check is judged. The project instructions, which effort 97 changes.

# Decisions
- The note goes into the spec only where its push is free: the base's rules can be read and require no check, and no review counts there. A push would run a required check again, or take an approval back. Elsewhere land names the checks in its report alone.
- A note a stopped run left uncommitted is taken back by the next, where the spec holds nothing else new; the note of a bypass had the same fault and is covered too.
- Declined from the review: asking GitHub about every red check costs up to two calls each, but stopping at the first would leave some unnamed.
- One that ran and failed, where nothing requires it, still stops no merge, as before.
- Asked for another project, the question says "in the project <folder>" in place of "in this project", so nobody reads it as this one.
- The guard knew the question by its words, so it learned the new ones too: otherwise an agent could have answered it.
- No issue for either: the tracker page wants one only where the human named it, and they left it to AEP's rules.
