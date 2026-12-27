---
use-when: "a GitHub repository should get or update its CI/CD: checks, pull request title lint, labels, releases with changesets, dependency updates, the @claude workflow, or its merge and workflow settings; or its CI made faster or cheaper"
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
- What is already there: every workflow in `.github/workflows/`, and whether
  each declares `permissions:`; `.github/labeler.yml`, `.changeset/`, any
  Renovate or Dependabot config, and an old `effort-status` job in any workflow.
- The checks the default branch requires, from rulesets
  (`gh api repos/{owner}/{repo}/rules/branches/<default>`, its
  `required_status_checks` rules) and from classic protection
  (`gh api repos/{owner}/{repo}/branches/<default>/protection`). The list of
  rulesets alone carries no rules.
- Workflows on `pull_request_target`: on a public repository GitHub blocks them
  by default, so they are already failing. Offer to move each to `pull_request`.

## 2. Offer the pieces

Put them to the human in one list, each with your recommendation and what it
writes:

| Piece | Kit files | Recommend |
| --- | --- | --- |
| integration check | `github/workflows/integration.yml` | yes |
| title lint | `github/workflows/pull-request-title.yml` | yes; squash merges make the title the commit |
| label job | `<aep>/seed/automation/github.yml`, as `.github/workflows/effort-status.yml` | yes where the tracker is on |
| labeler | `github/workflows/labeler.yml`, `github/labeler.yml` | where areas of the code are worth a label |
| release | `github/workflows/release.yml`, `changeset/` | for packages or apps with versions |
| dependency updates | `github/renovate.json`, or `github/dependabot.yml` | Renovate, the default; Dependabot only where the human asks for it or already runs it; never both |
| @claude | `github/workflows/claude.yml` | only when asked; review stays in-session |
| settings | `settings/` | yes, each call confirmed |
| speed | `[[skills/ci/faster]]` | where the checks a merge waits for take over five minutes |

A repository that has its own version of a piece keeps it: show the
difference, and merge in what the kit adds only where the human agrees.

## 3. Write

Copy each chosen file, fill its placeholders from what you read, and merge
rather than add a second copy: one integration workflow, one title lint, one
writer per label family. Never rename a job a ruleset requires; every pull
request would become unmergeable. An old `effort-status` job, wherever it
lives, is removed in favour of the current file, never kept beside it. The labeler writes only an `area:`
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

- the default-branch ruleset `default`: a pull request with code owner review
  (approvals 0, else 1 or more with other maintainers), stale approvals
  dismissed, the repository's integration check (`integration` from the kit,
  or the job it kept) on an up-to-date branch, squash only, linear history, no
  force push or deletion,
  maintainers and admins bypassing in pull requests only;
- Actions: all actions allowed, first-time contributors approved, the workflow
  token read and write, and Actions allowed to create and approve pull requests;
- pull requests from collaborators only, squash merges titled by the pull
  request, branches deleted on merge, and linked issues closed on merge;
- private vulnerability reporting, on public repositories;
- the workflow lockfile (`gh actions-lock`), which pins every action.

Apply the ruleset after the integration workflow has run once on the default
branch, so the check it requires exists. Where the CI files land as a pull
request, that is after it merges: say so in the report, and apply it then.

## 5. Report

What was written, what was merged into existing files, which settings changed,
what was declined, and anything the human must do by hand: installing the
Renovate or Claude GitHub app, creating a secret, or a GitHub App token so the
release version pull request runs the checks.
