---
use-when: "an effort starts a server, a container or another program, or makes files outside its worktree, and when aep close or the Stop hook lists what an effort left on this machine"
---

# Leave nothing behind

What you make on this machine is written down for you, so nothing is forgotten.
What goes is yours to decide, since another agent may still need it. No hook and
no script removes anything by itself, and no effort closes until each line of the
list has an answer.

## The list

```
node .aep/scripts/aep.mjs footprint <effort>
```

- **Files** in the OS temp folder: the guard writes down each path a command
  names there before it exists, and which helper made it.
- **Programs and containers** that run from the effort's worktree, a builder's
  included, and what a command left running in the background.

Read it line by line and answer each:

| The thing | Answer |
| --- | --- |
| nobody needs it any more | `--remove <id>,<id>`: deletes the file, or ends the program and all it started. `--remove all` is every file without an answer that is plainly this effort's alone |
| another agent or the human still needs it: a file a running helper or another effort reads, a preview being checked | `--keep <id> --why "<who, and for what>"` |
| this effort did not make or start it | `--not-mine <id>` |

Before you remove a thing, know what it is: a helper still at work may be reading
it, so wait for the helper or keep it. Move what is worth keeping into
the effort's `evidence/` first. A folder that holds another effort's file, or one
you kept, says so and is not removed: keep it until nobody needs what is in it.
A program known by its words alone may be somebody else's. Look before you end a program, and never end
programs by name: another thread may run the same one.

The Stop hook sends you to the list once every check is ticked, and `aep close`
and `aep land` refuse until it is answered. After the merge, `aep close` names
what was kept: remove it once nobody needs it.

## Make it easy to clear

Put scripts, clones, downloads and test copies in the worktree's
`.aep/scratch/`: it goes with the worktree, so it never reaches the list. Where
something must be in the OS temp folder, name it yourself; the guard refuses a
file that names itself (`mktemp`), which nobody could trace.

The list can miss what no command names: what a script, a test or an unpacked
archive writes there by itself, a name held in a variable, a server a script
starts, an emulator. Note those as you start them, clear them yourself, and have a
test clean up even when it fails. So a list with nothing on it is not proof.

## Helpers

A builder, a reviewer or a scout clears its own before it returns, and says what
it left for others. What it leaves is on your list.
