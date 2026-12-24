<img src="assets/icon.png" alt="AEP" width="96">

# AEP for Antigravity

Take a vision to merged pull requests with agents, with the plan, the checks and the decisions kept as plain files in your repository.

This is the [Agentic Engineering Protocol](https://github.com/saud-alnasser/aep) as a Antigravity plugin. It needs git and Node.js 20 or newer.

## Install

```
git clone https://github.com/saud-alnasser/aep.git "$HOME/.aep/source"
agy plugin install "$HOME/.aep/source/src/adapters/antigravity"
```

Start a new session, open a repository and run `/aep-install`. It writes to that repository's `.aep/` and `AGENTS.md`, and asks before any optional part.

## What is in it

- 16 skills: `/aep-catchup`, `/aep-ci`, `/aep-effort`, `/aep-explain`, `/aep-handoff`, `/aep-install`, `/aep-labels`, `/aep-learn`, `/aep-manage`, `/aep-prototype`, `/aep-reframe`, `/aep-repo`, `/aep-review`, `/aep-show`, `/aep-vision`, `/aep-write`.
- Five agents: a builder, a reviewer, an eye, a scout and a lookup.
- Hooks that tell each session where the repository's work stands, stop a merge, a release, a force-push or a push to the base branch that you did not grant, and run the repository's own check before a finished change is called done.
- A copy of AEP, in `aep/`, which the install reads. Nothing is downloaded later.

## License

Apache-2.0.
