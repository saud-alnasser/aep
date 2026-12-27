---
use-when: "CI is slow or costs too much, the checks a merge waits for take over five minutes, or the human asks for faster or cheaper CI, or about another runner"
---

# Faster CI: twice as fast at least, aiming for four times

The same checks, sooner, for no more money. It is an effort of its own
(`[[skills/effort]]`), with the time from a push to its verdict in `measures:`.

## 1. Measure

- Take the last twenty finished runs of what a merge waits for, `gh run list
  --workflow <file> --json databaseId,createdAt,updatedAt,conclusion`, and one
  typical run's jobs and steps, `gh run view <id> --json jobs`.
- The time is the longest chain of jobs that wait for one another. Speeding up
  anything beside it changes nothing.
- Count the machine minutes too, as the host bills them. GitHub rounds each job up to
  a whole minute, so many small jobs can cost more than one.
- Note how many tests each run reports. The new one has to report as many
  for a change that reaches everything.

## 2. Take time out, the cheapest way first

| Look for | Do |
| --- | --- |
| one worker on a machine that has several processors | as many as it has (`nproc`); this saves time and money at once |
| work nobody reads | cancel the run a newer push replaced; run once for a commit, not for its push and its pull request both; test only the packages a change reaches, where the build tool knows them |
| work done before | keep dependencies and build output in the cache, by lockfile, written on the default branch so that every pull request can read it; drop a cache that takes longer than it saves |
| steps that need nothing from each other | side by side |
| one slow test | mend it: a fixed sleep, a server started for each test |
| a suite that is still the longest | deal it out over machines by measured time, not by number of files; stop where setting up is a third of a part |

Change one thing, push, read the run, and keep it only where it paid. Where twice as
fast is out of reach, say what holds it.

## 3. Prove it is the same check

- **The required check keeps its name.** A last job with that name `needs` every part,
  runs `if: always()`, and fails unless each `result` is `success`. Without that it is
  skipped when a part fails, and GitHub counts a skipped job as passed.
- A required workflow that `paths:` leaves out never reports, and the merge waits for
  good. Filter inside it.
- Break one test in one part on purpose: the required check goes red. Undo it.
- No test is dropped, retried until it passes, or moved behind the merge to look fast.
  One that fails only beside others shares something with them, a port, a file, a
  clock: give each its own.

## 4. A faster machine, only if they choose it

Come here once the rest is done and the processor is what holds it. Prices and sizes
change, so read the host's own pages today. Compare in a table:

- **what they have**, and what is free: on GitHub the standard machines cost nothing in a public
  repository, the larger ones always do;
- **their own computer as a runner**: no bill, but never for a public repository,
  where a stranger's pull request would run on it;
- **the host's larger machines**, and **other companies' runners**, such as Blacksmith,
  Depot, Namespace, RunsOn and Ubicloud.

For each: processors, the price of a month at the minutes you measured, what is free of
it, and who then sees the code and its secrets. Another company's own speed claims are
adverts: only a run of this project's checks tells.

Recommend what costs nothing where it reaches the goal. The table goes in the report as one
question. Sign up for nothing, install no app and point no job at a paid machine before
they picked it.

## Report

Before and after: the time, the machine minutes, the number of tests. Then what paid, and
what is the longest now.
