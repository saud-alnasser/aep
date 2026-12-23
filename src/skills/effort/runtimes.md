---
use-when: "setting a level or a model, naming a thread, showing a visual, asking or reporting in a Claude project, waiting on checks, or launching an agent on another provider, in the runtime you are in"
---

# Runtimes: one set of rules, each tool's controls

Only this page, the vision's three (`skills/vision/`) and `[[skills/catchup/timers]]` name one runtime's tools. Lacking a control, take
the fallback, or your own provider and model.

## A skill's command, and the roles

These pages write a command as Claude Code takes it.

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

`aep launch` sets the level, model and name of a thread it starts.

## Model

Pass the model `aep route` picked (`[[skills/learn/models]]`).

| Tool | Set it |
| --- | --- |
| Claude Code, a session | `claude --model <model>` at launch; `/model` in a session |
| Claude Code, a sub-agent | the Agent tool's `model` parameter; its `web-fetch` and `Explore` need one too |
| T3 Code, a thread | `model` in the same `modelSelection` |
| T3 Code, another provider | `delegate_task`, after `orchestrator_capabilities` lists the providers and models |
| Codex | `codex -m <model>`, or `model` in `config.toml` |

To propose a roster, ask T3 Code's `orchestrator_capabilities`, Claude
Code's `/model` (it takes `opus` or a full id), `codex --help`.

### Claude Code sub-agents

The Agent tool sets a sub-agent's effort only when instructions
ask for it; this is that instruction: on every dispatch of an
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
is the `title:`. Set it at the start and when that changes, never for a state. `aep review`, `close` and `land` print it as `thread`: match it.

| Tool | Set it |
| --- | --- |
| T3 Code | `title` at `t3_thread_launch`; later and for your own thread, `t3_thread_update` with `action: "rename"` |
| Claude Code | AEP's hook, as a session starts in the worktree, unless the person named it; `claude --name "<name>"` at launch |
| a Claude project's thread | `rename_thread`, once its effort has a number |
| Codex | none: say it in your first line |

## A visual in the chat

| Runtime | Show it |
| --- | --- |
| T3 Code | `html_render`, `height` 1000: a script's page by its `path` in a full-access thread, else as `html`, from `--html`; an explanation straight into `html`, with no `html_preview` |
| Claude Code, app or terminal | a private artifact: `publish_files` with the file `aep` names, as `index.html`, over the last one of that title (`list_artifacts`), then its link. An explanation too: `aep page explain --input <file>` first. Without that tool, the Markdown |
| a Claude project's thread | see below |
| any other | its own inline render, if it has one |

No render: the text bars (`[[skills/write/visuals]]`).

## In a Claude project

The human talks to the project's conversation, not to its threads. Put a question
in your report, as `aep page needs` words it; the answer comes back to you. Only a grant
is asked here. AEP's reports go in whole, in Markdown: the conversation draws from them.
Asked here, draw as HTML in a message (`post_widget`).

## Waiting on a pull request's checks

Under T3 Code, `watch_pull_request`, then end the turn; it wakes you.
Elsewhere, `gh pr checks <branch> --watch`. Your own long run goes in the background (T3 Code:
`t3_background_wait`).
