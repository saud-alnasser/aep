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

## The vision commands its efforts

An effort the vision launched, or took over (an effort started alone, or one
whose thread died, now carrying `vision: <slug>` in its spec and the
report-back), answers to the vision, and reaches the human only through it. Where its guard would ask, it refuses; the effort tells the vision what
it needs and carries on. Check the human's grants in the vision file: granted,
tell the effort to go on; not granted, ask the human once, here, gathering
what several efforts need, and record the answer. A standalone effort asks the
human itself.

## Grants live in the vision file

Whatever the human grants or takes back mid-run, write it into the vision
file's frontmatter at once, in the main checkout: `merge: auto`, and
`bypass: allowed` when they let efforts merge past the repository's rules
("skip CI when needed"). The guard reads it there for every effort of the
vision, so a running effort needs no relayed message, which it would rightly
not trust. Then tell the affected threads to land again.

Only merging (`merge:`) and merging past the rules (`bypass:`) can be granted
this way. Anything else the guard asks about (a force push, a release, a
publish, a write outside the project) stays the human's to do.

## Starting or resuming

`/aep:vision <slug>`, or `/aep:vision #<parent issue>` (its hidden block names
the vision file), in any session: read the state, mark in the map what merged,
closed or was claimed, ask the launch question if this session has not, and
carry on from the vision's launch step.

`/aep:vision #<n>` reads the issue as `[[skills/effort/start]]` does, then
takes the first case that fits. The hidden block is an HTML comment, or the
visible folded `AEP` block that 5.0 wrote.

- **Closed**: say so and stop.
- **Its hidden block names a vision**: resume that vision.
- **A `parent` whose hidden block names a vision**: resume the parent's vision.
- **Assigned to someone else, or a linked pull request still open**: it is
  theirs; say so and stop.
- **Sub-issues, and no vision**: adopt it. The issue is the interview's brief,
  and its open sub-issues are the map's first efforts.
- **Otherwise**, an ordinary issue: a new vision, with the issue as the
  interview's brief.

Adopted or new, the issue becomes the vision's parent issue: once the human
agrees, rewrite its body to the parent shape (`[[templates/issue.template]]`),
keeping the author's text under `## Notes`, and create the map's other efforts
as its sub-issues. Never open a second issue for the same vision.

## Which efforts run

An effort is ready to launch when all of these hold:

- Every dependency has merged: those in the map, and every blocked-by issue on
  its sub-issue (`gh api repos/{owner}/{repo}/issues/<n>/dependencies/blocked_by`).
  Under `merge: human`, a dependency that closed but is unmerged can be stacked
  on with `--on` instead.
- Nobody else has claimed it: its sub-issue assigned to someone other than the
  human running the vision, or a pull request open that is not one of yours. A
  claimed effort is followed, never launched; one of yours whose thread died is
  relaunched.
- It shares no files with a running effort.

Launch every ready effort at once, and assign each one's sub-issue to the human
running the vision (`gh issue edit <n> --add-assignee @me`), so it reads as
claimed. Tell the human, one line each, what waits and on what.

## Parallel efforts stay mergeable

When a pull request merges, tidy it (`aep close <effort>`), then bring every
unmerged effort that depends on it or shares its area up to date: in its
thread, or with `aep open <effort>`, merge the base in, resolve per
`[[skills/effort/conflicts]]`, run its checks again, and push. Under `merge: auto`, dependents launch only after their dependency
has merged, so nothing is stacked and nothing merges out of order.

## Progress is derived

`aep status` lists each vision's merged and open efforts, and the forge has
their pull requests. Never write progress into the vision file: it holds the
plan and the grants, and an edit left uncommitted in the main checkout gets in
every effort's way. Change the map only when the plan changes.

## Until done

Under `merge: auto`, keep going until every effort in the map has merged, or
waits on the human. Under `merge: human`, keep going until every effort is
ready; merging is then the human's, and each merge they report, or that leaves
`aep status`, starts the next round. The vision is done when its done-checks
pass on the default branch.
