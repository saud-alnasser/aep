# The repository kit

The files `/aep:install`, `/aep:ci`, `/aep:repo` and `/aep:labels` offer to a
GitHub repository. Every piece is opt-in and can be written alone. An agent
copies a file, fills its placeholders from what it reads in the
repository, and merges it into whatever is already there; it never writes a
second copy of a file GitHub reads once, and never renames a job a ruleset
requires.

The kit ships in the distribution and is never installed into `.aep/`. A copy at
`~/.aep/kit/<same path>` wins over the file here. A file is a text template: a
placeholder in a bare YAML or JSON value position leaves the file invalid until
it is filled; one inside quotes stays valid and silently wrong, so search every
filled file for `{{` before writing it.

The defaults are the developer's own setup, corrected wherever current practice
differs: every workflow starts from `permissions: {}` and grants per job,
carries a timeout, and never runs on `pull_request_target`; one job writes each
label family.

## Placeholders

| Placeholder | Is | Read from |
| --- | --- | --- |
| `{{owner}}` | the GitHub handle or team that owns the code | `gh api user --jq .login`, or the org team |
| `{{repo}}` | `owner/name` | `gh repo view --json nameWithOwner` |
| `{{repo_name}}` | the repository's name alone | `gh repo view --json name` |
| `{{project}}` | the display name | the README's title, else the human |
| `{{pm}}` | `pnpm`, `npm`, `yarn` or `bun` | `packageManager` in `package.json`, else the lockfile |
| `{{pm_version}}` | the package manager's exact version | `packageManager`, else `{{pm}} --version` |
| `{{node}}` | the Node.js major version, as `24` | `.nvmrc`, else `engines.node` |
| `{{default_branch}}` | the default branch | `gh repo view --json defaultBranchRef` |
| `{{year}}` | the current year | the clock |
| `{{package_name}}` | the root package's name | the human, for a new repository |
| `{{cmd.install}}` | the frozen-lockfile install | `{{pm}}`: `pnpm install --frozen-lockfile`, `npm ci`, `yarn install --immutable`, `bun install --frozen-lockfile` |
| `{{cmd.format_check}}` | the formatting check | the root script `format:check`, run as `{{pm}} run format:check` |
| `{{cmd.lint}}` | the linter | the root script `lint` |
| `{{cmd.typecheck}}` | the type check | the root script `typecheck`, or `check` |
| `{{cmd.test}}` | the tests | the root script `test` |
| `{{cmd.build}}` | the build | the root script `build` |
| `{{access}}` | `public` or `restricted` | whether the packages are published to the public registry |
| `{{approvals}}` | required approvals, a number | `0` for a solo owner, `1` or more with other maintainers |
| `{{code_owner_review}}` | whether a code owner must approve, `true` or `false` | `false` for a solo owner, `true` where `CODEOWNERS` names other maintainers |
| `{{area}}`, `{{area.glob}}` | one `area:` label name and its path glob | the repository's real layout: workspace packages, apps, crates, top-level directories |
| `{{bug.reproduce_hint}}` | the bug form's "to reproduce" hint | default: `Steps, code snippets, a reproduction repository.` |
| `{{bug.environment_hint}}` | the bug form's environment hint | default: `The version of {{project}}, your operating system, and the versions of the runtime and tools involved.` |
| `{{docs.example}}` | the documentation form's example | default: `I would like the README to explain how to set up {{project}} locally.` |
| `{{security.response_days}}` | days to a first answer on a vulnerability report | the human |

A `{{cmd.*}}` whose script does not exist is never guessed: the step that would
run it is left out.

## Commit types and labels

Pull requests are squash-merged and titled `type(scope)!: summary`, so the title
is the commit on the default branch. These 11 types are the one list. The title
lint accepts exactly these, the pull request template's first line names them,
and the label job maps each to one `type:` label:

| Type | Label |
| --- | --- |
| `build` | `🏗️ type: build` |
| `chore` | `🧹 type: chore` |
| `ci` | `🔧 type: tools` |
| `docs` | `📚 type: documentation` |
| `feat` | `✨ type: enhancement` |
| `fix` | `🐞 type: bug` |
| `perf` | `✨ type: enhancement` |
| `refactor` | `🧹 type: chore` |
| `revert` | `🧹 type: chore` |
| `style` | `🧹 type: chore` |
| `test` | `🧪 type: tests` |

A `(deps)` scope on `fix` or `chore` maps to `🧹 type: chore`: a dependency bump
is not a bug fix. `!` before the colon, or a body line starting
`BREAKING CHANGE:` or `BREAKING-CHANGE:` (uppercase, as Conventional Commits
requires), sets `💥 flag: breaking changes`. A heading that mentions breaking
changes does not.

## One writer per label family

| Family | Written by |
| --- | --- |
| `status:`, `size:`, `flag: dependencies`, `flag: release` | AEP's label job (`seed/automation/github.yml`), from the pull request's state and diff |
| `type:` and `💥 flag: breaking changes` on pull requests | the same job, from the title and the body |
| `area:` | the opt-in labeler (`github/workflows/labeler.yml`), from paths |
| `type:` on issues, `priority:`, every other flag | people, agents and the issue forms |

Two writers of one family race, and the last to run wins. Before writing a
labeler rule or keeping an existing labeler, take out any label the label job
also writes.

## Files

Paths are relative to this directory. The target is where the file goes in the
repository.

### CI and automation (`/aep:ci`)

**`github/workflows/integration.yml`** → `.github/workflows/integration.yml`.
The check: install, then format check, lint, typecheck, test and build, on pull
requests and on pushes to the default branch. The job is named `integration`,
the name the ruleset requires.
Placeholders: `{{default_branch}}`, `{{pm}}`, `{{node}}`, `{{cmd.install}}`,
`{{cmd.format_check}}`, `{{cmd.lint}}`, `{{cmd.typecheck}}`, `{{cmd.test}}`,
`{{cmd.build}}`.
Detect: every workflow on `pull_request` (an existing `check.yml` or
`integration.yml` is merged, not doubled); the checks the default branch
requires, from `gh api repos/{{repo}}/rules/branches/{{default_branch}}` and
classic protection; `.nvmrc` and `engines`; the root scripts. Drop the pnpm
setup step for another package manager.

**`github/workflows/pull-request-title.yml`** → same path.
Lints the title against the 11 types.
Placeholders: none.
Detect: a title lint that already exists, possibly as a step inside the
integration workflow; the repository's squash settings.

**`github/workflows/labeler.yml`** and **`github/labeler.yml`** →
`.github/workflows/labeler.yml` and `.github/labeler.yml`.
Opt-in `area:` labels from paths, with `actions/labeler` on `pull_request`.
Placeholders: `{{area}}`, `{{area.glob}}`, one entry per area.
Detect: an existing `.github/labeler.yml` and the families it writes; any
labeler on `pull_request_target`, which GitHub blocks on public repositories;
`gh label list --limit 500`. Create the `area:` labels before the first run.

**`github/workflows/release.yml`**, **`changeset/config.json`** and
**`changeset/README.md`** → `.github/workflows/release.yml`,
`.changeset/config.json` and `.changeset/README.md`.
Changesets: a version pull request on each push to the default branch, and
nothing published unless an opt-in in the workflow's comments is taken.
Placeholders: `{{default_branch}}`, `{{pm}}`, `{{node}}`, `{{cmd.install}}`,
`{{repo}}`, `{{access}}`.
Detect: `.changeset/` and the `@changesets/cli` version in `package.json`;
`knope.toml` or `release-please-config.json`; an existing release workflow and
its `changesets/action` major (v1 input names do not work on v2);
`@changesets/changelog-github` in the dev dependencies, which `config.json`
names; the setting that lets Actions create pull requests. Drop the pnpm setup
step for another package manager.

**`github/renovate.json`** → `.github/renovate.json`, the default, or
**`github/dependabot.yml`** → `.github/dependabot.yml` where the human asks for
it or already runs it. Never both. Weekly grouped dependency updates titled
`chore(deps)`. Renovate does nothing until its GitHub App is installed: say so
in the report.
Placeholders: none. Add Dependabot entries per stack (`cargo`, `bun`).
Detect: a Renovate config anywhere Renovate looks (`renovate.json`,
`.github/renovate.json`, `.renovaterc*`, `package.json#renovate`), an existing
`.github/dependabot.yml`, and whether the Renovate GitHub App is installed (ask:
the API cannot tell without app credentials).

**`github/workflows/claude.yml`** → `.github/workflows/claude.yml`.
Opt-in `@claude` mentions with `anthropics/claude-code-action`.
Placeholders: none.
Detect: an existing workflow using `anthropics/claude-code-action`, its
pre-v1 inputs (`direct_prompt`, `mode`), and the Claude GitHub App. Prefer
`/install-github-app`, which also stores the secret.

**`settings/default-branch-ruleset.json`** and **`settings/README.md`**: not
written into the repository. The ruleset body and the `gh api` calls for each
repository setting, each its own opt-in.
Placeholders: `{{approvals}}`, `{{code_owner_review}}`, `{{repo}}`.
Detect: existing rulesets and the checks they require; the current merge,
workflow-token and vulnerability-reporting settings. Apply the ruleset after
`integration` has run once.

### Repository files (`/aep:repo`)

**`github/ISSUE_TEMPLATE/bug_report.yml`**,
**`github/ISSUE_TEMPLATE/feature_request.yml`**,
**`github/ISSUE_TEMPLATE/documentation.yml`** and
**`github/ISSUE_TEMPLATE/config.yml`** → `.github/ISSUE_TEMPLATE/`.
Bug, feature and documentation forms, and the chooser with blank issues off.
Placeholders: `{{bug.reproduce_hint}}`, `{{bug.environment_hint}}`,
`{{docs.example}}`, `{{project}}`, and `{{repo}}` in the commented contact
links.
Detect: `.github/ISSUE_TEMPLATE/` (any `.yml` or `.md`); an account-level
`.github` repository whose templates the repository's own replace; whether
Discussions and private vulnerability reporting are on, for the contact links;
whether the account has issue types, to add `type: Bug` or `type: Feature`
beside the labels. Create the labels first: a form drops a label that does not
exist. The labels used are `🐞 type: bug`, `✨ type: enhancement`,
`📚 type: documentation`, `❔ flag: unconfirmed` and `📝 flag: triage`.

**`github/CODEOWNERS`** → `.github/CODEOWNERS`.
The owner owns everything, and `.github/` explicitly.
Placeholders: `{{owner}}`.
Detect: a CODEOWNERS in `.github/`, the root or `docs/`; the first found wins.

**`community/SECURITY.md`** → `SECURITY.md`.
How to report a vulnerability privately.
Placeholders: `{{repo}}`, `{{security.response_days}}`.
Detect: SECURITY in `.github/`, the root or `docs/`, or in the account's
`.github` repository; whether private vulnerability reporting is on.

**`community/CONTRIBUTING.md`** → `CONTRIBUTING.md`.
Prerequisites, the commands CI runs, and the title convention.
Placeholders: `{{project}}`, `{{node}}`, `{{pm}}`, `{{repo}}`, `{{repo_name}}`,
`{{default_branch}}`, `{{cmd.install}}`, `{{cmd.format_check}}`,
`{{cmd.lint}}`, `{{cmd.typecheck}}`, `{{cmd.test}}`, `{{cmd.build}}`.
Detect: CONTRIBUTING in `.github/`, the root or `docs/`.

**`shape/.gitattributes`**, **`shape/.npmrc`**, **`shape/.nvmrc`**,
**`shape/.prettierrc`**, **`shape/pnpm-workspace.yaml`** and
**`shape/package.json`** → the repository root.
The starting shape, for an empty repository only: LF line endings, strict
engines, the Node version, Prettier, the workspace file for a monorepo only,
and a `package.json` with `packageManager`, `engines` and the root scripts the
integration check runs. Install the tools the scripts name
(`prettier`, `eslint`, `typescript`) and write the ESLint and TypeScript
configs for the stack chosen; those are the first effort's, not the kit's.
Placeholders: `{{node}}`, `{{pm}}`, `{{pm_version}}`, `{{package_name}}`.
Detect: that the repository is empty. Never write these over existing files.
