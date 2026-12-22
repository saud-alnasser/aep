# Plan and comparison: 5.5.0 to 5.6.0

## What the sources say, in five lines

1. Best practice moved from the prompt to the setup: the harness enforces, the
   model judges.
2. Write only what Claude cannot find by reading; plain sentences with a reason.
3. "Never" and "always" belong in a deny rule, a hook or CI, not in prose.
4. Give Claude a check that returns pass or fail, and make it unskippable.
5. Helpers, review rounds and effort cost tokens: spend them where they change
   the result. A fresh reviewer helps; a second opinion on everything does not.

## The workflow, side by side

| Step | 5.5.0 | 5.6.0 | Why |
| --- | --- | --- | --- |
| Start | session hook shows the profile cut at 3,000 characters, half of it roster settings | preferences only; the roster stays one summary line | context is for what the agent cannot see |
| Spec | checks listed, proven at the end | a check that can be a test is written first, seen to fail, then fixed in place | acceptance tests define done |
| Build | 14 pages, five of them general craft | 9 pages; the few non-obvious lines moved to pages that stay | current models do the rest unasked |
| Verify | the agent says the checks passed | the same, plus `gate:`, one command the scripts and the Stop hook run | a request can be skipped, a gate cannot |
| Review | two rounds whenever anything was fixed | one round; a second only after an Important fix; none for docs-only | one fresh read catches most; rounds cost |
| Reviewer, scout | told not to edit | cannot edit: the tools are denied | enforced, not requested |
| Close, land | refuse unticked checks | also refuse a failing gate | done is evidence |
| Install | describes the code's layout in a context | records what the code cannot show, the check command first | descriptions go stale |
| Guardrails | AEP's guard hook only | also offers deny rules and code owners for the setup files | deny rules hold in every mode |
| Upkeep | prune by hand | `/aep:manage` audits instructions and sorts each hard rule by what enforces it | re-check at each model release |
| Skills in context | 12 descriptions each session | 9; setup skills start only when typed | fewer tokens, no surprise setup |

## What does not change

The six rules, who decides what, one effort per branch and pull request, the
spec, evidence on every tick, visions and their launches, grants, the guard,
the effort cap, the model roster, disk care, and the tracker.

## Slices

1. The gate: setting, `aep gate`, close and land, the Stop hook.
2. Limits: agent tool denials, skills only the human starts, the session hook.
3. Text: pages cut and merged, review, helpers, levels, verify, handoff, templates, seeds.
4. Guardrails and the audit: kit, `/aep:repo`, `/aep:manage`, `aep check` warnings.
5. Specification, changelog, release, full suite, review, pull request.
