---
use-when: "changing what AEP tells an agent, or anything made for Claude Code: hooks, CLAUDE.md, settings, skills, subagents, adapters, guardrails"
---

# Claude Code's best practices, read fresh

Claude Code's own page is the authority, as it stands today:
https://code.claude.com/docs/en/best-practices (append `.md` for plain text).
Anthropic keeps it current, so what a model remembers of it, and what an earlier
release here took from it, may be out of date. This rule does not restate it,
since a copy is what goes stale.

Before the spec is settled, see whether the page moved since AEP was last
checked against it:

```sh
curl -sL https://code.claude.com/docs/en/best-practices.md | sha256sum
```

- **The same hash as below**: read the sections your change touches.
- **Another hash**: read the whole page, fix what AEP now does differently in
  your effort or list it under `# Needs you`, and update the line below.

Last checked whole: 2026-12-22,
`2b83989f23bd8359226aa86bb0ead9d76a23d5109149703b25d963122f68af8b`.

Where the page and AEP differ because the human decided so, theirs holds: name
the difference in the spec's `# Decisions`.

The post
https://claude.dev/blog/rethinking-claude-code-best-practices/ (2026-12-16) is
the newest long explanation for now. It is dated and not kept current, so where
the two disagree, the docs page wins.
