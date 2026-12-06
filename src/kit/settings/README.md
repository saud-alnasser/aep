# Repository settings

Each section below is one opt-in. Read the current value first, show the human
the change, and make it only on a yes. Every call needs admin access to the
repository. `{{repo}}` is `owner/name`.

## Default-branch ruleset

`default-branch-ruleset.json` protects the default branch: no deletion, no force
push, linear history, changes only through a squash-merged pull request whose
review threads are resolved, and the `integration` check passing against the
newest commit of the branch.

Fill `{{approvals}}` and `{{code_owner_review}}` in a copy outside the
repository and pass that copy as `--input`; the file is not valid JSON until
both are filled.

- A solo owner: `0` and `false`. GitHub never lets an author approve their own
  pull request, so a required code owner review would hold every pull request
  until the bypass below. The integration check is the gate, and a merge granted
  to an agent goes through by the normal route, never the bypass.
- Other maintainers: `1` or more, and `true` where `CODEOWNERS` names them.

The bypass entry is the repository admin role (`actor_id` 5) in
`pull_request` mode: an admin can merge a pull request the rules would hold,
and still cannot push to the branch directly. Remove it when every merge should
wait for the rules.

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

## Read-only workflow token

The token every workflow gets by default becomes read-only. Each kit workflow
already asks for the scopes it needs, job by job. A workflow with no
`permissions:` key relies on the write default and starts failing with 403
after this call: give each one its own `permissions:` first. The call sends
only this field, so the setting below is left as it is.

```bash
# https://docs.github.com/en/rest/actions/permissions#get-default-workflow-permissions-for-a-repository
gh api repos/{{repo}}/actions/permissions/workflow

# https://docs.github.com/en/rest/actions/permissions#set-default-workflow-permissions-for-a-repository
gh api -X PUT repos/{{repo}}/actions/permissions/workflow \
  -f default_workflow_permissions=read
```

## Let Actions open pull requests

Only when the release workflow is chosen: changesets opens the version pull
request with the workflow token. `can_approve_pull_request_reviews` is the API
side of the setting "Allow GitHub Actions to create and approve pull requests";
the REST page describes it as "Whether GitHub Actions can approve pull
requests".

```bash
# https://docs.github.com/en/rest/actions/permissions#set-default-workflow-permissions-for-a-repository
gh api -X PUT repos/{{repo}}/actions/permissions/workflow \
  -f default_workflow_permissions=read \
  -F can_approve_pull_request_reviews=true
```

## Squash merges, titled by the pull request

The pull request title becomes the commit subject on the default branch, which
is why the title is linted. `squash_merge_commit_message` has to be sent with
`squash_merge_commit_title`; `PR_BODY` keeps the description as the commit
body, `BLANK` leaves it empty. The description goes in as written, so its
hidden metadata block lands in the commit body too; choose `BLANK` where the
history should carry the title alone.

```bash
# https://docs.github.com/en/rest/repos/repos#update-a-repository
gh api -X PATCH repos/{{repo}} \
  -F allow_squash_merge=true \
  -F allow_merge_commit=false \
  -F allow_rebase_merge=false \
  -f squash_merge_commit_title=PR_TITLE \
  -f squash_merge_commit_message=PR_BODY
```

## Delete branches on merge

```bash
# https://docs.github.com/en/rest/repos/repos#update-a-repository
gh api -X PATCH repos/{{repo}} -F delete_branch_on_merge=true
```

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
