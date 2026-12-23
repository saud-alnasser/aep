---
use-when: "running /aep:vision in a thread of a Claude project, or the human wants a project on this repository, or to move a vision into or out of one"
---

# Vision in a Claude project

A Claude project is one conversation that starts threads and follows them. It runs
in Anthropic's cloud and cannot read this computer; its threads can work here. So
each does its part: **the project starts and follows, this thread plans, AEP keeps the
grants, the checks and the merge.**

AEP knows a project's thread by how its first message opens, which Claude does not
document, so the commands below say it too, with `--app claude-projects`.

## Set one up

Once, by the human, in the Claude app:

1. Settings, Code: **Use Remote Control from your phone and other devices** on
   "Continue and start new sessions", and this folder under **Folders**.
2. Projects, **New project**. Under Context, **Link local folder**: this folder. No
   repository, which would invite cloud threads, and no goal: the vision holds it, and
   a second one starts work of its own.
3. In the project's own chat: "Start a thread on my computer, in <this folder>: where does
   it stand?" As the first thread stops, AEP has it hand the project its instructions to save,
   an overview without orders, and its cards (`[[templates/project.template]]`). By hand: what
   `node .aep/scripts/aep.mjs project` prints, under General, **Project instructions**.
4. Its settings, General, **Threads**: their roster's builder. **Coordinator**: its vision
   role; a cheaper one once Usage shows its share is large.
5. Environment: this folder stands under "Folders Claude can use without asking".

**Cards** are its own AEP, written from the real files. Asked for one, run
`aep project --cards` and attach what it writes; AEP says when one is out of date.

Threads here do not load its memory: what lasts goes to `.aep/` (`[[skills/learn]]`).

Nothing forbids a cloud thread; the instructions ask for none. Stop one that shows no laptop,
and do its work here.

## This thread

It works in the main checkout, and starts nothing itself:

1. A new vision: interview, vision and map, a round of questions to a report. One that exists: read it.
2. `aep take <slug> --app claude-projects`, once its file is there.
3. `aep open <slug> --vision <vision>` for every ready effort, then `aep launch
   <effort>`, which prints a `Start:` line with the effort's own model and level.
4. **End your report with those lines, as they stand.** Ask for each
   one's report back here. End your turn. A `Start:` line sent back to you is not yours to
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

No thread asks the human itself: say in the report what needs them, with what you
recommend, and the project asks and passes the answer on. Only a grant is asked in the thread.
Give AEP's own reports whole, in Markdown: the project draws from them (`[[skills/effort/in-a-project]]`).

## Heartbeat

None: the project follows its threads and says when one stops, and it continues them
after a usage limit unless the human turned that off. Never schedule one in a
project: its scheduled tasks run in the cloud.

## What bites

- **Computer asleep, or app closed**: its threads stop until it is back.
- **Auto-fix**: a thread that opened a pull request may be woken by its checks and
  its comments, and pushes fixes. It is the effort's own thread, so that is its work;
  `aep land` still decides the merge.
- **A worktree the project made** for a thread is fine: `aep open` works in the one it stands in.

## In and out

`/aep:vision <slug>` in the other app takes the vision over (`[[skills/vision/orchestrating]]`).
