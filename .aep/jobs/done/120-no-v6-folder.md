# The folder v6/ goes

## goal

- The repository holds no `v6/` any more, and GitHub no branch of a job that is over.

- serves: none
- release: 6.3.3

## limits

- The person said yes on 2027-01-01 to both, knowing that whoever has 6.3.0 or older hears of no new release.
- No release: nothing that AEP installs changes, so the number stays 6.3.2.

## decisions

- Read by nothing else: 6.3.1 and later ask for `version.txt` at the top. The hooks' old places inside an install stay, for chats that are open.
- Why it was needed: the address for news lay inside a folder that moved. It is `version.txt` at the top since 6.3.1, outside every folder,
  and a test holds it there. Not a tag or a release on GitHub: that is a second public step at each release, and forgotten it is silent.
- Other stand-ins: the old hook places in an install, `six/hooks/`, stay for now. Chats opened before 6.3.1 still call their walls there; they
  go with a later release. `look/` and `.claude-plugin/` are what projects on version 5 use.
- The branches, looked through before they went from GitHub. None holds what is needed and stands nowhere else:

| Branch | Last commit on GitHub | What it was |
| --- | --- | --- |
| `105-faster-ci` | `443fe5ce` | 5.15.0, never released; pull request 104, closed |
| `106-aep-6` | `ed666714` | the first, larger form of version 6, given up for the light one |
| `106-aep-6-light` | `dc8840e8` | an earlier state of what came out as 6.0.0 |
| `light-lead` | `a52c3d89` | a part of the one above |

- Their commits stay in branches of the same names on the computer they were made on.

## proof

- `node --test "tests/*.test.mjs"`; a search for `v6/` finds only the changelog and finished work.
