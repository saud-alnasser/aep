---
use-when: "a vision's efforts are launched, run in parallel, kept mergeable, or the vision is started or resumed with /aep:vision <slug> or /aep:vision #<parent issue>"
---

# Orchestrating a vision

`aep status`, the forge and the threads are the whole state; read them each
turn.

## The launch question

Ask it once, when the map is written or a later session starts the vision,
each part with your recommended answer:

- **What may its efforts do without asking again?** The question `aep grants
  <slug>` prints, as it stands, `--for` whatever the map will need. Recommend
  "Go on by itself" where a ruleset requires a check on the default branch or the
  repository has a `gate:`, else "Ask me each time".
- **Start them?** All that are ready now (recommend it); later; or one by one.

Every effort inherits what they grant. Later: stop, and say how to start: `/aep:vision #<parent issue>` or
`/aep:vision <slug>`. One by one: each starts with `/aep:effort <slug>`, straight
to work (`[[skills/effort/start]]`). If the human said not to ask,
launch with `merge: human` unless they granted more.

## The vision commands its efforts

An effort the vision launched, or took in (one that ran alone, joined with `aep
open <effort> --vision <slug>` and fitted per `[[skills/effort/start]]`, or one whose
thread died), reaches the human only through the vision. A refused permission, its guard's or its runtime's,
goes to the vision. Check the grants in the vision
file: granted, tell it to go on; otherwise ask the human once, here, gathering
what several efforts need, with `aep grants <slug> --for <acts>`.

Grants (`[[skills/effort/grants]]`) live in the vision file's frontmatter, in the main
checkout, where a hook writes the pick, and AEP reads them there for
every effort of the vision, so no effort trusts a relayed message. What this
session opens is the vision's by itself; `--vision none` keeps an unrelated one out.
Any other thread you start gets "Read the vision first: <the vision file's full
path>" in its first message, for the same.

## Starting or resuming

`/aep:vision <slug>`, or `/aep:vision #<parent issue>` (its `AEP` fold names
the vision file), in any session: read the state, ask the launch question if
this session has not, and carry on from the vision's launch step.

One session runs a vision at a time. `aep take <slug>`, first thing, makes it this
one, also in another app than before: that is all a move takes. Send the messages it prints: the old
thread ends its timer, and the efforts at work go on where they are and report here.
An effort moves too only where the human wants it: tell its thread to stop, then
`aep launch <effort> --again`.

`/aep:vision #<n>` reads the issue as `[[skills/effort/start]]` does, then
takes the first case that fits (the `AEP` fold, or a bare HTML comment from
5.1 to 5.3).

- **Closed**: say so and stop.
- **Its fold names a vision**: resume that vision.
- **A `parent` whose fold names a vision**: resume the parent's vision.
- **Assigned to someone else, or a linked pull request still open**: it is
  theirs; say so and stop.
- **Sub-issues, and no vision**: adopt it. The issue is the interview's brief,
  and its open sub-issues are the map's first efforts.
- **Otherwise**: a new vision, the issue its brief.

Adopted or new, the issue becomes the vision's parent: once the human
agrees, rewrite its body to that shape (`[[templates/issue.template]]`),
keeping the author's text under `## 📝 Notes`, and create the map's other efforts
as its sub-issues.

## Which efforts run

An effort is ready to launch when:

- Every dependency has merged: those in the map, and every blocked-by issue on
  its sub-issue (`gh api repos/{owner}/{repo}/issues/<n>/dependencies/blocked_by`).
  Only the vision file's `allow: [stack]` lets it stack on a closed, unmerged
  one (`--on`).
- Nobody claimed it (its sub-issue assigned to someone else, or a pull
  request open that is not yours). One of yours whose thread died is relaunched.
- It is not nearly the same work as a running one; sharing some files is fine
  (`[[skills/effort/waiting]]`).

Launch every ready one at once, up to `vision-threads` where set, assigning each sub-issue to the human
running the vision. Tell the human what waits.

## Parallel efforts stay mergeable

When a pull request merges, tidy it (`aep close <effort>`), and send what its
`wakes` names. The others take the base in when landing. Without `allow: [stack]`, dependents launch only after their
dependency merged, so nothing merges out of order.

## Progress is derived

`aep status` lists each vision's merged and open efforts. The vision file holds
the plan and the grants, never progress.

## Until done

Keep going until every effort has merged (`merge: auto`) or is ready
(`merge: human`, where each merge the human makes starts the next round), or
waits on the human. The vision is done when its done-checks pass on the
default branch.
