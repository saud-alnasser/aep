---
use-when: "a vision's efforts are launched, run in parallel, kept mergeable, or the vision is started or resumed with /aep:vision <slug> or /aep:vision #<parent issue>"
---

# Orchestrating a vision

`aep status`, the forge and the threads are the whole state; read them each
turn. The vision file holds the plan and the grants, never progress.

## The launch question

Ask it once, when the map is written or a later session starts the vision,
each part with your recommended answer:

- **What may its efforts do without asking again?** The question `aep grants
  <slug>` prints, as it stands, `--for` whatever the map will need. Recommend
  "Go on by itself" where a ruleset requires a check on the default branch or the
  repository has a `gate:`, else "Ask me each time".
- **Start them?** All that are ready now (recommend it); later; or one by one.

Every effort inherits what they grant. Later: stop, and say how to start: `/aep:vision #<parent issue>` or
`/aep:vision <slug>`. One by one: each with `/aep:effort <slug>`, straight
to work (`[[skills/effort/start]]`). If the human said not to ask,
launch with `merge: human` unless they granted more.

## The vision commands its efforts

An effort the vision launched, or took in (one that ran alone, joined per `[[skills/effort/start]]` with `aep open <effort>
--vision <slug>`, or one whose thread died), reaches the human only through the vision. A refused permission, its guard's or its runtime's,
goes to the vision. Check the grants in the vision
file: granted, tell it to go on; otherwise ask the human once, here, for all, with `aep grants <slug> --for <acts>`.

Grants (`[[skills/effort/grants]]`) live in the vision file's frontmatter, in the main
checkout, where a hook writes the pick and AEP reads them for
every effort, so none trusts a relayed message. One that ran alone keeps
its thread: tell it where to report, never launch it. What this session opens is the vision's;
`--vision none` keeps an unrelated one out. Any other thread you start is told first:
"Read the vision first: <the vision file's full path>".

## Starting or resuming

First, in any session (of a parent issue, its `AEP` fold names the vision file), `aep take <slug>`
 (`--app claude-projects` in a project's thread). One session runs a vision at a time: now this one. Send the messages it prints: the old one ends
its timer, and efforts at work report here. To move one where
the human wants it, its thread stops, then `aep launch <effort> --again`. Then read the
state, ask the launch question if not yet asked here, and carry on.

`/aep:vision #<n>` reads the issue as `[[skills/effort/start]]` does, then
takes the first case that fits.

- **Closed**: say so and stop.
- **Its fold names a vision**: resume that vision.
- **A `parent` whose fold names a vision**: resume the parent's vision.
- **Assigned to someone else, or a linked pull request still open**: it is
  theirs; say so and stop.
- **Sub-issues, and no vision**: adopt it. The issue is the brief,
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
- Nobody claimed it (its sub-issue is someone else's, or a pull
  request open that is not yours). One of yours whose thread died is relaunched.
- It is not nearly the same work as a running one; sharing some files is fine
  (`[[skills/effort/waiting]]`).

Launch every ready one at once, up to `vision-threads` where set, its sub-issue assigned to the human. Tell the human what waits.

## Parallel efforts stay mergeable

When a pull request merges, tidy it (`aep close <effort>`), and send what its
`wakes` names. The others take the base in when landing.

## Until done

Keep going until every effort has merged (`merge: auto`) or is ready
(`merge: human`, where each merge the human makes starts the next round), or
waits on the human. The vision is done when its done-checks pass on the
default branch.
