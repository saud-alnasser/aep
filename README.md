<p>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/readme/letters-dark.png">
  <img src=".github/readme/letters-light.png" width="100%" alt="AI agents, by your rules. The letters A, E and P are drawn as what AEP does. A, an easel with a page on it: keeps your rules in view. E, a list with two of three points done: remembers the job. P, a sign with a raised hand: waits for your yes.">
</picture>
</p>

**AEP, the Agentic Engineering Protocol, is for anyone who hands work to AI agents and wants the last word.** It keeps
your rules in front of the agent, brings the job back after a long chat, and has the agent wait for your yes before
what can't be taken back: a release, money, someone else's project, a key leaving your computer, deleting the only copy.

### Start

Version 6 runs in Claude Code today. You also need Git and Node 22 or newer. In a clone of this repository:

```sh
node v6/setup.mjs
```

It works from your next chat on, and there are no commands to learn: say what you want. Run it again after an update.
With `--away` it goes, and your wishes and notes stay. Tried on Windows only so far.

### A job, from your words to main

<p>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/readme/job-dark.png">
  <img src=".github/readme/job-light.png" width="100%" alt="You say what you want. It gets its own branch. The agent tries and checks it. It is in main.">
</picture>
</p>

A small fix is simply done. For new or large work the agent first asks what would change the result, and "you decide"
is an answer. Each job has a folder of its own too, so two chats never collide.

**A product has a finish line.** From a rough idea the agent asks a little, builds something to try, and lays out what this
iteration will do, with what you didn't think of. You agree to it. A wish on the way goes to the next one, "do this
first" goes to the top, and "how far are we?" is counted, never guessed. What was accepted stays, and is changed only on purpose.

Say "show me the board", and a page on your computer shows each line of it as a card: Next, Working, Checking, Done. The cards
move by themselves as the work goes on, whichever work folder it is in. What waits for you opens beside them: pictures, a page, a
question. You answer one after the other, and it goes to the chat as one message. Showing it uses no tokens. Its play button opens your app, and can start it once you allowed the command.
In a Claude project it stands under +, Custom view, on your phone too, once you allowed your computer to send it.

In a project that is live or that others use, only small, harmless changes go in by themselves, and you set the limit.
Every change that isn't small gets one look by an agent that didn't make it.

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
  features/              a page for each thing it already does, and how that was shown
  iterations.md          a line for each accepted iteration, and the version it went out as
  jobs/                  a page for each larger job: goal, limits, proof, decisions, what is next
  notes/                 what the next agent would have to find out again
  scratch/  worktrees/   tries and work folders; gone when the job is in main
```

Two headings are worth having, and the agent drafts them when you ask. `## principles` in the rules decides when two
ways are possible; where it says nothing, the one in your wishes does. `## goals` in `project.md` says how one sees that
the project goes well. The `format:` line there tells anybody's AEP how to read the files.

</details>

<details>
<summary><b>Extras: a lock on GitHub, a private page, updates</b></summary>

- **A lock on GitHub.** `node v6/setup.mjs --lock <project>` shows which of GitHub's own rules would protect the
  project. `--put` sets them, after your yes.
- **A private page.** Chats and cloud threads can't read your computer. A page on Claude that only you can see holds
  copies for them, and your computer keeps it true. Say "set up the private page". What stands under a heading
  `private` never goes there.
- **Updates.** Once a day a new chat reads one public line on GitHub to see whether a newer AEP is out, and tells you.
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
- A yes counts only as a short plain answer right after the question, for that very command, once. Anything else, and it
  asks again. A picture that you send beside a yes in a project's own chat isn't seen.
- A failed check stops a merge where `project.md` names the check and the merge goes through the agent on this computer.
  A merge that you press on GitHub is held by GitHub's own lock only.
- A forced push is asked about only where commits known here would be lost: what was last fetched from a server with a
  name of its own. An address or a pattern in the push isn't followed.
- In a cloud thread nothing stops a command. There the rules hold, and the lock on GitHub.
- Whoever uses your sign-in can open that lock, and so can an agent on your computer.

**The rest**

- The list of what a product does is held against its pages, commands, settings and saved data before an iteration closes. How
  something behaves inside one of them it can't see, and it can't promise to find all you forgot.
- In another tool than Claude Code the pages work, since they are plain text: have it read `v6/pages/aep.md` first. The
  programs don't, and so neither do the stops, nor what comes back after a long chat is shortened.
- Your wishes and notes stand on this computer alone. AEP makes no copy of them elsewhere.
- The board knows who is at work only from chats of Claude Code on this computer. What it can't know surely it leaves out.
  Your answers there are copied for you to paste, since a page on your computer can't write into a chat. In a Claude project they go by themselves.
- No program clears anything away. The agent removes a finished job's work folder with Git, after a look at what is only
  there.
- A line that somebody changed on the private page is put right when your computer next sends something there, not at once.

</details>

<details>
<summary><b>Version 5, and moving from it</b></summary>

Version 5 is still here and works as before, also for Codex, Antigravity and Grok Build: [what it is](VERSION-5.md),
[how to install it](INSTALL.md). A project stays on it until you move it.

- **Move a project:** `node v6/setup.mjs --from-5 <project>`. Where files outside `.aep/` name version 5, it shows them
  first, and moves with `--go`. The agent then names each open issue and pull request that still speaks of version 5;
  labels stay. It also switches version 5's plugin off, in this project's `.claude/settings.json` alone. A chat that is
  open there keeps version 5 until you close it and start anew. `--to-5` takes back what the move wrote and no longer
  switches the plugin off; what was reworded by hand since stays, until its commit is taken back.
- **Keep one on 5, with version 6 beside it:** `node v6/setup.mjs --stay-5 <project>`. There version 5 works alone: 6's
  page doesn't count, and its stops are silent. From a chat there, a file of another project named by its full path is
  not looked after.

</details>

[How it is built](v6/specs.md) · [Changelog](CHANGELOG.md) · [Report a security hole](.github/SECURITY.md) · [Apache 2.0](LICENSE)
