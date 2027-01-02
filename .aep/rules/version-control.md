---
use-when: "committing, branching, starting a job, or bringing work into main"
---

# Version control

GitHub issues and pull requests, squash-merged into `main`, one job per pull
request.

## What an agent may do

| Without asking | Only when the human allows it |
| --- | --- |
| commit, branch, local rebase, worktrees, local tags | release, publish, push tags, force-push |
| **merge a change that ships nothing**, once its check passed | merge a change to what ships |
| read remotes: fetch, `gh pr view`, `gh issue list` | push to `main` |
| **push the job's branch, open its draft pull request, mark it ready when its proof is there** | force-pushing a branch someone else may hold |

**What ships is a release as soon as it is in `main`:** all that `setup.mjs` installs (`pages/`, `forms/`, `lib/`, `board.mjs`, `claude/`,
`setup.mjs` itself) and `version.txt`. Such a merge waits for the human's yes, one for each release. All else, such as `.aep/`,
`tests/`, `evals/`, the README and the checks on GitHub, goes in by itself, but for what the human's wishes hold back: rules about
what waits for a yes, about keys or releases, and removing what is saved nowhere else. The human, 2027-01-01 and 2027-01-02. `--admin` stays the human's.

*Why the line sits there: an installed AEP hears of what is in `main`, and the human's other projects take it from there.*

## Commits

Conventional Commits, `type(scope): summary`, where the scope names the surface
changed (`board`, `walls`, `readme`). Say what
capability changed and why, never a file-by-file account. One logical change
per commit. Never `--no-verify`; a failing hook is a finding.

The pull request title becomes the squash commit on `main`, so it follows the
same form, and `📝 pull request title` checks it.

## Branches

A branch is named for its job, with the issue's number before it where there is one,
and begins at the tip of `main`. A job that needs another's work waits for it to merge.

## Where the closing keyword goes

`Closes #<issue>` goes in the pull request body, never in a commit: this
repository merges branches through pull requests. A part of an issue says
`Refs #<issue>`.

Check `git show --stat` after any amend; an amend can pick up files nothing
staged.

## Pull request descriptions

The shape in `.github/pull_request_template.md`, plus one line in the risk
section: the release the change cuts.

`[[notes/github]]` has the remote and GitHub's traps, and `[[notes/build]]`
the checks that must pass before a commit.
