---
when: reading or writing GitHub issues, pull requests, or checks for this repository
checked: 2026-12-22
version: 2.106.1
source: gh --help, and this repository's settings on GitHub
---
# GitHub here

The remote is called `saud-alnasser`: read the name from
`git remote`. Pull requests are squash-merged, so the title becomes the commit on
`main`, and the check `📝 pull request title` holds its form. `integration` is the
one required check.

## Which efforts disagree with their labels

`reconcile.mjs` fetches nothing, so give it what it reads:

```sh
{ printf '{"issues":'
  gh issue list --state all --limit 200 --json number,state,labels
  printf ',"changeRequests":'
  gh pr list --state all --limit 200 --json number,state,labels,closingIssuesReferences,body
  printf '}'
} | node .aep/scripts/reconcile.mjs --observed -
```

The `effort:` line in a pull request's `AEP` fold ties it to its effort, else its
closing keyword does. It exits 1 where a label disagrees: correct the label, never
the spec.

## Traps

- **`Blocked by #123` in a body does nothing.** Set it with `--add-blocked-by`, or a
  query for ready work returns the issue as ready.
- **`- [ ] #123` is only a checklist line.** Sub-issues are the relationship.
- **`gh issue list` has no `--parent`.** Ask for the `parent` field and narrow it with
  `--jq`, which filters after `--limit` cut the list.
- **`gh label list` shows 30** unless told `--limit 100`. A new label follows the names
  already there: `🐞 type: bug`.
- **An `@name` in a body notifies that person.** Put roles in backticks.
