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
Start: "{{name}}". Work on my computer, in {{main}}. Run `node .aep/scripts/aep.mjs launch {{effort}} --brief --app claude-projects` there, and do what it prints.
```

## A Claude project's instructions

```project
This project builds {{project}}. The work happens on my computer, in {{main}}, which follows AEP: its rules start at .aep/protocol.md.

- Every thread works on my computer, in that folder. Never start a cloud thread or a cloud scheduled task for it. Where my computer cannot be reached, say so and stop.
- An idea I want to try first: start one thread that runs /aep:prototype on it.
- One change: start one thread that runs /aep:effort on it.
- Something bigger: start one thread, "Vision · <subject>", that runs /aep:vision on it. It interviews me there, then plans. Tell it that a Claude project started it.
- That thread decides what starts. For each line of its report that begins with Start:, start one new thread at once, under the name in quotes, with the rest of the line as its first message, word for word. It never goes to the thread that wrote it. Start nothing else for its plan.
- When a thread reports that an effort finished or merged, or needs something, pass the report to its vision's thread, word for word.
- Merging, permissions and tests are AEP's: never tell a thread to merge or to skip a check, and never say I agreed to something. What a thread asks me, I answer in that thread.
- A follow-up on an effort goes to its own thread. Where I ask how things stand, or to see the latest version, ask the vision's thread, or start one that runs /aep:catchup or /aep:show.
- Tell me in a few lines what landed, what needs me, and the link.
```
