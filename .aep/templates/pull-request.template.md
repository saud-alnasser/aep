---
use-when: "writing or finalising the body of an effort's pull request or merge request"
---

# Template: pull request body

Written for people, with the Markdown of `[[skills/write]]`: what changed and
why, how it was proven, then anything that needs a person. Everything for
agents goes last, in one fold closed by default, `<details><summary>AEP</summary>`:
nothing agent-only appears above it. The top is written at opening and
rewritten at the close; between them only the fold changes.

````markdown
<Two or three lines: what changes for the person who uses this, and why.>

Closes #<issue> · Builds on #<n>

## What changed

<The problem in plain words, then the smallest picture that explains the
change: a before-and-after table, or a sketch.>

## How it was proven

<What was run or shown, in plain words: the tests, the app, the numbers.>

## Needs you

> [!IMPORTANT]
> <What a person must decide or do, and what happens meanwhile.>

## Risk

<A one-way or two-way door, and what breaks for whom if this is wrong.>

To revert: <how to undo it, or why it cannot be undone.>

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

- Leave out what has nothing to say: no `Closes` without an issue, no
  `Builds on` without a `builds-on:` edge, no `Needs you` when nothing does.
  On GitLab a merge request is `!<n>`.
- Never a file-by-file or commit-by-commit account.
- A breaking change ends Risk with the footer line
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
location, no runtime thread or session id, nothing from `~/.aep/` such as the
profile or a cap it sets. The writer replaces any it finds with `<local>` and
says so. `aep check` fails a template whose fold is missing, open,
not last, or not this layout.
