---
use-when: "an effort is starting, from a description, an issue, or a vision's launch, before its spec is written"
---

# Where an effort starts

Before the spec, settle two things: which issue this is, if any, and whether it
is one effort at all.

## From a vision's launch

The launch gave you the draft spec, and the sub-issue where there is one.
There is nothing to settle; go to the spec.

## From an issue: `/aep:effort #<n>`

Read the issue and what hangs off it in one call:

```
gh issue view <n> --json title,body,state,assignees,parent,subIssuesSummary,blockedBy,closedByPullRequestsReferences
```

Then the first case that fits:

- **Closed**: say so and stop; reopening it is the human's call.
- **It has sub-issues**: it is a parent of other work. Point to
  `/aep:vision #<n>`, which resumes its vision or adopts it as one, and stop.
- **Assigned to someone else, or a linked pull request still open**
  (`gh pr view <m> --json state`): it is theirs. Say so and stop.
- **An open blocked-by issue**: it waits. Name the blocker and stop.
- **Too big for one pull request** (below): for an issue with a `parent`, a
  vision's sub-issue, say so to the human, and to the vision's thread where one
  runs: the map is re-cut there, never a vision under it. For any other issue,
  recommend `/aep:vision #<n>`, which keeps it as the vision's parent issue. If
  the human picks one coherent part instead, work it with `Refs #<n>`, never
  `Closes`, and comment on the issue what is left (`gh issue comment`).
- **Otherwise** claim it: assign it to the human running you
  (`gh issue edit <n> --add-assignee @me`), read it as your brief (a vision's
  sub-issue names its vision), and open with `--number <n> --issue`.

## From a description: `/aep:effort <request>`

Where `tracker:` is on, search open issues before anything else, two or three
searches on the request's key terms:

```
gh issue list --state open --search "<key terms>" --limit 10
```

- **A clear match**, the same change and not merely the same area: ask once,
  recommending it, whether to work this as `#<n>`. On yes, carry on as an
  issue, above.
- **A related issue**, a different change in the same place: name it in the
  pull request body as `Refs #<n>`.
- **No match**: no issue; the effort is numbered for its pull request.

A request of a word or two is read against the repository first. Ask only what
the repository cannot answer.

## Is it one effort?

One effort is one pull request that a reviewer can hold in their head and that
leaves the product working. It is more than one when the request holds several
outcomes that could ship apart, separate designs, or work that would land in
stages anyway.

Then say so before any work, name the efforts you see, and recommend
`/aep:vision`, or `/aep:vision #<n>` for an issue. Go on only with one coherent
part the human picks. Never cut scope quietly.

The same question comes back mid-build: `[[skills/effort]]`, when the work
grows.
