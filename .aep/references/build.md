---
version: 5.1.0
tool: aep
source: src/scripts/, this repository
use-when: "checking, regenerating, releasing, or installing this repository's own output"
---

# Building and checking AEP

There is **no package manager, no manifest, and no dependency**. Every command is
a bare Node invocation from the repository root.

## Prerequisites

Node with ESM support, and `git` on the path. Nothing else.

## Commands

```sh
node src/scripts/verify.mjs                    # the whole suite: run before every commit
node src/scripts/verify.mjs --verbose          # every passing assertion, not just failures
node src/scripts/verify.mjs --section kit      # one section
node src/scripts/release.mjs <version>         # stamp what changed, set the version of record
node src/scripts/manifest.mjs                  # regenerate the shipped-path manifest
node src/scripts/manifest.mjs --check          # exit 1 when it is stale
node src/scripts/plugins.mjs                   # rebuild the plugins, the marketplaces and INSTALL.md
node src/scripts/plugins.mjs --check           # exit 1 when one is stale, missing or extra
node src/scripts/install.mjs --into <dir>      # install a distribution into a repository
node .aep/scripts/index.mjs                    # regenerate .aep/index.md
node .aep/scripts/aep.mjs check                # validate the installed tree
node .aep/scripts/aep.mjs status               # visions and open efforts
node .aep/scripts/reconcile.mjs --observed -   # which efforts tracker labels disagree with
```

`reconcile.mjs` fetches nothing. It reads an observation the caller already
fetched, on stdin or from a file, and exits 1 where anything disagrees. With no
observation it reports every effort `unobserved` and exits 0.
`[[references/github]]` carries the fetch that produces the observation.

## Expected output

`verify.mjs` prints one line per section (`PASS` or `FAIL`, passed over total,
seconds), each failing assertion under its section, and a `N passed, M failed`
summary. Exit status is 0 only when `M` is 0.

## After changing anything under `src/`

```sh
node src/scripts/release.mjs <version>
node src/scripts/manifest.mjs
node src/scripts/install.mjs --into . --update
node src/scripts/plugins.mjs
node .aep/scripts/index.mjs
node src/scripts/verify.mjs
node .aep/scripts/aep.mjs check
```

The order matters. The release stamps the version before anything copies it;
the manifest decides what the installer treats as the protocol's, so anything
generated against a stale one is generated from the wrong set; the suite asserts
that the manifest, the installed tree and every plugin are current.

Repository-owned files (this one, `[[contexts/repository]]`,
`[[rules/authoring]]`, the rules and references) survive the reinstall;
protocol-owned ones are replaced.

## Failure handling

- A `links` failure names the file and the exact unresolved target. Search for
  where the concept moved; **never create a file to satisfy a link**.
- An `adapters` failure that says stale means `plugins.mjs` was not re-run.
- A `manifest` failure means a file entered or left the payload without
  `manifest.mjs` being re-run. Until it is, the installer treats the new file as
  the repository's and preserves it rather than shipping it.
- A `budgets` failure names the file and its word count against the limit.
- An `install` failure quotes the fixture's own check output, which is where the
  real diagnosis is.

## Never run

Nothing here publishes. `[[rules/version-control]]` governs what is never run
against the remote.
