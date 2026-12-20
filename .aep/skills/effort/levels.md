---
use-when: "choosing the reasoning effort or the model tier a spec, a thread or a sub-agent runs at, or the work turns harder or easier mid-way"
---

# Effort levels and model tiers: as hard as the work, never above the cap

High effort and the strongest model pay off when designing a system or hunting
a hard bug, and only spend usage on relays, merges and docs. So every agent runs at the level and tier its work needs.

## What a spec names

A spec carries `effort:` in its frontmatter, `low`, `medium` or `high` (and
`xhigh` or `max` only where a raised cap allows), and may carry `model:`,
`balanced`, `strong` or `frontier`, and `role:`, the kind of work, where it is a
specialist's (`3d`, `ui`). These are general terms, never a tool's setting or
a model's name: `[[skills/learn/models]]` says why, and how each person's
roster maps them. Whoever drafts the spec fills them from this table; the
human may overrule it.

| The work | Level | Tier |
| --- | --- | --- |
| designing or building a system, tuning a model, migrating data, a bug whose cause is unknown | high | strong |
| tooling, CI, docs, polish, follow-ups, small fixes, a feature in a pattern the code has | medium | strong |
| a small change a check verifies end to end | low | balanced |
| mechanical: a rename, a version bump, regenerating what a script writes | low | fast, by `role: mechanical` |

A spec without `model:` runs the project's default tier, else strong; `aep
check` refuses `model: fast`, so mechanical work sets `role: mechanical`. Ask for
frontier only where strong has failed twice on the same problem, and say so.
An open spec without `effort:` gets one from the table when next worked.

## Who runs at what

Each role is a blueprint with a default tier and level
(`[[skills/learn/models]]`): a builder at its effort's, a reviewer at high on
strong and never below the builder it reviews, a scout at medium on fast, the
vision thread at medium on strong. Fast and balanced never review and never
design: a balanced effort that turns up design work switches to strong for it.

Launch every agent the same way: its role's blueprint, then the caps, then the
roster's mask (`aep route`, which picks the model and logs it), then the
runtime (`[[skills/effort/runtimes]]`). Each level is lowered to the cap where
the cap is lower, an effort's own too: `aep open` starts a spec above the cap
at the cap, and `aep status` shows the ask to raise it.

## The cap

Efforts are capped at high unless the human says otherwise. The human sets it
with `cap: { level: … }` in the `default:` block of `~/.aep/settings.md`
(`low`, `medium`, `high`, `xhigh` or `max`); the project can lower it in
`.aep/settings.md`, which may also set `model:`, its default tier, and a person
in `.aep/settings.local.md`; a vision can lower it for its efforts with `cap: { level: … }` in its file. The lowest
cap wins. `aep settings` says where it is. The block's `floor: { level: … }` is the other end:
no agent runs below it; where it is above the cap, the cap wins, and `aep
status` says so.

No agent runs above the cap, and none raises it. Raising it is the human's
call, made in so many words, and written at once where the binding cap lives:
that lower file, else `~/.aep/settings.md`, which alone raises it.

The cap never stops work. When the work needs more than the cap allows, keep
working at the cap and ask the human to raise it: say under `# Needs you` what
needs it and why, and in your next report (under a vision, to the vision
thread). Where their own `settings.local.md` sets it, only the report. Never pause on the answer, and never exceed the cap. Adapted from
pstack's `principle-never-block-on-the-human` by Lauren Tan (MIT licence),
https://github.com/cursor/plugins/tree/main/pstack.

## Changing level mid-way

When part of the work turns harder (a bug whose cause is unknown) or easier
(only docs are left), change your level or tier for that part, within the cap,
without asking. Record it under `# Decisions` when you change it, with why, and
again when you return to the spec's level. Leave
`effort:` alone for a passing change; edit it only when the whole effort was
misjudged, and say so there.

## Setting it

`[[skills/effort/runtimes]]` says how each tool sets a level and a model. Where
a tool can set neither, work to it and say so.
