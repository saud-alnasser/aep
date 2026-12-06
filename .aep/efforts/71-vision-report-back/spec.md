---
status: accepted
merge: human
---

# Outcome

A vision run hands-off under T3 Code is woken each time an effort thread
finishes, so it launches what that effort unblocked without the human stepping
in. Every launch is short enough for Claude Code's `/goal`, links back to the
vision thread, and tells the effort to report back there as its last action.
Released as 5.1.3.

# Context

Seen 2026-12-06 in worldline, `/aep:vision #90` on 5.1.2, T3 Code 0.1.14: the
launch skipped `delegatedFrom` (no `environmentId`), `t3_thread_wait` timed out
three times with no `next`, the effort's report stayed in its own thread, and a
4669-character `/goal` prompt was refused at once (limit 4000).

# Checks

- [ ] `vision/t3code.md` always passes `delegatedFrom`, and names where each id comes from (`t3_environment_read`, `T3CODE_THREAD_ID`); no "when known"
- [ ] Its launch prompt makes the effort's last action, whatever the outcome, a queued `t3_thread_send` to the vision thread with both ids filled in
- [ ] Its Collect says what to do on a timeout without `next` (end the turn, never wait again) and names the fallback for a thread that dies before reporting
- [ ] Every launch prompt that starts with `/goal` (T3 and Claude Code pages) fits in Claude Code's 4000-character limit with room for filled-in paths, and the pages say why; a suite assertion holds it
- [ ] Every other place with the same assumption is fixed: `vision/claude-code.md`, `vision.md`, `vision/orchestrating.md`, `effort.md`, `specs.md`, generated adapters, this repository's `.aep/`
- [ ] Released as 5.1.3: changelog, versions, manifest, reinstall, adapters, index
- [ ] `node src/scripts/verify.mjs` passes and `node .aep/scripts/aep.mjs check` reports no failures

# Out of scope

- Upgrading worldline to 5.1.3.
- Changing T3 Code itself.

# Decisions

# Needs you
