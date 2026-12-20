---
use-when: "orienting in this repository for the first time in a session, or deciding whether a change belongs in src/ or .aep/"
---

# This repository

This repository **builds AEP**. It is both the protocol's source and one of its
consumers, and almost every mistake made here comes from confusing the two.

## The distinction that matters

| Path | Is | Change it? |
| --- | --- | --- |
| `src/` | **source**: everything that ships | yes; this is the product |
| `.aep/` | **output**: this repository's own installation, produced by running the installer on `src/` | no; reinstall instead |

Editing `.aep/` directly changes nothing that ships, and the next install
overwrites it. The exception is this repository's own repository-owned artifacts
(this file, `[[rules/authoring]]`, the references), which are ours and
survive an upgrade like anyone else's.

## What the code does not say

- `src/scripts/contract.mjs` carries the list that decides which files are
  AEP's. A file missing from it is kept as the repository's, not shipped.
- `src/adapters/<runtime>/` is generated. A tree is committed only where that
  directory is itself what a user registers. `hooks/` beside it is hand-written.
- `.github/` adopts its workflows from `src/kit/` by hand; nothing generates
  them, so a fix to one is made in both.
- There is no package manifest and no dependency. Every script is `.mjs` so that
  a consuming repository's `package.json` cannot change how it parses.
- A squash merge replaces an effort's commits. The upgrade fixtures in
  `verify.mjs` name release commits on `main`, never a branch's.

## Vocabulary

| Term | Means here |
| --- | --- |
| **payload** | the protocol-owned artifacts a release installs verbatim |
| **seed** | a repository-owned starting point, installed once, gated on detection |
| **adapter** | runtime glue that points at `.aep/`; never a copy of it |
| **distribution** | the contents of `src/` |

## Related

`[[rules/authoring]]`: what this repository requires of a change to `src/`.
`[[references/build]]`: the commands that check it.
