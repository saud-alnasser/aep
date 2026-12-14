---
use-when: "running /aep:vision under T3 Code, to launch each effort as its own thread and collect the results"
---

# Vision under T3 Code

**One thread is one effort**: one row, one worktree, one pull request; an effort's helpers
are its sub-agents, never threads. T3's tools reach the agent as
`mcp__t3-code__<name>`; if one named here is missing, check what the session
offers and correct this page.

## Launch one effort

First read this thread's ids: `environmentId` from `t3_environment_read` (no
arguments), `threadId` from `T3CODE_THREAD_ID`. Never invent one: without
both, drop `delegatedFrom` and the report-back, and tell the human each
finished effort needs `/aep:vision <slug>` here.

After `aep open <slug> --vision <vision>` printed `surface` and `branch`:

```
t3_thread_launch
  title:             "<effort>: <one-line outcome>"
  workspaceStrategy: { type: "existing_worktree", worktreePath: <surface>, branch: <branch> }
  modelSelection:    { instanceId, model, options: { effort: <level> } }
  message:           <the launch prompt below>
  delegatedFrom:     { environmentId, threadId, title: "Vision <vision>" }
```

Pass `branch`, or T3's pull request features stay off for that thread.
`<level>` is the spec's `effort:`; one above the cap waits on the human
instead (`[[skills/effort/levels]]`). Launch every ready effort in the same
turn.

### The launch prompt

Fill in every `<...>`:

```
/goal Effort <effort> is closed by `aep land` or `aep close`, every check in
its spec.md ticked with evidence or closed with --stop naming what only the
human can settle, and its report is sent to the vision thread.

Run /aep:effort on <effort> in this worktree. Read the vision first:
<main checkout>/.aep/visions/<vision>.md. You own the design and the build.
Never ask the human: decide, record it under # Decisions.

You own this effort's pull request: create, watch and merge it from this
thread. The vision thread is your commander: when you need something only the
human gives (a permission refused, a grant missing), send it "Effort <effort>
needs:" and what, carry on with what you can, and end the turn when nothing is
left; its answer wakes you. Send with t3_thread_send (load it first if it
is deferred), threadId "<threadId>", environmentId "<environmentId>", mode
"queue". Report the same way, "Effort <effort> finished:" with the outcome, the
pull request, and # Needs you, once `aep land` has closed the effort, and again
once it merged; your last action, whatever the outcome, is this report.
```

`/goal` takes at most 4,000 characters, so the brief lives in the draft spec
and the vision file. For other providers, drop the word `/goal`.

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
paragraph again; where its worktree is gone, `aep open <effort>` from the main
checkout first. Name a thread to the human by its `link`.

Arm the heartbeat (`[[skills/vision/running]]`) with `schedule_task`:
`schedule: { type: "interval", everyMs: <heartbeat in ms> }`,
`bindToCurrentThread: true`, prompt `/aep:vision <slug>: heartbeat`. Pause it
with `enabled: false` when no effort runs.

## Continuing an effort elsewhere

An effort is its branch and spec: commit first, and `aep open <effort>`
re-enters it anywhere; in T3, launch it as above.

## Things that bite

- `t3_thread_launch` makes a top-level thread: for efforts only.
- T3 shows diffs for a thread's worktree path, so the effort thread's diff view
  is the effort's diff.
- Under Claude Code's sandbox, writes outside the thread's worktree are
  refused; that matters only for the vision thread, which writes the vision
  file and drafts in the main checkout.
