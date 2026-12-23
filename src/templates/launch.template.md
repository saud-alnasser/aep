---
use-when: "changing what an effort's thread is told as it starts, or the instructions a Claude project is given"
---

# Template: launch

`aep launch <effort>` fills the message in for the app it runs in, and `aep
project` prints the instructions. A brief stays out of both: it lives in the
effort's spec and its vision. After `/goal` stands when the thread may stop: without
its second half, one that can only wait is sent back to work over and over.

## The message

```text
/goal Effort {{effort}} is closed by `aep land` or `aep close`, every check in its spec.md that is not marked human: ticked with evidence or closed with --stop naming what only the human can settle, and its report is given. Or it waits: its last message names what for, as `aep wait` or its "needs:" says, and nothing else of it can be done until then.

Run /aep:effort on {{effort}} in this folder, {{surface}}. {{vision}}You own the design and the build. Never ask the human: decide, and record it under # Decisions.

You own this effort's pull request: create, watch and merge it from here. {{report}}
```

## The report

Of the vision's own thread, in T3 Code:

```t3code
The vision thread is your commander: when you need something only the human gives (a permission refused, a grant missing), send it "Effort {{effort}} needs:" and what, carry on with what you can, and end the turn when nothing is left; its answer wakes you. Send with t3_thread_send (load it first if it is deferred), threadId "{{to}}", environmentId "{{environment}}", mode "queue". Report the same way, "Effort {{effort}} finished:" with the outcome, the pull request, and # Needs you, once `aep land` has closed the effort, and again once it merged; your last action, whatever the outcome, is this report.
```

In Claude Code:

```claude-code
The vision's session is your commander: when you need something only the human gives (a permission refused, a grant missing), send it "Effort {{effort}} needs:" and what, carry on with what you can, and end the turn when nothing is left; its answer wakes you. Send with SendMessage (load it first if it is deferred), to "{{to}}". Report the same way, "Effort {{effort}} finished:" with the outcome, the pull request, and # Needs you, once `aep land` has closed the effort, and again once it merged; your last action, whatever the outcome, is this report.
```

With no vision, or in a Claude project:

```alone
Your last message is your report: "Effort {{effort}} finished:" with the outcome, the pull request, and # Needs you; or "Effort {{effort}} needs:" and what only the human can give, once nothing else is left to do.
```

## The line for a Claude project

What the vision's thread puts in its report, one for each effort to start:

```start
Start: a new thread, "{{name}}", on my computer, in {{main}}, with this message: Run `node .aep/scripts/aep.mjs launch {{effort}} --brief --app claude-projects` there, and do what it prints.
```

## A Claude project's instructions

An overview, never orders: how to run its threads is the project's own strength, and each
thread reads the rules in the folder. What one start or report needs, that report says
itself, so a release has nothing to change here. `{{about}}` is the first paragraph of
`AGENTS.md`.

```project
This project builds {{project}}. It lives on my computer, in {{main}}, and all its work happens there: I use no cloud threads for it.

{{about}}

The folder runs on AEP, a way of building software with agents that keeps its plans, decisions and progress there as files. Every thread reads AGENTS.md and AEP's rules when it starts, so it knows how to work here and only needs to hear what is wanted.

What a thread can run:

- /aep:prototype: a rough version of an idea, to try before it is built.
- /aep:effort: one change, from its plan to tests, review and merge.
- /aep:vision: something bigger. It asks me what I want, plans it, and says which efforts can start, each in a thread of its own.
- /aep:catchup: where everything stands. /aep:show: the latest version, to try. /aep:explain: anything, in words and drawn.

What may merge, and what a thread may do without asking, I settle with AEP in the threads. Their reports say what comes next and what needs me; how you run them is up to you.
```
