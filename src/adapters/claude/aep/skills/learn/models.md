---
use-when: "choosing which model an agent runs on, writing or changing the human's model roster, or wondering why a spec never names a model"
---

# Roles, tiers and the roster: why specs never name models

The repository says what a job needs; each person's roster says which of
their models does it. So two people on one repository run their own models
from the same spec, and a new model is one line in one file, not an edit to
every spec.

## The shared terms

Visions, specs, rules and every brief speak only in these:

| Term | Values | Says |
| --- | --- | --- |
| level | `effort:` `low` to `max` | how hard to think (`[[skills/effort/levels]]`) |
| tier | `model:` `fast`, `balanced`, `strong`, `frontier` | how capable a model the job needs, cheapest first; `balanced` is the rung between, for well-specified work a check verifies end to end; `frontier` is for what strong failed twice, a decision hard to reverse, or a spec that asks |
| role | `role:`, or a dispatch's role | the kind of work: `builder`, `reviewer`, `eye`, `scout`, `lookup`, `mechanical`, `vision`, or a specialist such as `3d`, `ui`, `plan`, `debug`, `writing` |

The roles are an open vocabulary: name a new specialist in one lowercase word
when the work needs one. No model or provider name goes in a shared file;
`aep check` rejects one in a spec's or vision's fields, and warns where your
own roster's ids appear in their text.

## A role is a blueprint

| Role | Tier | Level | Never below |
| --- | --- | --- | --- |
| builder | the effort's (`model:`, else the project's, else strong) | the effort's | balanced |
| reviewer | strong, and never below the builder it reviews | high | strong |
| eye | strong | medium | strong |
| scout | fast | medium | fast |
| lookup | fast | medium | fast |
| mechanical | fast | medium | fast |
| vision | strong | medium | strong |
| a specialist | the effort's `model:`, else strong | the effort's | balanced |

The agent that dispatches sets a sub-agent's role, and for a builder its tier
and level, from the work at hand: within the cap, never below the floor, and
never below the role's minimum (a reviewer at least as strong as its builder).

## No compromise from the model

A model choice must never be the cause of a failure. Redone work costs more
than a stronger model would have, so cost comes second, always:

- `fast` is only for work plainly within its reach: read-only scouting, looking
  up what is written, and `mechanical` edits whose result a check verifies; `aep check` refuses
  `model: fast` in any spec or rule. A builder runs `balanced` only where its
  spec asks, for work a check verifies end to end. Whatever reviews or judges,
  and the vision, runs on `strong` or above. When in doubt, go stronger.
- Escalate, never accept. When a fast model's work fails a check, a review
  finding traces to it, or it hedges or gives up, the work is redone, not
  patched, by something stronger: `aep route <effort> --role <role> --escalate
  "<why>"` picks a stronger model, else a higher level, and logs it
  (`[[skills/learn/routing]]`). A failure that
  traces to a model is a routing bug: raise the role's tier in the roster.
- A model that cannot run now hands its job on, never below the floor
  (`[[skills/learn/routing]]`).

## The roster masks the terms

The human's `~/.aep/settings.md` lists the models they can reach;
`[[skills/learn/roster]]` has its shape and a worked example. Pick each agent's
model with `node .aep/scripts/aep.mjs route <effort> --role <role> --log`, then
launch on it the way your runtime does (`[[skills/effort/runtimes]]`). Picks go
in the effort's local log, `.aep/scratch/<effort>/log.md`, never a shared file
or a pull request.

## Choosing the roster

The roster is the human's, per person. At install on a machine without
one, and from `/aep:manage`:

1. Find what this person can reach: the runtimes installed, the models each
   offers, and which are signed in (`[[skills/effort/runtimes]]` says how to
   ask each). Use exact model ids, as the runtime lists them.
2. Propose a roster in the shape `[[skills/learn/roster]]` shows, every tier
   filled, one model filling several where that is plainly right. Lead with
   your recommendation. A `when:` may rest on research: name the sources.
   Mark which models are reachable now; one that is not stays listed.
3. Ask the human to confirm or edit it, and write it only on their yes.

Later changes come through `/aep:manage` or by hand. `aep status` shows the
roster, the model each role and tier maps to, and each gap.
