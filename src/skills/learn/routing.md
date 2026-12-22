---
use-when: "reading why aep route picked a model, or what runs when a model cannot"
---

# Routing: how a job finds its model

The roster is on `[[skills/learn/roster]]`; this page is what `aep route` does
with it.

## The pick

1. The role's tier, from its blueprint, or the spec's `model:` for a builder,
   never below the role's minimum.
2. A line of an `only-when:` gate, `--when "<line>"`, runs that model at its
   own tier, even for a role it is not named for: the line is the human's
   leave, and it is recorded with the pick.
3. Else the cheapest entry that fills the tier, by tier then by order: one
   whose `when:` the ask names, then one that names the role, then the
   default, then a general one. A missing tier takes the nearest stronger;
   nothing at all takes the strongest there is, and says so.
4. The level: the parent's `--level`, else the spec's `effort:` for the roles
   that take the effort's, else the entry's `levels:`, else the blueprint's;
   raised to the floor's level, then lowered to the cap. Frontier runs at
   `xhigh`, or a lower cap, where the model that serves strong serves it too.

## When the work failed

`--escalate "<why>"` gives something stronger, one step at a time: the next
tier's model where it is another one, else the same model a level higher, up to
the cap and never to `max`. Say what failed with `--tier` and `--level` where it was not the role's
usual; the route prints both for the next step. At the top it says nothing
stronger is left: then change the approach, or ask the human for a higher cap (or `max`, where the cap allows it) or
a stronger model, since the same run again changes nothing.

The second review round runs on the default with a fresh context; a gate line
such as `adversarial review of 3d or art work` brings the specialist, and
`--avoid <model>` asks for any other model.

## When the model cannot run

Reachability is worked out at each launch, with no setting. Where `aep route`
runs inside a runtime, that runtime's provider is reachable. For any other,
a sign-in on this machine is not enough: the route asks the provider's own CLI
(`codex`, `claude`, `gemini`) to start that very model once, since a plan may
not reach it. A usable answer is kept for the session in
`~/.aep/cache/reach.json`. An unusable one is never kept, so a plan the human
buys is picked on the next route, with no change to the roster. `aep status`
and the session hook start no model: they read that cache and the sign-ins.
`--reach <providers>`, or `AEP_REACH`, overrides all of it with the runtime's
own word.

When the pick cannot run, or its launch failed on access or billing (`aep
route <effort> --role <role> --failed <model>`), its stand-in runs in this
order, never below the floor or the role's minimum:

1. its `fallback:`, in order, each one's own fallback after it;
2. a reachable peer in the same tier whose `when:` or `only-when:` matches
   the ask;
3. `default.model`;
4. with none of those able to run, the nearest model that serves, up or
   across, a level higher where it goes across; never one kept for other
   roles unless its gate fires. With none, the runtime's own model runs.

The first three run at the role's level. The route says which and why
(`fell back from gpt-6-3-astra (not reachable (…)) to its fallback,
claude-opus-5-5`) and logs it in the effort's local log. The work never stops
for it, and nobody is asked mid-run. `aep status` and the session hook
never start a model: they show a provider signed in as reachable, and only a
route's probe tells a sign-in from a usable plan.
