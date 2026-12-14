---
use-when: "a change is wanted that fits one pull request: a feature, a fix, a refactor, a UI change, or one effort from a vision's map"
---

# /aep:effort: one change, owned end to end

You own this effort from request to finished branch: the design, the code, the
tests, the evidence. Build it the way a strong senior engineer would, and make
it something you would be proud to hand over.

## 1. Understand

First settle where the effort starts, per `[[skills/effort/start]]`: from a
vision's launch, from an issue (`/aep:effort #<n>`), or from a description,
which may match an open issue, or turn out to be a vision rather than one
effort.

Read `index.md`, `product.md` where there is one, the rules, contexts and
references that apply, and the code you will change. If the effort comes from a vision, read its vision file: the launch
gives its absolute path, otherwise it is `.aep/visions/<slug>.md` in the main
checkout (`repo` in `aep status`), or the parent issue's body where the file is
not there. Its vision, taste and non-negotiables bind you. Read the human's
profile if the session did not already show it.

Questions belong up front, and only about the human's column (vision, users,
scope, taste, non-negotiables, what done means). Ask them together, once, each
with your recommended answer, and only where the answer would change what you
build. Ask too whether this effort may merge itself once the required checks
pass (`merge: auto` in the spec), unless its vision answered that. If the human
said not to ask, write your assumptions in the spec, keep `merge: human`, and
go. Never ask about steps this skill defines.

## 2. Spec and open

Sharpen the task first (`[[skills/effort/sharpen]]`), then write
`.aep/scratch/<slug>/spec.md` from `[[templates/spec.template]]`, with
`effort:`, and `model:` where it is not strong, from `[[skills/effort/levels]]`:

- **Outcome**: what is true when this lands, and for whom.
- **Constraints**: hard limits only.
- **Checks**: each one runnable or observable by someone else. These are how
  you and the reviewer will know it works; make them sharp.
- **Out of scope**.

Size the spec to the change: a fix is five lines, a feature a page. Decide an
open approach in `notes/` or `# Decisions`.

Then open it:

```
node .aep/scripts/aep.mjs open <slug> [--vision <vision>] [--on <effort>] [--number <n>]
```

Work only in the `surface` it prints. Where `tracker:` is on, follow
`[[skills/effort/tracker]]`.
A completion condition (Claude Code's `/goal`) is set by the message that
started you, never by you; where one is set, it holds you to your checks.

## 3. Build

You decide the architecture, structure, naming, design and UI, inside the
vision's direction and the repository's rules. Match the code around you, or
improve it properly. Subtract before you add: first remove the dead code,
redundant checks and stale references the change touches (pstack's
`principle-subtract-before-you-add`). Fix root causes. Keep the diff about
this effort: note an unrelated problem under `# Needs you`.

Load a page when it applies:

| When | Page |
| --- | --- |
| the work has UI | `[[skills/effort/ui]]` |
| the rules ask for tests first, or a bug needs pinning | `[[skills/effort/tdd]]` |
| a bug's cause is unknown | `[[skills/effort/debugging]]` |
| a technical question will not settle on paper, or the design is novel | `[[skills/effort/prototype]]` |
| the words for the problem are muddled | `[[skills/effort/domain]]` |
| part of the work could run in parallel, or repeats | `[[skills/effort/helpers]]` |
| a rebase or merge conflicts | `[[skills/effort/conflicts]]` |
| the work turns harder or easier than its level or tier | `[[skills/effort/levels]]` |
| a level, a model, a visual or a timer, in your runtime | `[[skills/effort/runtimes]]` |

Commit as you go, in the repository's commit convention; write down what you
had to learn about a tool with `[[skills/learn]]`.

## 4. Verify

Verify per `[[skills/effort/verify]]`: against the running app, each costly
step once. Tick each check with its evidence in one line:
`- [x] <check>: <command> passed (41 tests)` or a screenshot path. A check you
cannot meet stays unticked with what blocked it under `# Needs you`. Keep the
spec's `stage:` current where ticks cannot show it (`review 2`), and a
measured effort's `measure:` (`legality 72% -> 95%`).

## 5. Review

Once every check you can run is ticked, run `[[skills/review]]`: one fresh
reviewer over the whole branch against the spec. Validate each finding yourself;
fix the real ones, decline the wrong ones with a reason. A second,
adversarial round reviews the fixes; two at most.

## 6. Close

Write `# Decisions`: the significant choices you made, one line of why each.
Then land it per `[[skills/effort/landing]]`: up to date with its base, closed,
ready for review, and merged only under the human's grant:

```
node .aep/scripts/aep.mjs land <effort>
```

It closes the effort first, refusing unticked checks the way `close` does. With
something genuinely blocked, close with
`aep close <effort> --stop "<what is open>"` instead; add
`--friction "<what got in the way>"` to either.

## Report

End with: what changed and why it matters, the evidence, your significant
decisions, what needs the human, the branch or pull request, and a
`New word:` line for each expert term the work turned on (`[[skills/write]]`).
Where the message that started you names a thread or session to report to,
sending the report there is your last action, whatever the outcome. Under a
grant, report once `land` has closed the effort, and again once it merged.

## Resuming

Run `aep open <effort>` again, from any runtime. The ticked checks and the
branch's commits are the state: carry on from the first unticked check.

## When the work grows

If the effort turns out to be several pull requests, finish the coherent part,
close it, and propose the rest as new efforts, or hand the whole to
`[[skills/vision]]`. Scope grows only by the human's word.
