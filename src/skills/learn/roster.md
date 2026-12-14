---
use-when: "writing or reading the human's model roster in their profile, or reading why aep route picked a model"
---

# The roster: each person's models, and how a job finds one

The roster lives in the frontmatter of `~/.aep/profile.md`. Shared files never
name a model (`[[skills/learn/models]]`); this is the one place that does.

## A worked example

```yaml
default:                                         # the roster-wide settings, one block
  model: { id: claude-opus-5-5, level: high }    # for anything unmatched; the last fallback
  floor: { tier: balanced, level: medium }       # no model whose own tier is lower; no agent below this level
  cap: { level: high }                           # the highest level any agent runs at
models:
  - id: claude-sonnet-5-5
    provider: anthropic                          # required
    fallback: claude-opus-5-5                    # optional: an id, or a list tried in order
    tier: balanced                               # one value: what the model IS
    fills: [fast, balanced]                      # the tiers it SERVES; defaults to [tier]
    roles: [scout, mechanical]                   # optional: only these roles
    levels: { any: medium }                      # level per role; `any` for the rest
    when: [read-only scouting, mechanical edits] # a hint that breaks ties
  - id: claude-opus-5-5
    provider: anthropic
    tier: strong
    fills: [strong]
    levels: { vision: medium, writing: medium, mechanical: medium, any: high }
    when: [nearly all work, the default for everything]
  - id: gpt-6-3-astra
    provider: openai
    fallback: claude-opus-5-5
    tier: frontier
    fills: [frontier]
    roles: [3d, art]
    levels: { any: high }
    only-when: [role is 3d or art, adversarial review of 3d or art work]   # a gate
  - id: claude-fable-5-2
    provider: anthropic
    fallback: claude-opus-5-5
    tier: frontier
    fills: [frontier]
    levels: { any: high }
    only-when: [strong failed twice on the same problem, design arena for a hard-to-reverse decision, spec asks for frontier]
```

The default runs nearly everything; one balanced model fills fast and
balanced for scouts and mechanical work, so a builder asked for balanced runs
on the default, a note and not a gap; the two costly models run only when a
gate line matches; each falls back to the default when it cannot run. `[[skills/learn/routing]]` says how a
job finds its model.

## The fields

| Field | Says |
| --- | --- |
| `default.model` | the model for anything unmatched, and the last fallback |
| `default.floor` | no model whose own tier is below `tier` runs, even where it fills a lower one; no agent runs below `level` |
| `default.cap` | the highest level any agent runs at; a vision or `.aep/rules/agents.md` may only lower it, with `cap: { level: … }` |
| `id` | the model, exactly as the runtime lists it |
| `provider` | who serves it; required |
| `tier`, `fills` | what the model is; the tiers it serves, `[tier]` when unsaid. Every tier must be filled |
| `roles` | the roles it is named for; with `levels:` keys, the roles it serves. Neither: every base role |
| `when` | a hint that breaks a tie between peers in one tier; `aep route` shows it |
| `levels` | its level per role, `any` for the rest |
| `fallback` | a model, or a list tried in order, that runs when this one cannot |
| `only-when` | a gate: it runs only when a line matches the ask, or frontier is asked for with a reason |

`aep check` and the session hook report a tier no entry fills, an entry
without `provider:`, a model filling a tier above its own, a default or
fallback that names no entry or sits below the floor, a fallback loop, and a
level floor above the cap.

Older shapes still read: a flat `effort-cap:`, `level-cap:`, `floor:` (a tier,
or a model id, holding as it did) or `default:`; `default: true`; `use: rare`
with `when:` as its gate; `good-for:`; `tier:` as a list. `/aep:manage`
proposes this shape for the human to confirm. The profile is shared by every
repository on the machine, and a release before 5.4.2 misreads this shape:
upgrade them all before writing it.

