---
status: accepted
title: Nothing lost on an upgrade
effort: medium
merge: human
bypass: never
allow: []
time: "1h (eight small fixes with tests, one review, the suite twice at nine minutes), then 1h 30m (the upgrade now moves and fits old files instead of listing them, and two reviews found seven ways to lose or repeat something)"
reviewed: 167d1ebb757e9ebc5a89a6f393f0d99f31fae014
rounds: 2
---

# Outcome
An upgrade, a failed gate and a working time keep what was put into them, and AEP
gives no advice that would lose work. The eight problems the upgrade of six
repositories to 5.8.2 found are gone, as AEP 5.8.3.

# Context
Found on 2026-12-22 by the thread that brought six projects to 5.8.2, and put to the
human as eight numbered problems. Their answer: "do all fixes v5.8.3; for 1 should fit
old things into the new design l leftovers that are not i.e aep 4 specific moved/
tailored to fit in the new structure", and "yes to the steps you proposed and after all
that tell the 2 threads to upgrade just like before". The steps were: build it, merge
it once its checks pass, update the plugins.

# Constraints
- An upgrade writes nothing of the repository's own by itself: the agent moves and
  rewrites what an older release left, and the human sees where it went.

# Checks
- [ ] 1. An upgrade from 4.x removes AEP's own marker from `position/` and nothing else; every other file is named by the installer, `aep check` and `aep upgrade`, with the places in the new structure it can go, and stays until it is moved there.
- [ ] 2. A folder that holds live worktrees at any depth is never called a leftover; one beside them that is none still is, and no line says to remove what may hold work.
- [ ] 3. The log of a failed gate is still there after the next run, passed or failed, and goes with the effort.
- [ ] 4. `aep time` with the same time and a new reason keeps the reason; given twice it changes nothing.
- [ ] 5. `aep land` and `aep close` under `timeout` do not take their own command line for a program left running, seen for real in Git Bash.
- [ ] 6. A path a page writes from a subfolder is not called gone while a file by it is there; one that is gone still is.
- [ ] 7. `aep fold` prints the section of a merged effort whose branch is deleted.
- [ ] 8. The fresh start puts a 4.x effort's tickets, plan and logs in `notes/` beside a short spec.
- [ ] The whole suite passes, and `specs.md` and `CHANGELOG.md` say what changed.
- [ ] 1a. (added) The upgrade brings each file AEP never wrote out of `position/` and the other retired folders into `contexts/`, `rules/` or `references/`, whole; the main checkout's originals go only once their copies were committed and merged; run twice it changes nothing.
- [ ] 1b. (added) `aep upgrade` names each page of the repository's under `.aep/` that has an older release's shape, and the manage pages have it written again with every requirement, reason and fact kept.

# Decisions
- 2026-12-22, the human, on check 1: "position should not be locked by v5.8.3 it should retrofit it's continue into new structure". So the installer moves what it found there, and the agent then fits it. This replaces the end of check 1 ("stays until it is moved there") and the constraint above.
- 2026-12-22, the human: "also if files belong to aep even if not written by it ie rules there files content retrofit for tge new v format and content becomes aligend with new v without lossing original intent of it". So pages under `.aep/` are brought to the release in the upgrade's pull request without asking first; files outside `.aep/` still change only on their word, and a rule the release contradicts is asked about.
- What only the main checkout has is copied, not moved: git has no copy, and an upgrade that is dropped must lose nothing.

# Out of scope
The improvements proposed on 2026-12-22 that the human has not answered.
