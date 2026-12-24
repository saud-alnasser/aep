<img src="assets/icon.png" alt="AEP" width="96">

# AEP for Grok Build

Take a vision to merged pull requests with agents, with the plan, the checks and the decisions kept as plain files in your repository.

This is the [Agentic Engineering Protocol](https://github.com/saud-alnasser/aep) as a Grok Build plugin. It needs git and Node.js 20 or newer.

## Install

```
grok plugin marketplace add saud-alnasser/aep
grok plugin install aep --trust
grok plugin enable aep
```

Start a new session, open a repository and run `/aep:install`. It writes to that repository's `.aep/` and `AGENTS.md`, and asks before any optional part.

## What is in it

- 16 skills: `/aep:catchup`, `/aep:ci`, `/aep:effort`, `/aep:explain`, `/aep:handoff`, `/aep:install`, `/aep:labels`, `/aep:learn`, `/aep:manage`, `/aep:prototype`, `/aep:reframe`, `/aep:repo`, `/aep:review`, `/aep:show`, `/aep:vision`, `/aep:write`.
- Five agents: a builder, a reviewer, an eye, a scout and a lookup.
- Hooks that stop a merge, a release, a force-push or a push to the base branch that you did not grant, and run the repository's own check before a finished change is called done.
- A copy of AEP, in `aep/`, which the install reads. Nothing is downloaded later.

## Good to know

- Grok Build does not read what a hook says as a session starts, so a new session knows AEP from the repository's `AGENTS.md` alone. `/aep:catchup` tells you where the work stands.
- Where you let Grok Build approve everything, it would answer AEP's questions for you too. So AEP refuses there what it would ask, in plan mode and in an agent it started as well, and says what to run.
- The first command says "already configured" where Grok Build has this marketplace from Claude Code. Go on with the next one.

## License

Apache-2.0.
