# Merging under a yes

## goal

A merge that the person allowed goes through without another question, however the agent merges. One they didn't allow still asks.

- serves: none
- release: i1

## limits

- The yes is read only from what is committed and pushed, never from a chat or a command.
- Where it can't be read, the guard asks.

## decisions

- It is read at the commits GitHub names, not by the name of a branch: a review had passed the first form in six ways.
- A merge that passes the repository's own rules asks, also under a yes.

## done

- In main as c2f45e74 (pull request 72) on 2026-12-06, out as 5.1.4. All 9 checks were ticked, each with what came out.
- The whole record: `git show 59e6eb47:.aep/efforts/72-granted-merge/spec.md`.

## next

- Nothing.
