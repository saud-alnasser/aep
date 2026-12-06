---
use-when: "building AEP 5, or checking how a part of it fits the rest"
---

# Plan: AEP 5

One owner carries the effort and writes the text payload and `specs.md`. Three
helpers build disjoint file sets in this same surface and never commit; the owner
commits. A fresh reviewer judges the whole branch at the end. This is the AEP 5
model applied to building AEP 5.

## The shape everything agrees on

### Layout

```
.aep/
  protocol.md                          AEP's, replaced by upgrades
  skills/<name>.md                     AEP's; pages under skills/<name>/<page>.md
  agents/<name>.md                     AEP's
  templates/<name>.template.md         AEP's
  scripts/*.mjs                        AEP's
  rules/  contexts/  references/       the repository's
  goals/<slug>.md                      the repository's
  efforts/<number>-<slug>/spec.md      the repository's; optional notes/ and evidence/
  friction.md                          the repository's
  index.md                             derived
  scratch/  worktrees/                 per clone, gitignored
```

`policies/` and `position/` are retired. The user-scope home is `$AEP_HOME`,
default `~/.aep/`: `profile.md` and `references/`.

### Skills (7) and their pages

| Skill | Pages |
| --- | --- |
| `goal` | `goal/t3code.md`, `goal/claude-code.md` |
| `effort` | `effort/helpers.md`, `effort/ui.md`, `effort/tdd.md`, `effort/debugging.md`, `effort/prototype.md`, `effort/domain.md`, `effort/tracker.md`, `effort/conflicts.md` |
| `review` | `review/survey.md` |
| `learn` | `learn/product-docs.md` |
| `handoff` | none |
| `write` | none |
| `setup` | `setup/upgrade-4.md` |

### Agents (3)

`reviewer` (read-only, fresh context), `scout` (read-only exploration and
research; returns findings, may draft a reference for the owner), `builder` (one
large independent slice with disjoint files).

### Templates (8)

`spec`, `goal`, `reference`, `context`, `rule`, `pull-request`, `issue`,
`agents` (the entrypoint). Retired: `agent`, `plan`, `protocol`, `prototype`,
`research`, `review`, `skill`, `ticket`.

### Frontmatter

Every Markdown artifact under `.aep/` except `index.md` and effort or goal files
carries `use-when:` (4 to 40 words, a trigger). A reference also carries
`version:` (the tool version it was verified against) and `source:` (where it was
verified: URL, path, or `--help`). Optional `tool:` names the package to match in
manifests when it differs from the file stem.

### Effort spec

```markdown
---
status: draft            # draft | accepted | implemented
goal: <slug>             # optional
builds-on: [<effort>]    # optional
---
# Outcome        what is true when this lands, and for whom
# Context        optional: why now, what exists, links
# Constraints    hard limits only
# Checks         - [ ] each a runnable or observable check
# Out of scope
# Decisions      the owner's significant choices, one line of why each
# Needs you      what only the human can settle
```

A check is ticked as `- [x] <check>: <evidence>` (command and result, screenshot
path, or case traced), with no pasted output blocks. `aep close` refuses an
unticked check unless `--stop`. 4.x specs (`# Acceptance Criteria`) stay valid as
history and are never closed by 5.0.

### Goal file

`.aep/goals/<slug>.md`, frontmatter `status: active | done`. Sections:
`# Vision`, `# Done when`, `# Taste`, `# Non-negotiables`, `# Efforts` (a table:
effort, depends on, state).

### Command line: `node .aep/scripts/aep.mjs`

| Command | Does | Prints |
| --- | --- | --- |
| `status [--json]` | board of active goals and open efforts | board, or JSON |
| `open <slug\|effort> [--number <n>] [--goal <g>] [--on <effort>] [--issue]` | new: branch `<n>-<slug>` from the base (or stacked on `--on`), worktree `.aep/worktrees/<n>-<slug>`, moves `.aep/scratch/<slug>/spec.md` in, one commit, runs `setup:`. Existing: re-enters, recreating the worktree if only the branch exists | JSON `{effort, branch, base, surface, opened: created\|reentered\|recreated, tracker: [], summary}` |
| `close <effort> [--stop <reason>] [--friction <line>]...` | refuses unticked checks (unless `--stop`), stamps `status: implemented` (not on stop), regenerates the index, commits in the surface, removes the worktree long-path safely, keeps the branch; friction lines go to `friction.md` | JSON `{effort, closed\|stopped, removed, tracker: [], summary}` |
| `check [--root <tree>]` | validates the tree, index freshness, reference version drift, links into retired paths (warnings) | report; exit 1 on errors |
| `usage [--project <dir>] [--since <date>] [--session <id>] [--json]` | weighted tokens, active time, sub-agents, from Claude Code transcripts | table or JSON |

Retired: `start`, `dispatch`, `land`, `release`, `yield`, `raise`, `record`.
Base, stack and `setup:` come from `rules/version-control.md` frontmatter, as in
4.x. Weights: input 1, cache write 1.25, cache read 0.1, output 5. Active time:
sum of gaps under 10 minutes.

Long-path removal: `git worktree remove --force`; on failure, `fs.rmSync` with
`recursive, force, maxRetries` on the absolute path (Node uses extended paths),
falling back to `\\?\` prefixed removal on Windows, then `git worktree prune`.

### Hooks (Claude Code adapter)

- `SessionStart`: `check-version.mjs` (kept) and `session.mjs`: the AEP version,
  open efforts and where they stand, `~/.aep/profile.md` (capped), and the names
  of user-scope references. Silent outside an AEP repository.
- `PreToolUse` on shell tools: `guard.mjs` returns `ask` with a reason for merging
  a pull request, publishing a package, creating a release, force-pushing,
  pushing the base branch, or pushing tags; nothing otherwise. On write tools: `ask`
  for a path outside the project, the AEP home and the OS temp dir.
- `Stop` and `SessionEnd` lease hooks are retired.

### Upgrade from 4.x

`install.mjs` installs and updates. On a 4.x tree it removes the retired payload
(`policies/`, retired skills, agents, templates and scripts, `position/`),
installs 5.0, removes `references/*.md` whose content is byte-identical to a 4.x
seed (it holds no human edit) and lists them, keeps everything else the
repository owns, and reports links into retired paths with the suggested target.

## Who builds what

| Part | Files | By |
| --- | --- | --- |
| Text payload | `src/protocol.md`, `src/skills/**`, `src/agents/**`, `src/templates/**`, `src/seed/**`, `src/gitignore` | owner |
| Scripts core | `src/scripts/{aep,contract,payload,install,validate,index,manifest,check,adapters,reconcile}.mjs`; delete `frontier`, `position`, `scope` (fold what `open` needs into `aep.mjs`) | builder 1 |
| Hooks and usage | `src/scripts/usage.mjs`, `src/scripts/guard.mjs`, `src/adapters/claude/hooks/**` | builder 2 |
| Suite | `src/scripts/verify.mjs`, `tests/**` | builder 3, after 1 and 2 |
| Spec and docs | `specs.md`, `README.md`, `CHANGELOG.md`, `AGENTS.md` | owner |
| Release and dogfood | `adapters.mjs` run, `release.mjs 5.0.0`, reinstall `.aep/`, migrate this repository's rules | owner |

Each helper reads this plan and the spec, owns only its files, runs its own
checks, and returns what it built and what it verified.

## Order

1. Owner writes the text payload while builders 1 and 2 build.
2. Owner writes `specs.md`.
3. Builder 3 writes the suite against the finished surfaces.
4. Owner regenerates adapters, reinstalls, migrates this repository, stamps 5.0.0.
5. One fresh review; fix; close.
