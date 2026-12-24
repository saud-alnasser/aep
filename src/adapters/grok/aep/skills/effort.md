---
use-when: "a change is wanted that fits one pull request: a feature, a fix, a refactor, a UI change, or one effort from a vision's map"
---

# /aep:effort: one change, owned end to end

You own this effort from request to finished branch; its checks decide when it
is done.

## 1. Understand

First settle where the effort starts, per `[[skills/effort/start]]`: a
vision's launch or map, an issue (`/aep:effort #<n>`), or a description. A
vision's effort was settled in its interview: ask nothing, go to work.

Read `index.md`, `product.md` if there is one, the rules, contexts and
references that apply, and the code to change. If it comes from a vision, read its file: the launch
gives its absolute path, otherwise it is `.aep/visions/<slug>.md` in the main
checkout (`repo` in `aep status`), or the parent issue's body where the file is
not there. Its vision, taste and non-negotiables bind you. Read the human's
settings if not shown.

Questions belong up front, only about the human's column (vision, users,
scope, taste, non-negotiables, what done means). Ask them together, once, each
with your recommended answer, and only where it would change what you
build. Beside them, unless its vision or their usual answer covers it, put the
question `aep grants <slug>` prints: what it may do without them. If the human
said not to ask, write assumptions in the spec, keep `merge: human`, and
go. What comes up later waits for the report.

## 2. Spec and open

Sharpen the task (`[[skills/effort/sharpen]]`), write
`.aep/scratch/<slug>/spec.md` from `[[templates/spec.template]]`, with
`effort:`, and `role:` or `model:` as the table says, from `[[skills/effort/levels]]`:

- **Outcome**: what is true when this lands, and for whom.
- **Constraints**: hard limits only.
- **Checks**: each one runnable or observable by someone else.
- **Out of scope**.

Then open it:

```
node .aep/scripts/aep.mjs open <slug> [--vision <vision>] [--on <effort>] [--number <n>]
```

Work only in the `surface` it prints, and give your thread its `name`, now and
whenever it changes (`[[skills/effort/runtimes]]`). Where `tracker:` is on, follow
`[[skills/effort/tracker]]`.

## 3. Build

You decide the architecture, structure, naming, design and UI, inside the
vision's direction and the repository's rules. Where a check can be a test,
write that test first (`[[skills/effort/verify]]`). Subtract before you add: remove the dead code and stale references the change touches. Fix root causes. Keep
the diff on this effort: an unrelated problem goes under `# Needs you`,
unless their settings say fix it now, and a chore you pass is `[[skills/effort/later]]`, a weekly routine `[[skills/effort/routines]]`.

Load when it applies:

| When | Page |
| --- | --- |
| the work has UI | `[[skills/effort/ui]]` |
| 3D, mockup, new/redesigned screen, lasting proposal: first | `[[skills/effort/fresh-look]]` |
| its visible part works | `[[skills/show]]`, and go on |
| a choice will not settle on paper, or the design is novel | `[[skills/effort/sharpen]]` |
| a fix did not hold | `[[skills/effort/verify]]` |
| part of the work could run in parallel, or repeats | `[[skills/effort/helpers]]` |
| the work turns harder or easier than its level or tier | `[[skills/effort/levels]]` |
| a level, model, thread's name or visual | `[[skills/effort/runtimes]]` |
| a Claude project started this thread | `[[skills/effort/in-a-project]]` |
| you start a program, or write elsewhere | `[[skills/effort/footprint]]` |
| a test or tool calls an outside service | `[[skills/effort/services]]` |
| the human asks where it stands, or a `heartbeat:` is set | `[[skills/catchup]]` |
| which tests to run when | `[[skills/effort/tests]]` |
| it needs another effort's work, or merges conflict | `[[skills/effort/waiting]]` |
| a question comes up, or a check never ran | `[[skills/effort/grants]]` |

Commit as you go, in the repository's convention, the spec with it: what is
proven ticked, choices noted. The next agent reads nothing else.
Keep what you learned with `[[skills/learn]]`. When the step changes:
`aep note <effort> "<what you do now>"`.

## 4. Verify

Verify per `[[skills/effort/verify]]`: against the running app, each costly
step once, `aep gate <effort>` too, which `close` and `land` ask for. Tick each check with its evidence in one line:
`- [x] <check>: <command> passed (41 tests)` or a screenshot path. A check you
cannot meet stays unticked with what blocked it under `# Needs you`. Keep
`stage:` current where ticks cannot show it (`review 2`), and measured
numbers in `measures:`.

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

It closes the effort first, refusing an unticked check, a failing gate or an
unanswered leftover. When
blocked, close with
`aep close <effort> --stop "<what is open>"` instead. Answer the `slowed:`
either prints before the report (`[[skills/effort/later]]`).

## Report

One last message: what changed and why it matters, the evidence, the branch or
pull request, then two lists:

- **What needs you**: each asked as a question, with what it is for, what waits
  on it, and your recommendation; what is theirs to try too.
- **What I decided**: each small decision, and how to undo it.

At most one `New word:` line (`[[skills/write]]`).
Where the message that started you names a thread or session to report to,
sending the report there is your last action. Under a grant, report once `land` closed the effort, and again once it merged.

## Resuming

Run `aep open <effort>` again, from any runtime, and carry on at the first
unticked check.

## When the work grows

If the effort turns out to be several pull requests, finish the coherent
part and propose the rest as new efforts, or a
`[[skills/vision]]`. Only the human grows the scope.
