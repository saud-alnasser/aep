# Claude's best practices

## goal

AEP follows Claude Code's own best practices: what must always hold is held by a program or a tool limit, and what a current model does unasked is no longer written down.

- serves: none
- release: i1

## limits

- What projects have keeps working. Every new setting is off until somebody sets it.

## decisions

- A project's check is read from main: a change could otherwise pass by editing its own check.
- A check that passed counts for the content of the files, not for the commit, so the same files are never checked twice.
- Both sources were read in full on 2026-12-20: the page https://code.claude.com/docs/en/best-practices and the post https://claude.dev/blog/rethinking-claude-code-best-practices/.

## done

- In main as eb5ad2f0 (pull request 86) on 2026-12-20, out as 5.6.0. All 11 checks were ticked, each with what came out.
- The whole record: `git show 59e6eb47:.aep/efforts/86-claude-best-practices/spec.md`.

## next

- Nothing.
