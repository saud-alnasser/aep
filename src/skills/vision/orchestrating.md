---
use-when: "a vision's efforts are launched, run in parallel, kept mergeable, or the vision is started or resumed with /aep:vision <slug> or /aep:vision #<parent issue>"
---

# Orchestrating a vision

The map, `aep status` and the tracker are the whole state. Read them each
time; never trust what a session remembers.

## The launch question

Ask it once, when the map is written, or when a session starts the vision
later. Two parts, each with your recommended answer:

- **Launch the ready efforts now?** Recommend yes.
- **May each effort merge itself once the repository's required checks pass?**
  Recommend yes where a ruleset requires a check on the default branch, and no
  where nothing gates it.

Record the second answer as `merge: auto` or `merge: human` in the vision file;
every draft spec copies it. On no to the first, stop, and say how to start
later: `/aep:vision #<parent issue>` or `/aep:vision <slug>`. If the human said
not to ask, launch with `merge: human` unless they granted more.

## Starting or resuming

`/aep:vision <slug>`, or `/aep:vision #<parent issue>` (its `AEP` block names
the vision file), in any session: read the state, mark in the map what merged,
closed or was claimed, ask the launch question if this session has not, and
carry on from the vision's launch step.

`/aep:vision #<n>` on an ordinary issue, one with no sub-issues and no
`vision:`, starts a new vision: the issue is the interview's brief, and it
becomes the vision's parent issue. Once the human agrees, rewrite its body to
the parent shape (`[[templates/issue.template]]`) and create the map's efforts
as its sub-issues. Never open a second issue for the same vision.

## Which efforts run

An effort is ready to launch when all of these hold:

- Every dependency has merged: those in the map, and every blocked-by issue on
  its sub-issue (`gh api repos/{owner}/{repo}/issues/<n>/dependencies/blocked_by`).
  Under `merge: human`, a dependency that closed but is unmerged can be stacked
  on with `--on` instead.
- Nobody has claimed it: its sub-issue assigned to someone, or a pull request
  open that is not one of yours. A claimed effort is followed, never launched.
- It shares no files with a running effort.

Launch every ready effort at once. Tell the human, one line each, what waits and
on what.

## Parallel efforts stay mergeable

When a pull request merges, bring every unmerged effort that depends on it or
shares its area up to date: in its thread, or with `aep open <effort>`, merge
the base in, resolve per `[[skills/effort/conflicts]]`, run its checks again,
and push. Under `merge: auto`, dependents launch only after their dependency
has merged, so nothing is stacked and nothing merges out of order.

## Until done

Under `merge: auto`, keep going until every effort in the map has merged, or
waits on the human. Under `merge: human`, keep going until every effort is
ready; merging is then the human's, and each merge they report, or that leaves
`aep status`, starts the next round. The vision is done when its done-checks
pass on the default branch.
