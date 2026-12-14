---
use-when: "reading or changing what AEP keeps for the human across projects: the profile, the cap, the model roster and floor, the references, or where they live"
---

# The AEP home: what holds in every project

AEP keeps one folder for the human, outside every repository: `~/.aep/`, or
the folder `AEP_HOME` names when it is set, which moves all of it. Nothing in
it is committed, and nothing from it goes into a pull request or an issue: the
fold strips it (`[[templates/pull-request.template]]`). `aep status` prints where
the home is and every override in force; the session hook shows the profile
and the references at start.

## What it holds

| Path | Holds | Written by |
| --- | --- | --- |
| `profile.md`, its body | standing preferences, one line each with the date, in the human's words | an agent, when the human states one (`[[skills/learn]]`) |
| `profile.md`, `default:` | the roster-wide settings: `model` (for anything unmatched, the last fallback), `floor` (the lowest tier a model may be, the lowest level an agent runs at) and `cap` (the highest level, `low` to `max`; `high` without one) | the human, or an agent on their word |
| `profile.md`, `models:` | the model roster: each model this person lists, its provider, what tier it is and which it fills, its roles and levels, when to pick it, when a costly one may run, and who runs when it cannot | the human confirms it; an agent proposes it (`[[skills/learn/roster]]`) |
| `cache/reach.json` | which providers could start a model this session | `aep route`; delete it freely |
| `words.md` | words the human learned along the way, one a line: date, term, meaning, project, source | `aep word`; nothing reads it, and nothing fails without it |
| `references/<tool>.md` | how a tool behaves anywhere, at a version | an agent (`[[skills/learn]]`) |
| `references/machine.md` | this machine: paths, shells, environment variables | an agent |

The `default:` block and the roster sit in the profile's frontmatter; their
shape is on `[[skills/learn/roster]]`. Without a roster each agent runs on its
runtime's own model, and `aep status` asks for one. A value that is not a
level, a tier or a model of the roster is ignored, and `aep status` names it.

## Which setting wins

| Setting | Order |
| --- | --- |
| a preference | the project's own instructions (its `AGENTS.md`, `.aep/rules/`) over the profile, which fills what they leave open |
| the cap | the profile's `default.cap` sets it; the project's `.aep/rules/agents.md` and a vision may only lower it, with `cap: { level: … }`; the lowest wins |
| the level floor | the profile's `default.floor.level`; the cap wins where they cross |
| an effort's tier | its spec's `model:`, else the project's `model:` in `.aep/rules/agents.md`, else `strong` |
| a role's tier | its blueprint (`[[skills/learn/models]]`): a reviewer is never below its builder |
| the model behind a role and tier | the profile's roster alone; nothing shared names a model |

The project's settings are a rule like any other, committed and shared:

```markdown
---
use-when: "choosing the level or the model tier an agent runs at in this repository"
cap: { level: medium }
model: frontier
---

# Agents

Efforts here tune models, where strong has failed twice, so they default to
frontier and run at most at medium. A spec that needs more names it.
```

## The runtime's own memory

Runtimes keep memory of their own: files under their folder, a memory tool,
a global instructions file. Do not write there: no other runtime or agent sees
it. A standing preference goes to the profile, a machine or tool fact to
`references/`, project knowledge to the repository's `.aep/`. Where a
runtime's memory or global file already holds such lines, `/aep:manage` folds
them in, and the upgrade report names the lines AEP now carries, which the
human can then delete.
