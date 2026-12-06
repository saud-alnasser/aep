---
use-when: "a GitHub repository should get or update its CI/CD: the integration check, the pull request title lint, the label job and labeler, releases with changesets, dependency updates, the @claude workflow, or the repository's merge and workflow settings"
---

# /aep:ci: the repository's checks, automation and settings

Each piece is opt-in and runs alone. The files are in AEP's kit, `<aep>/kit/`
(`<aep>` found as `[[skills/install]]` describes); `<aep>/kit/README.md` lists
every file, its placeholders and what to detect first. The human's own copy at
`~/.aep/kit/<same path>` wins. The kit is the human's setup brought to current
practice: least privilege, one writer per label, nothing on
`pull_request_target`.

## 1. Read the repository first

- The default branch and visibility: `gh repo view --json defaultBranchRef,visibility`.
- The stack: the package manager from `packageManager`, else the lockfile; the
  Node version from `.nvmrc` or `engines`; the root scripts by name. Never guess
  a command; leave out a step whose script does not exist.
- What is already there: every workflow in `.github/workflows/`, required
  checks in rulesets (`gh api repos/{owner}/{repo}/rulesets`), `.github/labeler.yml`,
  `.changeset/`, any Renovate or Dependabot config, and an old `effort-status`
  job inside another workflow.
- Workflows on `pull_request_target`: on a public repository GitHub blocks them
  by default, so they are already failing. Offer to move each to `pull_request`.

## 2. Offer the pieces

Put them to the human in one list, each with your recommendation and what it
writes:

| Piece | Kit files | Recommend |
| --- | --- | --- |
| integration check | `github/workflows/integration.yml` | yes |
| title lint | `github/workflows/pull-request-title.yml` | yes; squash merges make the title the commit |
| label job | `node <aep>/scripts/install.mjs --into . --update --automation github` | yes where the tracker is on |
| labeler | `github/workflows/labeler.yml`, `github/labeler.yml` | where areas of the code are worth a label |
| release | `github/workflows/release.yml`, `changeset/` | for packages or apps with versions |
| dependency updates | `github/renovate.json`, or `github/dependabot.yml` | Renovate where its app is installed, else Dependabot; never both |
| @claude | `github/workflows/claude.yml` | only when asked; review stays in-session |
| settings | `settings/` | yes, each call confirmed |

A repository that has its own version of a piece keeps it: show the
difference, and merge in what the kit adds only where the human agrees.

## 3. Write

Copy each chosen file, fill its placeholders from what you read, and merge
rather than add a second copy: one integration workflow, one title lint, one
writer per label family. Never rename a job a ruleset requires; every pull
request would become unmergeable. Replace an old `effort-status` job with the
current one instead of adding another. The labeler writes only an `area:`
family, from rules you fill from the repository's real layout; `type:` comes
from the title, through the label job.

Commit the files as one change in the repository's convention. Where the
repository runs AEP, do it as an effort (`[[skills/effort]]`) so it lands as one
pull request; in a repository with no commits yet, the first commit may carry
it.

## 4. Settings

Repository settings are outward acts on a shared repository. Show the exact
`gh api` call from `<aep>/kit/settings/README.md` for each and run only what the
human agreed to:

- the default-branch ruleset: a pull request, the `integration` check, code
  owner review (approvals 0 for a solo owner, else 1 or more), resolved
  threads, squash only, no force push or deletion;
- the default workflow token read-only;
- Actions allowed to create pull requests, only with the release piece;
- squash merges titled from the pull request, and branches deleted on merge;
- private vulnerability reporting, on public repositories;
- the workflow lockfile (`gh actions-lock`), which pins every action.

Apply the ruleset after the integration workflow has run once on the default
branch, so the check it requires exists.

## 5. Report

What was written, what was merged into existing files, which settings changed,
what was declined, and anything the human must do by hand: installing the
Renovate or Claude GitHub app, creating a secret, or a GitHub App token so the
release version pull request runs the checks.
