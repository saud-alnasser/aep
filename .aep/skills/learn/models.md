---
use-when: "choosing which model an agent runs on, writing or changing the human's model roster, or wondering why a spec never names a model"
---

# Roles, tiers and the roster: why specs never name models

The repository says what a job needs; each person's profile says which of
their models does it. So two people on one repository run their own models
from the same spec, and a new model is one line in one profile, not an edit to
every spec.

## The shared terms

Visions, specs, rules and every brief speak only in these:

| Term | Values | Says |
| --- | --- | --- |
| level | `effort:` `low` to `max` | how hard to think (`[[skills/effort/levels]]`) |
| tier | `model:` `fast`, `strong`, `frontier` | how capable a model the job needs; `frontier` is for what strong failed twice, or a spec that asks |
| role | `role:`, or a dispatch's role | the kind of work: `builder`, `reviewer`, `scout`, `vision`, or a specialist such as `3d`, `ui`, `systems`, `writing`, `data`, `security` |

The roles are an open vocabulary: name a new specialist in one lowercase word
when the work needs one. No model or provider name goes in a shared file;
`aep check` rejects one in a spec's or vision's fields, and warns where your
own roster's ids appear in their text.

## A role is a blueprint

| Role | Tier | Level |
| --- | --- | --- |
| builder | the effort's (`model:`, else the project's, else strong) | the effort's |
| reviewer | strong, and never below the builder it reviews | high |
| scout | fast | medium |
| vision | strong | medium |
| a specialist | the effort's `model:`, else strong | the effort's |

The agent that dispatches sets a sub-agent's role, and for a builder its tier
and level, from the work at hand: within the cap, never below the floor, and
never below the role's (a reviewer at least as strong as its builder).

## The roster masks the terms

The human's `~/.aep/profile.md` lists the models they can reach and what each
serves, in its frontmatter:

```yaml
models:
  - id: claude-opus-5-5
    tier: strong
    good-for: build, review, design, hard bugs
  - id: claude-sonnet-5-5
    tier: fast
    roles: [scout, writing]
    good-for: scouts, mechanical edits, docs
  - id: claude-fable-5-2
    tier: frontier
    use: rare
    good-for: what strong failed twice
  - id: astra-6.3
    provider: openai
    tier: strong
    roles: [3d]
    good-for: 3D, shaders, geometry
floor: claude-sonnet-5-5
```

`tier` and `roles` take one value or a list; an entry without `roles` serves
every base role. `provider` is needed where the id does not say it.

`node .aep/scripts/aep.mjs route <effort> --role <role>` applies the mask:
the cheapest entry, by tier then by order, that serves the tier and names the
role, else a general one, never below the floor: nothing runs at a tier below
the floor's, and at a tier it serves nothing listed before it. A `use: rare` entry runs only
with `--reason`, when frontier was asked for, or when nothing else serves.
Where nothing serves, the nearest stronger model runs, else the strongest
there is, and the pick says so. For the adversarial review
round pass `--avoid <first round's model>`: another model, and another provider
where the roster has one, brings other blind spots. `--log` records the pick in
the effort's local log, `.aep/scratch/<effort>/log.md`; picks never reach a
shared file or a pull request.

Then launch on that model the way your runtime does
(`[[skills/effort/runtimes]]`). A model on another provider launches through
the runtime's cross-provider launch; where there is none, the same tier on
your own provider runs, and the report names the model that ran instead.

## Choosing the roster

The roster is the human's, per person. At install on a machine whose profile
has none, and from `/aep:manage`:

1. Find what this person can reach: the runtimes installed, and the models
   each offers (`[[skills/effort/runtimes]]` says how to ask each).
2. Propose a roster: each model with its tier, the roles it serves and what it
   is good for; the floor; and the cap. Lead with your recommendation.
3. Ask the human to confirm or edit it, and write it only on their yes.

Later changes come through `/aep:manage` or by hand. `aep status` shows the
roster, the model each role and tier in use maps to, and each gap: a role or
tier this repository uses that no model serves.
