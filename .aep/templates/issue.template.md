---
use-when: "writing the body of an issue: a roadmap item, a vision's parent issue, or the issue an effort opens for"
---

# Template: issue body

The one home of the issue's shape, and of when an issue exists.
`[[skills/effort/tracker]]` covers the rest.

## When there is an issue

An effort always has a pull request. **It has an issue only where:**

| The case | Then |
| --- | --- |
| **the human names one** | the effort is numbered for it, and the pull request closes it |
| **it is a roadmap item**: an idea, or a Pre-existing review finding, with no branch yet | the issue is all there is. `[[skills/effort]]` reads its body as input when it picks it up, and numbers the effort for it |
| **it belongs to a vision** | a sub-issue of the vision's parent issue, created with the map; the effort is numbered for it and its pull request closes it |

**Otherwise there is no issue, and the effort is numbered for its pull
request.** Read the highest issue or pull request number, and pass the next
one to `aep open --number`. Where the pull request then gets another number,
the effort keeps its name and the body names it. On GitHub, issues and pull requests share one
sequence, so the number is unique there. On GitLab they do not: an effort
numbered for its merge request may share a number with an issue, so name it
in `builds-on:` by its directory.

A Pre-existing finding is proposed as a roadmap issue with the exact strings,
as any write to the tracker is, and created only once the human agrees.

## The body

**Two parts.** The top is for a person, with the Markdown of
`[[skills/write]]`. The bottom is the `AEP` fold, closed by default, in the
layout `[[templates/pull-request.template]]` records, written by `aep fold`
and never by hand: `aep fold <effort> --body <file>` for an effort's issue,
`aep fold --vision <slug> --body <file>` for a vision's parent issue. Nothing
agent-only appears above it, and it is the last thing in the body.

**Written once.** The issue is written when it is created. A run edits it once
more, when an effort opens for it, to fill the fold, and never again,
except once when a vision adopts it as its parent issue (below): it
is not kept in step with `spec.md`, which is canonical and lives in the
repository.

In the same known order as a pull request (`[[templates/pull-request.template]]`):
each section headed by its emoji, a skeleton to drop from and add to in the
same style, never a form. Its cards, drawings and footnotes are the pull request's.

````markdown
## 🐞 What happens

**<What is wrong, in one sentence, as the person meets it.>**

<A line or two more, each name in `code`. For a wanted change this section is
`## ✨ What is wanted`.>

```text
<the error or a short log, as it was seen>
```

## 🎯 Expected

<table>
<tr><th width="50%" align="left">Today</th><th width="50%" align="left">Expected</th></tr>
<tr valign="top"><td>

<What happens now: a line or two, a screenshot, or a sketch.>

</td><td>

<What should happen, shown the same way.>

</td></tr>
</table>

- <Each outcome that would show it is done, as a plain bullet>

## 📍 Seen in

| Where | Version | How to see it |
| --- | --- | --- |
| <the page or command> | <the version> | <the steps; `<kbd>` for a key pressed> |

## 💡 Idea

<A way to fix or build it, if there is one.>

<sub><Its limit, or what it would cost.></sub>

## 📝 Notes

- **After:** <what must land first>
- **Not part of this:** <what it leaves alone>

<details><summary>🧾 <What the full log shows></summary>

```text
<a long log, folded>
```

</details>

<details><summary>AEP</summary>

```aep
fold: 1
effort: <effort>
vision: <vision>
stage: <stage>
checks: <ticked>/<total>
grants: <grants>
bypass: <reason>
decisions: <count>
review: <outcome>
links: <links>
```

</details>
````

## The rules of the body

- **Bullets, never checkboxes.** Checks are ticked in the effort's `spec.md`
  and shown in the pull request, never in the issue, so the two can never
  disagree.
- **Omit a section that does not apply**, as `## 📍 Seen in` for an idea.
- **A roadmap item's fold is empty** until an effort opens for it: leave it
  out until then.
- **Never the whole spec.** The spec lives in the repository; the issue says
  what a person needs to decide whether it matters.
- **A vision's parent issue** uses the same shape: the vision in plain words,
  `## 🎯 Expected` from the vision's done-checks, and the fold `aep fold --vision`
  writes. Its sub-issues are the effort map; do not list them again
  in the body. An issue a vision started from becomes its parent: its body is
  rewritten to this shape once the human agrees, keeping its number, its
  discussion, and the author's text under `## 📝 Notes`.
- **A vision's sub-issue** is enough to work from alone, by anyone running
  `/aep:effort #<n>`: the effort's outcome on top, its checks as `## 🎯 Expected`,
  its constraints, dependencies and out of scope under `## 📝 Notes`; its fold
  comes once an effort opens for it.
