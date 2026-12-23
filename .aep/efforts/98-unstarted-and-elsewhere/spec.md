---
status: accepted
title: Two fixes for 5.10.1
effort: medium
time: "1h (two small changes in code that has tests, one review round, the release build)"
merge: human
bypass: never
product: human
allow: []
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
- [ ] With no required check, `aep land` writes the checks GitHub never started under `# Decisions` once, however often it runs, and merges without `--admin`; one that ran and failed is not named as never started
- [ ] `aep grants --new-efforts --elsewhere` names its project, and the hook writes the answer in that project's `settings.local.md` and nowhere else; no agent can answer it
- [ ] Each new test fails with its fix taken out
- [ ] `specs.md`, the grants page and the changelog say it; the whole suite and `aep check` pass

# Out of scope
How a required check is judged. The project instructions, which effort 97 changes.
