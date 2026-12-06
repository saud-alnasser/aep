---
status: accepted
merge: human
---

# Outcome

Tidying a merged effort works where the local default branch tracks nothing,
or the remote is not named `origin`: `aep close` compares against the remote's
copy of the default branch, so the merge is seen and the branch deleted.
Released as 5.1.1.

# Checks

- [ ] With no upstream on the local default branch, close fetches the remote's copy (`origin`, else the only remote) and tidies a squash-merged effort
- [ ] Release 5.1.1 is stamped: `protocol.md`, `stamps.json`, the plugin manifest, and a CHANGELOG entry
- [ ] `node src/scripts/verify.mjs` passes and `node .aep/scripts/aep.mjs check` reports no failures

# Out of scope

- Several remotes with none named `origin`: the local branch stays the answer.
