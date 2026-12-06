---
use-when: "tracker is github or gitlab in rules/version-control.md, and an effort opens, closes, or stops"
---

# The tracker

Only where `tracker:` in `rules/version-control.md` is `github` or `gitlab`.
With `tracker: none`, the default, the effort is a branch the human merges and
nothing here runs.

## What exists

One pull request per effort, and an issue only where one is wanted: the human
named one, it is a roadmap item picked up, or the effort belongs to a vision
(`[[templates/issue.template]]`). Never one per checklist item or review round.
The files win: the tracker shows the effort's state and never becomes its
record.

## Under a vision

The tracker is the human's window on a vision; the vision file stays the plan.

- **The vision is one parent issue**: its title, the top of the vision file in
  plain words, and a link to the file. Issue type `Feature` where the repository
  has issue types.
- **Each effort in the map is a sub-issue of it**, one level deep, created when
  the map is written so the parent's progress counts the whole vision
  (`gh issue create --parent <n> --type <Feature|Bug|Task>`). It starts at
  `status: backlog`, moves to `status: ready` when its dependencies close, and
  the effort is numbered for it (`--number <n> --issue`).
- **Dependencies are native relations** where the forge has them (GitHub's
  `blocked by`), and `Builds on #<n>` in the body otherwise.
- **Each pull request closes its own sub-issue**, never the parent. The parent
  closes when the vision's done-checks pass.
- **Fit what the repository already uses.** A milestone only where the human
  gave a date or the repository plans by milestones; a project board only where
  one is in use. On GitLab, an epic where the plan offers one, otherwise a
  parent issue with linked child issues.

## Permission

Pushing the effort branch and opening its draft pull request are outward acts.
Ask once, up front, with the questions you already have (the vision interview
covers it for a vision's efforts): the branch name, the pull request title, and,
where an issue is created, its title and body. Where the human already allowed
it (a rule, or the vision), do not ask again. A refusal means the effort runs as a
local branch.

## Opening

Number the effort for its issue (`--number <n> --issue`), or for the pull request
it will become: the next number after the highest issue or pull request. After
`aep open`, push the branch and open a draft pull request from
`[[templates/pull-request.template]]`. A `builds-on:` edge is named in the body
(`Builds on #<n>`). Where there is an issue, its closing keyword goes where the
repository's rule says: in the pull request body when merged by pull request,
or on the commit that merges last when stacked. If the pull request gets a
different number, rename the effort to match.

## Labels

Labels project the files. Where a label and the spec disagree, correct the
label.

| The effort | `status:` label |
| --- | --- |
| spec drafted | `backlog` |
| opened and being built | `in progress` |
| closed with every check ticked | `in review` |
| merged, or closed unmerged | `done` (set by the forge job, or `reconcile.mjs`) |

Derived labels (`status:`, `type:`, `size:`, fact-backed flags like
`breaking changes` or `dependencies`) are re-synced on every write. Initial
labels (`priority:`, flags inviting a person to act) are set once and left to
people. Use labels that exist; a new one matches the repository's naming and is
reported. `size:` is computed from the diff against the thresholds the
repository's label descriptions state.

## Closing

After `aep close`: rewrite the pull request's top part from its template (what
changed for the user, why, the checks and their evidence, risk and how to
revert), set `size:` and `status: in review`, push, and mark it ready. After a
stop, update it and leave it a draft. Abandoning closes every object with
`wontfix`. Merging stays with the human.

`node .aep/scripts/reconcile.mjs` brings labels back in line with the files when
a merge-time job is missing.
