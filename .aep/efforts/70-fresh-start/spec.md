---
status: implemented
title: A fresh start on 5.1
merge: human
---

# Outcome

This repository's `.aep/` reads as if it had just started on AEP 5.1.1: no
efforts from earlier releases, no old friction, the index regenerated, and the
repository's own rules, contexts and references current. The history stays in
git.

# Checks

- [x] `.aep/efforts/` holds only this effort; every earlier effort, 4.x and 5.x, is removed: 19 earlier effort directories removed with git rm; ls .aep/efforts shows 70-fresh-start only
- [x] `friction.md` from earlier releases is removed, and `specs.md` no longer points into a removed effort: friction.md removed (close recreates it when a friction line is given); specs.md section 3 points at the history (#67) instead of a removed path
- [x] The installed files match a fresh 5.1.1 install, and the rules, contexts and references carry nothing from earlier releases: a fresh install into an empty repository matches protocol.md, skills, agents, templates and scripts byte for byte (diff -rq empty, same file list); rules, contexts and references were brought to 5.1 in #68
- [x] `AGENTS.md` takes the 5.1 seed's shape with this repository's differences, and `CLAUDE.md` is the seed's pointer to it: AGENTS.md has the seed's Start here plus the src/.aep table and the build pointers, no retired 3.0 trivia; CLAUDE.md is byte-identical to a fresh install's
- [x] The kit's settings notes claim nothing #68 disproved, released as 5.1.2: the solo-owner bypass sentence removed (#68 was CLEAN and merged with code owner review on and 0 approvals); CHANGELOG 5.1.2
- [x] `node src/scripts/verify.mjs` passes and `node .aep/scripts/aep.mjs check` reports no failures or warnings: verify 881 passed, 0 failed after the 5.1.2 release; aep check 47 artifacts, 0 failures, 0 warnings

# Out of scope

- GitHub issues and labels: already on the 5.1 set.
