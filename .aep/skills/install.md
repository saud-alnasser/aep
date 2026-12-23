---
use-when: "a repository has no .aep/ directory and should start running AEP, or a new repository should be created and set up"
---

# /aep:install: start a repository on AEP, new or existing

Run once per repository: it installs AEP, then offers to set the repository up
the human's way. Every piece of that setup is opt-in and is also its own
command, for later: `/aep:labels`, `/aep:ci`, `/aep:repo`. Upgrades and
everything else after install are `[[skills/manage]]`. If the repository
already has `.aep/`, or a 1.x or 2.x layout under `.claude/`, hand over to
`/aep:manage`: those upgrade, never install.

## Finding the distribution

`<aep>`, here and in every skill, is the folder holding AEP's own files. A
plugin carries them in its `aep/` folder, beside its `skills/`, and the skill
that sent you here names the path. With no plugin, it is the `src/` folder of a
clone of https://github.com/saud-alnasser/aep. The installer is
`<aep>/scripts/install.mjs`, and the repository kit is `<aep>/kit/`.

## 1. A new repository

In an empty folder, or one with no git: `git init -b main`. Then offer to
create it on GitHub, asking for the name and visibility, with private as the
recommendation: `gh repo create <owner>/<name> --private --source .`.
Creating it is an outward act; push nothing until the human says so.

## 2. Install AEP

```
node <aep>/scripts/install.mjs --into <repository>
```

It writes AEP's files, seeds `AGENTS.md`, `settings.md`,
`rules/version-control.md` and `contexts/repository.md` only where missing, writes `.aep/.gitignore` and the
index. It writes no `CLAUDE.md`: Claude Code reads `AGENTS.md` by itself, unless
a `CLAUDE.md` hides it. Where it says the repository's own `CLAUDE.md` does, ask
the human, and on a yes run it again with `--update --claude-md`. Then:

1. Correct `rules/version-control.md` against the repository's real history (its
   commit convention: Conventional Commits unless the history says otherwise),
   and `settings.md` against its remote and tools: `base:`, `tracker:`,
   `stack:`, `setup:` (the command that
   prepares a fresh worktree, such as `pnpm install --frozen-lockfile`),
   `quick:`, `gate:`, `long:` and `long-when:` (which tests run when, settled with one
   question: `[[skills/effort/tests]]`), and `outside:`, each folder a build writes outside the checkout with its owner,
   its cleanup, and a `trim` where its tool never deletes old output.
2. Fill `contexts/repository.md` with what an agent would get wrong from the
   code alone: words that mean something else here, traps, where a surprising
   thing lives. No tour of the folders; it can read those. Delete the file where
   there is nothing to say.
3. Write `AGENTS.md`'s first lines, what this project is and nothing of AEP, and the command that
   checks a change.
4. Draft `.aep/product.md` from `[[templates/product.template]]`: the stable
   core of the product, about a page, from the README, any visions and any
   design document. Distill a design document's core and link it for the
   detail; do not copy it. Show the draft to the human and write it only on
   their yes; on a no, write nothing.
5. Where the install printed that there is no model roster (a first
   run on this machine), propose one as `[[skills/learn/models]]` says: the
   runtimes and models this person has, which are reachable now, each model's
   tiers, roles, levels, triggers and what it is good for (sources named), the
   floor and the cap. Write it to
   `~/.aep/settings.md` only once they confirm or edit it.
6. Offer the runtime adapters the repository needs (`--update --adapters
   claude`, `opencode`, or `agents`), saying what each writes; files outside
   `.aep/` are the repository's, so ask. Offer none for a runtime whose plugin
   already carries the skills.

## 3. Set the repository up

Read the repository the way each skill's first step says, then put every piece
to the human in one list, each with your recommendation, what it writes, and
what already exists that it would merge into:

- **Labels**: the 37 labels (`[[skills/labels]]`).
- **Repository files**: the pull request template, issue forms, CODEOWNERS, a
  licence, SECURITY, CONTRIBUTING, a README skeleton, and for an empty
  repository a starting shape (`[[skills/repo]]`).
- **CI/CD**: the integration check, the title lint, the label job, the
  labeler, releases, dependency updates, and `@claude` (`[[skills/ci]]`).
- **Settings**: the default-branch ruleset, workflow permissions and merge
  settings (`[[skills/ci]]`, step 4).

Run what the human chose, in this order: the starting shape, labels,
repository files, CI/CD, settings last. The ruleset waits until the
integration check has run on the default branch; where the CI files land as a
pull request, it is applied after that merges. A piece declined now can be run alone later. Where the label job is
declined, record it in `rules/version-control.md`, starting with this sentence
exactly, so later runs do not offer it again:
`The merge-time status job is declined.`

Then `node .aep/scripts/aep.mjs check`.

No reference files are seeded: references are written when an agent learns
something (`[[skills/learn]]`).

## Report

What was written and merged, which settings changed, what was declined, what
the human must still do by hand (installing an app, creating a secret, pushing),
and the next step: `/aep:vision` for anything bigger than one pull request,
`/aep:effort` for one change. Where they work in the Claude app, offer to set its
project up on this folder (`[[skills/vision/claude-projects]]`).
