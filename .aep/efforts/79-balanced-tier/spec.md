---
status: accepted
stage: review 1
effort: high
merge: auto
bypass: allowed
allow: []
---

# Outcome

AEP 5.4.2, for every person who keeps a model roster. The tiers are four,
`fast · balanced · strong · frontier`, cheapest to strongest. The roster takes
the shape the human confirmed on 2026-12-14: a `default:` block (the default
model, a floor of a tier and a level, the cap) and, per model, `provider:`,
`tier:` (what it is), `fills:` (the tiers it serves), `when:` (a hint),
`only-when:` (a gate) and `fallback:`. Every tier is filled, and what a roster
gets wrong is reported. Reachability is worked out at each launch, with no
setting, so a provider the human subscribes to is picked on the next route.

# Context

The human, 2026-12-14, in the vision thread: "the tiers are fast medium strong
frontier", then chose the name `balanced` over `medium` so a spec never reads
`effort: medium` beside `model: medium`. On filling: "in the profile it fills
these tiers at least with a single model even if it's duplicated under models
and has good-for: to make the decision so for me sonnet is for both fast and
[balanced]". On reachability: "let aep each time figure out to use opus so
when i sub it automatically chooses openai"; `AEP_REACH=claude` was removed
from their environment. The full schema, confirmed by them the same day, is
the worked example on `skills/learn/roster` and their profile's frontmatter
now; its rules are under `# Decisions`.

# Constraints

- Old shapes keep working: a flat `effort-cap:`, `level-cap:`, `floor:` or
  `default:`; `default: true`; `use: rare` with `when:`; `good-for:`; `tier:`
  as a list; three-tier rosters. They route as before, and the upgrade
  proposes the new shape for the human to confirm.
- Role defaults stay put: reviewer, vision and specialists strong; scout and
  mechanical fast. A builder runs `balanced` only where its spec asks.
- Nothing runs below the floor, a fallback included.
- Do not modify any other effort's spec in this pull request.

# Checks

- [x] `aep check` accepts `model: balanced`, and still refuses an unknown tier
  and `model: fast`: verify effort section passed (291 tests: model: balanced accepted, unknown tier and model: fast refused).
- [x] `aep route` picks a `balanced` model for a balanced ask and falls back up
  to strong when no model fills balanced: verify effort section passed (balanced ask routes to the balanced filler; an empty balanced falls up to strong).
- [x] `tier:` and `fills:` are read apart: a model serves the tiers it fills;
  a floor tier keeps out a model whose own tier is below it, even where it
  fills a lower tier; a model id as the floor still works as before: verify effort section passed (tier/fills read apart, floor tier vs a lower fill, model-id floor).
- [x] `default:` is one block: `model` for anything unmatched and the last
  fallback, `floor` (tier and level), `cap`. No agent runs below the level
  floor; a floor above the cap is reported and the cap wins. A vision or
  `rules/agents.md` lowers the cap with `cap: { level: … }`; `effort-cap:`
  and `level-cap:` still read: verify effort section passed (default block, level floor, floor-above-cap report, cap: { level } in a vision and rules/agents.md, old aliases).
- [x] A roster that leaves a tier unfilled, an entry without `provider:`, a
  default or fallback that names no entry or sits below the floor, and a
  fallback chain that loops are each reported by `aep check` and the session
  hook: verify effort and hook sections passed (each roster problem reported by aep check and the session hook).
- [x] `when:` breaks ties between peers in one tier and `aep route` shows it;
  `only-when:` gates, opened by a matching line or frontier asked for with a
  reason: verify effort section passed (hint tie-break shown in route output; gate opened by a line or a frontier ask with a reason).
- [x] Reachability is probed at each route, with no setting: a provider signed
  in without a usable plan is not reachable; the same provider with a plan is
  picked on the next route with no config change. The pick names the signal
  it used, and a usable answer is cached for the session: verify effort section passed (fake codex on PATH: signed in, no plan -> unreachable; plan -> picked next route; signal named; session cache).
- [x] When the chosen model cannot run, or its launch fails on access or
  billing (`--failed`), its `fallback:` runs in order; without one, a peer in
  its tier whose `when:` or `only-when:` matches, else the default, at the
  role's level. The route says so and logs it: verify effort section passed (fallback chain, gate-matched peer, default, at the role level; --failed; route logs it).
- [x] Docs, templates and the upgrade's roster proposal show four tiers, the
  new shape, and the human's roster as the worked example: verify payload and effort sections passed (docs, templates, upgrade proposal, worked example parsed and equal to the fixture).
- [x] Version 5.4.2 with a changelog entry; verify and `aep check` pass: node src/scripts/verify.mjs passed (2134 tests, 0 failed); aep check passed (69 artifacts, 0 warnings).

# Out of scope

- Writing the human's profile: they already wrote the confirmed roster.
- Launching a model to do work: the probe only asks whether one can start.

# Decisions

- **The final schema** (the human, 2026-12-14). Tiers `fast < balanced <
  strong < frontier`, every one in some entry's `fills`. Levels `low < medium
  < high < xhigh < max`: the role's or spec's, raised to `default.floor.level`,
  lowered to the cap. The profile's `default.cap` is the ceiling; a vision or
  `rules/agents.md` only lowers it, as `cap: { level: … }`; no per-model cap.
  Routing: the role's blueprint, the asked tier, an entry that fills it, a
  named role first, `when:` breaking ties, `only-when:` a gate. An entry whose
  own `tier` is below `default.floor.tier` never runs. A model that cannot
  run: its `fallback:`, then a same-tier peer whose `when` or `only-when`
  matches, then `default.model`; never below the floor; said and logged.
- **A builder's and a specialist's minimum is `balanced`.** The spec's check
  says `aep check` accepts `model: balanced`, and a spec's `model:` is the
  builder's tier, so balanced must be one a builder can run at. Reviewers and
  the vision thread keep `strong`; `model: fast` is still refused.
- **Scout and mechanical stay `fast` by default.** Moving them to balanced
  would send a three-tier roster's fast scout model up to strong, which the
  first constraint forbids. A roster whose balanced model fills fast serves
  them anyway.
- **`when:` ranks above a named role within a tier.** It is the human's own
  word for what a model is for, and it only ever breaks ties inside one tier.
- **The probe asks the provider's own CLI to start a model** (`codex exec`,
  `claude -p`, `gemini -p`). It is the one test of a usable plan that does not
  depend on a provider's billing API. The runtime a route runs in counts as
  reachable without a probe. Only a usable answer is cached, per session id,
  else for an hour. `aep status` and the session hook never probe, because a
  probe starts a model and may take seconds.
- **Stand-ins run at the role's level.** Before, a model reached across ran a
  level higher; the human asked that the default run "at the role's level".
  The last resort, with no fallback and no default able to run, keeps the old
  rule.
- **The floor lifting a role's tier is a note, not a gap.** With a floor
  model that is not fast, every scout pick read as a gap waiting on the human,
  for a setting they chose themselves.
- **Frontier opens a gate only with a reason**, per rule 4 of the schema.
  Without a reason, a gated model still runs as the last that serves, and asks
  why.
- **The parser reads top-level maps**, both a block (`default:` over indented
  `key: value` lines) and inline (`cap: { level: high }`). It read neither
  before.
- **`skills/learn/routing` is a new page.** The roster page with routing in it
  was 1054 words, over the 700-word page budget.

# Needs you
