# AEP: the repository that builds it

This repository builds the **Agentic Engineering Protocol**: a protocol for
building software with AI agents, whose state is plain files under `.aep/`. It
is for anyone who wants agents to take a vision to merged pull requests.

## Start here

Read `.aep/protocol.md`: the rules, who decides what, the loop, and where
things live. Everything else loads when it applies.

`node src/scripts/verify.mjs` checks a change: about eleven minutes on Windows, so
run it in the background, with `--section <name>` for one part.

Nothing about the protocol is restated here. A summary in an entrypoint is a
second home for the rules, and it is the copy that drifts.

## What is different here

This repository is both AEP's source and one of its users.

| Path | Is |
| --- | --- |
| `v6/` | **AEP 6**, what ships today: its pages, programs and tests, with its own `v6/specs.md`. Its check: `node --test "v6/tests/*.test.mjs"` |
| `specs.md` | the specification of version 5. A change to behaviour updates it in the same pull request |
| `src/` | what ships of version 5: the protocol, skills, agents, templates, scripts, hooks, seeds, the repository kit, and the generated plugins in `src/adapters/` |
| `.aep/` | this repository's own installation, produced from `src/` |
| `INSTALL.md`, `.claude-plugin/`, `.agents/`, `.grok-plugin/`, `look/` | how each plugin is installed, the marketplaces for Claude Code, Codex and Grok Build, and the style that written-out pages link to, live from `main`: generated, with the plugins, by `plugins.mjs` |
| `.github/` | this repository's own checks, templates and owners, and the README's pictures in `readme/` |

**`src/` is the source; `.aep/` is output.** Change version 5 in `src/`, then
reinstall. An edit made only under `.aep/` changes nothing that ships, and the
next install overwrites it. `[[contexts/repository]]` has the detail, and
`[[references/build]]` the commands, in the order they run after any change to
`src/`.

A change that adds a checkable claim adds its assertion to
`src/scripts/verify.mjs` in the same pass. `src/stamps.json` is written by
`release.mjs`; never edit it by hand.

A script that changes state converges when run again: after a crash, a
restart or a retry it reads what exists and applies only the difference, as
`aep land` does on every wake and `aep close` does when run twice. A new one
comes with a test that runs it twice.

## Shipping a change to AEP

Version 6: after the merge, in this checkout on the default branch, `node v6/setup.mjs`. Version 5:

A merged change reaches the human's other repositories only through the plugin
installed at user scope (`aep@aep-marketplace`, from this checkout). After the
merge, in this checkout on the default branch:

```
claude plugin marketplace update aep-marketplace
claude plugin update aep@aep-marketplace
```

`INSTALL.md` has the same for the other plugins. Then restart the runtime, so
new sessions load the new release. Each other repository picks it up with
`/aep:manage`.
