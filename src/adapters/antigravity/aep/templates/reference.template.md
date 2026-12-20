---
use-when: "recording how a tool behaves, pinned to the version it was verified on"
---

# Template: reference

Copy to `.aep/references/<tool>.md` for this repository's usage, or to
`~/.aep/references/<tool>.md` for knowledge that holds in every project. A
cheat sheet, not a tutorial: what is not obvious from the tool's own help.

```markdown
---
use-when: "running, configuring, or debugging <tool> here"
version: <exact version verified, e.g. 2.96.0>
source: <URL and date, a path such as node_modules/<pkg>/README.md, or --help>
tool: <package name, only when it differs from the file name>
---

# <tool>

## How this repository runs it
The commands actually used, with the flags that matter.

## Traps
What went wrong, why, and the fix. Version-specific behaviour.

## Where the docs are
The on-disk or official docs for this version.
```

Write only what you verified. When `aep check` says the version no longer
matches, re-verify and update, or delete what stopped being true.
