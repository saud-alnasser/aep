---
use-when: "choosing the reasoning effort a spec, a thread or a sub-agent runs at, or the work turns harder or easier mid-way"
---

# Effort levels: as hard as the work, never above the cap

High reasoning effort pays for itself when designing a system or hunting a
hard bug, and only spends usage on relays, merges, tooling and docs. So each
effort says how hard it is, and every agent runs at the level its work needs.

## The level a spec names

A spec carries `effort: low`, `medium` or `high` in its frontmatter, AEP's own
scale for every tool. Whoever drafts the spec fills it from this table; the
human may overrule it.

| The work | Level |
| --- | --- |
| designing or building a system, tuning a model, migrating data, a bug whose cause is unknown | high |
| tooling, CI, docs, polish, follow-ups, small fixes | medium |
| mechanical: a rename, a version bump, regenerating what a script writes | low |

An open spec without one gets one from the table when next worked.

## Who runs at what

| Agent | Level |
| --- | --- |
| the effort's own session or thread | its spec's level |
| a builder | its effort's level |
| a reviewer | high |
| a scout | medium |
| the vision thread | medium |

Each fixed level is lowered to the cap where the cap is lower. An effort's own
level is not: `aep open` refuses a spec above the cap, and `aep status` holds
one the cap later fell below. Either waits for the human to raise the cap or
lower the spec.

## The cap

Efforts are capped at high unless the human says otherwise. The human sets it
with `effort-cap:` in the frontmatter of `~/.aep/profile.md` (`low`, `medium`,
`high`, `xhigh` or `max`); a vision can lower it for its efforts with
`effort-cap:` in its file; the lowest cap that applies wins. `aep status`,
install and upgrade say where it is.

No agent runs above the cap, and none raises it. Raising it is the human's
call, made in so many words, and written at once where the binding cap lives:
the vision's `effort-cap:` when that is the lower one, else the profile. A
vision's cap only lowers, so writing a raise there above the profile's does
nothing.
When the work needs more than the cap allows, stop and ask: say under
`# Needs you` what needs it and why, and under a vision send that to the vision
thread. Never exceed it quietly.

## Changing level mid-way

When part of the work turns harder (a bug whose cause is unknown) or easier
(only docs are left), change your level for that part, within the cap. Record
it under `# Decisions` when you change it, with why, and again when you return
to the spec's level once that part is done. Leave `effort:` alone for a passing
change; edit it only when the whole effort was misjudged, and say so there.

## Setting it in each tool

Claude and Codex use the same three words.
`xhigh` and `max` exist only above a raised cap, where the tool offers them.

| Tool | Set it |
| --- | --- |
| Claude Code, a session | `claude --effort <level>` at launch; in a session, the `/effort` slider (`s` applies it to this session only) |
| Claude Code, a sub-agent | the Agent tool's `effort` parameter (below) |
| T3 Code, a thread | at launch, `modelSelection: { instanceId, model, options: { effort } }` on `t3_thread_launch`, read from `t3_thread_configure` with no arguments; later, `t3_thread_configure` with the same, which also sets your own thread |
| Codex | `model_reasoning_effort` in `config.toml`, or `codex -c model_reasoning_effort=<level>` at launch |
| none | nothing to set: work to the level's depth, and say in the report that the tool could not be set |

Where you can set your own session, set it to the spec's level when you start.
Where only the launcher can, the launcher does: the vision, or the human.

### Claude Code sub-agents

Claude Code's Agent tool sets a sub-agent's effort only when instructions
explicitly ask for it, and this is that instruction: on every dispatch of an
AEP agent, pass `effort` at its level from the table above, lowered to the cap.
A sub-agent given none runs at the effort of the agent that spawned it, unless
its definition sets one; the plugin's reviewer and scout carry theirs, so a
dispatch that forgets still lands at high and medium, and only the parameter
can lower them to a lower cap. Leave `CLAUDE_CODE_EFFORT_LEVEL` unset: it
overrides everything.
