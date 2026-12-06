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

Read the issue, then what hangs off it:

```
gh issue view <n> --json title,body,state,assignees
gh api repos/{owner}/{repo}/issues/<n>/sub_issues --jq 'length'
gh api repos/{owner}/{repo}/issues/<n>/dependencies/blocked_by --jq '.[] | select(.state == "open") | .number'
```

- **It has sub-issues**: it is a vision's parent issue. Point to
  `/aep:vision #<n>` and stop.
- **Assigned to someone else, or with an open pull request**: it is theirs.
  Say so and stop.
- **An open blocked-by issue**: it waits. Name the blocker and stop.
- **Too big for one pull request** (below): recommend `/aep:vision #<n>`, which
  keeps this issue as the vision's parent issue. Go on only with one coherent
  part the human picks, and say in the issue what is left.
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
