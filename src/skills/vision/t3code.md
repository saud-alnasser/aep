---
use-when: "running /aep:vision under T3 Code, to launch each effort as its own thread and collect the results"
---

# Vision under T3 Code

**One thread is one effort**: one row, one worktree, one pull request; an effort's helpers
are its sub-agents, never threads. T3's tools reach the agent as
`mcp__t3-code__<name>`; if one named here is missing, check what the session
offers and correct this page.

## Launch one effort

First read this thread's `environmentId` from `t3_environment_read` (no arguments);
its thread id AEP reads from `T3CODE_THREAD_ID`. Never invent one: without both,
drop `delegatedFrom` and the report-back, and tell the human each finished
effort needs `/aep:vision <slug>` here. Say once that this thread runs the vision:
`aep take <slug> --environment <environmentId>`.

After `aep open <slug> --vision <vision>`:

```
node .aep/scripts/aep.mjs launch <effort> --environment <environmentId>
```

It prints `t3_thread_launch`, the whole call but one thing: put your own `instanceId`
beside `model` in `modelSelection`. The title is the effort's name, the workspace its
existing worktree with its `branch` (without it, T3's pull request features stay off
for that thread), the model and level its spec's, and the message the one every thread of a
vision is given (`[[templates/launch.template]]`), with the way back to this
thread. Change nothing else; without a roster it names no model, so give your own. Launch every ready effort in the same turn. Where it says an effort was given
before, look for its name in `t3_thread_list` first.

Where its model is another provider's and the message still starts with `/goal`, drop that word.

## Who owns a pull request

T3 links a pull request to the thread that creates, watches or merges it, and
settles that thread when it merges. So the effort's thread does all three, and
the vision never does any of them for an effort, even to help one along.

## Collect

Right after launching, `t3_thread_wait` once on every new thread, in parallel.
One idle at once may have failed to start: read it, and relaunch only on an
error. Do what any `next` says, then end your turn and do not wait again;
calling again without `next` is polling. Tell the human each effort wakes this
thread.

A message from an effort, a heartbeat, or a resume starts your next turn. Begin every turn by reconciling, not from the message:
`aep status`, the efforts' pull requests (`gh pr list`), and each effort
thread's status (`t3_thread_list`). Wakes get lost; the state does not. Ask a
thread that failed or stopped mid-run to carry on. Read each new report
(`t3_thread_read`) and the effort's `spec.md` on its branch; answer a "needs:"
from the grants or by asking the human (`[[skills/vision/orchestrating]]`).
Answer a thread with `t3_thread_send`, ending with the report-back
paragraph again, and starting with the line `aep launch <effort> --goal` prints, if any: its goal
ended as it went to wait. Where its worktree is gone, `aep open <effort>` from the main
checkout first. Name a thread to the human by its `link`.

Arm the heartbeat (`[[skills/catchup]]`) as `[[skills/catchup/timers]]` says.

## Continuing an effort elsewhere

Commit, then `aep open <effort>` re-enters it anywhere.

## Things that bite

- `t3_thread_launch` makes a top-level thread: for efforts only.
- T3 shows diffs for a thread's worktree path, so the effort thread's diff view
  is the effort's diff.
- Under Claude Code's sandbox, writes outside the thread's worktree are
  refused; that matters only for the vision thread, which writes the vision
  file and drafts in the main checkout.
