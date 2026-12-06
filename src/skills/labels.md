---
use-when: "a repository's tracker should carry AEP's label set: a new repository, or one whose labels should be replaced by the set"
---

# /aep:labels: give the tracker the known label set

The set is `seed/labels.json` in AEP's source (`<aep>`, found as
`[[skills/install]]` describes): `status:`, `type:`, `size:`, `priority:` and
`flag:`, each label with its colour and a description of when it goes on. The
human's own copy at `~/.aep/labels.json` wins where it exists. Scripts and the
label job match a label by its `family: value` text, so the leading emoji is
decoration.

The default is **replace**: afterwards the tracker carries exactly the set.
Every write is an outward act on a shared tracker, so show the plan and apply
it on one yes.

## 1. Read what is there

`gh label list --limit 500 --json name,color,description` (GitLab:
`glab label list`), and which labels sit on open issues or pull requests.

## 2. Plan

| Existing label | Plan |
| --- | --- |
| the same `family: value`, any decoration | edit name, colour and description to the set's |
| the same meaning (`bug`, `enhancement`, `documentation`, `duplicate`, `wontfix`, `question`, `good first issue`, `help wanted`, `dependencies`) | rename to the set's label, so issues keep it |
| no match, unused | delete |
| no match, on an open issue or pull request | keep, and name it; delete only if the human names it |

Every label of the set with no match is created. Show four short lists:
rename, edit, create, delete, plus anything kept. If the human asked to add
the set without replacing, skip the deletions.

## 3. Apply

Rename and edit with `gh label edit <old> --name <new> --color <c> --description <d>`,
create with `gh label create <name> --color <c> --description <d>`, delete with
`gh label delete <name> --yes`. On GitLab, the same through `glab label`.
Report a failed write and stop there; never continue past it.

If the label job is installed (an `effort-status` job in any workflow, or the
`effort-status` job in `.gitlab-ci.yml`), check that every label its `env:`
names now exists, and correct the values that do not.

## 4. Report

Counts for each list, anything that failed and why, and labels kept. A
repository that keeps its own vocabulary is fine: `[[skills/effort/tracker]]`
maps onto whatever labels exist.
