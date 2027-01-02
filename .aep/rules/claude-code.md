# Claude Code's best practices, read fresh

Claude Code's own page is what counts, as it stands today: https://code.claude.com/docs/en/best-practices (with `.md` at the
end it is plain text). Anthropic keeps it current, so what a model remembers of it may be out of date. It is not
retold here, since a copy goes stale.

Before the work starts, see whether the page changed since AEP was last held against it:

```sh
curl -sL https://code.claude.com/docs/en/best-practices.md | sha256sum
```

- **The same sum as below**: read the sections your change touches.
- **Another one**: read the whole page, repair in the same job what AEP now does differently or name it to the person, and
  write the new sum and day here.

Last read whole: 2026-12-31, and the same sum on 2027-01-02:
`e2bcb8d2a6a30d6722ec4d7dd8b1862b8eeb8e77bd847c0afd97aa3a62b6f1eb`.

Where AEP differs because the person decided so, theirs holds: name the difference on the job's page.

The newest long explanation is the post https://claude.dev/blog/rethinking-claude-code-best-practices/ of 2026-12-16. It is
not kept current: where the two disagree, the page wins.
