---
use-when: "a change is wanted that fits one pull request: a feature, a fix, a refactor, a UI change, or one effort from a vision's map"
---

# /aep:effort: one change, owned end to end

You own this effort from request to finished branch. The steps are the usual
order; the checks decide when it is done.

## 1. Understand

First settle where the effort starts, per `[[skills/effort/start]]`: a
vision's launch, an issue (`/aep:effort #<n>`), or a description, which may
match an open issue or turn out to be a vision.

Read `index.md`, `product.md` if there is one, the rules, contexts and
references that apply, and the code to change. If it comes from a vision, read its file: the launch
gives its absolute path, otherwise it is `.aep/visions/<slug>.md` in the main
checkout (`repo` in `aep status`), or the parent issue's body where the file is
not there. Its vision, taste and non-negotiables bind you. Read the human's
settings files if not already shown.

Questions belong up front, and only about the human's column (vision, users,
scope, taste, non-negotiables, what done means). Ask them together, once, each
with your recommended answer, and only where the answer would change what you
build. Ask too whether this effort may merge itself once the required checks
pass (`merge: auto` in the spec), unless its vision answered that. If the human
said not to ask, write your assumptions in the spec, keep `merge: human`, and
go.

## 2. Spec and open

Sharpen the task first (`[[skills/effort/sharpen]]`), then write
`.aep/scratch/<slug>/spec.md` from `[[templates/spec.template]]`, with
`effort:`, and `role:` or `model:` as the table says, from `[[skills/effort/levels]]`:

- **Outcome**: what is true when this lands, and for whom.
- **Constraints**: hard limits only.
- **Checks**: each one runnable or observable by someone else. They are how
  you and the reviewer know it works: be sharp.
- **Out of scope**.

Size it to the change: a fix is five lines, a feature a page. Decide an
open approach in `notes/` or `# Decisions`.

Then open it:

```
node .aep/scripts/aep.mjs open <slug> [--vision <vision>] [--on <effort>] [--number <n>]
```

Work only in the `surface` it prints, and give your thread the `name` it
prints, now and whenever it changes (`[[skills/effort/runtimes]]`). Where `tracker:` is on, follow
`[[skills/effort/tracker]]`.
A completion condition (Claude Code's `/goal`) is set by the message that
started you, never by you; where one is set, it holds you to your checks.

## 3. Build

You decide the architecture, structure, naming, design and UI, inside the
vision's direction and the repository's rules. Where a check can be a test,
write that test first (`[[skills/effort/verify]]`). Match the code around you
or improve it. Subtract before you add: first remove the dead code,
redundant checks and stale references the change touches. Fix root causes. Keep
the diff on this effort: note an unrelated problem under `# Needs you`,
unless the human's settings say to fix it now.

Load a page when it applies:

| When | Page |
| --- | --- |
| the work has UI | `[[skills/effort/ui]]` |
| a choice will not settle on paper, or the design is novel | `[[skills/effort/sharpen]]` |
| a fix did not hold | `[[skills/effort/verify]]` |
| part of the work could run in parallel, or repeats | `[[skills/effort/helpers]]` |
| the work turns harder or easier than its level or tier | `[[skills/effort/levels]]` |
| a level, a model, a thread's name or a visual, in your runtime | `[[skills/effort/runtimes]]` |
| you start a program, or write elsewhere | `[[skills/effort/footprint]]` |
| a test or tool calls an outside service | `[[skills/effort/services]]` |
| the human asks where it stands, or a `heartbeat:` is set | `[[skills/catchup]]` |

Commit as you go, in the repository's convention; keep what you learned
about a tool with `[[skills/learn]]`. When the step changes, tell the board:
`aep note <effort> "<what you do now>"`.

## 4. Verify

Verify per `[[skills/effort/verify]]`: against the running app, each costly
step once. `aep gate <effort>` runs the repository's own `gate:`, which `close`
and `land` refuse without. Tick each check with its evidence in one line:
`- [x] <check>: <command> passed (41 tests)` or a screenshot path. A check you
cannot meet stays unticked with what blocked it under `# Needs you`. Keep the
spec's `stage:` current where ticks cannot show it (`review 2`), and a
measured effort's numbers in `measures:`.

## 5. Review

With the whole scope built and every check you can run ticked, run
`[[skills/review]]`, its round started with `aep review <effort>`. That page says
which changes need no round, or two. Validate each finding yourself; fix the
real ones, decline the others with a reason.

## 6. Close

Write `# Decisions`: each significant choice, one line of why.
Then land it per `[[skills/effort/landing]]`: up to date, closed, ready for
review, and merged only under the human's grant:

```
node .aep/scripts/aep.mjs land <effort>
```

It closes the effort first, refusing an unticked check, a failing gate or
something you left with no answer. With
something genuinely blocked, close with
`aep close <effort> --stop "<what is open>"` instead; add
`--friction "<what got in the way>"` to either.

## Report

End with: what changed and why it matters, the evidence, your
decisions, what needs the human, the branch or pull request, and at most one
`New word:` line (`[[skills/write]]`).
Where the message that started you names a thread or session to report to,
sending the report there is your last action, whatever the outcome. Under a
grant, report once `land` has closed the effort, and again once it merged.

## Resuming

Run `aep open <effort>` again, from any runtime, and carry on at the first
unticked check.

## When the work grows

If the effort turns out to be several pull requests, finish the coherent
part, propose the rest as new efforts, or hand it to
`[[skills/vision]]`. Only the human grows the scope.
