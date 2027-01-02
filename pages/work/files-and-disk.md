---
when: a file or a tool's output needs a place, a work folder is made or removed, a large build or install starts, or space on the disk is short
---
# Files and disk

**One place for each kind, and nothing outside the project:** not at the top of a drive, on the
desktop or in another project.

| What | Where |
| --- | --- |
| the job's page | `.aep/jobs/<name>.md` |
| what a feature does; a note | `.aep/features/<area>/`; `.aep/notes/`, in a folder by topic once they are many |
| tries, downloads, pictures, logs of a job | `.aep/scratch/<job>/` |
| a work folder | `.aep/worktrees/<job>/` |
| someone else's project: the same pages as in `.aep/` | `~/.aep/outside/<owner-name>/` |
| what you took away and may be wanted back | `~/.aep/held/<date>-<what>/` |
| the same, where it isn't work of AEP or the project | `~/.aep/held/theirs-<date>-<what>/` |

No folder gets a drive letter of its own.

A tool asks for a place "outside the project": it gets one in `.aep/scratch/` all the same.
Git ignores `scratch/` and `worktrees/`; all else in `.aep/` is committed.

## A work folder

- **Each change to the project's files has one,** a quick one too. No Git there, or no commit
  yet: work in the folder itself.
- **Packages only when the change or its check needs them,** and then its own, from the cache
  that is on this computer (`npm ci --prefer-offline`, `pnpm install --prefer-offline`). Without
  them it silently uses those of the project above it. Two branches never share a build folder: it would run the other one's code.
- **Bringing it in** happens in the project's own folder. Somebody's unsaved work there stays
  untouched; it is in the way: say so, and leave the branch.
- It lives long: clear its old build files now and then. Some tools never do it themselves.
- **The job is in main:** nothing of it is left on this computer. Its programs are stopped, `.aep/scratch/<job>/` is gone, and from the project's own folder
  `node "<AEP>/lib/leftovers.mjs" <the folder> && git worktree remove <the folder> && git branch -d <job>`. It stops where something is saved nowhere: save what counts, and go on. Never `--force`. After a squash Git keeps the branch:
  main has all of it, so `git branch -D <job>` is right, and AEP keeps its commits for a while. You changed a package in `node_modules` by hand: save that as a patch first, nothing names it.
  Without a name the first command lists what other jobs left: that goes too, unless a chat still works there.
- Claude Code removes the folders it made by itself, and doesn't count ignored files. Copy
  out first what can't be made again, such as `.env`.

## Space

- Look at the free space before a large build or install. **Under 100 GB:** say so, and list
  the leftovers. **Under 50 GB:** clear first.
- **`scratch`, `worktrees` and `held`, in the project's `.aep/` and in `~/.aep/`, are yours to clear, and nobody is asked.** What is saved nowhere and still counts is saved first. Look what such a folder holds before you clear it. Another chat's job that still runs keeps its things.
- **What a command would lose, AEP keeps by itself,** in `~/.aep/held/kept-…`: only what Git doesn't have and nobody can make again, never packages or build output. It is 2 GB at most and goes after thirty days, where room runs out sooner. So you need no copy of your own before you delete, and the person no question.
- Something of the person's from elsewhere comes in as a copy, and only the copy is deleted. An original
  that has to move goes to `held/theirs-…` and from there back, never away. What the
  project built and landed there goes back into a work folder, and is deleted there.

## After a merge

A file that a program writes, such as a lock file or generated code, is made again by its
program. It is never merged by hand.
