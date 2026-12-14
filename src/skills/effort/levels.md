---
use-when: "choosing the reasoning effort or the model tier a spec, a thread or a sub-agent runs at, or the work turns harder or easier mid-way"
---

# Effort levels and model tiers: as hard as the work, never above the cap

High reasoning effort and the strongest model pay off when designing a system
or hunting a hard bug, and only spend usage on relays, merges, tooling and
docs. So every agent runs at the level and tier its work needs.

## What a spec names

A spec carries `effort: low`, `medium` or `high` in its frontmatter, and may
carry `model: fast` or `strong`: AEP's own scales, never a tool's setting or a
model's name. Whoever drafts the spec fills them from this table; the human
may overrule it.

| The work | Level | Tier |
| --- | --- | --- |
| designing or building a system, tuning a model, migrating data, a bug whose cause is unknown | high | strong |
| tooling, CI, docs, polish, follow-ups, small fixes | medium | strong |
| mechanical: a rename, a version bump, regenerating what a script writes | low | fast |

A spec without `model:` runs the project's default tier, else strong. An open
spec without `effort:` gets one from the table when next worked.

## Who runs at what

| Agent | Level | Tier |
| --- | --- | --- |
| the effort's own session or thread | its spec's level | its spec's tier |
| a builder | its effort's level | its effort's tier |
| a reviewer | high | strong, always |
| a scout | medium | fast |
| the vision thread | medium | strong |

Fast never reviews and never designs: a fast effort that turns up design work
switches to strong for it. Each level is lowered to the cap where the cap is
lower, an effort's own too: `aep open` starts a spec above the cap at the cap,
and `aep status` shows the ask to raise it.

Within these, pick each agent's tier and level for its job, and log every
dispatch as one line in the effort's `.aep/scratch/<effort>/agents.md`: the
role, the tier, the provider and model, and the level. The log stays on this
machine; never in a pull request.

## The tier map

The human's profile maps each tier to a model per provider
(`[[skills/learn/home]]`); Claude's strong is `opus` and its fast `sonnet`
without one. Run on your own provider. A spec or the project may name another,
as `model: openai/strong`: launch it through the runtime's cross-provider
launch (`[[skills/effort/runtimes]]`), or where there is none, run your own
provider's model for that tier and say so in the report. Never swap silently,
and never stop for it.

## The cap

Efforts are capped at high unless the human says otherwise. The human sets it
with `effort-cap:` in the frontmatter of `~/.aep/profile.md` (`low`, `medium`,
`high`, `xhigh` or `max`); the project can lower it in `.aep/rules/agents.md`,
which may also set `model:`, its default tier; a vision can lower it for its
efforts with `effort-cap:` in its file. The lowest cap that applies wins.
`aep status`, install and upgrade say where it is.

No agent runs above the cap, and none raises it. Raising it is the human's
call, made in so many words, and written at once where the binding cap lives:
that lower file, else the profile, which alone raises it.

The cap never stops work. When the work needs more than the cap allows, keep
working at the cap and ask the human to raise it: say under `# Needs you` what
needs it and why, and in your next report (under a vision, to the vision
thread). Never pause on the answer, and never exceed the cap. Adapted from
pstack's `principle-never-block-on-the-human` by Lauren Tan (MIT licence),
https://github.com/cursor/plugins/tree/main/pstack.

## Changing level mid-way

When part of the work turns harder (a bug whose cause is unknown) or easier
(only docs are left), change your level or tier for that part, within the cap,
without asking. Record it under `# Decisions` when you change it, with why, and
again when you return to the spec's level once that part is done. Leave
`effort:` alone for a passing change; edit it only when the whole effort was
misjudged, and say so there.

## Setting it

`[[skills/effort/runtimes]]` says how each tool sets a level and a model. Where
a tool can set neither, work to the level's depth and say so in the report.
