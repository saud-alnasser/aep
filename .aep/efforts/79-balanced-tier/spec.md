---
status: accepted
effort: medium
merge: auto
bypass: allowed
allow: []
---

# Outcome

AEP 5.4.2: the model tiers are four, `fast · balanced · strong · frontier`,
cheapest to strongest. A spec, a role blueprint, a roster entry and `aep route`
all accept `balanced`, and routing, the floor and fallback (up or across, never
down) treat it as the rung between fast and strong.

# Context

The human, 2026-12-14, directly in the vision thread: "the tiers are fast medium
strong frontier", then chose the name `balanced` over `medium` so a spec never
reads `effort: medium` beside `model: medium`. Their roster after this lands:
Sonnet 5.5 balanced (the floor), Opus 5.5 strong (default), Fable 5.2 and
GPT-6.3 Astra frontier. Also from the human: every roster entry names its
`provider:` under `id:`; make that the documented shape (templates, the
models page, the upgrade's roster proposal), and have `aep check`/the session
hook warn on an entry without it.

`MODEL_TIERS` is in `src/scripts/contract.mjs`; role blueprints just below it;
the models page is `src/skills/learn/models.md`; the levels page's table is
`src/skills/effort/levels.md`.

# Constraints

- Existing specs and rosters with three tiers keep working unchanged.
- Role defaults move only where `balanced` is plainly right (scout,
  mechanical); reviewer and builder stay strong.
- Do not modify any other effort's spec in this pull request.

# Checks

- [ ] `aep route` picks a `balanced` model for a balanced ask, falls back up to
  strong when none is listed, and never routes below the floor.
- [ ] `aep check` accepts `model: balanced` and still refuses an unknown tier.
- [ ] A roster entry without `provider:` is reported.
- [ ] Docs, templates and the upgrade's roster proposal show four tiers and
  `provider:` on every entry.
- [ ] Version 5.4.2 with a changelog entry; verify and `aep check` pass.
