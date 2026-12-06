---
use-when: "a repository's tracker should carry AEP's label set: setting up labels on GitHub or GitLab, or bringing existing labels in line with the set"
---

# /aep:labels: set up the tracker's labels

The set is `seed/labels.json` in AEP's source (`<aep>`, found as
`[[skills/install]]` describes): five families, `status:`, `type:`, `size:`,
`priority:` and `flag:`, each label with a colour and a description that says
when it goes on. Scripts match a label by its `family: value` text, so the
leading emoji is decoration.

Every write here is an outward act on a shared tracker: show the plan, then
apply only what the human agreed to.

## 1. Read what is there

`gh label list --limit 500 --json name,color,description` (GitLab:
`glab label list`). Note which labels are on open issues or pull requests; a
label in use is never deleted without the human naming it.

## 2. Plan

Match each existing label to the set:

| Existing label | Plan |
| --- | --- |
| the same `family: value`, any decoration | edit name, colour and description to the set's |
| the same meaning (`bug`, `enhancement`, `documentation`, `duplicate`, `wontfix`, `question`, `good first issue`, `help wanted`) | rename to the set's label, so issues keep it |
| no match | keep, and list it for the human |

Labels of the set with no match are created. Show the plan as four short
lists: rename, edit, create, keep. Offer deletion of the kept ones only when
the human asked for the set to replace everything, and then name each one.

## 3. Apply

Rename and edit with `gh label edit <old> --name <new> --color <c> --description <d>`,
create with `gh label create <name> --color <c> --description <d>`, delete only
what the human named with `gh label delete <name> --yes`. On GitLab, the same
through `glab label`.

If the merge-time job is installed, set its `TERMINAL_LABEL` and
`IN_REVIEW_LABEL` to the exact names now in the tracker.

## 4. Report

Counts for each list, anything that failed and why, and labels kept that the
human may want to fold in later. A repository that keeps its own vocabulary
instead is fine: `[[skills/effort/tracker]]` maps onto whatever labels exist.
