---
use-when: "a finished effort, a branch, or a diff needs judging before it goes to the human, or the human asks for a review"
---

# /aep:review: fresh eyes on the whole change

One reviewer who did not write the code reads the whole change against what was
asked. The author validates what comes back. How much review a change gets
follows what a mistake in it would cost:

| The change | Review |
| --- | --- |
| docs, copy or settings whose every check a machine ran | none; `review:` says so |
| any other change | one round |
| its first round led to a fix for an Important finding, or it touches what `rules/review.md` calls risky | a second round, over the fixes (`--whole` where there are none) |

`rules/review.md` may ask for more, or for less; so may the human.

## 1. Pin what is reviewed

Under an effort, start each round with `node .aep/scripts/aep.mjs review
<effort>`, which records it in the spec (`reviewed:`, `rounds:`) and prints
the range: the whole branch in build 1's first round, else the delta since the
last round's head, unless the human asks for the whole (`--whole`).
Elsewhere the subject is the branch against its merge-base, plus any
uncommitted changes. Prove the range is not empty. What was asked comes from
the effort's `spec.md`; failing that, the pull request or issue body, or what
the human named. Never infer the requirements
from the code under review.

## 2. Run the reviewer

Start one `[[agents/reviewer]]`, at high reasoning effort lowered to the cap,
on a model at least as strong as the builder's (`aep route <effort> --role
reviewer`, `[[skills/learn/models]]`), with a short brief: the surface path, the diff
command (`git diff <merge-base>...HEAD` plus `git status`), the spec path, and
the repository's review rule (`rules/review.md`, or `REVIEW.md` at its root) if
there is one. It reads the rest itself. Without sub-agents, do the pass
yourself: the spec first, then the diff, as if someone else wrote it.

The reviewer judges correctness first (does it do what was asked, and does it
work) and standards second (does it follow this repository's rules and the
grain of its code, and does new UI keep the product's look and feel). It
reports every Important and Pre-existing finding it believes, and at most five
Nits:

| Severity | Means |
| --- | --- |
| **Important** | wrong behaviour, a missed check, a weakened test, a broken rule, data or security risk, or a defect a user would hit |
| **Nit** | a real improvement that does not block |
| **Pre-existing** | a real problem the change did not cause |

Each finding cites the file and line it opened, says what is wrong, and why it
matters. Things a linter, formatter or type checker enforces are skipped.

The first round also maps the change's blast radius, what it could break where a
search for callers stops, names the one fact the change is safe because of, and
proves it by running real code or marks it unproven. Adapted from pstack's `blast-radius` by Lauren Tan (MIT
licence), https://github.com/cursor/plugins/tree/main/pstack.

## 3. Validate every finding

A reviewer asked to find problems always finds something. Check each one against
the code yourself:

| Verdict | Do |
| --- | --- |
| real, in scope | fix it |
| real, out of scope or pre-existing | put it under `# Needs you`, or propose a follow-up effort; it never grows a round, unless the human's settings say to fix it now |
| wrong | decline it, with one line of why |
| a matter of taste the human owns | put it under `# Needs you` |

Fix Nits that are cheap and clearly better; leave the rest.

## 4. A second round over the fixes

A fix can break what the first reviewer passed, which is why a fix for an
Important finding is reviewed and a fixed Nit is not. It runs over the new range
alone, at high again, on the roster's default with a fresh context, unless a
trigger of the roster brings a specialist, as
`adversarial review of 3d or art work` does (`[[skills/learn/roster]]`).

The budget is two rounds per build: `aep review` refuses a third, `aep land` a
head that records one, and fixes never renew it. A spec change (outcome,
constraint or check) after the build's review started buys a fresh budget:
raise `build:` by one, say why under `# Decisions`, and carry the old findings
over. One before then joins the build.

So freeze the scope before review: orders that arrive while you build are
folded into the spec, and built, before the first round starts, and the budget
starts at the freeze. Review only once the whole scope is built and the local
checks and the gate pass.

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
(`1 round, 4 Nit, all fixed`, or `none: docs, every check run by a machine`),
which the pull request's `AEP` fold carries.

## Reviewing a codebase rather than a change

When the question is where the architecture is costing the team, not whether a
diff is right, see `[[skills/review/survey]]`.
