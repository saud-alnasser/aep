---
use-when: "you had to look something up about a tool, an area of the code, or the human's preferences, and the next agent should not have to look again"
---

# /aep:learn: write it down once

The most expensive knowledge is the kind every session rediscovers: how this
version of a tool behaves, which environment variable this machine needs, how an
area of the code fits together, what the human likes. Write it once, where the
next agent will find it without searching.

## Where it goes

| What you learned | Where | Shared with |
| --- | --- | --- |
| how a tool behaves here, at this version | `.aep/references/<tool>.md` | everyone on this repository |
| how a tool behaves anywhere, not specific to this repository | `~/.aep/references/<tool>.md` | every project on this machine |
| a fact about this machine (paths, shells, long-path limits, env vars) | `~/.aep/references/machine.md` | every project on this machine |
| how an area of the code fits together, and where to look | `.aep/contexts/<area>.md` | everyone on this repository |
| something that must always be done here | `.aep/rules/<name>.md` | everyone on this repository |
| a preference of the human, everywhere | `~/.aep/settings.md` | every session the human runs |
| a preference of the human, in this project | `.aep/settings.local.md` in the main checkout | their sessions here; never committed |
| a preference the whole team holds | `.aep/settings.md` | everyone on this repository |
| the product's stable core: purpose, pillars, core rules, non-goals, look and feel; the human's to change | `.aep/product.md` (`[[templates/product.template]]`), optional | every vision and effort |
| a word the human learned, with its source | `~/.aep/words.md`, through `aep word` (`[[skills/write]]`) | the human only: no agent loads it |
| what an effort found out, as evidence | the effort's `evidence/` | that effort's reviewers |

`~/.aep/` means `$AEP_HOME` when it is set; `[[skills/learn/home]]` says what
it holds and which setting wins; `[[skills/learn/models]]` how the human's
model roster masks the repository's tiers and roles, and `[[skills/learn/roster]]`
the roster's shape, and `[[skills/learn/routing]]` why a model was picked and what runs when one cannot. Never write to a runtime's own memory (its
memory files or tool, a global instructions file): no other agent or runtime
sees it.

## A reference

Copy `[[templates/reference.template]]`. A reference holds what is not obvious
from the tool's own `--help` or docs: the commands this repository actually
runs, the flags that matter, the traps you hit, the version-specific behaviour.
Frontmatter carries:

- `version:` the exact version you verified against (from the lockfile,
  manifest, or `--version`);
- `source:` where you verified it (a URL with its date, a path such as
  `node_modules/<pkg>/README.md`, or `--help`);
- `tool:` the package name, when it differs from the file name.

Prefer docs the dependency ships on disk (`node_modules/<pkg>/docs`,
`llms.txt`) and point to them instead of copying. Keep a reference short and
factual; it is a cheat sheet, not a tutorial. When a reference's version no
longer matches the repository, `aep check` flags it: re-verify what changed and
update the version, or delete what is no longer true.

Write only what you verified. A reference that guesses is worse than none.

## A context

Copy `[[templates/context.template]]`. Before a line goes in, ask whether the
next agent would find it by reading the code, and whether it would think to
look. What it would find, leave out: a list of folders goes stale and tells it
nothing. Facts and pointers, never instructions; an instruction belongs in a
rule, with why.

## A preference

When the human states one ("don't ask me mid-run", "fewer sub-agents"), add it in
their words, one line with the date, under the settings of the file it belongs
to (`~/.aep/profile.md` while the home's file still has that name; never both). Ask
yourself how far it reaches: one that names a project, an effort or a
board of one belongs in that project's `settings.local.md`, not in every other
project's session. The team's file changes in a pull request, so use it only for
what the human says is everyone's. Remove a line they take back, or whose end has
come.

## Product documents

A `specs.md`, PDF or design document the human wrote is read with care:
`[[skills/learn/product-docs]]`.

## Structure over text

A lesson written as prose is the weakest form it can take: the next agent may
not read it, or may read it and drift. When something went wrong and must not
again, climb as high on this ladder as the lesson allows:

| Rung | The lesson becomes |
| --- | --- |
| 1. a script | the tool does it, so nobody can do it wrong |
| 2. a check | `aep check`, a lint, a test or a hook fails when it is broken |
| 3. structure | a template field, a table row, a required section |
| 4. a rule | one line in `.aep/rules/`, with why |
| 5. prose | a sentence in a context or reference, last resort |

When the human corrects you, fix the instance, then ask which rung would have
stopped it, and build that. Adapted from pstack's `correct` and its principles
encode-lessons-in-structure and no-prose, by Lauren Tan (MIT licence),
https://github.com/cursor/plugins/tree/main/pstack.

## Keep it true

When your work falsifies a reference, context or rule, correct it in the same
effort. When two say different things, the repository wins and the file is
fixed.
