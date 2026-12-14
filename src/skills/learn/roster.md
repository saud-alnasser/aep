---
use-when: "writing or reading the human's model roster in their profile, or reading why aep route picked a model"
---

# The roster: each person's models, and how a job finds one

The roster lives in the frontmatter of `~/.aep/profile.md`. Shared files never
name a model (`[[skills/learn/models]]`); this is the one place that does.

## A worked example

```yaml
effort-cap: high
floor: claude-sonnet-5-5
models:
  - id: claude-opus-5-5
    tier: strong
    default: true
    levels: { vision: medium, writing: medium, mechanical: medium, plan: high, builder: high, ui: high, debug: high, tune: high, reviewer: high }
    good-for: nearly all work; the recommended default
  - id: claude-sonnet-5-5
    tier: fast
    roles: [scout]
    levels: { scout: medium }
    good-for: read-only scouting
  - id: gpt-6-3-astra
    provider: openai
    tier: strong
    use: rare
    roles: [3d, art]
    levels: { 3d: high, art: high }
    when: [role is 3d or art, adversarial review of 3d or art work]
    good-for: 3D assets, worlds, art
  - id: claude-fable-5-2
    tier: frontier
    use: rare
    levels: { any: high }
    when: [strong failed twice on the same problem, design arena for a decision hard to reverse (public contract, data at rest, architecture), spec asks for frontier]
    good-for: hardest reasoning
```

The default runs nearly everything; scouts take the cheaper model; nothing
runs below the floor; the two costly models run only when a trigger fires.

## The fields

| Field | Says |
| --- | --- |
| `id` | the model, exactly as the runtime lists it |
| `provider` | who serves it; Claude's ids carry it |
| `tier` or `tiers` | the tiers it serves |
| `roles` | the roles it is named for; with `levels:` keys, the roles it serves. An entry with neither serves every base role |
| `levels` | its level per role, `any` for the rest |
| `default: true` | serves any role, after the entries that name it |
| `use: rare` | a costly model: runs only when a `when:` trigger fires, frontier is asked for, or nothing else serves |
| `when` | the named triggers that call a rare model |
| `good-for` | what it is best at, with its sources where research says so |
| `floor:` | the cheapest model anything may run on: nothing below its tier, and at its tier nothing listed before it |

## How `aep route` picks

1. The role's tier, from its blueprint, never below its minimum or the floor.
2. A trigger, `--when "<trigger>"`, that names a rare model's `when:` runs that
   model, at its own tier, even for a role it is not named for: the trigger
   is the human's leave. The trigger is recorded with the pick.
3. Else the cheapest entry, by tier then by order: one that names the role,
   then the default, then a general one. A missing tier takes the nearest
   stronger; nothing at all takes the strongest there is, and says so.
4. The level: the parent's `--level`, else the spec's `effort:` for the roles
   that take the effort's, else the entry's `levels:`, else the blueprint's;
   always within the cap.

The second review round runs on the default with a fresh context; a trigger
such as `adversarial review of 3d or art work` brings the specialist, and
`--avoid <model>` asks for any other model.

## Reachable models

A roster may list a model this person cannot reach yet, such as a provider
with no subscription. Reachability is found at each launch, never stored:
`--reach <providers>`, or `AEP_REACH`, names what the runtime can launch; else
a provider counts when its sign-in is on this machine. When the pick is not
reachable, the job runs on the best reachable model for its role and tier,
across or up, never below the floor or the role's minimum, a level higher
where it goes across, and the pick says `3d ran on <model>: <preferred> is not
reachable`. The work never stops for it, and nobody is asked mid-run;
`aep status` and the session hook name each such role once, so the human
knows what a subscription would change.
