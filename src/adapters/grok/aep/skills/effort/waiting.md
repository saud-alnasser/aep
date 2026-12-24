---
use-when: "an effort needs something another one makes, two efforts change the same files, a merge of the base conflicts, everything seems to wait for one effort, or several are open and one has to go first"
---

# Waiting for another effort, and merging beside one

Two facts that look alike and are not:

- **Needs**: this effort cannot be finished without something another one makes, a
  type, an endpoint, a decision. Name the thing.
- **Overlaps**: both change some of the same files. That is no reason to wait.
  Whoever lands second merges, with both intents in front of them.

Nearly the same work is the exception: two efforts that change mostly the same
files for the same purpose should be one, or one after the other. The catch-up
names such a pair.

## Before you wait

Do every check that does not need it. Then see whether the need can go:

- **Copy it in**: a small piece, taken from the other branch as it is. The merge
  finds the same lines twice.
- **Cut it loose**: the piece alone lands first, as an effort of its own.
- **Follow up**: land without it, and do that part after.

## Wait

```
node .aep/scripts/aep.mjs wait <effort> --for <other> --needs "<what it gives>" --then "<what you do next>"
```

Then end the turn. No loop, no timer, no look at git: landing the other prints the
message that wakes this thread, and a heartbeat, where one runs, looks again. It says at
once where the other already landed, and refuses a circle, naming it.

Woken: `aep wait <effort> --done` says what landed and which files both change. Merge
the base in, see that it gives what you waited for, and go on.

When your own landing prints `wakes`, send each thread its message, word for word.
Merged by hand, on the forge? `aep close <effort>` tidies and prints them.

## What goes first

Nothing stands still while other work is ready, and nothing is started in place of finishing:

1. What others wait for.
2. What is nearly done: merge what is ready before opening more.
3. What is ready to start, side by side where it is independent. It is never held back to save usage.

Pause an effort only where it truly has to wait, never because another looks better. Leave it
so that it resumes cheaply: committed, its spec ticked as far as proven, and `aep wait` or `aep note`
saying what comes next. Come back as soon as it can go on: every one started is finished, or the human
is told why not. More paused than moving means too much was started: open nothing new until
some have landed. One heavy build or test at a time where they share a computer.

## Second to land

`aep land` merges the base in. `.aep/index.md` is written from the files, so it is
settled for you. For a real conflict:

1. Read the other effort's spec and its pull request: what did it mean to do?
2. Keep both intents. Where they cannot both hold, the vision decides, or the human
   where there is none; never drop theirs in silence.
3. Run the tests of what both changed, not only of the lines that conflicted: a
   clean merge can still be wrong.
4. Write one line under `# Decisions`: what conflicted, and how you settled it.

## When everything waits for one

The catch-up says so. Ask of each wait the three questions above, and send that one
effort whatever would finish it sooner. A large effort that holds the others is
often two: what they need, and the rest.
