---
when: orienting in this repository for the first time in a session, or deciding whether a change belongs in src/ or .aep/
checked: 2026-12-29
---
# This repository

This repository **builds AEP**. It is both the protocol's source and one of its
consumers, and almost every mistake made here comes from confusing the two.

## The distinction that matters

| Path | Is | Change it? |
| --- | --- | --- |
| `src/` | **source**: everything that ships | yes; this is the product |
| `look/` | **output**: the style that written-out pages link to, served from `main` as soon as it merges, with no plugin update | no; `plugins.mjs` writes it, and a released file stays |
| `.aep/` | how this repository is worked on since it runs on AEP 6: rules, notes, jobs. Nothing in it ships | yes, but never to change the product |

Editing `.aep/` changes nothing that ships.

## What the code does not say

- `src/scripts/contract.mjs` carries the list that decides which files are
  AEP's. A file missing from it is kept as the repository's, not shipped.
- `src/adapters/<runtime>/` is one runtime's plugin, generated whole, hooks
  included; their source is `src/hooks/`. Each holds a full copy of AEP in
  `aep/`, because a runtime caches the plugin's folder and nothing beside it. A
  search of `src/` skips those copies (`.ignore`).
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
| **plugin** | an adapter with its manifest, the hooks and a copy of the distribution, for one runtime |
| **distribution** | the contents of `src/` |

## Related

`[[rules/authoring]]`: what this repository requires of a change to `src/`.
`[[notes/build]]`: the commands that check it.
`[[notes/decisions]]`: why the guard, reviews and cleanup are not simpler.
