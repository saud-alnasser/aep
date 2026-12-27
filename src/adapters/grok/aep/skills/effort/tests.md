---
use-when: "choosing which tests to run: after a fix, before landing, or for hours; settling quick:, gate:, long: and long-when: at an install or upgrade; long tests that are due, or failed"
---

# Tests at three speeds

A test run where it tells nothing new is waiting. `.aep/settings.md` names
three, and `aep settings` shows them:

| Setting | Run it | How |
| --- | --- | --- |
| `quick:` | after each fix | the tests of what you changed, by hand, in seconds |
| `gate:` | once, on the last commit | `aep gate`, `close` and `land` run it, and remember a pass on the same files |
| `long:` | as `long-when:` says | `aep long`, in the background |

Between fixes, run only what the fix could break. The whole suite says the same
thing at the end once as it says ten times on the way.

## Long tests

`long-when: landing`: they pass on a change before it lands. When the work is
done and reviewed:

```
node .aep/scripts/aep.mjs long <effort>
```

Start it in the background, leave the worktree alone, end the turn, and carry on
when it ends. Where the runtime stops the command, the tests may go on: the same
command says what they came to, or runs them again. `close` and `land` refuse until it passed. The pass is for what this
effort changes: somebody else's merge does not undo it, an edit of yours does.
A merge that changes one of its files asks again too.
Where the work cannot change what they test, such as a page of docs, say so:
`aep long <effort> --skip "<why>"`. The reason goes into the spec, where the
reviewer weighs it. "It takes too long" is no reason, and after a failure on the
same work it is refused.

`long-when: nightly`: they hold no landing. Once a night, on what landed:

```
node .aep/scripts/aep.mjs long --base
```

It does nothing where no work landed since they last passed. Its worktree,
`.aep/worktrees/long-tests`, is the tests' own: what a run leaves there is removed,
so nobody works in it. A timer starts it (`[[skills/catchup/timers]]`), or a heartbeat that says
it is due. When it fails it names every commit since the last pass. Read the log,
find the one that did it, then open one issue with both, or an effort that fixes
it. A failed commit is not run again unless told: `--again`. After a run that was cut
short it names what lies there and stops; look, then `--clear` removes it.

## Settle them

At an install or an upgrade that finds them unset:

1. `node .aep/scripts/aep.mjs settings --tests` lists the commands that look like
   tests and what starts each workflow that ships something. Read those workflows,
   the release notes and the last few merges: what does a merge do here? In some
   projects it is production; in others a release is a step of its own.
2. Time each command once. In seconds: `quick`. Under nine minutes: `gate`. Longer:
   `long`, or a gate that `aep gate <effort> --limit <seconds>` passes first: `close` and `land` go by that. Many projects have no long tests, and `long:` stays empty.
3. Ask one question, with what you found, what you recommend and why: `landing`
   where a merge ships, `nightly` where it does not. Skip it where there are no long
   tests, or where they already said.
4. Write the answer in `.aep/settings.md`.
5. Where the checks a merge waits for take over five minutes in CI, offer
   `[[skills/ci/faster]]` in the report, with the time they take now.
