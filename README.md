<p>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/readme/letters-dark.png">
  <img src=".github/readme/letters-light.png" width="100%" alt="AI agents, by your rules. The letters A, E and P are drawn as what AEP does. A, an easel with a page on it: keeps your rules in view. E, a list with two of three points done: remembers the job. P, a sign with a raised hand: waits for your yes.">
</picture>
</p>

**AEP, the Agentic Engineering Protocol, is for anyone who hands work to AI agents and wants the last word.** It keeps
your rules in front of the agent, brings the job back after a long chat, and carries what you order to its end. It stops only before
lasting harm that you didn't order: a release, money, someone else's project, a key leaving your computer, data that has no copy.

### Start

It runs in Claude Code. You also need Git and Node 22 or newer. In a clone of this repository:

```sh
node setup.mjs
```

It works from your next chat on, in every project. There are no commands to learn and nothing to set up: use Claude as
before, and say what you want. Run it again after an update. With `--away` it goes, and your wishes and notes stay.
Tried on Windows only so far.

### A job, from your words to main

<p>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/readme/job-dark.png">
  <img src=".github/readme/job-light.png" width="100%" alt="You say what you want. It gets its own branch. The agent tries and checks it. It is in main.">
</picture>
</p>

A small fix is simply done, and counted. For new or large work the agent first asks what would change the result, and "you decide"
is an answer. Each job has a folder of its own, so two chats never collide, and nothing of it is left once it is in main.

**A product goes by iterations,** each one goal that you and the agent agree on. From a rough idea the agent asks a little, builds something to try, and lays out what this
iteration will do, with what you didn't think of. You agree to it; how it is done is the agent's. A wish on the way goes to the next one, "do this
first" goes to the top, and "how far are we?" is counted, never guessed. What was accepted stays, and is changed only on purpose.

**Every feature is written down and kept true,** by whoever changes it and once more by the one who looks at the end; also one that an agent added by itself. The board marks that one as its own idea. You don't
want it: say "remove it".

**You aren't asked about a merge that can hurt nobody.** In your own project that nobody uses yet, everything that passed its check goes in. The more people
depend on it, the more waits for you: live and used, all of it, but for low risk that waits in main for a release. Written nowhere: the agent looks, and a version that is out counts as people who use it. Somebody else's project waits, unless you ordered it.
Every change that isn't small gets one look by an agent that didn't make it.

### The board

<p>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/readme/board-dark.png">
  <img src=".github/readme/board-light.png" width="100%" alt="The board of an invented bakery shop, 2 of 8 done. Above, a line of the iterations: older ones, 2.0.0, the one now, and what comes later. Below, cards in four columns: Next, Working, Checking, Done. Small robots show who is building, researching, checking or repairing, and one mark shows an agent's own idea. The card Pay by card needs your feedback.">
</picture>
</p>

Say "show me the board". The cards move by themselves as the work goes on, and showing it uses no tokens.

<details>
<summary><b>What you can do on it</b></summary>

- **Answer what waits for you.** It opens beside the cards: pictures, a page, a question. You answer one after the other, and it
  goes to the chat as one message.
- **Open your app** with the play button. It can also start it, once you allowed the command.
- **Open the chat** that works on a card, with a press on it.
- **See it in a Claude project,** under +, Custom view, on your phone too. Say "set up the Board for this project" once; from then on your
  computer keeps it up to date while chats work, without tokens. What chats in the cloud do shows once it is in main.

</details>

### In somebody else's project

A project that doesn't use AEP stays as it is. Its plan, features and jobs stand in your own `~/.aep/outside/`, and nothing of
AEP goes into it. Its own rules come first: branches, commits and texts take its form, that an agent helped is said openly, and nothing is sent that you didn't order.

### With another tool

AEP is made for Claude first. Most of it is plain text, so another agent can work by it too: have it read `pages/aep.md` in
this repository before it starts. Nobody has tried that yet.

| | Claude Code | Another tool |
| --- | --- | --- |
| The way of working, and all files | yes | yes |
| The board: plan and progress | yes | `node board.mjs <project>` |
| The board: who is at work | yes | no |
| A stop before what can't be taken back | a program holds it | only a rule, which an agent can miss |
| Your rules and the job back after a long chat | by itself | have it read them again |

<details>
<summary><b>Where your files are</b></summary>

Plain text, and you can read and change every line.

```
~/.aep/                in every project
  wishes.md              how you always want things
  notes/                 what is worth knowing

<project>/.aep/        in one project; it works without, too
  rules.md               its own rules
  project.md             how far along it is, its goals, its check
  finish.md              what this iteration must do, and what comes later
  features/<area>/       a page for each thing it already does, and how that was shown
  iterations.md          a line for each accepted iteration, and the version it went out as
  jobs/                  a page for each job: a line for a small one, else goal, limits, proof, decisions
  notes/                 what the next agent would have to find out again
  scratch/  worktrees/   tries and work folders; gone when the job is in main

~/.aep/outside/<name>/ the same pages for a project that doesn't use AEP
```

Two headings are worth having, and the agent drafts them when you ask. `## principles` in the rules decides when two
ways are possible; where it says nothing, the one in your wishes does. `## goals` in `project.md` says how one sees that
the project goes well. The `format:` line there tells anybody's AEP how to read the files.

</details>

<details>
<summary><b>Extras: a lock on GitHub, a private page, updates</b></summary>

- **A lock on GitHub.** `node setup.mjs --lock <project>` shows which of GitHub's own rules would protect the
  project. `--put` sets them, when you order it.
- **A private page.** Chats and cloud threads can't read your computer. A page on Claude that only you can see holds
  copies for them, and your computer keeps it true. Say "set up the private page". What stands under a heading
  `private` never goes there.
- **Updates.** Once a day a new chat reads one public line on GitHub to see whether a newer AEP is out, and tells you once for each.
  It sends nothing about you, and updates nothing by itself.

</details>

<details>
<summary><b>What it can't do</b></summary>

**The stops are no guarantee**

- They catch the usual accidents on your computer. They read the command only: what a script does inside itself, such as
  `node -e`, a formatter or `sed -i`, they don't see, and they don't know every command that costs money. Keep a copy of
  what you can't lose.
- What an agent keeps for itself in `scratch`, `worktrees` and `held` it clears without asking. Something of yours
  comes in there as a copy only, or under `held/theirs-…`, which nobody clears. A move inside a script isn't seen.
- What a command would lose for good is kept first, in `~/.aep/held/kept-…` and, for commits, in the project's own Git: 2 GB at most, for thirty days; where that room runs out the oldest goes sooner, never in its first week. What is larger, the agent sets aside or leaves. Packages and what a build
  made are not. A database or a server has no copy, so that waits unless you ordered it.
- An order is your own sentence, and the agent names it. A program sees whether you wrote it, not whether you meant that very step.
- A failed check stops a merge where `project.md` names the check and the merge goes through the agent on this computer.
  A merge that you press on GitHub is held by GitHub's own lock only.
- A forced push is looked at only where commits known here would be lost: what was last fetched from a server with a
  name of its own. An address or a pattern in the push isn't followed.
- A stop that gets no answer in time holds the command and says so. One that is broken has Claude Code ask you.
- In a cloud thread nothing stops a command. There the rules hold, and the lock on GitHub.
- Whoever uses your sign-in can open that lock, and so can an agent on your computer.

**The rest**

- The list of what a product does is held against its pages, commands, settings and saved data before an iteration closes. How
  something behaves inside one of them it can't see, and it can't promise to find all you forgot.
- Your wishes and notes stand on this computer alone. AEP makes no copy of them elsewhere.
- The board knows who is at work only from chats of Claude Code on this computer. What it can't know surely it leaves out.
  Your answers there are copied for you to paste, since a page on your computer can't write into a chat. In a Claude project they go by themselves.
- No program clears anything away. The agent removes a finished job's work folder with Git, after a look at what is only
  there.
- A line that somebody changed on the private page is put right when your computer next sends something there, not at once.

</details>

<details>
<summary><b>Coming from version 5</b></summary>

Version 5 has left this repository and gets no more changes. [Its last state](https://github.com/saud-alnasser/aep/tree/267d7f73ffd11f865cbf526ed2557470182c2891)
stays, also for Codex, Antigravity and Grok Build. A project stays on it until you move it, and its plugin for Claude Code works on.

- **Move a project:** `node setup.mjs --from-5 <project>`. Where files outside `.aep/` name version 5, it shows them
  first, and moves with `--go`. The agent then names each open issue and pull request that still speaks of version 5;
  labels stay. It also switches version 5's plugin off, in this project's `.claude/settings.json` alone. A chat that is
  open there keeps version 5 until you close it and start anew. `--to-5` takes back what the move wrote and no longer
  switches the plugin off; what was reworded by hand since stays, until its commit is taken back.
- **Keep one on 5, with version 6 beside it:** `node setup.mjs --stay-5 <project>`. There version 5 works alone: 6's
  page doesn't count, and its stops are silent. From a chat there, a file of another project named by its full path is
  not looked after.

</details>

[What it does](.aep/features) · [How it is built](CONTRIBUTING.md) · [Changelog](CHANGELOG.md) · [Report a security hole](.github/SECURITY.md) · [Apache 2.0](LICENSE)
