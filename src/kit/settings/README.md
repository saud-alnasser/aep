# Repository settings

Each section below is one opt-in. Read the current value first, show the human
the change, and make it only on a yes. Every call needs admin access to the
repository. `{{repo}}` is `owner/name`.

## Default-branch ruleset

`default-branch-ruleset.json`, named `default`, protects the default branch:
no deletion, no force push, linear history, and changes only through a
squash-merged pull request that a code owner reviews, with stale approvals
dismissed on a new push, and the `integration` check passing on a branch that
is up to date with the default branch.

Fill `{{approvals}}` in a copy outside the repository and pass that copy as
`--input`; the file is not valid JSON until it is filled. `0` is the default:
the code owner review is the gate. `1` or more once there are other
maintainers.

The bypass entries are the maintain (`actor_id` 2) and admin (`actor_id` 5)
repository roles, in `pull_request` mode: they can merge a pull request the
rules would hold, and still cannot push to the branch directly. A solo owner,
who can never approve their own pull request, merges through it. An agent never
does: a merge granted to it stops at ready while a review is still wanted.

Set the `required_status_checks` entry's `context` to the check job the
repository runs: `integration` from the kit, or the name of the existing job
where it was kept. A required check that never reports holds every pull
request. `integration_id` 15368 is GitHub Actions, so only a workflow can
satisfy it.

Read what the default branch already requires first, and never rename a check
it requires. The list of rulesets carries no rules; these two calls do:

```bash
# https://docs.github.com/en/rest/repos/rules#get-rules-for-a-branch
gh api repos/{{repo}}/rules/branches/{{default_branch}}

# https://docs.github.com/en/rest/branches/branch-protection#get-branch-protection
gh api repos/{{repo}}/branches/{{default_branch}}/protection

# Existing rulesets, to replace one by its id:
# https://docs.github.com/en/rest/repos/rules#get-all-repository-rulesets
gh api repos/{{repo}}/rulesets
```

Create it:

```bash
# https://docs.github.com/en/rest/repos/rules#create-a-repository-ruleset
gh api -X POST repos/{{repo}}/rulesets --input default-branch-ruleset.json
```

Or replace an existing one by its id (PUT, not PATCH):

```bash
# https://docs.github.com/en/rest/repos/rules#update-a-repository-ruleset
gh api -X PUT repos/{{repo}}/rulesets/<id> --input default-branch-ruleset.json
```

## Actions

All actions and reusable workflows allowed; workflows from first-time
contributors wait for approval; the workflow token reads and writes, and
Actions may create and approve pull requests, which a release workflow needs
to open its version pull request. Each kit workflow still declares its own
`permissions:`, job by job, so a job gets only what it asks for.

```bash
# https://docs.github.com/en/rest/actions/permissions#set-github-actions-permissions-for-a-repository
gh api -X PUT repos/{{repo}}/actions/permissions \
  -F enabled=true -f allowed_actions=all

# https://docs.github.com/en/rest/actions/permissions#set-fork-pr-contributor-approval-permissions-for-a-repository
gh api -X PUT repos/{{repo}}/actions/permissions/fork-pr-contributor-approval \
  -f approval_policy=first_time_contributors

# https://docs.github.com/en/rest/actions/permissions#set-default-workflow-permissions-for-a-repository
gh api -X PUT repos/{{repo}}/actions/permissions/workflow \
  -f default_workflow_permissions=write \
  -F can_approve_pull_request_reviews=true
```

## Pull requests and merging

Pull requests from collaborators only; squash merges only, the commit titled by
the pull request with an empty body; head branches deleted on merge. The title
becomes the commit subject on the default branch, which is why it is linted.
`BLANK` keeps the description, and its hidden metadata block, out of the
commit. `squash_merge_commit_message` has to be sent with
`squash_merge_commit_title`.

```bash
# https://docs.github.com/en/rest/repos/repos#update-a-repository
gh api -X PATCH repos/{{repo}} \
  -f pull_request_creation_policy=collaborators_only \
  -F allow_squash_merge=true \
  -F allow_merge_commit=false \
  -F allow_rebase_merge=false \
  -f squash_merge_commit_title=PR_TITLE \
  -f squash_merge_commit_message=BLANK \
  -F delete_branch_on_merge=true
```

## Auto-close issues

Merging a pull request that links an issue closes it. GitHub turns this on by
default, under Settings, General, Issues, and the REST API does not expose it:
ask the human to confirm it is on. The `Closes #<n>` an effort's pull request
carries depends on it.

## Private vulnerability reporting

Public repositories. It lets anyone report a vulnerability privately, and it is
the target `SECURITY.md` and the issue chooser's security link point at.

```bash
# https://docs.github.com/en/rest/repos/repos#check-if-private-vulnerability-reporting-is-enabled-for-a-repository
gh api repos/{{repo}}/private-vulnerability-reporting

# https://docs.github.com/en/rest/repos/repos#enable-private-vulnerability-reporting-for-a-repository
gh api -X PUT repos/{{repo}}/private-vulnerability-reporting
```

## Workflow lockfile

GitHub's workflow lockfile, `.github/workflows/actions.lock`, pins every action
the workflows use, the actions those use included, to a commit. It replaces
pinning a SHA in each `uses:` line. The kit's workflows ship with tag
references; this is the step that pins them. Never edit the lockfile by hand.

```bash
# https://docs.github.com/en/actions/how-tos/secure-your-work/lock-workflow-dependencies
gh extension install github/gh-actions-lock
gh actions-lock
```

The extension rewrites each `uses:` tag to the exact version it resolved. A
local action (`uses: ./...`) is never locked: add `--migrate-local-actions`,
the recommended option, or `--ignore-local-actions`. Commit the lockfile with
the workflows. Concepts:
https://docs.github.com/en/actions/concepts/security/workflow-dependency-lockfiles
