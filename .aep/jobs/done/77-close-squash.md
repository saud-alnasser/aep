# Closing after a squash

## goal

Work that was already merged as one commit can be closed. Before, the program said that it was behind main.

- serves: none
- release: i1

## limits

- What isn't merged is treated as before.

## decisions

- It is found out by Git alone: a commit in main in which every changed file reads as on the branch.

## done

- In main as d583d9b0 (pull request 77) on 2026-12-14, out as 5.4.1. All 4 checks were ticked, each with what came out.
- The whole record: `git show 59e6eb47:.aep/efforts/77-close-squash/spec.md`.

## next

- Nothing.
