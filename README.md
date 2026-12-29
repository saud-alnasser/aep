# AEP

AEP helps Claude Code build what you asked for, by your rules, without losing your work.
Claude works its own way. AEP does three things:

- **It keeps your rules in view.** One short page, your wishes and the project's rules are
  there from the first word, and again after a long chat is shortened.
- **It remembers the job.** Larger work has one page: the goal, the limits, how we will see
  that it is right, what was decided, what is next. That page comes back too.
- **It holds the few things that can't be taken back.** Deleting the only copy, a release,
  money, someone else's project, a key leaving your computer: these wait for your yes.

## How a job goes

You say what you want. A small fix is simply done. For new or large work Claude asks a few
questions first, only where your answer changes the result; "you decide" is an answer. Then
it works in a folder and on a branch of its own, so that two chats never collide: it builds, uses it once as you wrote it,
runs the project's own check and brings it into main. In a project that is live or that others
use, only small, harmless changes go in by themselves; you choose up to which risk. Risky or
large work gets one look by an agent that didn't make it.

## Put it in, take it out

You need Claude Code, Git and Node 22 or newer. In a clone of this repository:

```
node v6/setup.mjs           # put it in; again after an update
node v6/setup.mjs --away    # take it out; your wishes and notes stay
```

It counts from your next chat on. Once a day a new chat reads one public line on GitHub to see
whether a newer AEP is out, and tells you. It sends nothing about you, and updates nothing by itself.

## Where things are

| Place | Is |
| --- | --- |
| `~/.aep/wishes.md` | how you always want things, in every project |
| `~/.aep/notes/` | what is worth knowing in every project |
| `.aep/rules.md`, `.aep/project.md` | a project's own rules, how far along it is, and its goals |
| `.aep/jobs/` | one page for each larger job |
| `.aep/notes/` | what the next agent would have to find out again |
| `.aep/scratch/`, `.aep/worktrees/` | tries and work folders of a job; gone when it is in main |

A project needs no `.aep/` for AEP to work by its rules. Where there is one, its `format:`
line says how the files are to be read, so that anybody's AEP can.

Two headings are worth having: `## principles` in a project's rules decides when two ways are
possible, and only where it says nothing the one in your wishes does; `## goals` in `project.md` says how one sees that the project goes
well. Claude drafts both when you ask, and you correct them.

These are plain text files. You can read and change every one of them.

## More, if you want it

- **From version 5:** `node v6/setup.mjs --from-5 <project>` moves the project over. Where files
  outside `.aep/` name version 5, it first shows them, and moves with `--go`; `--to-5` brings it back as it was.
  Claude then names each open issue and pull request that still speaks of version 5; labels stay.
  A project that stays on version 5 is written down with `--stay-5 <project>`: there version 5
  works alone, as before: 6's page doesn't count and its walls are silent. From a chat there, a file of another project named by its
  full path is not looked after.
- **A lock on GitHub:** `node v6/setup.mjs --lock <project>` shows which of GitHub's own
  rules would protect the project. `--put` sets them, after your yes.
- **A private page for chats:** chats and cloud threads can't read your computer. A page on
  Claude that only you can see holds copies for them, and your computer keeps it true. Say
  "set up the private page". What stands under a heading `private` never goes there.

## What it can't do

- The stops on your computer catch the usual accidents and are no guarantee. They read the
  command only: what a script or a program does inside itself, such as `node -e`, a formatter or
  `sed -i`, they don't see, and nor do they know every command that costs money. Keep a copy of what you can't lose.
- A yes counts only as a short plain answer right after the question, for that very command,
  once. Anything else, and it asks again.
- That a failed check stops a merge is a rule Claude follows, no program. GitHub holds it for
  certain, with the lock, where a project's checks run there.
- A forced push is asked about only where commits known here would be lost: what was last fetched
  from a server with a name of its own. An address or a pattern in the push isn't followed.
- In a cloud thread nothing stops a command. There the rules hold, and the lock on GitHub.
- A line that somebody changed on the private page is put right when your computer next sends
  something there, not at once.
- The lock can be opened by whoever uses your sign-in, and so by an agent on your computer.
- It is made for Claude Code. In another tool the pages work, since they are plain text: have it
  read `v6/pages/aep.md` first. The programs, and so the stops and what comes back after a long
  chat is shortened, don't.
- Nothing is cleared away by a program. Claude removes a finished job's work folder with Git,
  after a look at what is only there.
- Your wishes and notes stand on this computer alone. AEP makes no copy of them elsewhere.
- Tried on Windows only so far.

## Version 5

Version 5 is still here and works as before, also for Codex, Antigravity and Grok Build:
[what it is](VERSION-5.md), [how to install it](INSTALL.md). A project stays on it until
you move it; put version 6 in beside it, and `--stay-5` above keeps the two apart.

[How version 6 is built](v6/specs.md) · [Changelog](CHANGELOG.md) · [Report a security hole](.github/SECURITY.md)

Apache 2.0. See [LICENSE](LICENSE).
