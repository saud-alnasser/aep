---
use-when: "writing or extending a runtime's entrypoint file, so it reaches AEP without restating it"
---

# Template: the runtime entrypoint

Every runtime loads one file by name first: `AGENTS.md` by convention,
`CLAUDE.md` for Claude Code. Its job is to say what the repository is and point
at `.aep/protocol.md`. The installer writes `AGENTS.md` from this shape when
there is none, and leaves an existing one alone. It sits at the repository root
and carries no AEP frontmatter.

```markdown
# <repository name>

<One or two lines: what this repository is.>

## Start here

Read `.aep/protocol.md`: the rules, who decides what, the loop, and where
things live. Everything else loads when it applies.

Check a change with `<the command CI runs>`.

## <Anything that must be true on every turn here>

<Optional, and short. Most things belong in a rule that loads when it applies.>
```

For a runtime that reads another file, that file is one line pointing at
`AGENTS.md`.

Point; do not restate the protocol here. A summary in an entrypoint is a second
copy of the rules, and it is the copy that drifts. Leave out what the agent
would find by reading the code: a tour of the folders, what each module does.
Every line here is read in every session, so keep it under 200 lines, and let a
test, a hook or a deny rule hold what a tool can hold. Extending an existing
entrypoint means adding the **Start here** section and nothing else.
