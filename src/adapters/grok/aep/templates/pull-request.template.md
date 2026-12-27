---
use-when: "writing or finalising the body of an effort's pull request or merge request"
---

# Template: pull request body

Written for people, with the Markdown of `[[skills/write]]`, in a known
order: each section headed by its emoji, below. Everything for agents goes
last, in one fold closed by default, `<details><summary>AEP</summary>`:
nothing agent-only appears above it. The top is written at opening and
rewritten at the close; between them only the fold changes.

The order is a skeleton, not a form. Drop a section with nothing to say, and
add one the change needs in the same style: an emoji, then a short heading,
in its place in the reading order. Each section reads as an idea of
`[[skills/explain]]` does: a bold or soft line that says what they will notice, a few
plain sentences, one drawing that fits, and a footnote in `<sub>`.

````markdown
## 🎯 Outcome

**<What a person can do now that they could not, in one sentence.>**

<Why it matters, in a line or two.>

**Merge risk: <low, medium or high>.** <What a mistake here would cost, and how it is undone.>

## ✋ Needs you

> [!IMPORTANT]
> <What a person must decide or do.>

| | Option | You get | It costs |
| --- | --- | --- | --- |
| 1 | **<the one you recommend> (I recommend)** | <what it gives> | <what it takes> |
| 2 | <the other> | <what it gives> | <what it takes> |

<sub>Meanwhile: <what goes on without the answer>.</sub>

## 🔧 What changed

<sub><What they will notice, in one line.></sub>

<table>
<tr><th width="50%" align="left">Before</th><th width="50%" align="left">After</th></tr>
<tr valign="top"><td>

<What happened: a line or two, a screenshot, or a sketch.>

<sub><What it could lead to.></sub>

</td><td>

<What happens now, shown the same way.>

<sub><Its limit, or what happens next.></sub>

</td></tr>
</table>

- **<A part of the change>:** <what it does now, in one line, each name in `code`>

## ✅ Checks

{{checks}}

## 🧪 Evidence

| Shown by | Before | Now |
| --- | --- | --- |
| `<the command, or what was looked at>` | <what it gave, or `-`> | **<what it gives: 142 passed>** |

<details><summary>🧾 <Run it again, and what it prints></summary>

```bash
<the command a reviewer can run again>
```

```text
<the long log or output>
```

</details>

## ⚠️ Risks / follow-ups

- **If this is wrong:** <what breaks, and for whom>
- **To undo:** <how, or why it cannot be undone>
- **Next:** <a follow-up, in one line>

## 🔗 Links

Closes #<issue> · Builds on #<n>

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

- **`{{checks}}` stays as it is**: `aep fold` puts the spec's checks there, with
  their bar and evidence, so nobody copies them.
- **One screen, then folds.** A section is about five lines. What is longer, or
  read only by a few, goes in a `<details>` with a summary that says what is in
  it.
- **The merge risk** is what a mistake in this change would cost, after all that was checked. It helps
  a person decide, or look back at a merge that went by itself; what may merge is decided
  elsewhere. Where two fit, take the higher, and from medium up name what to look at first:

  | Risk | It fits when |
  | --- | --- |
  | low | a revert undoes it, and the checks would have shown a mistake |
  | medium | people could meet a mistake before a check does, or undoing takes more than a revert |
  | high | it cannot be undone, or it touches stored data, sign-in, permissions, money, secrets, or what other software relies on |
- **Pick the drawing by the idea**: two cards for a before and after, a table with
  its verdict last for a comparison, a `mermaid` flowchart for something handed on,
  a bar for an amount. Before stands on the left, now on the right.
- **Cards are tables.** GitHub removes styles, so a two-column `<table>` is its
  card: for a before and after, or two things side by side. Leave an empty line
  after `<td>` and before `</td>`, so Markdown works inside. Where a tracker
  shows the tags as text, use a Markdown table.
- **`code`** for every exact name, **bold** for the key fact, `<kbd>` for a key,
  and a fenced block with its language (`bash`, `yaml`, `diff`, `text`) for a
  command, an excerpt or an output. Bars and states are
  `[[skills/write/visuals]]`.
- Leave out what has nothing to say: no `Closes` without an issue, no
  `Builds on` without a `builds-on:` edge, no `Needs you` when nothing does.
  On GitLab a merge request is `!<n>`.
- Never a file-by-file or commit-by-commit account.
- A breaking change ends Risks with the footer line
  `BREAKING CHANGE: <what breaks>`. The label job reads it, so those words
  never start any other line.

## The fold

Scripts write the fold and read it; nobody writes it by hand. `aep fold
<effort> --body <file>` ends a body file with it, from the effort's spec, and
`aep land` rewrites it on the pull request each time it runs. `aep fold read
<file>`, or `-` for standard input, parses one and stops on a malformed one:

```
gh pr view <n> --json body --jq .body | node .aep/scripts/aep.mjs fold read -
```

Its summary is exactly `AEP`, and it holds one fenced `aep` block of
`key: value` lines, these keys in this order, `none` where there is nothing:

| Key | Holds |
| --- | --- |
| `fold` | the layout, `1`; a change to the keys is a new number |
| `effort` | the effort's directory name |
| `vision` | the vision it serves |
| `stage` | plan, build, prove, review or land, with a review round |
| `checks` | ticked of total |
| `grants` | `merge: auto`, `bypass: allowed` and each `allow:`, with where each comes from |
| `bypass` | the reason a merge went past the repository's rules |
| `decisions` | how many the spec records |
| `review` | the spec's `review:`, the outcome of its rounds |
| `links` | the spec, and each effort it builds on |

The detail behind each value (each check's evidence, each decision) is in the
spec the fold links.

The fold holds only what is in the repository and true for every
collaborator: repository-relative paths, the effort and vision, the checks,
the grants its spec and vision file give, and the review. Never one user's
local setup: no absolute, drive, network or home path, no worktree or scratch
location, no runtime thread or session id, nothing from `~/.aep/` such as
settings or a cap they set. The writer replaces any it finds with `<local>` and
says so. `aep check` fails a template whose fold is missing, open,
not last, or not this layout.
