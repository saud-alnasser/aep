<img src="assets/icon.png" alt="AEP" width="96">

# AEP for Codex

Take a vision to merged pull requests with agents, with the plan, the checks and the decisions kept as plain files in your repository.

This is the [Agentic Engineering Protocol](https://github.com/saud-alnasser/aep) as a Codex plugin. It needs git and Node.js 20 or newer.

## Install

```
codex plugin marketplace add saud-alnasser/aep
codex plugin add aep@aep-marketplace
```

Start a new session, open a repository and run `$aep:install`. It writes to that repository's `.aep/` and `AGENTS.md`, and asks before any optional part.

## What is in it

- 16 skills: `$aep:catchup`, `$aep:ci`, `$aep:effort`, `$aep:explain`, `$aep:handoff`, `$aep:install`, `$aep:labels`, `$aep:learn`, `$aep:manage`, `$aep:prototype`, `$aep:reframe`, `$aep:repo`, `$aep:review`, `$aep:show`, `$aep:vision`, `$aep:write`.
- Hooks that tell each session where the repository's work stands, stop a merge, a release, a force-push or a push to the base branch that you did not grant, and run the repository's own check before a finished change is called done. One reminds the agent, beside a question of yours, to draw an answer that teaches something.
- A copy of AEP, in `aep/`, which the install reads. Nothing is downloaded later.

## Good to know

- Codex runs a plugin's hooks only once you trust them: open `/hooks` in a session and approve AEP's.
- A Codex hook cannot ask you a question, so what AEP would ask about it refuses, and the agent tells you what to run.
- A Codex plugin cannot carry agents. The skills name the role files in `.aep/agents/` instead.

## License

Apache-2.0.
