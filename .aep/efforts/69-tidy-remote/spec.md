---
status: implemented
merge: human
---

# Outcome

Tidying a merged effort works where the local default branch tracks nothing,
or the remote is not named `origin`: `aep close` compares against the remote's
copy of the default branch, so the merge is seen and the branch deleted.
Released as 5.1.1.

# Checks

- [x] With no upstream on the local default branch, close fetches the remote's copy (`origin`, else the only remote) and tidies a squash-merged effort: fetchedBase falls back to origin, else the only remote; verify merged 12/12, a remote named hub with no upstream: the squash-merged branch is deleted and main fast-forwarded to hub/main
- [x] Release 5.1.1 is stamped: `protocol.md`, `stamps.json`, the plugin manifest, and a CHANGELOG entry: protocol.md 5.1.1, plugin.json 5.1.1, stamps.json, CHANGELOG 5.1.1
- [x] `node src/scripts/verify.mjs` passes and `node .aep/scripts/aep.mjs check` reports no failures: verify 881 passed, 0 failed; aep check 265 artifacts, 0 failures

# Out of scope

- Several remotes with none named `origin`: the local branch stays the answer.
