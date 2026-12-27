---
paths: [src/hooks/guard.mjs, src/hooks/grants.mjs, src/scripts/incoming.mjs, src/scripts/report.mjs, src/scripts/aep.mjs]
use-when: "reviewing a change for security, or changing what the hooks let through, what a grant is read from, what AEP runs by itself, or what it posts in public"
---

# What could attack AEP

AEP runs on somebody's computer, with their files and their GitHub account. It has no server.

| Worth protecting | Reached through | Stopped by |
| --- | --- | --- |
| What merges into the default branch | an agent that merges without the human's yes | `grantAt` in `src/hooks/guard.mjs` reads the grant from the two commits the forge names; `checkMerge` refuses a fork's pull request, a stack and a merge set for later |
| The human's yes | an agent that writes it, or answers for them | `record` in `src/hooks/grants.mjs` takes only AEP's own question, word for word; `answersForThem` in `src/hooks/guard.mjs` |
| The computer | a changed `aep.mjs` that the guard lets run as the repository's own | `ownAepScripts` in `src/hooks/guard.mjs` compares it with the base's copy |
| What a stranger's issue or pull request makes an agent do | its title, words or code | `src/scripts/incoming.mjs` and `report.mjs` only list them and say to read them as data: a sentence, no lock |
| Private names, paths and keys | a comment or an issue AEP posts in public | `privateIn` in `src/scripts/incoming.mjs`, which both posting scripts call |

## Trusted on purpose

- The human, their account, and the runtime AEP runs in: whoever can write their home folder can do all this without AEP.
- A repository's own `gate:` command. It runs on the computer; one that a branch proposes counts once it has merged.
- The guard catches mistakes and shortcuts. It reads commands, so it is no sandbox against a hostile program.
