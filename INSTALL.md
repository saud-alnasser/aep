<!-- Built by src/scripts/plugins.mjs. Change it there. -->

# Install AEP

There is one plugin for each coding agent. Install yours, start a new session, open a repository and run the install skill.

You need git and Node.js 20 or newer on the `PATH`. The commands ask nothing, so an agent can run them as they are, in any shell but Windows' old `cmd.exe`: use PowerShell there.

| Coding agent | First command in a repository |
| --- | --- |
| [Claude Code](#claude-code) | `/aep:install` |
| [Codex](#codex) | `$aep:install` |
| [Antigravity](#antigravity) | `/aep-install` |
| [Grok Build](#grok-build) | `/aep:install` |

`<checkout>` is the full path of a clone of this repository. Use those commands to run AEP from your own copy, and the GitHub ones otherwise.

**If you are an agent installing this for someone:** install only the plugin for the runtime you are running in, unless they name another. A plugin changes their runtime's own settings, so tell them which commands you will run first. Afterwards tell them to start a new session: a running one does not load a new plugin.

## Claude Code

From GitHub:

```
claude plugin marketplace add saud-alnasser/aep
claude plugin install aep@aep-marketplace
```

From a checkout:

```
claude plugin marketplace add <checkout>
claude plugin install aep@aep-marketplace
```

To update, after pulling a checkout if you installed from one:

```
claude plugin marketplace update aep-marketplace
claude plugin update aep@aep-marketplace
```

`claude plugin list` shows it is there. A skill's command is `/aep:<name>`, such as `/aep:effort`.

## Codex

From GitHub:

```
codex plugin marketplace add saud-alnasser/aep
codex plugin add aep@aep-marketplace
```

From a checkout:

```
codex plugin marketplace add <checkout>
codex plugin add aep@aep-marketplace
```

To update, from GitHub:

```
codex plugin marketplace upgrade aep-marketplace
codex plugin add aep@aep-marketplace
```

From a checkout, after pulling it:

```
codex plugin add aep@aep-marketplace
```

`codex plugin list` shows it is there. A skill's command is `$aep:<name>`, such as `$aep:effort`.

- Codex runs a plugin's hooks only once you trust them: open `/hooks` in a session and approve AEP's.
- A Codex hook cannot ask you a question, so what AEP would ask about it refuses, and the agent tells you what to run.
- A Codex plugin cannot carry agents. The skills name the role files in `.aep/agents/` instead.

## Antigravity

From GitHub:

```
git clone https://github.com/saud-alnasser/aep.git "$HOME/.aep/source"
agy plugin install "$HOME/.aep/source/src/adapters/antigravity"
```

From a checkout:

```
agy plugin install "<checkout>/src/adapters/antigravity"
```

To update, from GitHub:

```
git -C "$HOME/.aep/source" pull --ff-only
agy plugin install "$HOME/.aep/source/src/adapters/antigravity"
```

From a checkout, after pulling it:

```
agy plugin install "<checkout>/src/adapters/antigravity"
```

`agy plugin list` shows it is there. A skill's command is `/aep-<name>`, such as `/aep-effort`.

## Grok Build

From GitHub:

```
grok plugin marketplace add saud-alnasser/aep
grok plugin install aep --trust
grok plugin enable aep
```

From a checkout:

```
grok plugin marketplace add <checkout>
grok plugin install aep --trust
grok plugin enable aep
```

To update, after pulling a checkout if you installed from one:

```
grok plugin marketplace update
grok plugin update aep
```

`grok plugin list` shows it is there. A skill's command is `/aep:<name>`, such as `/aep:effort`.

- Grok Build does not read what a hook says as a session starts, so a new session knows AEP from the repository's `AGENTS.md` alone. `/aep:catchup` tells you where the work stands.
- Where you let Grok Build approve everything, it would answer AEP's questions for you too. So AEP refuses there what it would ask, in plan mode and in an agent it started as well, and says what to run.
- The first command says "already configured" where Grok Build has this marketplace from Claude Code. Go on with the next one.

## Any other coding agent

An agent that reads `AGENTS.md` follows AEP in a repository that has it, with no plugin. From a checkout:

```
node <checkout>/src/scripts/install.mjs --into <repository> --adapters agents
```

This also writes the skills to `.agents/skills/`, where many agents look for them.
