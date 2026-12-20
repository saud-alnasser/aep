---
use-when: "a repository should get or update its own files: the pull request template, issue forms, CODEOWNERS, a licence, SECURITY or CONTRIBUTING, guardrails against acts nobody can undo, a README skeleton, or a starting project shape"
---

# /aep:repo: the repository's own files

Each piece is opt-in and runs alone. The files are in AEP's kit, `<aep>/kit/`
(`<aep>` found as `[[skills/install]]` describes); `<aep>/kit/README.md` lists
them with their placeholders. The human's own copy at `~/.aep/kit/<same path>`
wins.

## 1. Read the repository first

GitHub reads most of these files from `.github/`, the root or `docs/`, and
matches their names without regard to case. Look in all three, case-insensitively,
and never write a second copy of a file GitHub reads once. Read the owner
(`gh api user --jq .login`, or the organisation's team), the project name, the
visibility, whether the account has issue types, whether Discussions and private
vulnerability reporting are on, and whether an account-level `.github`
repository already supplies community files.

## 2. Offer the pieces

| Piece | Source | Recommend |
| --- | --- | --- |
| pull request template | `.github/pull_request_template.md`, written from `[[templates/pull-request.template]]` | yes |
| issue forms | `kit/github/ISSUE_TEMPLATE/` | yes, after `[[skills/labels]]`: a form drops a label that does not exist |
| CODEOWNERS | `kit/github/CODEOWNERS` | yes |
| guardrails | `<aep>/scripts/adapters.mjs --guardrails <repository>` | where Claude Code works here |
| licence | `gh api licenses/<key> --jq .body`, filled with the year and owner | offer Apache-2.0 first, then MIT, then none; never assume one |
| SECURITY | `kit/community/SECURITY.md` | on public repositories, with private vulnerability reporting |
| CONTRIBUTING | `kit/community/CONTRIBUTING.md` | where people other than the owner contribute |
| README skeleton | below | for a new repository |
| starting shape | `kit/shape/` | only for an empty repository |

A repository that has its own version keeps it: show the difference and merge
in only what the human agrees to.

## 3. Write

**The pull request template** is the body in
`[[templates/pull-request.template]]`, its closed `AEP` fold last, so the file
and the pull requests agents write never differ, with one first line from the
kit: the comment naming the
title convention and the 11 types in `kit/README.md`. A breaking change is the
footer `BREAKING CHANGE: <what>` under Risk, never a heading; the label job
reads the footer.

**Guardrails** are deny rules in `.claude/settings.json` for what cannot be
taken back: git commands that drop uncommitted work, and edits to shell
profiles, keys and system folders. They hold in every permission mode, go
by the command's text (every `git restore`, `--staged` too), and are merged in
beside what is there. `--dry-run` lists them; show that first. Offer
separately to deny reading the secret files this repository has
(`Read(**/.env)`), saying that under a sandbox the app's own dev server is then
denied them too. Merging stays out of the list, because AEP's guard already
lets only a granted merge through.

**CODEOWNERS** names an owner for what judges a change as well as for the code:
the workflows, `.claude/`, `.aep/rules/`, `.aep/settings.md`, the script `gate:`
runs, and the acceptance tests. An agent that cannot meet a check must not be able to land a
weaker one unseen.

**Issue forms** use the 37 labels' exact names. Set the native issue type in a
form only where the account has issue types; keep the `type:` label either way,
because pull requests have no issue type.

**The README skeleton** follows the human's pattern: an emoji title and one
line of what it is, badges for the integration and release workflows
(`https://github.com/{{repo}}/actions/workflows/<file>/badge.svg`), then
sections with emoji headings: what it is and why, quick start, commands,
repository map, licence. Fill only what is true now; leave out the rest.

**The starting shape**, for an empty repository: `kit/shape/` with the package
manager, Node version, formatting, line endings and the root scripts the
integration check calls (`format`, `format:check`, `lint`, `typecheck`, `test`,
`build`). Ask once whether it is one package or a workspace (`apps/*`,
`packages/*`), and whether it carries Rust. The layout beyond that is the first
effort's design, not this skill's: offer `/aep:vision` or `/aep:effort` next.

CONTRIBUTING points agents at `AGENTS.md` and never restates the protocol.

Commit the files as one change in the repository's convention. Where the
repository runs AEP, do it as an effort (`[[skills/effort]]`) so it lands as one
pull request; in a repository with no commits yet, the first commit may carry
it.

## 4. Report

What was written, what was merged into existing files, what was declined, and
anything the human must do by hand.
