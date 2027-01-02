# Wait for the merge

## goal

Work that needs another job's work waits until that one is merged. Pull requests and issues got one order of sections, and review rounds a limit.

- serves: none
- release: i1

## limits

- Work that had already begun on top of another goes on.

## decisions

- The person: "never stack an effort on one that has not merged; wait for it to merge, even when that is slower".
- Each review round reads only what changed since the last one.

## done

- In main as d5b46c81 (pull request 82) on 2026-12-14, out as 5.4.3. All 9 checks were ticked, each with what came out.
- The whole record: `git show 59e6eb47:.aep/efforts/80-no-stack-default/spec.md`.

## next

- Nothing.
