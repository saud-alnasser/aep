---
use-when: "this session is ending or has run long, and the next session or another runtime must pick the work up"
---

# /aep:handoff: carry the work into a fresh session

A long session keeps answering after it stops reasoning well. A handoff is the
deliberate exit: the next session starts fresh with exactly what it needs.

1. **Put durable knowledge in its home first** (`[[skills/learn]]`): a changed
   requirement into the spec, a tool fact into a reference, an area's shape into
   a context, a decision into `# Decisions`. What remains is this session's
   state, which belongs nowhere else.
2. **Commit.** Uncommitted work does not cross sessions or runtimes. If
   something must stay uncommitted, say what and why.
3. **Write** `.aep/scratch/handoff-<effort>.md` in the surface (gitignored):

   ```markdown
   # Handoff: <effort>
   ## Where it stands
   ## Done, and how it was verified
   ## In progress, and exactly where it stopped
   ## Decided, and by whom; assumed, and why
   ## Tried and rejected, and why
   ## Files that matter
   ## Resume with
   ```

   `Resume with` is one line to paste into the next session, such as
   `/aep:effort 68-billing, then read .aep/scratch/handoff-68-billing.md`.
   Record rejected approaches; without them the next session re-derives them at
   full cost.
4. **Say it**: the resume line and the file path. The next session, in any
   runtime, runs `aep open <effort>` to re-enter the same worktree.

A session with no memory of this one should be able to continue from the files
and the handoff without asking what happened.
