---
use-when: "a finished effort, a branch, or a diff needs judging before it goes to the human, or the human asks for a review"
---

# /aep:review: fresh eyes on the whole change

One reviewer who did not write the code reads the whole change against what was
asked. The author validates what comes back. That is the review.

## 1. Pin what is reviewed

Under an effort, start each round with `node .aep/scripts/aep.mjs review
<effort>`, which records it in the spec (`reviewed:`, `rounds:`) and prints
the range: the whole branch in build 1's first round, else the delta since the
last round's head, unless the human asks for the whole (`--whole`).
Elsewhere the subject is the branch against its merge-base, plus any
uncommitted changes. Prove the range is not empty. What was asked comes from the effort's `spec.md`; failing that, the pull
request or issue body, or what the human named. Never infer the requirements
from the code under review.

## 2. Run the reviewer

Start one `[[agents/reviewer]]`, at high reasoning effort lowered to the cap,
on a model at least as strong as the builder's (`aep route <effort> --role
reviewer`, `[[skills/learn/models]]`), with a short brief: the surface path, the diff
command (`git diff <merge-base>...HEAD` plus `git status`), the spec path, and
the repository's review rule (`rules/review.md`) if it exists. It reads the rest
itself. Without sub-agents, do the reviewer's pass yourself in a fresh frame:
reread the spec first, then the diff, as if someone else wrote it.

The reviewer judges correctness first (does it do what was asked, and does it
work) and standards second (does it follow this repository's rules and the
grain of its code, and does new UI keep the product's look and feel). It reports every finding it believes, each with a severity:

| Severity | Means |
| --- | --- |
| **Important** | wrong behaviour, a missed check, a broken rule, data or security risk, or a defect a user would hit |
| **Nit** | a real improvement that does not block |
| **Pre-existing** | a real problem the change did not cause |

Each finding cites the file and line it opened, says what is wrong, and why it
matters. Things a linter, formatter or type checker enforces are skipped.

The first round also maps the change's blast radius: what it could break
outside the diff, where a search for callers stops (a wire format, a stored
field, a flag, a library's own behaviour, code a few hops away). It names the
one fact the change is safe because of and proves it by running real code, a
script or test that fails loudly if the fact is false, or marks it unproven;
argument is not proof. Adapted from pstack's `blast-radius` by Lauren Tan (MIT
licence), https://github.com/cursor/plugins/tree/main/pstack.

## 3. Validate every finding

The reviewer can be wrong, and a reviewer asked to find problems always finds
something. Check each finding against the code yourself:

| Verdict | Do |
| --- | --- |
| real, in scope | fix it |
| real, out of scope or pre-existing | put it under `# Needs you`, or propose a follow-up effort; it never grows a round, unless the profile asks to fix its shape now |
| wrong | decline it, with one line of why |
| a matter of taste the human owns | put it under `# Needs you` |

Fix Nits that are cheap and clearly better; leave the rest.

## 4. A second round over the fixes

Once the first round's fixes are in, review again: a fresh reviewer, at high
again, over the new range, told what changed and why. A fix can break what the
first reviewer passed, and the second round is where that shows. Skip it only
when the first round changed nothing. It runs on the roster's default with a
fresh context, unless a trigger of the roster brings a specialist, as
`adversarial review of 3d or art work` does (`[[skills/learn/roster]]`).

Two rounds per build is a budget, so review cannot loop: `aep review` refuses
a third, `aep land` a head that records one. Fixes never renew it. A spec
change (outcome, constraint or check) after the build's review started buys a
fresh pair: raise `build:` by one, say why under `# Decisions`; the old pass
ends, its findings carried over. One before then joins the build. Rounds never
stack: at most two are owed past the head last reviewed.

So freeze the scope before review. Orders that arrive while you build are
folded into the spec, and built, before the first round starts; the budget
starts at the freeze, so a late order never throws away review work. Review
only once the whole scope is built and the local checks pass.

The second round is adversarial: brief the reviewer with the first round's
findings, what you fixed, and what you declined and why, and ask it to break
them. It assumes each fix is wrong until it fails to build the case that breaks
it, tests each declined finding's reason rather than accepting it, and asks of
every claim in the spec's ticks what would show it false. Adapted from pstack's
`interrogate` by Lauren Tan (MIT licence),
https://github.com/cursor/plugins/tree/main/pstack.

## Report

Lead with the count per severity, then each Important finding and its outcome,
then the declined ones with their reasons. A clean review says so in one line.
Under an effort, put the outcome in one line in its spec's `review:`
(`2 rounds, 3 Important and 7 Nit, all fixed`), which the pull request's `AEP`
fold carries.

## Reviewing a codebase rather than a change

When the question is where the architecture is costing the team, not whether a
diff is right, see `[[skills/review/survey]]`.
