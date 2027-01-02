# The disk stays clean

## goal

AEP can't quietly fill a disk. Work folders of finished work go, also on Windows with long paths, and a new one is made only where there is room.

- serves: none
- release: i1

## limits

- Never touch a folder whose work is still open, or delete what no branch holds.
- Never follow a link out of a folder while deleting it.

## decisions

- The person: "I want this not to happen at all, in any new project or this project using AEP". A drive had fallen from about 1 TB free to under 30 GB.
- A removal is written down before it starts, so that one that is cut off is finished later.
- No drive letters are made as a way around long paths.

## done

- In main as 95b0b1fa (pull request 74) on 2026-12-07, out as 5.3.0. All 13 checks were ticked, each with what came out.
- The whole record: `git show 59e6eb47:.aep/efforts/74-disk-hygiene/spec.md`.

## next

- Nothing.
