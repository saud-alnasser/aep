---
use-when: "tracker is github or gitlab in rules/version-control.md, and an effort or a vision opens, closes, or stops"
---

# The tracker

Only where `tracker:` in `rules/version-control.md` is `github` or `gitlab`.
With `tracker: none`, the default, an effort is a branch the human merges.

The files are the plan and the record; the tracker is the human's window on
them. Where they disagree, the files win and the tracker is corrected.

## What exists

One pull request per effort. An issue only where the human named one, a
roadmap item is picked up, or the effort belongs to a vision
(`[[templates/issue.template]]`).

**Under a vision**: one parent issue for the vision (the issue it started from,
if any), and one sub-issue per effort in its map, one level deep, created with
the map (`gh issue create --parent <n> --type <Feature|Bug|Task>`, the type
only where the repository has issue types). An open issue that already is an
effort becomes its sub-issue, never a duplicate. A sub-issue starts at
`status: backlog` and moves to `status: ready` when its dependencies close. A
milestone only where the human gave a date or the repository plans by
milestones; a project board only where one is in use. On GitLab, an epic where
the plan offers one, otherwise linked child issues.

## Asking

Pushing, opening a pull request and creating issues are outward acts. Ask once,
up front, with your other questions (the vision interview covers a vision's
efforts): the branch name, the pull request title, any issue's title and body,
and the effort's `priority:`, each with your recommended answer, unless a rule
or the vision allows it. A refusal means a local branch.

## Opening

Number the effort for its issue (`--number <n> --issue`), or for the pull
request it will become: the next number after the highest issue or pull
request. After `aep open`, push and open a draft pull request from
`[[templates/pull-request.template]]`. Where there is an issue, the pull
request body says `Closes #<n>`; when stacked, every commit says `Refs #<n>`
and the change that merges last says `Closes #<n>`. A `builds-on:` edge is
`Builds on #<n>` in the body and, between issues, a native dependency
(`gh issue edit <n> --add-blocked-by <m>`). If the pull request gets another
number, the effort keeps its name; never rename one by hand.

## Labels: who sets what

| Label | Set by |
| --- | --- |
| `status:` once a pull request exists | the label job: draft is in progress, ready is in review, closed is done, on the pull request and the issues it closes |
| `size:`, `flag: dependencies`, `flag: release` | the label job, from the diff on every push |
| `type:`, `flag: breaking changes` on a pull request | the label job on GitHub, from the title (`feat:`, `fix!:`) and a `BREAKING CHANGE:` footer |
| `area:` | the labeler, from paths, where installed |
| `status:` before a pull request exists | you: `backlog` on a new issue, `ready` when nothing blocks it |
| `type:` on an issue | you, or the issue form |
| `priority:` | the human's answer, once; never changed by an agent |
| `flag: discussion`, `flag: triage` | you, on open questions or before review; the human removes them |
| `flag: confirmed`, `unconfirmed`, `cant reproduce` | you, from a diagnosis |
| `flag: wontfix` | you, when an effort is abandoned |

The label job is `.github/workflows/effort-status.yml`; GitLab's
`effort-status` job moves only the final status. Set yourself what it does not: `size:` from the diff, lockfiles
excluded, against the thresholds the label descriptions state.

Use labels that exist (`[[skills/labels]]` sets the known set); no label names
AEP. A failed tracker write is reported, never continued past.

## Closing

After `aep close`, with every Important review finding fixed: rewrite the pull
request's body from its template (on top, for people: what changed and why, how
it was proven, what needs them, risk and how to revert; last, the closed `AEP`
fold that `aep fold <effort> --body <file>` writes from the spec, never by
hand), push, and mark it ready. After a stop, write the fold again and leave it
a draft. Read another's fold with `aep fold read`. Abandoning closes every object with
`flag: wontfix`. A vision's parent issue closes when its done-checks pass.
Merging is the human's, except under a grant (`[[skills/effort/landing]]`).

`node .aep/scripts/reconcile.mjs` reports labels that drifted from the files.
