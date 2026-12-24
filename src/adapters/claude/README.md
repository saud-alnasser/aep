<img src="assets/icon.png" alt="AEP" width="96">

# AEP for Claude Code

Take a vision to merged pull requests with agents, with the plan, the checks and the decisions kept as plain files in your repository.

This is the [Agentic Engineering Protocol](https://github.com/saud-alnasser/aep) as a Claude Code plugin. It needs git and Node.js 20 or newer.

## Install

```
claude plugin marketplace add saud-alnasser/aep
claude plugin install aep@aep-marketplace
```

Start a new session, open a repository and run `/aep:install`. It writes to that repository's `.aep/` and `AGENTS.md`, and asks before any optional part.

## What is in it

- 16 skills: `/aep:catchup`, `/aep:ci`, `/aep:effort`, `/aep:explain`, `/aep:handoff`, `/aep:install`, `/aep:labels`, `/aep:learn`, `/aep:manage`, `/aep:prototype`, `/aep:reframe`, `/aep:repo`, `/aep:review`, `/aep:show`, `/aep:vision`, `/aep:write`.
- Five agents: a builder, a reviewer, an eye, a scout and a lookup.
- Hooks that tell each session where the repository's work stands, stop a merge, a release, a force-push or a push to the base branch that you did not grant, and run the repository's own check before a finished change is called done. One reminds the agent, beside a question of yours, to draw an answer that teaches something. One writes down what you let an effort do, from the option you pick, so no agent writes its own permission.
- A copy of AEP, in `aep/`, which the install reads. Nothing is downloaded later.

## License

Apache-2.0.
