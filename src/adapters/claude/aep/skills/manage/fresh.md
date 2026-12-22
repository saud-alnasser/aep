---
use-when: "the human wants a repository brought to this release as if it had started on it, rather than only what an older release left put right"
---

# Fresh start: as if it had begun on this release

The upgrade (`[[skills/manage/upgrade]]`, or `[[skills/manage/upgrade-4]]`
from 4.x) replaces AEP's files and settles its list. This then rewrites
what the repository wrote about itself, from its code as it is today. It is one
effort and one pull request, and it changes no application code.

Every step reads what is there first and does only what is missing, so a run
that stopped halfway is safe to start again.

## 1. Know what is in flight

List the worktrees, unmerged branches, dirty files, open pull requests and
issues, and the unfinished efforts and visions. All of it carries on: nothing
unfinished is deleted or closed, and a surface another thread holds is that
thread's to bring up to date, once this merges.

## 2. Write the pages again

Take each page in turn, and read the code it speaks of before writing:

| Page | Becomes |
| --- | --- |
| `product.md` | what the product is today, from `[[templates/product.template]]` |
| contexts | one per area the code really has, from `[[templates/context.template]]`: the decisions, limits and traps the code cannot show |
| rules | only this repository's own standards. What restates AEP, or an older release's ceremony, goes |
| references | the version in use, checked at its source. General notes about a tool go |
| settings | every choice in `.aep/settings.md`, with `gate:` as the command CI runs |
| visions | an unfinished one in this release's shape, its map and answers kept |

The form changes, never the intent: a fact still true is kept, in fewer words, and a
requirement or decision with its reason.
Where the page and the code disagree and the code does not say which is right,
ask.

## 3. Bring finished efforts to this format

**Every finished effort stays.** They are the record of why the code is as it is, and
`aep time` reads what they took. Give each `spec.md` the frontmatter and sections of
`[[templates/spec.template]]`:

- Its outcome, decisions with their reasons, checks, evidence and dates stay as recorded.
- Add a `title:`. Leave out a field or section the old effort has nothing for: never
  invent a check, a level or a time.
- A 4.x effort's tickets, plans and logs move as they are into `notes/` beside the spec,
  which holds its outcome, checks and decisions alone: an agent reads the whole spec, and
  one with everything in it reached 464 KB. Lose no line on the way.

Copy each decision that still binds into the context or rule it belongs to. An
accepted effort nobody finished is the human's to keep or drop: list it.

## 4. The entrypoint, on their word

Draft `AGENTS.md` from `[[templates/agents.template]]` in
`.aep/scratch/upgrade/AGENTS.md`, with every fact of the old one, and of any
`CLAUDE.md`, that is still true and needed in every session. `aep upgrade` then
shows it as a diff, with the `CLAUDE.md` that goes. Show the human that diff, and
run its `--apply` line only once they accept it.

## 5. The forge

Each open issue and pull request AEP wrote is rewritten from its template, every
fact, link and answer kept. One a person or a bot wrote stays as it is.

## 6. Check it

`aep upgrade` lists nothing they have not declined, `aep check` and the gate
pass, and `git diff --stat` shows no application code. The pull request says
what was rewritten and what waits for an answer. The human merges it: a pull request
that changes another effort's spec carries no merge grant, so `aep land` stops at ready.
