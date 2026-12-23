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

What the vision's thread puts in its report, one for each effort to start. `{{on}}` is the
model and level `aep route` picks for that effort:

```start
Start: a new thread, "{{name}}", {{on}}on my computer, in {{main}}, with this message: Run `node .aep/scripts/aep.mjs launch {{effort}} --brief --app claude-projects` there, and do what it prints.
```

## A Claude project's instructions

An overview, never orders: how to run its threads is the project's own strength, and each
thread reads the rules in the folder. Claude gives the same text to the project's conversation
and to every thread, so it says which of the two it speaks of. What one start or report needs,
that report says itself, so a release changes nothing here but its lists, each handed over again
only when it changed: `{{skills}}`, each skill by its page's own heading, and the three parts
below, `{{pages}}`, `{{models}}` and `{{preferences}}`. `{{about}}` is what `AGENTS.md` opens
with, never a line about AEP.

```project
This project builds {{project}}. It lives on my computer, in {{main}}, and all its work happens there: I use no cloud threads for it.

{{about}}

The folder runs on AEP, a way of building software with agents that keeps its plans, decisions and progress there as files. Every thread reads AGENTS.md and AEP's rules when it starts, so it knows how to work here and only needs to hear what is wanted.

The project's own conversation orchestrates in its own way and leaves the work itself to threads; a thread does the work it was given. That conversation cannot open the folder. A thread tells it what a page there says, and one that runs /aep:catchup what is open, what changed and what waits for me.

{{pages}}

Work starts in one of three ways: a prototype, to try an idea before it is built; an effort, for one change; a vision, for something bigger. A vision's thread asks me what I want, plans it, and says which efforts can start, each in a thread of its own.

What a thread can run:

{{skills}}

{{models}}

{{preferences}}

What may merge, and what a thread may do without asking, I settle with AEP in the threads. So a question about the work goes to the thread that has it, and comes to me where that thread says it needs me. Their reports say what comes next and what needs me; how you run them is up to you.
```

A part with nothing in it is left out, and AEP finds one again by the words it opens with.

Where that conversation reads for itself what every agent here reads, so that none of it is
written a second time. The other two parts are what no forge has:

```pages
The project's own conversation reads what agents here read, on the web and as last merged: first AGENTS.md, which leads to the rest, then AEP's rules, with who decides what, then the index, which gives every page with when it applies, and from there what fits. It reads them to know the project and keep to its rules as it starts threads and answers them. What they ask of the agent that does the work, such as running commands or opening an effort, is for the threads. Any other repository of mine is read the same way, from its own AGENTS.md. What does not open there, as in a private one, a thread reads out.

{{lines}}
```

The human's roster, with only what a Claude thread can run:

```models
Each kind of thread has its own model and effort, from the roster I keep on my computer. I ask for these whenever a thread starts, over the default in the project's settings. A `Start:` line names its own, worked out for that one effort.

{{lines}}
```

Their dated preferences, the general ones first:

```preferences
How I like to work, from my AEP settings. Threads read these there; the project's conversation goes by them too, and where two differ the later one holds.

{{lines}}
```
