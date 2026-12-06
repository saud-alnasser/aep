---
version: 5.0.0
tool: aep
source: src/scripts/, this repository
use-when: "checking, regenerating, or installing this repository's own output"
---

# building and checking AEP

There is **no package manager, no manifest, and no dependency**. Every command is
a bare Node invocation from the repository root.

## Prerequisites

Node with ESM support, and `git` on the path. Nothing else.

## Commands

```sh
node src/scripts/verify.mjs                    # the whole suite — run before every commit
node src/scripts/verify.mjs --verbose          # every passing assertion, not just failures
node src/scripts/verify.mjs --section links    # one section
node src/scripts/manifest.mjs                  # regenerate the shipped-path manifest
node src/scripts/manifest.mjs --check          # exit 1 when it is stale
node src/scripts/adapters.mjs                  # regenerate every committed adapter
node src/scripts/adapters.mjs --target opencode # one of them
node src/scripts/install.mjs --into <dir>      # install a distribution into a repository
node .aep/scripts/index.mjs                    # regenerate .aep/index.md
node .aep/scripts/validate.mjs                 # check an installed tree
node .aep/scripts/frontier.mjs <effort>        # what can start now, and what waits on what
node .aep/scripts/reconcile.mjs --observed -   # which efforts tracker labels disagree with
```

`reconcile.mjs` fetches nothing. It reads an observation the caller already
fetched, on stdin or from a file, and exits 1 where anything disagrees. With no
observation it reports every effort `unobserved` and exits 0, which is the answer
for a repository with no tracker rather than a fault. `.aep/references/github.md`
carries the fetch that produces the observation.

`frontier.mjs` exits 0 while work remains, 1 when nothing is unresolved, and 2
when the effort or its tickets cannot be read. The third is deliberate: an
unreadable graph must not look like a finished one.

## Expected output

`verify.mjs` prints one line per section, a `N passed, M failed` summary, and — on
success — the list of things it deliberately does **not** check mechanically.
Exit status is 0 only when `M` is 0.

The last section, `the guard fires`, seeds a failure and discards it. That line
proves the harness can still tell a failure from a pass; **a run that does not
print it should not be trusted**, however green the rest looks.

## Verification

After changing anything under `src/`, the sequence is:

```sh
node src/scripts/manifest.mjs && node src/scripts/adapters.mjs && node src/scripts/verify.mjs
```

Regenerating first, because the suite asserts that the manifest and every
committed adapter are current, and will otherwise fail on a file the command you
are about to run would have fixed. The manifest goes first: it decides what the installer
treats as the protocol's, so anything generated against a stale one is generated
from the wrong set.

To re-dogfood this repository's own `.aep/` after a payload change:

```sh
node src/scripts/install.mjs --into . --update && node .aep/scripts/index.mjs
```

Repository-owned files — this one, `[[contexts/repository]]`,
`[[rules/authoring]]`, the seeded references — survive that; protocol-owned ones
are replaced.

## Failure handling

- A `links` failure names the file and the exact unresolved target. Search for
  where the concept moved; **never create a file to satisfy a link**.
- An `adapter … is current` failure means `adapters.mjs` was not re-run.
- A `protocol-files manifest matches the payload` failure means a file entered or
  left the payload without `manifest.mjs` being re-run. Until it is, the
  installer treats the new file as the repository's and preserves it rather than
  shipping it.
- An `install fixture` failure quotes the fixture's own `validate.mjs` output,
  which is where the real diagnosis is.
- A section that reports `ABORT` threw before its assertions ran — the remaining
  checks in that section did **not** execute, so a low failure count there means
  nothing.

## Never run

Nothing here publishes. `[[rules/version-control]]` governs what is never run
against the remote.
