# Repository kit: the developer's setup, current best practice, and what AEP should ship

Research for AEP 5.0 `/aep:install`, date 2026-12-06. Part 1 reads the developer's repositories under `C:\Users\saud-alnasser\Documents\workspace\`. Part 2 cites primary sources, all read on 2026-12-06. Part 3 merges the two. Appendix A holds the exact contents of every file recommended as a base.

**Conventions.**
- Paths in Part 1 are relative to the workspace root, for example `worldline/.github/...`.
- Dates are the last `git log` date of each file.
- Hashes were taken with CR stripped. Many working copies are CRLF (`core.autocrlf=true` on this machine), but git stores LF (`git ls-files --eol` shows `i/lf w/crlf`). So line endings are a working-tree artifact, not a variant.
- **[not fetched]** marks a claim made from general knowledge and not checked against a page this session.

---

## Part 1. The developer's setup

### 1.0 Repositories at a glance

| repo | visibility | last commit | lineage | release tool | deps bot |
|---|---|---|---|---|---|
| worldline | private | 2026-12-06 | adopted rentable's set on 2026-11-01 (`81e31189 chore: adopt rentable's labels, github templates, and changesets (#1)`) | changesets (action v2.1.2), version PR only | **none** |
| rentable | **public** | 2026-11-01 | origin of the current generation | changesets v2 + custom tag + tauri-action | renovate |
| saud-alnasser | **public** | 2026-11-01 | newest AEP-shaped variant (2026-09-08) | none (Pages deploy) | renovate |
| etg | private | 2026-10-27 | script-based title labeler | changesets v2 + tag-triggered assets | renovate |
| nexuscord | private | 2026-10-11 | | changesets action v1 | renovate |
| screeps | private | 2026-10-11 | | changesets action v1 | renovate |
| mudaraj | private | 2026-04-23 | | changesets action v1 | renovate |
| support-app | (org `techtronix-io`, not resolvable with this token) | 2026-02-03 | first script-based title labeler | changesets action v1 | renovate |
| nova-lang | private | 2026-10-11 | 2024 Rust generation | knope | renovate |
| monkey-lang | **public** | 2025-12-11 | 2024 Rust generation (initial commit 2024-02-15 had the whole kit) | knope | renovate |
| pl-0 | **public** | 2025-12-01 | Rust, no release | none | none |
| discord-trengo-integration | private | 2026-03-07 | Rust, Fly deploy | none | renovate |

Settings read with `gh api` for every resolvable repo:
- default branch `main`;
- squash merge only (worldline also allows merge commits);
- `squash_merge_commit_title: PR_TITLE` and `squash_merge_commit_message: BLANK` (checked on rentable, saud-alnasser, worldline and etg);
- `delete_branch_on_merge: true`;
- **`default_workflow_permissions: write`** with `can_approve_pull_request_reviews: true` (rentable, worldline, etg, saud-alnasser).

The rentable `default` ruleset (active) requires:
- squash only;
- `require_code_owner_review: true` with `required_approving_review_count: 0`;
- `dismiss_stale_reviews_on_push`;
- linear history and no force-push or deletion;
- the required status check `integration`, strict.

### 1.1 PR template: `.github/pull_request_template.md` vs `.github/PULL_REQUEST_TEMPLATE.md`

**Both names are not really there.** Every repo tracks only `.github/pull_request_template.md` (`git ls-files .github | grep -i pull_request`). `PULL_REQUEST_TEMPLATE.md` "exists" only because the Windows filesystem is case-insensitive, so both names open the same file: same hash, and no git history under the uppercase name. This is not a mistake in any repo. It is a trap for install:
- Writing both names on Windows overwrites one file.
- Writing both on Linux or macOS creates two files.
- Detection must therefore be case-insensitive, and must check all three locations GitHub reads (see 2.2).

Variants:

| hash | repos | date (newest) | shape |
|---|---|---|---|
| `eb794d62` | monkey-lang, screeps, nexuscord, pl-0, discord-trengo, nova-lang, support-app, etg | 2026-08-29 (etg) | title-convention comment, `Closes`, `## 🎯 Changes` |
| `8d878bf5` | rentable, mudaraj, worldline | 2026-11-01 | the above plus `## ✅ Checklist` with a tests checkbox |
| `f4ac5473` | saud-alnasser | 2026-09-08 | AEP-shaped: Problem / Solution / Architectural impact / Testing / Breaking changes; types list adds `style|test` |

- **Generic:** all three are generic.
- **Stack-specific:** none.
- **Defect:** the first two list 9 types `[build|chore|ci|docs|feat|fix|perf|refactor|revert]`, while the title lint (amannn v6, default types) also accepts `style` and `test`. Only the saud-alnasser variant lists all 11.

### 1.2 Issue forms: `.github/ISSUE_TEMPLATE/*`

All repos have `bug_report.yml` and `feature_request.yml`. All but screeps have `documentation.yml`. All have `config.yml`.

- **`config.yml`** is `blank_issues_enabled: false` everywhere, with no `contact_links`. It is identical across repos.
- **Shared frame:**
  - credits trpc and create-t3-app;
  - title prefixes `bug: ` / `feat: ` / `docs: `;
  - labels `['🐞 type: bug', '❔ flag: unconfirmed', '📝 flag: triage']`, `['✨ type: enhancement', '📝 flag: triage']` and `['📚 type: documentation', '📝 flag: triage']`;
  - a final "👨‍👧‍👦 Contributing" checkbox.
  - All of these labels exist in AEP's `src/seed/labels.json`.
- **Variants differ only in:**
  - stack-specific example text, which are the placeholders. In the bug form these are the `reproduction-steps` and `environment` descriptions; in documentation it is the `placeholder` line;
  - typo fixes. Old forms say "if this is a regress mention the version(s) in which the bug didn't not occur on" and "implement fix this bug"; worldline and saud-alnasser fixed both;
  - lowercase names without the credits header in etg and support-app;
  - quote style.
- **Newest and cleanest:** worldline (2026-11-01) and saud-alnasser (2026-09-08). The feature form is byte-identical across rentable, mudaraj, saud-alnasser and worldline.
- **Generic environment text:** rentable's `npx envinfo --system --binaries` is Node-specific. saud-alnasser's is web-specific. worldline's is game-specific.
- **Base:** worldline, with the three example strings made placeholders (Appendix A.2).

### 1.3 CODEOWNERS

`.github/CODEOWNERS` is `* @saud-alnasser` in every repo that has one. etg and support-app have none. The owner handle is the only content, so it is a placeholder.

### 1.4 Workflows

| file | repos | triggers | permissions | labels |
|---|---|---|---|---|
| `check.yml` (worldline) / `integration.yml` (others) | all but discord-trengo | `pull_request` to `main` (worldline). Newer ones use `types: [opened, reopened, synchronize]` and deliberately drop `edited` (rentable, saud-alnasser) | worldline: job `contents: read`. **saud-alnasser, nova-lang, monkey-lang and pl-0 declare none**, so they inherit the repo default of write | none |
| `pull-request-title.yml` | worldline, rentable, saud-alnasser | `pull_request` `[opened, reopened, edited, synchronize]` | `pull-requests: read` | none |
| `labeler.yml` (workflow) | all 12 | `pull_request_target` (all). Newer ones add `pull_request: [closed]` for the `effort-status` job; nova-lang uses `pull_request_target` with `closed` | `contents: read`, `pull-requests: write`. `effort-status`: `pull-requests: write`, `issues: write`. support-app and etg add `issues: write` | writes `type:` from files and title, `flag: dependencies` / `flag: release` from files, `💥 flag: breaking changes` from title, and `status: done` on close |
| `release.yml` | changesets repos + knope repos | `push` to `main` (changesets). knope: `pull_request: [closed]` where `head_ref == 'release'`. etg also runs on `tags: v*.*.*` | worldline and rentable: `contents: write`, `pull-requests: write`. **etg, mudaraj, nexuscord, screeps and nova-lang declare none** | none |
| `prepare_release.yml` | nova-lang, monkey-lang | `push` to `main`, skipping `chore: prepare release` commits | none | none (knope opens a `release` branch PR) |
| `warm-cache.yml` | worldline, rentable | `push` to `main` | `contents: read` | none |
| `deploy.yml` | saud-alnasser (Pages), discord-trengo (`fly-deploy.yml`) | `push` to `main` (+ `workflow_dispatch`) | Pages: build `contents: read`; deploy `pages: write`, `id-token: write`. Fly: none | none |

**The check workflow.** It is stack-specific in its steps and generic in its frame. The frame:
- checkout;
- setup the package manager, then setup-node with `cache: 'pnpm'` and `node-version: 24`;
- `install --frozen-lockfile`;
- format check, lint, typecheck, test, build, in the order of the root scripts;
- `concurrency` per PR with `cancel-in-progress: true`;
- `timeout-minutes`;
- a comment warning that the job name is what the ruleset requires.

Patterns worth keeping as generic:
- **"Classify the change"** (worldline `tools/ci/classify.mjs`, rentable `steps.changed`): skips the Rust half when the diff has no Rust in it.
- **Warm cache** (worldline `warm-cache.yml` + `.github/actions/rust-setup` with `save-if: ${{ inputs.save }}`): PRs restore and never save, and `main` saves. This matches GitHub's cache scoping (2.1).
- **Memo cache** (rentable): `actions/cache/restore` keyed on the tree, so an unchanged tree skips the whole gate.

**Title lint.** `pull-request-title.yml` uses `amannn/action-semantic-pull-request@v6` with no `types:` input, so it gets the default list. It was split out of integration on purpose: `edited` fires when the stacking tool sets the PR body, and re-running a 13-minute gate for that was waste (rentable comment). `synchronize` is kept so the check can later be made required.

**Labeler workflow: three generations.**
1. **2024** (monkey-lang initial commit): `actions/labeler@v5`, `sync-labels: true` only.
2. **2025-10 to 2026-08:** added `pr-title-labeler`. It is either `mauroalderete/action-assign-labels@v1`, an inline YAML map from conventional type to label (monkey, pl-0, discord, mudaraj, screeps, nova, rentable, nexuscord, worldline, saud-alnasser), or `actions/github-script` running `.github/scripts/pr-title-labeler.cjs` (support-app, etg; etg's is the best logic: it maps all 11 types, treats a `chore(deps)`/`fix(deps)` title as chore, and reads `BREAKING CHANGE` from the body).
3. **2026-08+:** added AEP's `effort-status` job (closed moves the PR and the issues it closes to `✔️ status: done`). Because `on:` is per file, each job carries an `if:` guard.

**Labeler defects, from the files:**
- **rentable has no `if:` guards** on `file-based-labeler` and `pr-title-labeler`, so they also run on `pull_request: closed`. Its `effort-status` lines also lost their `\` continuations; they still work, joined onto one line.
- **rentable's `.github/labeler.yml` uses the v4 `any: ['glob']` shape** under `actions/labeler@v7`. worldline's own comment says "The older `any: ['<glob>']` shape is not read by v5 and later." So rentable's file labels do not work.
- **Label races.**
  - saud-alnasser's `.github/labeler.yml` says the file owner and the title owner "must stay disjoint". Yet it maps `📚 type: documentation` and `🔧 type: tools` from paths with `sync-labels: true`, while the title job (`maintain-labels-not-matched: false`) also writes `type:` labels and removes the ones it did not compute. The result depends on which job runs last.
  - nova-lang and the 2025 generation have the same race.
  - worldline is the only one that avoids it: `sync-labels` off and `maintain-labels-not-matched: true`, with a comment explaining why.
- **Type maps are incomplete.** worldline and nova map 9 types and have no `perf`, `style` or `revert`, although the lint accepts them. saud-alnasser and etg map all 11.
- **Confirmed breakage since 2026-12-02.** rentable (public) labeler runs: every run up to 2026-12-01 succeeded. From 2026-12-02 on, every `pull_request_target` run ends in `startup_failure` (2 on 12-02, then 1, 5, 3 and 2 per day through 12-06; `gh run list -R saud-alnasser/rentable --workflow labeler.yml`). This is GitHub's default block on `pull_request_target` in public repos (2.1). saud-alnasser, monkey-lang and pl-0 are also public and use the same trigger.

**Release** (see 1.6). **knope generation** (nova-lang, monkey-lang):
- `prepare_release.yml` runs `knope prepare-release`. That switches to a `release` branch, runs `PrepareRelease` and `cargo update -w`, commits `chore: prepare release $version`, force-pushes, and opens a PR.
- `release.yml` runs on that PR's merge: it builds a 4-target matrix, uploads artifacts, and runs `knope release` to create the GitHub release with assets.
- Config is in `knope.toml`; `.changeset/.gitkeep` holds knope's change files.

### 1.5 Label config

- **`.github/labeler.yml`** maps `actions/labeler` paths to labels. Generic families: `📚 type: documentation` (`**/*.md`, `**/*.mdx`), `🔧 type: tools` (config, rc, ignore and attributes files, `.github/**`), and `📦 flag: dependencies` (lockfiles). etg adds an `area:` family (stack-specific paths) and `🚀 flag: release` (`CHANGELOG.md`).
  - Best generic variant: saud-alnasser (2026-09-08). It has the broad lockfile set (`package-lock.json`, `pnpm-lock.yaml`, `yarn.lock`, `bun.lock`) and the warning that labeler "creates a label that does not exist rather than failing" (A.5).
- **`.github/labels.yml`** defines six size buckets (`XS` 0, `S` 10, `M` 100, `L` 500, `XL` 1000, `XXL` 5000), with colours and a "too big" comment for XL and XXL.
  - **No workflow reads it** in any repo (`grep labels.yml` over all `.github` trees finds nothing). saud-alnasser's header says so: "nothing in .github/workflows reads this file."
  - It is a leftover from a size-labeler action that was never wired up, or was removed.
  - Its label names and colours match AEP's `size:` family exactly.
  - Its thresholds are off by one from AEP's: `S` starts at 10 lines, while AEP's `🦔 size: tiny` covers "up to 10 changed lines".
- **Relation to AEP's 37-label set** (`src/seed/labels.json`):
  - Every label the developer's forms and labelers write is in the AEP set: `type:` (8), `size:` (6), `flag: dependencies`, `flag: release`, `flag: breaking changes`, `flag: triage` and `flag: unconfirmed`.
  - AEP adds `status:` (5), `priority:` (4) and the remaining flags.
  - AEP's set is the superset. The developer's repos already carry these labels (the effort-status job's comments say they must exist byte for byte, emoji included).

### 1.6 Changesets and how releases are cut

- **CLI and action versions.**
  - worldline runs `@changesets/cli` 3.0.3 (Changesets v3), and its config `$schema` is `@changesets/config@4.0.0` (rentable too).
  - Older repos use schemas 2.3.x to 3.1.x and `changesets/action@v1` with v1 inputs (`title`, `commit`, `version`).
  - worldline is on `changesets/action@v2.1.2` (the latest, 2.1). rentable is on `@v2.1.1` and etg on `@v2`.
- **`.changeset/config.json` fields that vary by repo:**
  - `changelog`: `@changesets/changelog-github` with `repo: owner/name`, a placeholder. etg uses the default `@changesets/cli/changelog`.
  - `privatePackages`: `{version: true, tag: false}` in worldline, which is exactly v3's "keep v2 behaviour" setting (2.5); `tag: true` elsewhere.
  - `access`: `restricted` in worldline, `public` elsewhere.
  - `ignore`: two private workspace packages in worldline.
  - Shared values: `baseBranch: main` and `commit: false` everywhere.
- **`.changeset/README.md`** is the stock generated text, identical everywhere it exists.
- **How releases are cut.** In every changesets repo, a push to `main` makes the action open or update a `chore: version package` PR. All of them override the default "Version Packages" title so it passes the title lint. Merging that PR runs the version step. After that the repos differ:
  - **worldline** publishes nothing (`create-github-releases: false`, `push-git-tags: false`).
  - **rentable** runs `changeset-tag.cjs`, which cuts `<name>@<version>` and pushes the tag. A second job then builds signed Tauri artifacts on a 4-OS matrix with `tauri-action` and creates a **draft** release.
  - **etg** pushes a `v*.*.*` tag by hand, which triggers an `assets` job.
  - **nexuscord and screeps** build binaries before the action.
- **The `changeset-version.cjs` wrapper** (credits create-t3-app) runs in every changesets repo. It runs `changeset version`, then `pnpm install --lockfile-only`. In mixed repos it also syncs `Cargo.toml` and runs `cargo update`. etg's 186-line version also syncs `fxmanifest.lua` and `product.json`.
  - The wrapper is generic: `changeset version` plus a lockfile refresh. The rest is stack-specific.

### 1.7 CONTRIBUTING, LICENSE, SECURITY, CODE_OF_CONDUCT, README

- **CONTRIBUTING.md:** only nova-lang (2026-06-12), mudaraj (2026-04-23) and support-app (2026-01-22) have one.
  - All three are long and project-specific: prerequisites, setup, branching, PR process, commit conventions, structure.
  - Shared skeleton: TOC → About → Getting started → Development workflow → Branching → PR process → Coding standards → Testing → Commit messages → Project structure → Help.
- **LICENSE:** only nexuscord (Apache-2.0, also `license = 'Apache-2.0'` in `Cargo.toml`) and aep (Apache-2.0). No `license` field in any `package.json`. nova-lang's README badge says "license-TBD". Every other repo has no licence.
- **SECURITY.md, CODE_OF_CONDUCT.md, SUPPORT.md, FUNDING.yml:** none in any repo.
- **README:** emoji-headed H2 sections.
  - Product repos (rentable): badges (CI, release, latest-release, stack), ✨ Highlights, 🧭 How it works, 🚀 Quick start (📋 Prerequisites, 🛠️ Setup, ▶️ Run it), 🧰 Commands, 🗺️ Repository map.
  - Language and library repos (nova-lang): ✨ Why, 🧩 A taste, 🚀 Toolchain, …, 📄 License.
  - worldline: 🎲 The one rule, 🕹️ How it plays, 🧱 Stack, 📖 Read the design, 🤝 Working here.
  - aep: badges, 👋 What is, 🚀 Quick start, 🧩 How it works, 🔁 The workflow, 🗂️ Repository layout, 🛠️ Working on, 🙏 Prior work, 📄 Licence.

### 1.8 Dependency updates

- **Renovate:** `.github/renovate.json` in 10 repos. **No Dependabot anywhere.** worldline, the newest, has neither.
- **Three variants.** All share `config:recommended`, `schedule:weekly`, `group:allNonMajor` and `updateInternalDeps: true`. They differ in one extra preset:
  - rentable, mudaraj, saud-alnasser: `":semanticCommitTypeAll(chore)"`;
  - monkey-lang, nexuscord, screeps, discord-trengo: `":pinDependencies"`;
  - nova-lang, etg, support-app: no extra preset.
- **Newest:** rentable / saud-alnasser (A.10).

### 1.9 Project structure conventions

- **Package manager:** pnpm everywhere there is JS, pinned through `packageManager` (`pnpm@12.4.1` in worldline and rentable, older elsewhere). No bun. No biome.
- **Node:** 24, set by `.nvmrc` (`24`), by `engines.node` `^24.0.0` with `engines.pnpm` `>=11.0.0`, and by `.npmrc` `engine-strict = true`.
- **Workspaces:** monorepos use `pnpm-workspace.yaml` with `apps/*` + `packages/*` (worldline, rentable). etg adds `services/` and `tooling/`; nexuscord uses `packages/*` + `crates/`. Mixed Rust repos add a root Cargo workspace (`crates/`, `Cargo.toml`, `rust-toolchain.toml`).
  - The pnpm 11+ `allowBuilds:` / `onlyBuiltDependencies:` lists in `pnpm-workspace.yaml` are stack-specific.
- **Task runner:** turbo in rentable, etg and nexuscord (`turbo.json`). worldline has none: root scripts split `:rust` and `:web`.
- **Tooling:**
  - Prettier (`useTabs`, `singleQuote`, `printWidth: 100`, plus framework plugins);
  - ESLint flat config (`eslint.config.js`), typescript-eslint, `eslint-plugin-boundaries` (worldline);
  - `.gitattributes` with `* text=auto eol=lf`, binary rules, and `linguist-generated=true` on lockfiles (worldline).
- **Root script names:** `build`, `test`, `lint`, `format`, `format:check`, `typecheck` (or `check`), `dev`, with `:rust` / `:web` halves in mixed repos.

---

## Part 2. Best practice (primary sources, read 2026-12-06)

### 2.1 Workflow security, concurrency, caching

- **Least privilege.**
  - "It's good security practice to set the default permission for the `GITHUB_TOKEN` to read access only for repository contents", then increase it "for individual jobs". https://docs.github.com/en/actions/reference/security/secure-use
  - "If you specify the access for any of these permissions, all of those that are not specified are set to `none`." https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax
  - `permissions:` works at top level or per job. https://docs.github.com/en/actions/security-for-github-actions/security-guides/automatic-token-authentication
- **Pinning.**
  - "Pin actions to a full-length commit SHA". "Pin actions to a tag only if you trust the creator", because "a tag can be moved or deleted". https://docs.github.com/en/actions/reference/security/secure-use
  - New: lock workflow dependencies with a lockfile, which "supersedes SHA pinning for repositories that adopt it". https://docs.github.com/en/actions/reference/security/secure-use
- **Workflow dependency lockfiles (GA 2026-10-28).**
  - `.github/workflows/actions.lock`, generated by `gh actions-lock` (`gh extension install github/gh-actions-lock`), "should never be edited by hand".
  - It pins transitive dependencies too. With it, "SHA pinning within workflow files is no longer necessary", and it satisfies the "Require actions to be pinned to a full-length commit SHA" policy.
  - Local `./` actions are not locked; use `--migrate-local-actions` or `--ignore-local-actions`.
  - Dependabot regenerates the entry in its PR for workflows that are already onboarded.
  - Sources: https://docs.github.com/en/actions/concepts/security/workflow-dependency-lockfiles, https://docs.github.com/en/actions/how-tos/secure-your-work/lock-workflow-dependencies, https://blog.github.com/changelog/2026-10-28-github-actions-workflow-lockfiles-are-generally-available/
- **SHA-pinning policy.** Admins can enforce it: "any workflow that attempts to use an action that isn't pinned will fail." https://blog.github.com/changelog/2025-08-15-github-actions-policy-now-supports-blocking-and-sha-pinning-actions/
- **Dependabot and pins.** Dependabot keeps actions updated (`package-ecosystem: "github-actions"`). https://docs.github.com/en/code-security/dependabot/working-with-dependabot/keeping-your-actions-up-to-date-with-dependabot
  - It updates SHA pins together with a same-line `# vX` comment. However, "Dependabot ... will not create alerts for actions pinned to SHA values." https://docs.github.com/en/actions/reference/security/secure-use
- **Script injection.** Pass untrusted values such as `github.event.pull_request.title` through an intermediate `env:` variable, not straight into `run:`. https://docs.github.com/en/actions/reference/security/secure-use
- **`pull_request_target`: guidance.**
  - "Avoid using the `pull_request_target` workflow trigger if it's not necessary"; for privilege separation `workflow_run` is better. Such workflows "must not explicitly check out untrusted code". https://docs.github.com/en/actions/reference/security/secure-use
  - "Combining `pull_request_target` workflow trigger with an explicit checkout of an untrusted PR is a dangerous practice". The fix is `pull_request`, or a split between `pull_request` and `workflow_run`. `persist-credentials: true` "makes it even worse". https://securitylab.github.com/resources/github-actions-preventing-pwn-requests/
- **`pull_request_target`: since 2025-12-08.** "The workflow file and checkout commit will always be taken from the repository's default branch". https://blog.github.com/changelog/2025-11-07-actions-pull_request_target-and-environment-branch-protections-changes/
- **`pull_request_target`: blocked by default since 2026-12-02.** "GitHub Actions will block `pull_request_target` events by default in all public repositories" unless "an applicable Actions event policy explicitly allows them". "Private and internal repositories aren't affected."
  - The policy can be scoped "to specific workflow files". Labeling workflows are **not** exempt.
  - Sources: https://blog.github.com/changelog/2026-11-02-pull_request_target-blocked-by-default-december-2/, https://blog.github.com/changelog/2026-12-02-github-actions-will-block-pull-request-target-by-default-in-affected-public-repo/, https://docs.github.com/en/actions/reference/security/securely-using-pull_request_target
  - Allowing it means an Actions event policy under Settings > Actions > Policies. https://docs.github.com/en/actions/how-tos/administer/control-workflow-execution
  - `actions/checkout` now refuses fork PR head refs without `allow-unsafe-pr-checkout: true`. https://docs.github.com/en/actions/reference/security/securely-using-pull_request_target
- **Fork tokens.** On fork PR events other than `pull_request_target`, write permissions become read-only. https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax
  - actions/labeler recommends `pull_request_target` for that reason, and notes the Dec 2026 block. https://github.com/actions/labeler
- **Concurrency.**
  - `cancel-in-progress: true` cancels a running job in the group.
  - The documented PR key is `group: ${{ github.head_ref || github.run_id }}`. `${{ github.workflow }}-${{ github.ref }}` scopes the group to one workflow.
  - A new `queue: max` option exists, and cannot be combined with `cancel-in-progress`.
  - Source: https://docs.github.com/en/actions/writing-workflows/choosing-what-your-workflow-does/control-the-concurrency-of-workflows-and-jobs
- **Caching.**
  - Runs "can restore caches created in either the current branch or the default branch". PR caches are created for the merge ref and "can only be restored by re-runs of the pull request".
  - Only `push`, `workflow_dispatch`, `schedule` and similar events can write default-branch caches. `pull_request_target` and `workflow_run` are read-only.
  - The limit is 10 GB per repo; entries idle for 7 days are evicted.
  - setup-* actions "will create and restore dependency caches for you".
  - Source: https://docs.github.com/en/actions/writing-workflows/choosing-what-your-workflow-does/caching-dependencies-to-speed-up-workflows
  - So the developer's warm-cache pattern is the documented model.
- **Workflow tokens don't trigger workflows.** Events caused by `GITHUB_TOKEN` do not create new runs, except dispatch events and PR opened/synchronize/reopened, which wait for approval. https://docs.github.com/en/actions/concepts/security/github_token
  - The consequence for version PRs is in 2.5.

### 2.2 Templates

- **PR template.**
  - It can live at the root, in `docs/` or in `.github/`. "Pull request template filenames are not case sensitive". Several templates go in a `PULL_REQUEST_TEMPLATE/` directory and are chosen with `?template=`.
  - Templates must be on the default branch.
  - Sources: https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/creating-a-pull-request-template-for-your-repository, https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/about-issue-and-pull-request-templates
  - Location precedence is `.github`, then root, then `docs`. https://docs.github.com/en/communities/setting-up-your-project-for-healthy-contributions/creating-a-default-community-health-file
- **Issue forms vs Markdown templates.**
  - Issue forms give typed fields with `validations` (still "public preview").
  - `name` must be more than 3 characters. YAML templates list before Markdown ones, alphanumerically.
  - `blank_issues_enabled: false` hides the blank option only from Read and Triage users. Write and above still see "Blank issue (Maintainers only)". `contact_links` takes `name`, `url` and `about`.
  - Source: https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/configuring-issue-templates-for-your-repository
- **Form keys.**
  - Required: `name`, `description`, `body`. Optional: `title`, `labels`, `assignees`, `type` (issue type) and `projects` (`OWNER/NUMBER`, needs the opener to have write access).
  - "If a label does not already exist in the repository, it will not be automatically added to the issue." "Issue forms are not supported for pull requests."
  - Source: https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/syntax-for-issue-forms
- **Account-wide defaults.** A public repo named `.github` supplies default community health files for every repo of the account that lacks its own. If a repo has its own `ISSUE_TEMPLATE`, none of the defaults are used. A default LICENSE is not possible. https://docs.github.com/en/communities/setting-up-your-project-for-healthy-contributions/creating-a-default-community-health-file

### 2.3 CODEOWNERS

- It can live in `.github/`, the root or `docs/`, and the first one found wins. It must be on the PR's base branch.
- The last matching pattern takes precedence. Owners need explicit write access. `!` and `[ ]` don't work.
- Code owners are not requested on draft PRs. Requiring their review is a branch-protection or ruleset setting, and "an approval from *any* of the owners is sufficient".
- Source: https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners
- Bypass lists are org-only. Admins bypass classic branch protection by default. https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches
- **Gap.** The docs read do not say whether an author can satisfy their own code-owner review. [not fetched] GitHub does not let an author approve their own PR, so a solo owner with `require_code_owner_review` merges by bypass. On rentable this is softened by `required_approving_review_count: 0`.

### 2.4 PR title linting for squash merges

- **Squash commit message.** The default for a 1-commit PR is that commit's message, not the PR title. The repo can be set to "pull request title" or "pull request title and description". https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/configuring-commit-squashing-for-pull-requests
  - The developer's repos use `PR_TITLE` / `BLANK`, so the PR title is the commit subject and the title is the right thing to lint.
- **amannn/action-semantic-pull-request@v6** (node24).
  - Recommended trigger: `pull_request`, with `synchronize` added "if you use required Actions". Permission: `pull-requests: read`. It works for forks.
  - `pull_request_target` is "only needed for features that write to the pull request".
  - `validateSingleCommit` is legacy; tick "Default to PR title for squash merge commits" instead.
  - The default types come from commitizen conventional-commit-types. The README suggests pinning to a SHA.
  - Source: https://github.com/amannn/action-semantic-pull-request
  - [not fetched] The commitizen list is feat, fix, docs, style, refactor, perf, test, build, ci, chore, revert: the 11 that etg and saud-alnasser map.
- **Conventional Commits.** `fix` is PATCH and `feat` is MINOR. A breaking change is `!` before `:` or a `BREAKING CHANGE:` footer. "Types other than `feat` and `fix` MAY be used". Everything is case-insensitive except BREAKING CHANGE, which must be uppercase. https://www.conventionalcommits.org/en/v1.0.0/

### 2.5 Releases: changesets vs release-please

- **Changesets v3** (CLI 3.1.0) requires Node `^22.11 || ^24 || >=26` and pnpm 10 or later. https://changesets.dev/guide/getting-started
  - Migration from v2:
    - private packages are no longer versioned by default; keep v2 behaviour with `"privatePackages": { "version": true, "tag": false }`;
    - `baseBranch` defaults to `main`;
    - `tag` becomes `git-tag`;
    - `changeset version` exits 1 when there are no changesets;
    - use `changesets/action@v2`, because v1 only works with Changesets v2.
  - Source: https://changesets.dev/guide/migration
- **Config defaults:** `changelog: "@changesets/cli/changelog"`, `commit: false`, `access: "restricted"` ("For most cases you will want to set this to `public`"), `baseBranch: "main"`, `privatePackages: {version: false, tag: false}`, `ignore: []` ("For temporary use only"). https://changesets.dev/guide/config
- **CI flow.** If there are changesets, open or update the release PR. If there are none and something is publishable, publish.
  - The recommended split uses `changesets/action/select-mode@v2`, `/version@v2`, `/pack@v2` and `/publish@v2`, with `id-token: write` only on publish (Trusted Publishing).
  - "we do not recommend blocking" on missing changesets. Use the changeset bot, or `changeset status --since main` if you must block.
  - Repo setting needed: "Allow GitHub Actions to create and approve pull requests". Use a GitHub App or PAT token to get CI on version PRs.
  - Source: https://changesets.dev/guide/automating
- **changesets/action v2.1.2** (latest).
  - v2 renamed inputs: `version`→`version-script`, `publish`→`publish-script`, `commit`→`commit-message`, `title`→`pr-title`. The token comes only from the `github-token` input.
  - `push-git-tags` is new: after `create-github-releases: false`, tags are still pushed unless `push-git-tags: false`.
  - Commits and tags are pushed through the API and signed.
  - Permissions: `contents: write`, `pull-requests: write`, and `id-token: write` for trusted publishing.
  - Sources: https://github.com/changesets/action, https://github.com/changesets/action/releases
- **release-please** parses conventional commits on the default branch and keeps a release PR. Merging it tags and creates the GitHub release; it "does not handle publication".
  - It "highly" recommends squash merges. Manifest config handles monorepos. `fix`/`feat`/`!` bump patch/minor/major.
  - Action v4 needs `contents: write`, `issues: write`, `pull-requests: write`. PRs created with `GITHUB_TOKEN` "will not trigger future GitHub actions workflows".
  - Sources: https://github.com/googleapis/release-please, https://github.com/googleapis/release-please-action
- **npm trusted publishing** (OIDC, `id-token: write`) removes long-lived tokens. It needs npm 11.5.1+ and Node 22.14+, provenance is automatic for public repos, and configs created after 2026-09-03 default to stage-only. https://docs.npmjs.com/trusted-publishers
- **Trade-off.**
  - Changesets: intent is written per PR by the author, which suits monorepos and agent-written PRs; it needs Node.
  - release-please: derives everything from the already-linted squash titles, and works for any language.

### 2.6 Dependabot vs Renovate

- **Dependabot.** Built in and configured by file. It covers `npm` (npm, pnpm and yarn), `bun`, `cargo`, `github-actions` and more.
  - It has `groups`, `multi-ecosystem-groups`, `schedule` and `cooldown`, with "a default cooldown period of 3 days to version updates".
  - Source: https://docs.github.com/en/code-security/dependabot/working-with-dependabot/dependabot-options-reference
- **Renovate.** Dependency dashboard; groups out of the box; many platforms; AGPL; "requires app or self-hosting". https://docs.renovatebot.com/bot-comparison/
  - `config:recommended` does **not** pin action digests. `config:best-practices` adds `helpers:pinGitHubActionDigests`, `:configMigration`, `:pinDevDependencies`, `security:minimumReleaseAgeNpm` (3 days) and `:maintainLockFilesWeekly`. https://docs.renovatebot.com/presets-config/
  - It looks for `renovate.json`, then `.github/renovate.json`, and others, and "always uses the config from the repository's default branch". https://docs.renovatebot.com/configuration-options/

### 2.7 Labels vs issue types, sub-issues, Projects

- **Issue types** are now available to "organization and user-owned repositories". The defaults are task, bug and feature, up to 25. https://docs.github.com/en/issues/tracking-your-work-with-issues/configuring-issues/managing-issue-types-in-an-organization
  - Issue forms can set them (`type:`, 2.2).
  - Nothing read applies issue types to pull requests, so PRs still need `type:` labels.
- **Sub-issues:** up to 100 per parent, 8 levels deep; `gh issue create --parent N`. https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/adding-sub-issues
- **Dependencies:** "blocked by" and "blocking"; `gh issue edit --add-blocked-by`. https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/creating-issue-dependencies
- **Labels.** Ten defaults are created with every repo. Custom default labels are organization-only, and changes affect new repos only. https://docs.github.com/en/issues/using-labels-and-milestones-to-track-work/managing-labels, https://docs.github.com/en/organizations/managing-organization-settings/managing-default-labels-for-repositories-in-your-organization
  - So for a personal account, install must create the labels itself.
- **Projects.** Built-in workflows set Done on item closed or PR merged, and are on by default. Auto-add allows 1 workflow on Free. https://docs.github.com/en/issues/planning-and-tracking-with-projects/automating-your-project/using-the-built-in-automations, https://docs.github.com/en/issues/planning-and-tracking-with-projects/automating-your-project/adding-items-automatically
  - A Project's Status field is an alternative home for `status:`.
- **actions/labeler.**
  - Config uses `changed-files` / `any-glob-to-any-file`.
  - `sync-labels` "remove[s] configured labels when they no longer match", and adds and removes in separate API calls.
  - Creating labels needs `issues: write`.
  - The README carries a v7 section, but its examples still say `@v6`.
  - Source: https://github.com/actions/labeler

### 2.8 Agents and the tracker: Claude Code in CI

- **Claude Code GitHub Actions** (`anthropics/claude-code-action@v1`). Source: https://code.claude.com/docs/en/github-actions
  - **Setup:** `/install-github-app` (needs admin and `gh auth login`) installs the Claude GitHub App, stores `ANTHROPIC_API_KEY` or `CLAUDE_CODE_OAUTH_TOKEN`, and pushes a branch with the workflow files for the human to merge. OIDC federation and Bedrock, Vertex or Foundry are alternatives.
  - **Interactive mode:** with no `prompt`, Claude waits for `@claude` in issue and PR comments, reviews, or a new issue.
  - **Automation mode:** with `prompt`, it runs unprompted.
  - **Permissions:** the mention workflow uses `contents: write`, `pull-requests: write`, `issues: write`, `id-token: write`, `actions: read`.
  - **Automated review** (A.13 quotes both workflows in full): `on: pull_request [opened, synchronize, ready_for_review, reopened]` with read-only permissions plus `id-token: write`, the `code-review@claude-plugins-official` plugin, `prompt: "/code-review:code-review --comment …"`, and `--allowedTools "mcp__github_inline_comment__create_inline_comment"`.
  - **Who can trigger:** only users with write access, and bots only through `allowed_bots`.
  - "review Claude's changes before merging". A root `CLAUDE.md` guides it, so keep it concise.
- **Limits** (https://github.com/anthropics/claude-code-action/blob/main/docs/capabilities-and-limitations.md, https://github.com/anthropics/claude-code-action/blob/main/docs/security.md):
  - Claude "cannot approve pull requests" and cannot "submit formal GitHub PR reviews". It is "instructed not to merge".
  - It "does not create pull requests automatically". It pushes to a new branch or the PR's branch, and "The user must click the link and create the PR themselves".
  - It skips fork PRs by default.
  - It restores `.claude/`, `CLAUDE.md` and `AGENTS.md` from the base branch on PRs.
- **Claude Code Review (managed):** Team and Enterprise plans, runs on Anthropic infrastructure, read-only, posts a **Claude Code Review** check, and "doesn't approve or block". It reads `REVIEW.md` from the base branch. https://code.claude.com/docs/en/code-review
- **Guardrails** (https://code.claude.com/docs/en/best-practices):
  - "Give Claude something it can run that comes back pass or fail".
  - "Tests, typecheck, a `Stop` hook, CI" are deterministic. "Who has the last word" is "Branch protection, a person who approves the merge".
  - "If something has to happen every time, make it a hook, a deny rule, or a managed setting."
- **Hooks** "give you deterministic control: certain actions always happen rather than relying on the LLM". https://code.claude.com/docs/en/hooks-guide
- **Headless:** `claude -p` with `--bare` for CI, and `dontAsk` "for locked-down CI runs". https://code.claude.com/docs/en/headless
- **Responsibility:** "You're responsible for reviewing proposed code and commands for safety before approval." https://code.claude.com/docs/en/security

---

## Part 3. What AEP should ship

Notation:
- **Placeholders** are `{{owner}}` (GitHub handle), `{{repo}}` (owner/name), `{{project}}` (display name), `{{pm}}` (pnpm, npm, yarn or bun), `{{node}}` (version), `{{default_branch}}` and `{{cmd.format_check|lint|typecheck|test|build}}`.
- **Detect** lists what install must read before writing a piece.
- Every piece is opt-in and runnable alone (`/aep:install <piece>`).

### 3.0 Install-wide rules (apply to every piece)

1. **Detect before write, case-insensitively, in all of GitHub's locations** (`.github/`, root, `docs/`).
   - Never write a second copy of a file GitHub reads once.
   - If a piece exists, offer to diff and merge. Never overwrite silently.
2. **Detect the default branch** with `gh repo view --json defaultBranchRef`. Detect visibility (`.visibility`): public repos cannot use `pull_request_target` without an event policy.
3. **Detect the package manager** from `packageManager` in `package.json`, then from the lockfile (`pnpm-lock.yaml`, `bun.lock`/`bun.lockb`, `yarn.lock`, `package-lock.json`).
   - Detect the stack from `Cargo.toml` and others.
   - Read command names from the root `scripts`. Do not guess them.
4. **Create labels first.** Issue forms silently drop missing labels (2.2), and `gh` refuses missing labels. labeler creates junk duplicates (A.5 comment).
5. **Workflow hygiene in every shipped workflow:**
   - top-level `permissions: {}`, or `contents: read`, and per-job grants;
   - `concurrency` per PR with `cancel-in-progress`;
   - `timeout-minutes`;
   - untrusted values through `env:`;
   - no `pull_request_target`.
   - Offer to set the repo's default workflow permissions to read. All four repos checked are on `write`.
6. **Pinning:** ship tag refs, and offer `gh actions-lock` (GA, `.github/workflows/actions.lock`) as the pinning step. Fall back to SHA + `# vX` comments where the lockfile is not adopted.
   - Local composite actions (`./.github/actions/*`) need `--ignore-local-actions` or `--migrate-local-actions` (2.1).
7. **Repo settings install should offer** (through `gh api`, each confirmed):
   - squash-only, with `squash_merge_commit_title=PR_TITLE` and `squash_merge_commit_message=PR_BODY` or `BLANK`;
   - `delete_branch_on_merge`;
   - "Allow GitHub Actions to create and approve pull requests", only if the release piece is chosen;
   - a default-branch ruleset requiring the check job's name.

### 3.1 PR template

- **Developer:** a short template with a title-convention comment, `Closes`, Changes and a tests checklist. The newest, saud-alnasser, is already AEP-shaped.
- **Best practice:** a single file; the name is case-insensitive; it must be on the default branch (2.2).
- **Merge:** ship **AEP's own `src/templates/pull-request.template.md` body** as `.github/pull_request_template.md`, with one addition from the developer: the title-convention comment on the first line, carrying all 11 types from the same list the title lint uses (3.4).
  - Keep `Closes #`.
  - Breaking changes go in AEP's Risk section, as the footer form `BREAKING CHANGE: <what>`, never as a heading. A heading such as saud-alnasser's `## 💥 Breaking changes` matches etg's case-insensitive `/BREAKING[ -]CHANGE/i` body test, so every PR would be flagged breaking. 3.4 fixes the test too.
  - Proposed file: A.1.
- **Placeholders:** none.
- **Detect:** any `pull_request_template.*` (case-insensitive) in `.github/`, root or `docs/`, and any `PULL_REQUEST_TEMPLATE/` directory. If one exists, offer to merge in AEP's sections, keeping theirs.
- **Overlap:** this *is* AEP's template. AEP's PR writer and the file must be the same text, so the file is generated from `pull-request.template.md` and not maintained separately.

### 3.2 Issue forms and chooser

- **Developer:** three YAML forms (bug, feature, docs) with type, flag and triage labels; blank issues off.
- **Best practice:**
  - forms over Markdown;
  - labels must pre-exist;
  - `type:` can set a native issue type, which personal accounts now have too;
  - `contact_links` for questions and security reports;
  - blank-off hides blank issues from Read and Triage users only.
- **Merge:**
  - Ship worldline's three forms with the typos fixed and the stack examples as placeholders. Add `type: bug` / `type: feature` only when the account has issue types enabled (detect with GraphQL `repository.issueTypes`); keep the labels either way.
  - Ship `config.yml` with `blank_issues_enabled: false`. Add `contact_links` only for real targets: Discussions if enabled, and the security advisory URL if private vulnerability reporting is on. Proposed in A.3.
  - Drop the "credits" header comments.
- **Placeholders:** `{{bug.reproduce_hint}}`, `{{bug.environment_hint}}`, `{{docs.example}}`.
  - Generic defaults: "Steps, code snippets, a reproduction repository" and "Operating system, runtime and tool versions, and how you installed {{project}}".
- **Detect:** `.github/ISSUE_TEMPLATE/` (any `.yml`/`.md`) and `config.yml`, plus an account-level `.github` repo, whose templates are hidden once the repo has its own.
- **Overlap:** AEP's own issue writer (`src/templates/issue.template.md`) writes issues for efforts through the API, and forms don't apply there. The labels must agree: forms set `type:` + `flag: triage` and AEP sets `status:`. Neither removes the other's family.

### 3.3 CODEOWNERS

- **Developer:** `* @saud-alnasser`.
- **Best practice:** `.github/CODEOWNERS`; last match wins; owners need write access; requiring code-owner review is a ruleset setting.
- **Merge:** ship `* @{{owner}}`, plus `/.github/ @{{owner}}`, which the docs recommend for the file itself.
  - Do **not** turn on "require code owner review" by default for a solo owner: the owner's own and agent PRs could then only merge by bypass (2.3).
  - Offer it when there is a second maintainer.
- **Placeholder:** `{{owner}}`, from `gh api user --jq .login`, or the org team.
- **Detect:** CODEOWNERS in `.github/`, root or `docs/`.

### 3.4 Labels and the label job: **one owner per label**

This is the main merge.
- **The developer's labeler workflow:**
  - is blocked on public repos since 2026-12-02 (`pull_request_target`; rentable has failed every run since);
  - races between two owners of `type:` labels;
  - has an incomplete type map;
  - overlaps AEP's job on `flag: dependencies`, `flag: release` and `status: done`.
- **AEP's `src/seed/automation/github.yml`** already does the right things:
  - it runs on `pull_request`, which works on public repos and needs no policy;
  - it skips forks and says so;
  - it owns `status:`, `size:`, `flag: dependencies` and `flag: release` from the diff;
  - it recognises labels by their `family: value` text.

**Ownership table** (shipped default):

| family | sole owner | source |
|---|---|---|
| `status:` | AEP job | PR state: draft / ready / closed |
| `size:` | AEP job | changed lines, lockfiles excluded (`SIZES`) |
| `flag: dependencies`, `flag: release` | AEP job | manifests and lockfiles; CHANGELOG |
| `type:` on PRs, `flag: breaking changes` | **AEP job, new step** | the conventional title, already linted (3.5); `!:` in the title or a case-sensitive `^BREAKING[ -]CHANGE:` footer in the body |
| `type:` on issues, `priority:`, the other flags | people, agents, issue forms | judgment |

- **Retire `actions/labeler`** and the `.github/labeler.yml` path rules by default:
  - `type: documentation` and `type: tools` from paths duplicate the title's type and caused the race;
  - `flag: dependencies` and `flag: release` are already the job's.
  - Offer path labels only for an `area:` family (etg-style), which no other owner writes. Then keep `sync-labels: true` safe, since the family is disjoint, run it on `pull_request` (labels from forks go unwritten, as in the AEP job), and use A.5's header warning.
- **Add one step to AEP's job, "Set type from the title".**
  - Port etg's `pr-title-labeler.cjs` mapping (A.6) to the job's bash style:
    - all 11 types;
    - `(deps)` scope maps to chore;
    - breaking from `!:`, or a footer matching `^BREAKING[ -]CHANGE:` at a line start, case-sensitive per the spec. **Not** the `/i` body search, which matches template headings.
  - It removes other `type:` labels only when the title produced one. If the title has no conventional type, it leaves `type:` as an agent set it.
  - Add `edited` to the job's `types:` so title edits re-run it. The other steps can short-circuit on `edited`.
- **AEP's own `type:` rule** says the type is derived from the spec. That stays true: the agent writes the title from the spec, and the job projects the title. One writer per PR.
- **Drop `.github/labels.yml`.** No workflow reads it, and the thresholds now live in `labels.json` descriptions and the job's `SIZES`, already consistent with each other.
- **Placeholders:** none. The label names come from `labels.json`; a repo with renamed labels edits the job's `env:`.
- **Detect:**
  - workflows on `pull_request_target`, which on a public repo are already failing. Offer to migrate.
  - an existing `effort-status` job, in any workflow, with `TERMINAL_LABEL` / `IN_REVIEW_LABEL`. It is the AEP 2.x/4.x merge-time job; **replace it**, don't add a second. The developer has it inside `labeler.yml` in 9 repos.
  - `.github/labeler.yml`, and the label families it writes.
  - existing title labelers (`mauroalderete/action-assign-labels`, `pr-title-labeler.cjs`).
  - `gh label list --limit 200`.
  - Any label a kept labeler writes that the AEP job also writes must be removed from one side.

### 3.5 PR title lint

- **Developer:** saud-alnasser's or worldline's `pull-request-title.yml` (A.7). It is separate from the check workflow so that `edited` doesn't re-run the gate, and keeps `synchronize` for required-check readiness.
- **Best practice:** `pull_request` with `pull-requests: read`; titles become squash subjects only with `PR_TITLE`; an explicit types list.
- **Merge:** ship A.7 with three changes:
  - an explicit `types:` input listing the 11 types. That one list is the source for the PR template comment and the job's type map;
  - a top-level `permissions: {}`, with the job keeping `pull-requests: read`;
  - an install step that sets the repo's squash title to `PR_TITLE` (3.0.7).
- **Placeholders:** none.
- **Detect:** an existing title lint step, possibly inside integration (nova-lang, monkey-lang, pl-0, mudaraj, etg put it there), and the repo's squash settings.

### 3.6 Check / integration workflow

- **Developer:** `check.yml` (worldline) or `integration.yml`.
  - `pull_request` with `[opened, reopened, synchronize]`.
  - concurrency per PR, `timeout-minutes`.
  - `pnpm/action-setup` + `setup-node` with `cache`, then `install --frozen-lockfile`.
  - format check, lint, typecheck, test, build.
  - a comment that the job name is required by the ruleset.
  - optional classify-the-change and warm-cache.
- **Best practice:** least privilege; setup-* caching; PR caches can't be shared, so warm on `main`; pinning or lockfile.
- **Merge:** ship a generic `check.yml` (A.8).
  - `permissions: contents: read` at top level. saud-alnasser, nova-lang, monkey-lang and pl-0 currently have none.
  - Every step is one placeholder command. A step whose script doesn't exist is omitted at install time.
  - Ship `warm-cache.yml` only when the stack has a heavy cache (Rust, Playwright). The `save-if` split is the documented cache model.
- **Placeholders:** `{{pm}}`, `{{node}}` (or `node-version-file: .nvmrc` / `package.json`, as etg does), `{{cmd.*}}`, and the job name (default `check`).
- **Detect:**
  - existing `check.yml`, `integration.yml`, or any `pull_request` workflow;
  - required status check names in rulesets (`gh api repos/{{repo}}/rulesets`). **Never rename a required job.**
  - `.nvmrc` / `engines`;
  - root `scripts`;
  - `rust-toolchain.toml`.
- **Overlap:** AEP's rules point agents at the same commands. Hooks (`Stop`) run them locally (2.8), so CI and hooks should call the same root scripts.

### 3.7 Release

- **Developer:** changesets.
  - A push to `main` makes the action open `chore: version package` (title chosen to pass the lint).
  - Merging versions the packages. `changeset-version.cjs` refreshes lockfiles.
  - Publishing differs per repo: none, tag + build, or a manual tag.
  - The pure-Rust repos used knope.
- **Best practice:**
  - Changesets v3 + `changesets/action@v2`, with v2 input names.
  - `push-git-tags` must be set deliberately.
  - Trusted Publishing with `id-token: write` on publish only.
  - Don't block on missing changesets.
  - Version PRs opened by `GITHUB_TOKEN` get no CI, so a ruleset with required checks blocks them. rentable requires `integration`, strict. Use a GitHub App token, or accept an admin merge.
  - release-please is the language-agnostic alternative.
- **Merge:** ship worldline's `release.yml` (A.9) generalised, with `.changeset/config.json` (A.10) and the stock README (A.11).
  - Default to `create-github-releases: false` and `push-git-tags: false` (version PR only). Offer "publish to npm (trusted publishing)" or "tag + GitHub release" as opt-ins.
  - Generalise the version-script wrapper to "`changeset version` then `{{pm}} install --lockfile-only`". Mixed-stack syncs (Cargo, fxmanifest) stay the repo's own.
  - For non-Node repos, offer release-please (its titles are already linted) instead of knope. knope was not researched; it stays an option only on request.
  - Old repos on `changesets/action@v1` must move to v2 inputs when the CLI moves to v3 (mudaraj, nexuscord, screeps, support-app).
- **Placeholders:** `{{repo}}` (changelog-github), `access` (public/restricted), `privatePackages` (default `{version: true, tag: false}`, the v2-compatible choice the developer uses), `ignore`, `{{pm}}`, `{{node}}`.
- **Detect:**
  - `.changeset/` (config, and the CLI version in `package.json`);
  - `knope.toml`, `release-please-config.json`;
  - existing `release.yml`;
  - the action major and its input names;
  - the "Allow GitHub Actions to create and approve pull requests" setting (`gh api repos/{{repo}}/actions/permissions/workflow`). It is `true` in the four repos checked.
- **Overlap:** AEP's job sets `🚀 flag: release` on the version PR, because it changes CHANGELOGs. That is correct; no other owner sets it. The version PR's `chore:` title gets `type: chore` from the new step.

### 3.8 Dependency updates

- **Developer:** Renovate in `.github/renovate.json`: `config:recommended`, `schedule:weekly`, `group:allNonMajor`, `:semanticCommitTypeAll(chore)`, `updateInternalDeps`. worldline has none.
- **Best practice:**
  - Renovate's `config:best-practices` adds action-digest pinning and a 3-day npm minimum release age.
  - Renovate needs the app installed, so a file alone does nothing.
  - Dependabot is built in, file-only, has a 3-day default cooldown, covers pnpm, bun, cargo and github-actions, and regenerates lockfile entries for onboarded workflows.
- **Merge:** default to the developer's Renovate, upgraded to `config:best-practices` (A.12). Keep `:semanticCommitTypeAll(chore)`: it makes every dependency PR `chore(deps): …`, which passes the lint and maps to `type: chore`.
  - If the Renovate app is not installed (install can't install it; say so), offer Dependabot (A.12b) with groups and `github-actions`.
  - Never both.
- **Detect:** any Renovate config file in Renovate's search order (`renovate.json`, `.github/renovate.json`, `.renovaterc*`, `package.json#renovate`), `.github/dependabot.yml`, and the app installation (`gh api repos/{{repo}}/installation` fails without app auth, so ask).
- **Overlap:** the AEP job sets `flag: dependencies` on these PRs from the lockfile and manifest. Do not add a second owner.

### 3.9 Community files

- **LICENSE:** opt-in, never assumed. The developer's only licences are Apache-2.0 (nexuscord, aep). Offer Apache-2.0 first, then MIT, then none. No default licence is possible account-wide (2.2). Placeholders: `{{year}}`, `{{owner}}`.
- **SECURITY.md:** ship a short policy (supported versions, how to report).
  - For public repos, point to private vulnerability reporting and offer to enable it (`gh api -X PUT repos/{{repo}}/private-vulnerability-reporting`). The docs limit it to public repos and don't exclude personal accounts.
  - The developer has none anywhere, so this is a best-practice addition.
- **CODE_OF_CONDUCT.md, SUPPORT.md:** off by default (the developer uses none). Offer them for public repos that expect contributors.
  - Suggest the account-level public `.github` repo for these, so they are written once (2.2).
- **CONTRIBUTING.md:** offer the developer's skeleton (1.7) with placeholders for prerequisites and commands. Point to `AGENTS.md` for agents. Never restate the protocol (the user's global rule).
- **README:** out of scope for the kit beyond an optional skeleton. The developer's pattern is an emoji H1, badges for the check and release workflows, then ✨ Highlights / 🚀 Quick start / 🧰 Commands / 🗺️ Repository map / 📄 Licence. Badge URLs are `https://github.com/{{repo}}/actions/workflows/<file>/badge.svg`.

### 3.10 Starting shape for a new repository (only when the repo is empty)

Ship it as the developer's defaults, every value a placeholder:
- `packageManager: pnpm@{{version}}`;
- `engines` with `node: ^{{node}}` and `pnpm: >=…`;
- `.nvmrc`;
- `.npmrc` with `engine-strict = true`;
- `pnpm-workspace.yaml` with `apps/*` and `packages/*` (only when a monorepo is chosen);
- `.gitattributes` with `* text=auto eol=lf` and lockfiles marked `linguist-generated=true`;
- `.prettierrc` (`useTabs`, `singleQuote`, `printWidth: 100`);
- an ESLint flat config;
- root scripts `format`, `format:check`, `lint`, `typecheck`, `test`, `build`, which the check workflow calls.

turbo is optional (3 of 6 monorepos). The Rust add-on adds a `Cargo.toml` workspace, `crates/` and `rust-toolchain.toml`. No biome or bun defaults, since the developer uses neither.

### 3.11 Claude Code in CI (opt-in)

- **Developer:** none in any repo.
- **Best practice:** `anthropics/claude-code-action@v1` for `@claude`. It needs a secret or OIDC, which install cannot create silently; route through `/install-github-app`, which pushes a branch for the human to merge.
  - Claude cannot approve or merge, and doesn't open PRs on its own.
  - Hooks, tests and CI are the deterministic guardrails; branch protection and a human merge have the last word.
- **Merge:**
  - Offer the `@claude` mention workflow (A.13a) as opt-in.
  - Leave the automated `pull_request` review (A.13b) **off by default**: AEP already runs in-session reviewer sub-agents, so a second automatic review duplicates cost. Offer it, or managed Code Review on Team/Enterprise, as an alternative to AEP's reviewer for repos that want it.
  - Pair either with the ruleset requiring the check job, so CI gates agent PRs and a person merges.
  - `CLAUDE.md` stays a pointer to `AGENTS.md`. The action reads both from the base branch.
- **Placeholders:** the secret name (`ANTHROPIC_API_KEY` or `CLAUDE_CODE_OAUTH_TOKEN`).
- **Detect:** existing workflows using `anthropics/claude-code-action`, the `@beta` inputs (`direct_prompt`, `mode`) to migrate, and the Claude GitHub App installation.
- **Overlap:** the action's comments and labels do not touch AEP's label families. If a `label_trigger` is configured, use a label outside the five families.

---

## Appendix A. Base files (exact contents)

Files marked **verbatim** are copied byte for byte (LF) from the named path. Files marked **proposed** are the merged recommendation, so the owner can build the kit from this file alone.

### A.1 `.github/pull_request_template.md` (proposed: AEP template + the developer's title line)

```markdown
<!-- title: type(scope)!: summary, where type is one of build|chore|ci|docs|feat|fix|perf|refactor|revert|style|test. a breaking change adds ! before the colon -->

<Two or three lines: what changes for the person who uses this, and why.>

Closes #<issue>

## Why

<The problem, in plain words. Link the issue when it holds the story.>

## What changed

<The smallest picture that explains it: a before-and-after table, or a sketch.>

## Decisions

<The significant choices and why.>

## How it was verified

- [ ] <Each check, in plain words, with its evidence when ticked>

## Risk

<A one-way or two-way door, and what breaks for whom if this is wrong.>

To revert: <how to undo it, or why it cannot be undone.>

<!-- a breaking change also gets a footer line here, exactly: BREAKING CHANGE: <what stops working, and what to do> -->
```

When the repository runs AEP, AEP's writer appends the `<details><summary>AEP</summary>` block from `src/templates/pull-request.template.md`.

For reference, the developer's newest template, **verbatim** `saud-alnasser/.github/pull_request_template.md` (2026-09-08):

```markdown
<!-- the title should follow this convention '[build|chore|ci|docs|feat|fix|perf|refactor|revert|style|test]:' -->
<!-- the sections below are the shape .aep/rules/version-control.md asks for. never a commit-by-commit account. -->

Closes <!-- #issues -->

## 🎯 Problem

<!-- what is wrong or missing, and why it matters -->

## 🛠️ Solution

<!-- what this change does about it -->

## 🏗️ Architectural impact

<!-- what moved, and what a reader of the code now has to know. "none" is an answer -->

## 🧪 Testing

<!-- how this was verified -->

## 💥 Breaking changes

<!-- what stops working for somebody, and what they do about it. "none" is an answer -->
```

The worldline/rentable variant, **verbatim** `worldline/.github/pull_request_template.md` (2026-11-01):

```markdown
<!-- the title should follow this convention '[build|chore|ci|docs|feat|fix|perf|refactor|revert]:' -->

Closes <!-- #issues -->

## 🎯 Changes

<!-- describe the changes you have made -->

## ✅ Checklist

- [ ] I have added or updated the tests related to the changes made.
```

### A.2 `.github/ISSUE_TEMPLATE/*.yml`

**Verbatim** `worldline/.github/ISSUE_TEMPLATE/bug_report.yml` (2026-11-01). The kit replaces the three quoted example strings, marked ⟨…⟩ below, with placeholders and drops the credits comment:

```yaml
# credits
# https://github.com/trpc/trpc/blob/main/.github/ISSUE_TEMPLATE
# https://github.com/t3-oss/create-t3-app/tree/next/.github/ISSUE_TEMPLATE

name: 🐞 Bug Report
description: create a bug report to help us improve
title: 'bug: '
labels: ['🐞 type: bug', '❔ flag: unconfirmed', '📝 flag: triage']
body:
  - type: dropdown
    id: is-regression
    attributes:
      label: Is this a regression?
      options:
        - 'Yes'
        - 'No'
    validations:
      required: true

  - type: textarea
    id: regress-description
    attributes:
      label: Description
      description: if this is a regression, name the version(s) in which the bug did not occur

  - type: textarea
    id: bug-description
    attributes:
      label: Describe the bug
      description: A clear and concise description of the bug, as well as what you expected to happen when encountering it.
    validations:
      required: true

  - type: textarea
    id: reproduction-steps
    attributes:
      label: To reproduce
      description: Describe how to reproduce your bug. Steps, the save file, the turn and jump length, the actor you played.
    validations:
      required: true

  - type: textarea
    id: environment
    attributes:
      label: Provide environment information
      description: The game version, your operating system, your GPU, and the AI model you played with.
    validations:
      required: true

  - type: textarea
    id: other
    attributes:
      label: Additional information
      description: Add any other information related to the bug here, screenshots if applicable.

  - type: checkboxes
    id: contribution
    attributes:
      label: 👨‍👧‍👦 Contributing
      description: Would you like to implement a fix for this bug?
      options:
        - label: 🙋‍♂️ Yes, I will create a pull request fixing this bug!
```

Placeholder lines:
- ⟨reproduction⟩ = line `description: Describe how to reproduce your bug. Steps, the save file, …`. Generic default: `Describe how to reproduce your bug. Steps, code snippets, a reproduction repository.` (rentable's text minus "etc.").
- ⟨environment⟩ = line `description: The game version, …`. Generic default: `The version of {{project}}, your operating system, and the versions of the runtime and tools involved.` Node projects may use rentable's block instead:
  ```yaml
      description: |
        Run this command in your project root and paste the results:
        ```bash
        npx envinfo --system --binaries
        ```
  ```
- Optionally add `type: bug` after `labels:` when the account has issue types.

**Verbatim** `worldline/.github/ISSUE_TEMPLATE/feature_request.yml`. It is identical in rentable, mudaraj and saud-alnasser, and fully generic. Optionally add `type: feature`:

```yaml
# credits
# https://github.com/trpc/trpc/blob/main/.github/ISSUE_TEMPLATE
# https://github.com/t3-oss/create-t3-app/tree/next/.github/ISSUE_TEMPLATE

name: 🧩 Feature Request
description: suggest an idea for this project
title: 'feat: '
labels: ['✨ type: enhancement', '📝 flag: triage']
body:
  - type: textarea
    id: problem
    attributes:
      label: Is your feature request related to a problem? Please describe.
      description: A clear and concise description of what the problem is. Ex. I'm always frustrated when [...]
    validations:
      required: true

  - type: textarea
    id: solution
    attributes:
      label: Describe the solution you'd like to see
      description: A clear and concise description of what you want to happen.
    validations:
      required: true

  - type: textarea
    id: alternative
    attributes:
      label: Describe alternate solutions
      description: A clear and concise description of any alternative solutions or features you've considered.
    validations:
      required: false

  - type: textarea
    id: other
    attributes:
      label: Additional information
      description: Add any other information related to the feature here. If your feature request is related to any issues or discussions, link them here.

  - type: checkboxes
    id: contribution
    attributes:
      label: 👨‍👧‍👦 Contributing
      description: Would you like to implement this feature?
      options:
        - label: 🙋‍♂️ Yes, I will create a pull request implementing this feature!
```

**Verbatim** `worldline/.github/ISSUE_TEMPLATE/documentation.yml`. The `placeholder:` line is ⟨docs.example⟩; generic default: `I would like the README to explain how to set up {{project}} locally.`

```yaml
# credits
# https://github.com/trpc/trpc/blob/main/.github/ISSUE_TEMPLATE
# https://github.com/t3-oss/create-t3-app/tree/next/.github/ISSUE_TEMPLATE

name: 📚 Documentation
description: request changes related to the documentation
title: 'docs: '
labels: ['📚 type: documentation', '📝 flag: triage']
body:
  - type: textarea
    attributes:
      label: Area of Improvement
      placeholder: I would like the design to explain how a time jump is split into segments.
    validations:
      required: true

  - type: textarea
    attributes:
      label: Additional information
      description: Add any other information that may help us understand here.

  - type: checkboxes
    id: contribution
    attributes:
      label: 👨‍👧‍👦 Contributing
      description: Would you like to improve the documentation yourself?
      options:
        - label: 🙋‍♂️ Yes, I will create a pull request implementing the suggested changes!
```

### A.3 `.github/ISSUE_TEMPLATE/config.yml`

**Verbatim**, every repo:

```yaml
blank_issues_enabled: false
```

**Proposed** extension, with each link included only when its target exists:

```yaml
blank_issues_enabled: false
contact_links:
  - name: 💬 Question
    url: https://github.com/{{repo}}/discussions
    about: Ask a question or start a discussion.
  - name: 🔒 Security report
    url: https://github.com/{{repo}}/security/advisories/new
    about: Report a vulnerability privately. Please do not open a public issue.
```

### A.4 `.github/CODEOWNERS`

**Verbatim:** `* @saud-alnasser`.

**Proposed:**

```
* @{{owner}}
/.github/ @{{owner}}
```

### A.5 `.github/labeler.yml`: only if the opt-in `area:` labeler is chosen

The header and structure are the base. **Verbatim** `saud-alnasser/.github/labeler.yml` (2026-09-08), whose `type:` and `flag:` entries the kit **removes** (3.4):

```yaml
# file-based labels.
#
# every name here must match a label that already exists on the repository,
# byte for byte, EMOJI INCLUDED. the REST call behind actions/labeler creates a
# label that does not exist rather than failing, so a typo does not break the
# run, it silently makes a duplicate with a random colour. check against
# `gh label list --limit 200` before adding a name here.
#
# this file owns the file-derived labels. the 'type:' labels that come from the
# pull request title, and '💥 flag: breaking changes', are owned by the
# pr-title-labeler job in .github/workflows/labeler.yml. the two owners must
# stay disjoint: this job runs with `sync-labels: true`, which REMOVES a label
# it manages once the diff stops matching, so a label written by both gets added
# by one and stripped by the other, and which lands is a race.
#
# the repository has no source yet. add an 'area:' family here the first time
# there is more than one place a diff can land.

# types

'📚 type: documentation':
  - changed-files:
      - any-glob-to-any-file: ['**/*.md', '**/*.mdx']

'🔧 type: tools':
  - changed-files:
      - any-glob-to-any-file:
          - '*.config.*'
          - '.*rc.*'
          - '.*rc'
          - '.*ignore'
          - '.*attributes'
          - '.github/**/*'

# flags

'📦 flag: dependencies':
  - changed-files:
      - any-glob-to-any-file: ['package-lock.json', 'pnpm-lock.yaml', 'yarn.lock', 'bun.lock']
```

An `area:` example, from `etg/.github/labeler.yml`:

```yaml
'🔁 area: ci':
  - changed-files:
      - any-glob-to-any-file:
          - '.github/**'
```

### A.6 Title-to-type mapping: base for the new step in AEP's job

**Verbatim** `etg/.github/scripts/pr-title-labeler.cjs` (2026-08-29). It is the most complete logic. Port it to bash inside `src/seed/automation/github.yml` with two changes:
- breaking is detected as `/!:\s/` in the title, or `/^BREAKING[ -]CHANGE:/m` in the body (case-sensitive, at a line start);
- other `type:` labels are removed when a type is computed.

```js
/* eslint-disable no-undef */

/**
 * Every type `amannn/action-semantic-pull-request` accepts in
 * `.github/workflows/integration.yml` maps to exactly one label. A type missing
 * here passes the title lint and then produces no label at all, which is the
 * failure this map exists to prevent — keep it in step with that action's
 * allowed set.
 *
 * @type {{
 *   [key in 'fix' | 'feat' | 'perf' | 'docs' | 'refactor' | 'ci' | 'test' | 'build' | 'chore' | 'style' | 'revert']: string
 * }}
 */
const types = Object.freeze({
	fix: '🐞 type: bug',
	feat: '✨ type: enhancement',
	perf: '✨ type: enhancement',
	docs: '📚 type: documentation',
	refactor: '✨ type: enhancement',
	ci: '🔧 type: tools',
	test: '🧪 type: tests',
	build: '🏗️ type: build',
	chore: '🧹 type: chore',
	style: '🧹 type: chore',
	revert: '🧹 type: chore',
});

/**
 * `📦 flag: dependencies` is deliberately absent: .github/labeler.yml owns it,
 * because a lockfile path is harder evidence than a title convention and it is
 * the only evidence a vendored FiveM resource bump leaves at all. Two owners
 * for one label race each other under `sync-labels: true`.
 *
 * @type {{
 *   [key in 'breaking']: string
 * }}
 */
const flags = Object.freeze({
	breaking: '💥 flag: breaking changes',
});

// @ts-nocheck
/** @param {import('@actions/github-script').AsyncFunctionArguments} args */
module.exports = async ({ github, context, core }) => {
	const title = context.payload.pull_request?.title || '';

	// conventional Commit style: type[(scope)][!]: description
	const conventionalCommit = /^(\w+)(?:\(([^)]+)\))?(?:!)?:\s+/;
	const match = title.match(conventionalCommit);

	const labels = new Set();

	if (match) {
		const [, type, scope] = match;

		// renovate titles a bump `chore(deps):` or `fix(deps):`. the second would
		// otherwise read as a bug fix; the label for the bump itself comes from
		// the files, not from here.
		const isDependencyUpdate = scope === 'deps' && (type === 'fix' || type === 'chore');
		if (isDependencyUpdate) {
			labels.add(types.chore);
		} else {
			const label = types[type];

			if (label) {
				labels.add(label);
			}
		}
	}

	// `!` goes in the title; `BREAKING CHANGE:` goes in the body, per the
	// conventional commits spec. Reading only the title missed every change that
	// declared itself the second way.
	const body = context.payload.pull_request?.body || '';
	const isBreakingChange = /!:\s/.test(title) || /BREAKING[ -]CHANGE/i.test(`${title}\n${body}`);

	if (isBreakingChange) {
		labels.add(flags.breaking);
	}

	const existing = (context.payload.pull_request.labels || []).map((l) => l.name);
	core.info(`existing labels: ${existing.join(', ')}`);

	const numOfLabelsToAdd = labels.size;
	if (numOfLabelsToAdd === 0) {
		core.info('computation resulted in no labels to add.');

		return;
	}

	const computed = [...labels].filter((l) => !existing.includes(l));

	if (!computed.length) {
		core.info('all computed labels are already present.');

		core.info(`computed labels: ${[...labels].join(', ')}`);

		return;
	}

	await github.rest.issues.addLabels({
		owner: context.repo.owner,
		repo: context.repo.repo,
		issue_number: context.payload.pull_request.number,
		labels: computed,
	});

	core.info(`computed labels added successfully: ${computed.join(', ')}`);
};
```

### A.7 `.github/workflows/pull-request-title.yml`

**Verbatim** `saud-alnasser/.github/workflows/pull-request-title.yml` (2026-09-08):

```yaml
name: '📝 pull request title'

# Separated from the integration workflow because the title is the only thing here
# that changes on an `edited` event, and that event would otherwise re-run the whole
# gate for every submitted pull request — the stacking tool creates the pull request
# and then sets its body, which edits it. A one-second check does not need the
# trigger that costs minutes.
on:
  pull_request:
    types: ['opened', 'reopened', 'edited', 'synchronize']

concurrency:
  group: ${{ github.workflow }}-${{ github.event.pull_request.number }}
  cancel-in-progress: true

jobs:
  title:
    runs-on: ubuntu-latest

    permissions:
      pull-requests: read

    steps:
      # `synchronize` cannot change a title, so it is here for one reason: GitHub
      # requires a required check to report against the newest commit or the pull
      # request blocks. Including it now means adding this check to the
      # default-branch ruleset needs no matching edit here.
      - name: '📝 lint pull-request title'
        uses: amannn/action-semantic-pull-request@v6
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

Kit changes:
- add `permissions: {}` at top level;
- add under the step:
  ```yaml
          with:
            types: |
              build
              chore
              ci
              docs
              feat
              fix
              perf
              refactor
              revert
              style
              test
  ```

### A.8 `.github/workflows/check.yml` (proposed generic, from worldline `check.yml` + saud-alnasser `integration.yml`)

```yaml
name: '✅ check'

# `edited` is deliberately absent: only the title changes on it, and
# pull-request-title.yml owns the title.
on:
  pull_request:
    types: ['opened', 'reopened', 'synchronize']

permissions:
  contents: read

# A new push to a pull request cancels the run still checking its older commit.
concurrency:
  group: ${{ github.workflow }}-${{ github.event.pull_request.number }}
  cancel-in-progress: true

jobs:
  # A default-branch ruleset requiring a status check names this job. Renaming it
  # makes every pull request unmergeable once that ruleset exists.
  check:
    timeout-minutes: {{timeout}}
    runs-on: ubuntu-latest

    steps:
      - name: '☁️ checkout repository'
        uses: actions/checkout@v7

      - name: '🛠️ setup pnpm'          # only when {{pm}} is pnpm; reads packageManager
        uses: pnpm/action-setup@v6

      - name: '🔧 setup node'
        uses: actions/setup-node@v7
        with:
          node-version-file: '{{node_version_file}}'   # .nvmrc or package.json
          cache: '{{pm}}'

      - name: '📦 install dependencies'
        run: {{pm}} install --frozen-lockfile        # npm: npm ci; bun: bun install --frozen-lockfile

      # The order is the root scripts' own. Install omits a step whose script is absent.
      - name: '🎨 check formatting'
        run: {{cmd.format_check}}

      - name: '🔍 lint'
        run: {{cmd.lint}}

      - name: '🧩 typecheck'
        run: {{cmd.typecheck}}

      - name: '🧪 test'
        run: {{cmd.test}}

      - name: '🏗️ build'
        run: {{cmd.build}}
```

The Rust add-on uses worldline's `.github/actions/rust-setup/action.yml` pattern: `rustup toolchain install`, then `Swatinem/rust-cache@v2` with `shared-key: 'rust'` and `save-if: ${{ inputs.save }}`. Here `check.yml` passes `save: false` and `warm-cache.yml` (push to `main`, `contents: read`) passes `save: true`.

### A.9 `.github/workflows/release.yml`

**Verbatim** `worldline/.github/workflows/release.yml` (2026-11-24). Kit changes:
- add top-level `permissions: {}`;
- placeholders for the pnpm/node steps;
- optional `version-script: node .github/changeset-version.cjs`;
- opt-in publish jobs, using `changesets/action/publish@v2` with `id-token: write` on that job only.

```yaml
name: '🚀 release'

on:
  push:
    branches: ['main']

concurrency: ${{ github.workflow }}-${{ github.ref }}

jobs:
  changesets:
    permissions:
      contents: write
      pull-requests: write
    runs-on: ubuntu-latest

    steps:
      - name: '☁️ checkout repository'
        uses: actions/checkout@v7
        with:
          fetch-depth: 0

      - name: '🛠️ setup pnpm'
        uses: pnpm/action-setup@v6

      - name: '🔧 setup node'
        uses: actions/setup-node@v7
        with:
          node-version: 24
          cache: 'pnpm'

      - name: '📦 install pnpm packages'
        run: pnpm install --frozen-lockfile

      # Opens or updates the `chore: version package` pull request from the
      # pending changesets. Merging that pull request is what versions.
      #
      # Nothing is published yet: there is no publish script, and tags and GitHub
      # releases are off. Tagging and the signed desktop builds wait for a release
      # effort.
      - name: '🦋 create version pull request'
        uses: changesets/action@v2.1.2
        with:
          github-token: ${{ secrets.GITHUB_TOKEN }}
          pr-title: 'chore: version package'
          commit-message: 'chore: version package'
          create-github-releases: false
          push-git-tags: false
```

**Proposed** generic `.github/changeset-version.cjs`, reduced from `mudaraj/.github/changeset-version.cjs`:

```js
// `changeset version` does not refresh the lockfile (changesets/changesets#421).
const { execSync } = require('node:child_process');
execSync('{{pm}} changeset version', { stdio: 'inherit' });
execSync('{{pm}} install --lockfile-only', { stdio: 'inherit' });
```

### A.10 `.changeset/config.json`

**Verbatim** `worldline/.changeset/config.json` (2026-11-23). Placeholders: `repo` → `{{repo}}`; `access`; `ignore` → `[]`.

```json
{
	"$schema": "https://unpkg.com/@changesets/config@4.0.0/schema.json",
	"changelog": [
		"@changesets/changelog-github",
		{
			"repo": "saud-alnasser/worldline"
		}
	],
	"privatePackages": {
		"version": true,
		"tag": false
	},
	"access": "restricted",
	"baseBranch": "main",
	"updateInternalDependencies": "patch",
	"commit": false,
	"fixed": [],
	"linked": [],
	"ignore": ["@worldline/bindings", "@worldline/design"]
}
```

### A.11 `.changeset/README.md`

**Verbatim**, identical in worldline, rentable, mudaraj, etg, support-app, nexuscord and screeps:

```markdown
# Changesets

Hello and welcome! This folder has been automatically generated by `@changesets/cli`, a build tool that works
with multi-package repos, or single-package repos to help you version and publish your code. You can
find the full documentation for it [in our repository](https://github.com/changesets/changesets)

We have a quick list of common questions to get you started engaging with this project in
[our documentation](https://github.com/changesets/changesets/blob/main/docs/common-questions.md)
```

The two links in this stock text point at `changesets/changesets/docs/*`. This session's fetches of the docs under that path returned 404; the docs now live at https://changesets.dev. Consider replacing the README with a two-line pointer to https://changesets.dev/guide/getting-started.

### A.12 Dependency updates

**Verbatim** `rentable/.github/renovate.json` (= mudaraj, saud-alnasser):

```json
{
	"$schema": "https://docs.renovatebot.com/renovate-schema.json",
	"extends": [
		"config:recommended",
		"schedule:weekly",
		"group:allNonMajor",
		":semanticCommitTypeAll(chore)"
	],
	"updateInternalDeps": true
}
```

**Proposed:** the same file with `"config:recommended"` replaced by `"config:best-practices"`. That adds action-digest pinning, the 3-day npm minimum release age, `:pinDevDependencies` and `:configMigration`.

**A.12b proposed fallback** `.github/dependabot.yml`, used only when the Renovate app is not installed:

```yaml
version: 2
updates:
  - package-ecosystem: 'npm'            # npm, pnpm and yarn
    directory: '/'
    schedule:
      interval: 'weekly'
    commit-message:
      prefix: 'chore'
      include: 'scope'
    groups:
      non-major:
        update-types: ['minor', 'patch']
  - package-ecosystem: 'github-actions'
    directory: '/'
    schedule:
      interval: 'weekly'
    commit-message:
      prefix: 'chore'
      include: 'scope'
    groups:
      actions:
        patterns: ['*']
```

Add `cargo` / `bun` entries per the detected stack.

### A.13 Claude Code workflows (opt-in): verbatim from https://code.claude.com/docs/en/github-actions

(a) `@claude` mentions:

```yaml
name: Claude Code
on:
  issue_comment:
    types: [created]
  pull_request_review_comment:
    types: [created]
jobs:
  claude:
    if: contains(github.event.comment.body, '@claude')
    runs-on: ubuntu-latest
    permissions:
      contents: write
      pull-requests: write
      issues: write
      id-token: write
      actions: read
    steps:
      - uses: actions/checkout@v6
        with:
          fetch-depth: 1
      - uses: anthropics/claude-code-action@v1
        with:
          anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}
```

(b) Automated review, off by default (3.11):

```yaml
name: Code Review
on:
  pull_request:
    types: [opened, synchronize, ready_for_review, reopened]
jobs:
  review:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      pull-requests: read
      issues: read
      id-token: write
    steps:
      - uses: actions/checkout@v6
        with:
          fetch-depth: 1
      - uses: anthropics/claude-code-action@v1
        with:
          anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}
          plugin_marketplaces: "https://github.com/anthropics/claude-plugins-official.git"
          plugins: "code-review@claude-plugins-official"
          prompt: "/code-review:code-review --comment ${{ github.repository }}/pull/${{ github.event.pull_request.number }}"
          claude_args: '--allowedTools "mcp__github_inline_comment__create_inline_comment"'
```

---

## Gaps and caveats

- **Partly summarised pages.** These were read partly through a summarising fetch: the end of workflow-syntax (the permissive vs restricted scope table was not read), the middle of the Dependabot options reference (ecosystem table, groups), and Renovate's `minimumReleaseAge`. Claims from those parts are paraphrase.
- **amannn's default types list** (commitizen) was not fetched. The kit avoids depending on it by setting `types:` explicitly.
- **Self-approval by a code owner** is not settled from the docs read (2.3).
- **knope** was not researched against its docs.
- **The April 2025 issues GA changelog** URL returned 404. Issue-type availability for user accounts comes from the live docs page instead.
- **support-app** belongs to an organisation the local `gh` token cannot read. Its settings are unknown.
