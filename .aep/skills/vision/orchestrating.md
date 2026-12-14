---
use-when: "a vision's efforts are launched, run in parallel, kept mergeable, or the vision is started or resumed with /aep:vision <slug> or /aep:vision #<parent issue>"
---

# Orchestrating a vision

`aep status`, the forge and the threads are the whole state; read them each
turn.

## The launch question

Ask it once, when the map is written or a later session starts the vision,
each part with your recommended answer:

- **Launch the ready efforts now?** Recommend yes.
- **May each effort merge itself once the required checks pass?** Recommend
  yes where a ruleset requires a check on the default branch, else no.

Record it as `merge: auto` or `merge: human` in the vision file. On no
to launching, stop, and say how to start later: `/aep:vision #<parent issue>`
or `/aep:vision <slug>`. If the human said not to ask, launch with
`merge: human` unless they granted more.

## The vision commands its efforts

An effort the vision launched, or took over (started alone, or orphaned by a
dead thread, then given `vision: <slug>` and the report-back), reaches the
human only through the vision. A refused permission, its guard's or its runtime's,
goes to the vision; the effort carries on meanwhile. Check the grants in the vision
file: granted, tell it to go on; otherwise ask the human once, here, gathering
what several efforts need, and record the answer.

Grants live in the vision file's frontmatter, in the main checkout, written
the moment the human gives or withdraws one: `merge: auto`, `bypass: allowed`
for merging past the repository's rules ("skip CI when needed"), and the other
reserved acts by name in `allow:` (`force-push`, `push-base`, `push-tags`,
`publish`, `release`, `write-outside`). The guard reads them there for every
effort of the vision, so no effort trusts a relayed message. `product: vision`
grants the product calls inside it. Then tell the threads to go on.

## Starting or resuming

`/aep:vision <slug>`, or `/aep:vision #<parent issue>` (its hidden block names
the vision file), in any session: read the state, ask the launch question if
this session has not, and carry on from the vision's launch step.

`/aep:vision #<n>` reads the issue as `[[skills/effort/start]]` does, then
takes the first case that fits (the hidden block is an HTML comment, or 5.0's
folded `AEP` block).

- **Closed**: say so and stop.
- **Its hidden block names a vision**: resume that vision.
- **A `parent` whose hidden block names a vision**: resume the parent's vision.
- **Assigned to someone else, or a linked pull request still open**: it is
  theirs; say so and stop.
- **Sub-issues, and no vision**: adopt it. The issue is the interview's brief,
  and its open sub-issues are the map's first efforts.
- **Otherwise**: a new vision, the issue its brief.

Adopted or new, the issue becomes the vision's parent issue: once the human
agrees, rewrite its body to the parent shape (`[[templates/issue.template]]`),
keeping the author's text under `## Notes`, and create the map's other efforts
as its sub-issues. Never open a second issue for the same vision.

## Which efforts run

An effort is ready to launch when:

- Every dependency has merged: those in the map, and every blocked-by issue on
  its sub-issue (`gh api repos/{owner}/{repo}/issues/<n>/dependencies/blocked_by`).
  Under `merge: human`, a closed, unmerged one can be stacked on with `--on`.
- Nobody else has claimed it (its sub-issue assigned to someone else, or a pull
  request open that is not yours). One of yours whose thread died is relaunched.
- It shares no files with a running effort.

Launch every ready effort at once, assigning each sub-issue to the human
running the vision (`gh issue edit <n> --add-assignee @me`). Tell the human
what waits, and on what.

## Parallel efforts stay mergeable

When a pull request merges, tidy it (`aep close <effort>`), then have every
unmerged effort that depends on it or shares its area land again, which brings
it up to date. Under `merge: auto`, dependents launch only after their
dependency merged, so nothing merges out of order.

## Progress is derived

`aep status` lists each vision's merged and open efforts. The vision file holds
the plan and the grants, never progress: an edit left uncommitted in the main
checkout gets in every effort's way.

## Until done

Keep going until every effort has merged (`merge: auto`) or is ready
(`merge: human`, where each merge the human makes starts the next round), or
waits on the human. The vision is done when its done-checks pass on the
default branch.
