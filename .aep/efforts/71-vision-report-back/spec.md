---
status: implemented
title: Efforts report back to their vision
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

- [x] `vision/t3code.md` always passes `delegatedFrom`, and names where each id comes from (`t3_environment_read`, `T3CODE_THREAD_ID`); no "when known": verify launch section asserts delegatedFrom with both ids in the launch block; deleting the line fails it by name; `t3_environment_read` with no arguments returned environmentId 663abdae-... on T3 0.1.14
- [x] Its launch prompt makes the effort's last action, whatever the outcome, a queued `t3_thread_send` to the vision thread with both ids filled in: verify asserts t3_thread_send, "queue", <threadId>, <environmentId> in the prompt; setting "steer" fails it by name
- [x] Its Collect says what to do on a timeout without `next` (end the turn, never wait again) and names the fallback for a thread that dies before reporting: t3code.md Collect; verify asserts "do not wait again" and `/aep:vision <slug>`; removing them fails by name
- [x] Every launch prompt that starts with `/goal` (T3 and Claude Code pages) fits in Claude Code's 4000-character limit with room for filled-in paths, and the pages say why; a suite assertion holds it: T3 prompt 751 characters, Claude Code 526, guard at 2000; padding the prompt to 2252 fails it by name; limit and "whole message is the condition and directive" confirmed in code.claude.com/docs/en/goal.md
- [x] Every other place with the same assumption is fixed: `vision/claude-code.md`, `vision.md`, `vision/orchestrating.md`, `effort.md`, `specs.md`, generated adapters, this repository's `.aep/`: claude-code.md (short prompt, exit is the report-back, resume as a background command), vision.md steps 4 and 5, effort.md (no self-set /goal; report-back as last action), specs.md 11.1; orchestrating.md and effort/start.md read and need no change; adapters are routers with no copied text (regenerated); .aep/ reinstalled
- [x] Released as 5.1.3: changelog, versions, manifest, reinstall, adapters, index: release.mjs 5.1.3 stamped 4 artifacts; CHANGELOG 5.1.3; protocol.md, plugin.json and specs.md at 5.1.3; verify version and stamps sections pass
- [x] `node src/scripts/verify.mjs` passes and `node .aep/scripts/aep.mjs check` reports no failures: verify 893 passed, 0 failed; aep check 48 artifacts, 0 failures, 0 warnings

# Out of scope

- Upgrading worldline to 5.1.3.
- Changing T3 Code itself.

# Decisions

- The effort's report-back is the wake signal, not `delegatedFrom` or `t3_thread_wait`: a queued send is documented to start a new turn; whether `delegatedFrom` wakes a parent is undocumented, so the page passes it but does not depend on it.
- One `t3_thread_wait` per new thread, then end the turn whatever it returns: it catches a thread that failed to start (as the refused `/goal` did) without polling.
- Launch prompts stay short instead of dropping `/goal`: the docs say the whole message is both condition and directive, so the brief moves to the draft spec and vision file and the condition includes the report-back, which keeps the effort working until it reports.
- Without a thread id the vision launches unlinked and drops the report-back, rather than refusing to launch: the human can still collect with `/aep:vision <slug>`, and an unmeetable `/goal` would never end.
- `effort.md` no longer tells an effort to set its own `/goal`: the docs offer no way for the model to set one.
- The 2000-character guard leaves room under 4000 for filled-in paths and ids.
- One review round: the fixes it led to were wording and one fallback case, checked by the suite, so a second round would not pay.
- `merge: human`: the protocol gives merge to the human, and the project's rule outranks the global shipping note; no merge was granted for this effort.

# Needs you

- Merge the pull request, then run `claude plugin marketplace update aep-marketplace` and `claude plugin update aep@aep-marketplace`, and restart the runtime.
- Unverified on a live T3 vision run: whether `delegatedFrom` alone wakes the parent and returns `next`. The fix does not depend on it; the next hands-off vision run under T3 will show the report-back working.
