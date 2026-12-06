---
status: accepted
merge: human
---

# Outcome

This repository's `.aep/` reads as if it had just started on AEP 5.1.1: no
efforts from earlier releases, no old friction, the index regenerated, and the
repository's own rules, contexts and references current. The history stays in
git.

# Checks

- [ ] `.aep/efforts/` holds only this effort; every earlier effort, 4.x and 5.x, is removed
- [ ] `friction.md` from earlier releases is removed, and `specs.md` no longer points into a removed effort
- [ ] The installed files match a fresh 5.1.1 install, and the rules, contexts and references carry nothing from earlier releases
- [ ] `node src/scripts/verify.mjs` passes and `node .aep/scripts/aep.mjs check` reports no failures or warnings

# Out of scope

- GitHub issues and labels: already on the 5.1 set.
