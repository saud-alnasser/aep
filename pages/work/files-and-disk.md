---
when: a file or a tool's output needs a place, a work folder is made or removed, a large build or install starts, or space on the disk is short
---
# Files and disk

**How sure:** the program that looks was tried on made-up projects; the page not yet in a job.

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
- **The job is in main:** the folder goes, as the last step, from the project's own folder.
  1. `node "<AEP>/lib/leftovers.mjs" <the folder>` only looks, and names what is nowhere else.
     Save what counts. Clear what a build made with its own command, and an `.env` that is
     only your copy.
  2. `git worktree remove <the folder>`, never with `--force`; the program says it with what
     Windows needs for long paths. Git refuses: something is not
     saved; look what. Then `git branch -d <job>`. After a squash Git refuses that too, and
     the branch stays.
  3. Something still lies there on Windows: links between packages, mostly. Look, then take
     away what is left. Your tries in `.aep/scratch/<job>/` go as well.

  You changed a package in `node_modules` by hand: neither tells you. Save that as a patch.
  Without a name the first command lists what other jobs left.
- Claude Code removes the folders it made by itself, and doesn't count ignored files. Copy
  out first what can't be made again, such as `.env`.

## Space

- Look at the free space before a large build or install. **Under 100 GB:** say so, and list
  the leftovers. **Under 50 GB:** clear first, then make the work folder, and no large build before.
- **`scratch`, `worktrees` and `~/.aep/held/` are yours to clear, and nobody is asked.** Work of AEP or the
  project that is no longer needed goes. Saved nowhere yet, it is still needed: save it first, or set it aside as
  `~/.aep/held/work-…`, never in a `held` inside the project, which the guard takes for the person's. Look what such a folder holds before you clear it. Another chat's job that still runs keeps its things.
- Something of the person's from elsewhere comes in as a copy, and only the copy is deleted. An original
  that has to move goes to `held/theirs-…` and from there back, never away. What the
  project built and landed there goes back into a work folder, and is deleted there.

## After a merge

A file that a program writes, such as a lock file or generated code, is made again by its
program. It is never merged by hand.
