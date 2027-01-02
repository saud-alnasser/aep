# Build output goes too

## goal

A job's builds can't quietly fill the disk, and AEP says truly where the space went, also where the output lies outside the work folder.

- serves: none
- release: i1

## limits

- Never delete a folder that other open work reaches, one with a `.git`, the root of a drive or the home folder.
- What can't be shown to be the job's own is named, not deleted.

## decisions

- A drive had gone from 285 GB to 44 GB free in eight hours, and a folder of 145 GB behind a link had counted as 434 MB.
- Safety comes before ownership: a folder in use stays, even where a mark says whose it is.

## done

- In main as 91766e2d (pull request 85) on 2026-12-15, out as 5.5.0. All 12 checks were ticked, each with what came out.
- The whole record: `git show 59e6eb47:.aep/efforts/85-build-output-cleanup/spec.md`.

## next

- Nothing.
