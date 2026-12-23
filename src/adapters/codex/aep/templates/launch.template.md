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
only when it changed: `{{skills}}`, each skill by its page's own heading, and the three
parts below, `{{models}}`, `{{preferences}}` and `{{guides}}`. `{{about}}` is what `AGENTS.md` opens with, never a
line about AEP.

```project
This project builds {{project}}. It lives on my computer, in {{main}}, and all its work happens there: I use no cloud threads for it.

{{about}}

The folder runs on AEP, a way of building software with agents that keeps its plans, decisions and progress there as files. Every thread reads AGENTS.md and AEP's rules when it starts, so it knows how to work here and only needs to hear what is wanted.

The project's own conversation cannot read the folder, so this text lets it know AEP, the project and me as if it could. It orchestrates in its own way and leaves the work itself to threads; a thread does the work it was given. What does not stand here, a thread can tell it: /aep:catchup says what is open, what changed and what waits for me, and any page under .aep/ can be read and passed on.

Work starts in one of three ways: a prototype, to try an idea before it is built; an effort, for one change; a vision, for something bigger. An effort has a spec, which says what will be true and the checks that prove it; one thread builds it on a branch of its own, fresh eyes review it, and it ends as one pull request. A vision starts with questions to me and becomes a map of efforts and what each waits for, so those that wait for nothing run side by side; its thread hears what they report and names the next ones, with a `Start:` line for each. Done means a check that ran, with its evidence. What I allow without asking me, such as a merge once the checks pass, stands in the spec or the vision. What should last, a wish of mine too, a thread writes down under .aep/, where all of them find it.

What a thread can run:

{{skills}}

{{models}}

{{preferences}}

{{guides}}

AEP and the threads settle how the work is done: the design, names, tests and order, and its branches, issues and pull requests. Mine are what the product does and for whom, taste, what done means, and what cannot be taken back, such as a merge, a release or anything made public; what I already allowed of those, the threads know. So a question about the work goes to the thread that has it, and comes to me only where that thread says it needs me, with what it recommends.

Their reports say what comes next and what needs me; how you run them is up to you.
```

A part with nothing in it is left out. The models are the human's roster's, with only what a
Claude thread can run:

```models
Each kind of thread has its own model and effort, from the roster I keep on my computer. I ask for these whenever a thread starts, over the default in the project's settings; a `Start:` line names its own.

{{lines}}
```

Their dated preferences, the general ones first. AEP finds this part and the next again by
their first six words:

```preferences
How I like to work, from my AEP settings. Threads read these there; the project's conversation goes by them too, and where two differ the later one holds.

{{lines}}
```

The rules, contexts and references of the repository, and its product page, each by its own `use-when`:

```guides
What this project has written down for its agents, each with when it applies. A thread reads those that fit its work, and can say what one holds.

{{lines}}
```
