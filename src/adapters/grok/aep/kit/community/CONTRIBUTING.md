# Contributing to {{project}}

Thank you for helping. This page covers what you need to build the project,
check a change, and open a pull request.

## Prerequisites

- Node.js {{node}}
- {{pm}}, at the version in `packageManager` in `package.json`

## Getting started

```bash
git clone https://github.com/{{repo}}.git
cd {{repo_name}}
{{cmd.install}}
```

## Checking a change

Run what CI runs before you push:

```bash
{{cmd.format_check}}
{{cmd.lint}}
{{cmd.typecheck}}
{{cmd.test}}
{{cmd.build}}
```

## Pull requests

- Branch from `{{default_branch}}` and open the pull request against it.
- Pull requests are squash-merged, so the title becomes the commit on
  `{{default_branch}}`. It follows Conventional Commits:
  `type(scope): summary`, where `type` is one of `build`, `chore`, `ci`, `docs`,
  `feat`, `fix`, `perf`, `refactor`, `revert`, `style` or `test`. A breaking
  change adds `!` before the colon, as in `feat!: drop Node 20`.
- The title check flags a title that does not follow this; fix it before merging.
- Link the issue the pull request closes with `Closes #<number>`.

## Working with an AI agent

Agents start from `AGENTS.md` at the repository root, which says how work is
done here.
