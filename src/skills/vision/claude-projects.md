---
use-when: "running /aep:vision in a thread of a Claude project, or the human wants a project on this repository, or to move a vision into or out of one"
---

# Vision in a Claude project

A Claude project is one conversation that starts threads and follows them. It runs
in Anthropic's cloud and cannot read this computer; its threads can work here. So
each does its part: **the project starts and follows, this thread plans, AEP keeps the
grants, the checks and the merge.**

AEP sees that a project started a thread by how its first message opens. Claude does not
document that, so the commands below say it too, with `--app claude-projects`.

## Set one up

Once, by the human, in the Claude app; give them these steps:

1. Settings, Code: **Use Remote Control from your phone and other devices** on
   "Continue and start new sessions", and this folder under **Folders**.
2. Projects, **New project**. Under Context, **Link local folder**: this folder. No
   repository, which would invite cloud threads, and no goal: the vision holds it, and
   a second one starts work of its own.
3. In the project's own chat: "Start a thread on my computer, in <this folder>, that runs
   `node .aep/scripts/aep.mjs project` and reports what it prints, word for word. Save that
   as this project's instructions." Or paste it under General, **Project instructions**.
   `aep take` says when a later release changed them.
4. Its settings, General, **Threads**: the model and level their roster gives a builder. It is one for
   all, so an effort that needs another says so in its report. **Coordinator**: the
   model of their roster's vision role. A cheaper one only
   once the project's Usage shows its share is large.
5. Environment: this folder stands under "Folders Claude can use without asking".

Threads here do not load its memory: what should last goes to `.aep/`
(`[[skills/learn]]`).

Nothing in a project forbids a cloud thread; the instructions ask for none. A thread
here shows a laptop. One that does not is stopped, and its work done here.

## This thread

It works in the main checkout, and starts nothing itself:

1. A new vision: the interview, the vision and the map, as ever; the human answers in
   this thread. One that exists: read it.
2. `aep take <slug> --app claude-projects`, once its file is there.
3. `aep open <slug> --vision <vision>` for every ready effort, then `aep launch
   <effort>`, which prints a `Start:` line.
4. **End your report with those lines, as they stand.** The project's conversation starts
   one new thread for each. End your turn. A `Start:` line sent back to you is not yours to
   build: tell the project it needs a new thread.

Each new thread asks `aep launch <effort> --brief` what it is, and works in the effort's
worktree as any effort does. It goes there with `cd`: Claude's own tool for moving asks the
human every time, auto mode or not.

## Collect

The project passes on what a thread reports. On each: reconcile from the state
(`aep status`, the forge), do what landing asks, and report again, with a `Start:` line for
what became ready. For one that needs something, answer in the report, by the effort's name,
and the project carries it over. What waits for a prompt in a thread, only the human's
click there settles. Where nothing arrives, the human says "carry on" here: the state
tells the rest.

Report in a few lines: the project's conversation reads every one, on the same plan. A
report the human should see is a page (`[[skills/effort/runtimes]]`): give its link,
which the project passes on, and never the page's words again.

## Heartbeat

None: the project follows its threads and says when one stops, and it continues them
after a usage limit unless the human turned that off. Never schedule one in a
project: its scheduled tasks run in the cloud.

## What bites

- **The computer asleep, or the app closed**: its threads stop until it is back.
- **Auto-fix**: a thread that opened a pull request may be woken by its checks and
  its comments, and pushes fixes. It is the effort's own thread, so that is its work;
  `aep land` still decides the merge.
- **A worktree the project made** for a thread is fine: `aep open` works in the one it stands in.

## In and out

`/aep:vision <slug>` in the other app takes the vision over (`[[skills/vision/orchestrating]]`).
