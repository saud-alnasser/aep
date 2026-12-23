---
use-when: "setting a level or a model, naming a thread, showing a visual, waiting on checks, or launching an agent on another provider, in the runtime you are in"
---

# Runtimes: one set of rules, each tool's controls

Only this page, the vision's (`[[skills/vision/t3code]]`, `[[skills/vision/claude-code]]`,
`[[skills/vision/claude-projects]]`)
and `[[skills/catchup/timers]]` name one runtime's tools. Where yours lacks a
control, take the fallback.

## A skill's command, and the roles

These pages write a command as Claude Code takes it. Say it to the human as
your own runtime does.

| Tool | A skill's command | The roles |
| --- | --- | --- |
| Claude Code | `/aep:effort` | agents the plugin carries |
| Codex | `$aep:effort` | no plugin agents: give a sub-agent its `.aep/agents/` file to read first |
| Antigravity | `/aep-effort` | agents the plugin carries, as `aep-reviewer` |
| Grok Build | `/aep:effort` | agents the plugin carries, as `aep:reviewer` |

## Reasoning level

| Tool | Set it |
| --- | --- |
| Claude Code, a session | `claude --effort <level>` at launch; in a session, the `/effort` slider (`s` applies it to this session only) |
| Claude Code, a sub-agent | the Agent tool's `effort` parameter (below) |
| T3 Code, a thread | at launch, `modelSelection: { instanceId, model, options: { effort } }` on `t3_thread_launch`, read from `t3_thread_configure` with no arguments; later, `t3_thread_configure` with the same, which also sets your own thread |
| Codex | `model_reasoning_effort` in `config.toml`, or `codex -c model_reasoning_effort=<level>` at launch |
| none | nothing to set: work to the level's depth |

`aep launch` sets the level, the model and the name of a thread it starts. Set your own
level when you start, where you can.

## Model

Pass the model `aep route` picked from the human's roster
(`[[skills/learn/models]]`).

| Tool | Set it |
| --- | --- |
| Claude Code, a session | `claude --model <model>` at launch; `/model` in a session |
| Claude Code, a sub-agent | the Agent tool's `model` parameter; its `web-fetch` and `Explore` need one too |
| T3 Code, a thread | `model` in the same `modelSelection` |
| T3 Code, another provider | `delegate_task`, after `orchestrator_capabilities` lists the providers and models |
| Codex | `codex -m <model>`, or `model` in `config.toml` |
| none | the runtime's own model |

Without a cross-provider launch, run the tier on your own provider.

To propose a roster, ask each runtime: T3 Code's `orchestrator_capabilities`, Claude
Code's `/model` (it takes `opus` or a full id), `codex --help`.

### Claude Code sub-agents

Claude Code's Agent tool sets a sub-agent's effort only when instructions
explicitly ask for it, and this is that instruction: on every dispatch of an
AEP agent, pass `effort` at its level, lowered to the cap
(`[[skills/effort/levels]]`), and `model` as `aep route` picked it. A sub-agent given
none runs at its parent's, unless its definition sets
one: the plugin's reviewer carries high, its scout and lookup medium. Leave `CLAUDE_CODE_EFFORT_LEVEL` unset: it wins.

Its auto mode judges a call by reading it, so write edits and deletes it can read:
the edit tool, not a script that rewrites files; full literal paths, not variables or
patterns; one act to a command. A workflow (`ultracode`) runs only when the human asks.

## A thread's name

A thread is named as `aep open` and `aep status` say: its effort's number, or
its vision, then the subject in general words, `#12 · CSV export`. The subject
is the `title:`. Set it at the start and when that changes, never for a step or a state. `aep review`, `close` and `land` print it as `thread`: match it.

| Tool | Set it |
| --- | --- |
| T3 Code | `title` at `t3_thread_launch`; later and for your own thread, `t3_thread_update` with `action: "rename"` |
| Claude Code | AEP's hook, as a session starts in the worktree, unless the person named it; `claude --name "<name>"` at launch |
| Codex | none found in codex-cli 0.179.0: say the name in your first line |

## A visual in the chat

| Runtime | Show it |
| --- | --- |
| T3 Code | `html_render`, `height` 1000: a script's page by its `path` in a full-access thread, else as `html`, from `--html`; an explanation straight into `html`, with no `html_preview` |
| Claude Code, app or terminal | a private artifact: `publish_files` with the file `aep` names, as `index.html`, over the last one of that title (`list_artifacts` has its `slug` and version), then its link. An explanation too: `aep page explain --input <file>` first. Without that tool, the Markdown |
| any other | its own inline render, if it has one |

A written-out page is short: never swap it for text. Without any
render, the text bars carry it (`[[skills/write/visuals]]`).

## Waiting on a pull request's checks

Under T3 Code, `watch_pull_request`, then end the turn; it wakes you.
Elsewhere, `gh pr checks <branch> --watch`. Your own long run goes in the background (T3 Code:
`t3_background_wait`).
