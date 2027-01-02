---
when: reading or writing GitHub issues, pull requests, or checks for this repository
checked: 2027-01-02
version: 2.106.1
source: gh --help, and this repository's settings on GitHub
---
# GitHub here

The remote is called `saud-alnasser`: read the name from
`git remote`. Pull requests are squash-merged, so the title becomes the commit on
`main`, and the check `📝 pull request title` holds its form. `integration` is the
one required check.

## Traps

- **`Blocked by #123` in a body does nothing.** Set it with `gh issue edit --add-blocked-by`, or the
  issue counts as ready.
- **`- [ ] #123` is only a checklist line.** Sub-issues are the relationship.
- **`gh issue list` has no `--parent`.** Ask for the `parent` field with `--json` and filter with
  `--jq`, and give a high `--limit`: the list is cut before it is filtered.
- **`gh label list` shows 30** unless told `--limit 100`. A new label follows the names
  already there: `🐞 type: bug`.
- **An `@name` in a body notifies that person.** Put roles in backticks.
