---
use-when: "setting a level or a model, showing a visual, arming a timer, waiting on checks, or launching an agent on another provider, in the runtime you are in"
---

# Runtimes: one set of rules, each tool's controls

The skills say what to do in words any runtime can follow. This page and the
vision's runtime pages (`[[skills/vision/t3code]]`, `[[skills/vision/claude-code]]`)
are the only places that name one runtime's tools. Where your runtime lacks a
control, take the fallback and say so in your report; never stop for it.

## Reasoning level

Claude and Codex use AEP's three words. `xhigh` and `max` exist only above a
raised cap, where the tool offers them.

| Tool | Set it |
| --- | --- |
| Claude Code, a session | `claude --effort <level>` at launch; in a session, the `/effort` slider (`s` applies it to this session only) |
| Claude Code, a sub-agent | the Agent tool's `effort` parameter (below) |
| T3 Code, a thread | at launch, `modelSelection: { instanceId, model, options: { effort } }` on `t3_thread_launch`, read from `t3_thread_configure` with no arguments; later, `t3_thread_configure` with the same, which also sets your own thread |
| Codex | `model_reasoning_effort` in `config.toml`, or `codex -c model_reasoning_effort=<level>` at launch |
| none | nothing to set: work to the level's depth |

Where you can set your own session, set it to the spec's level when you start.
Where only the launcher can, the launcher does: the vision, or the human.

## Model

Pass the model `aep route` picked from the profile's roster
(`[[skills/learn/models]]`).

| Tool | Set it |
| --- | --- |
| Claude Code, a session | `claude --model <model>` at launch; `/model` in a session |
| Claude Code, a sub-agent | the Agent tool's `model` parameter |
| T3 Code, a thread | `model` in the same `modelSelection` |
| T3 Code, another provider | `delegate_task`, after `orchestrator_capabilities` lists the providers and models |
| Codex | `codex -m <model>`, or `model` in `config.toml` |
| none | the runtime's own model |

Without a cross-provider launch, run the tier on your own provider and name
the model that ran in the report.

To propose a roster, ask each runtime what it offers: T3 Code's
`orchestrator_capabilities` lists its providers and their models; Claude Code
takes `opus`, `sonnet`, `haiku` or `fable`, or a full model id, and `/model`
lists them; for Codex, check `codex --help` on this machine for how it lists
its models.

### Claude Code sub-agents

Claude Code's Agent tool sets a sub-agent's effort only when instructions
explicitly ask for it, and this is that instruction: on every dispatch of an
AEP agent, pass `effort` at its level, lowered to the cap
(`[[skills/effort/levels]]`), and `model` as `aep route` picked it. A sub-agent given
none runs at the effort and model of the agent that spawned it, unless its
definition sets one; the plugin's reviewer and scout carry their levels, so a
dispatch that forgets still lands at high and medium, and only the parameter
can lower them to a lower cap. Leave `CLAUDE_CODE_EFFORT_LEVEL` unset: it
overrides everything.

## A visual in the chat

| Runtime | Show it |
| --- | --- |
| T3 Code | write the HTML, pass it to `html_preview`, then `html_render` |
| Claude Code in a terminal | none |
| any other | its own inline render, if it has one |

Without one, the same report carries a Markdown table or the text progress
strip `aep status` prints (`[[skills/write/visuals]]`).

## A timer

| Runtime | Arm it |
| --- | --- |
| T3 Code | `schedule_task`, as `[[skills/vision/t3code]]` says |
| Claude Code | `/loop <interval> <prompt>`, as `[[skills/vision/claude-code]]` says |
| none | check at the start of each turn: beat when the last beat's report is older than the interval |

## Waiting on a pull request's checks

Under T3 Code, `watch_pull_request`, then end the turn; it wakes you.
Elsewhere, `gh pr checks <branch> --watch`.
