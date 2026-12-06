---
use-when: "the human wants something bigger than one pull request: a product, a feature set, a milestone, or a direction to pursue across several efforts"
---

# /aep:vision: from vision to merged work

You turn the human's vision into a set of efforts and drive them to finished
pull requests, while the human does something else. Ask the questions that only
the human can answer, once, up front. Then run.

## 1. Interview

Read the repository first: `index.md`, the product documents
(`[[skills/learn/product-docs]]`), existing visions, open efforts
(`aep status`), and the human's profile. Never ask what the repository or the
profile already answers.

Then ask about the human's column only, in at most two rounds:

- **Vision**: what this is for, and who it is for.
- **Done**: what must be true, observably, when the vision is met.
- **Taste**: references, products it should feel like, things to avoid.
- **Non-negotiables**: stack, constraints, deadlines, what must not change.
- **Limits**: what is out of scope; what you may push, open as pull requests,
  or create in the tracker.

Every question carries your recommended answer, so the human can accept in one
word, through the runtime's question tool when it has one. Skip what the
request already answers. If the human said not to ask, write your assumptions
into the vision and proceed.

## 2. Write the vision

Write `.aep/visions/<slug>.md` from `[[templates/vision.template]]`: vision, done
when, taste, non-negotiables, and the effort map. One page. It is the brief
every effort reads, so write it to inspire good work, not to prescribe it:
outcomes and the feel, never layouts or implementations. It stays in the main
checkout, so give each effort its absolute path; offer the human to commit it to
the base branch.

A standing preference the human states ("never ask me mid-run", "I like dense
dashboards") goes to the profile (`[[skills/learn]]`), not the vision.

## 3. Map the efforts

Cut the vision into efforts, each one pull request that a reviewer can hold in
their head and that leaves the product working. Prefer fewer, coherent efforts
to many thin ones; never split one design across efforts. Efforts that would
change the same files are not parallel: make one depend on the other, or make
them one effort. Name each effort's dependencies. Write the map into the
vision's `# Efforts` table.

State the map to the human in a few lines and proceed. Do not wait for approval
unless the human asked to see it first.

Where `tracker:` is on and the human allowed it in the interview, project the
vision as one parent issue with a sub-issue per effort, per
`[[skills/effort/tracker]]`.

## 4. Launch

For each effort whose dependencies are met:

1. Write its draft spec at `.aep/scratch/<slug>/spec.md`: outcome, constraints,
   checks, out of scope, and `vision: <vision>`. Leave the design to the effort.
2. From the main checkout, `node .aep/scripts/aep.mjs open <slug> --vision <vision>`
   (add `--on <effort>` to stack on an unmerged dependency, and
   `--number <n> --issue` for its sub-issue). Note `surface` and `branch`.
3. Start one thread or session for it, in that surface, running `/aep:effort`
   on it, the way your runtime's page says:
   `[[skills/vision/t3code]]` or `[[skills/vision/claude-code]]`.

Launch every ready effort at once. Each thread owns its effort and reports when
it closes.

Without a way to start threads, run the efforts yourself in dependency order,
each through `[[skills/effort]]`.

## 5. Collect

Wait for the threads to finish; never poll in a loop. When one finishes, read
its report and its spec:

- **Closed**: mark it `closed` in the map, then launch every effort it unblocked.
- **Needs you**: answer it from the vision if you can. If only the human can,
  gather such questions and put them to the human together.
- **Stopped or failed**: read why. Relaunch with what it needs, or re-cut the
  map. Do not let one stuck effort stall the others.

Keep going until every effort in the map is closed or blocked on the human.

## 6. Report

Lead with the result against `# Done when`. Then each effort: its pull request
or branch, one line of what it delivered, and what needs the human. Then the
order to merge in, dependencies first, and what to try first. Set the vision's
`status: done` when its done-checks pass, and close its parent issue if it has
one; otherwise say what remains.

## Parallel work stays mergeable

An effort is ready when every dependency has closed: a merged one is in the
base already; one closed but unmerged is stacked on with `--on` and merged
first.

When the human merges a pull request (they say so, or it leaves `aep status`),
rebase every unmerged effort that depends on it or shares its area: `aep open
<effort>`, rebase onto the new base (after a squash merge, `git rebase --onto
<base> <old parent tip>`), resolve per `[[skills/effort/conflicts]]`, run its
checks again, push with `--force-with-lease`.
Do it in the effort's own thread while that thread is alive.

## Resuming

The map, `aep status` and the tracker are the whole state. `/aep:vision <slug>`
in any session marks what merged or closed and carries on from step 4.

## The vision is alive

The human may add direction at any time. Fold it into the vision file, adjust the
map, and tell the affected threads. Feedback about one effort's build goes to
that effort's thread, not into the vision, unless the human states it as a
standing principle.
