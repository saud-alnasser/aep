---
when: changing the guard, landing, routing, reviews or cleanup, or asking why one of them does not take the simpler way
about: src/hooks/**, src/scripts/**
checked: 2026-12-23
---
# Why it is not simpler

Each of these was tried the simpler way, or attacked in review. `specs.md` says what
AEP does; this says why the obvious other choice was turned down.

## The guard and merging

- **It allows a verified merge, rather than staying silent.** In auto mode a silent
  guard leaves the call to the runtime's own classifier, which never sees the grant.
- **In a vision's effort it refuses where it would ask.** Nobody watches that thread,
  so a question there is a stall.
- **The grant is read at the forge's head and base commits, never by branch name.**
  By name it could be passed six ways: a fork, a local commit, an old base.
- **A pull request that changes another effort's spec carries no grant**, and stamping
  another spec at `aep open` was removed for that. A squash merge before the close
  therefore leaves `status: accepted` (#78).
- **`aep land` never uses `--auto` or `--delete-branch`.** The first merges a head
  nobody checked, the second switches branches and fails in a worktree.
- **`gate:` is read from the base branch**, so a change cannot pick its own judge.
- **`gh pr merge` is not in the deny rules**: a deny rule cannot see a grant.

## Reviews

- **Two rounds a build, counted when a round starts.** Without a limit, reviews and
  fixes fed each other. A tick or its evidence never buys a round.

## Permissions and time

- **A hook writes a grant, from the option the human picked.** An agent that wrote its own
  was stopped by the runtime as one giving itself permission.
- **On ending a turn a script states facts, and the agent decides.** The human: "agents are
  better than scripts in working". It speaks once a turn, and only where a yes is on file.
- **No yes for every project.** One for AEP upgrades everywhere was built and dropped: AEP
  runs in projects that are not the human's.
- **One effort's own answer wins over its vision's, both ways.** Before, it could only add.
- **A script passes an unpaid check only on GitHub's own proof.** Other services word it
  each their own way, so there an agent reads it and its words are recorded.
- **A commit waits for an estimate, not a tool call or the close.** It comes early and
  often, and nothing is lost while it waits.

## Models

- **The repository names roles, tiers and levels, never a model.** Each person's roster
  maps them, so a new model changes one private file.
- **`aep status` never probes a model**: a probe starts one, and costs usage.

## Deleting and ending

- **Only build output shown to be the worktree's goes.** A review's test
  lost a `2024-taxes` folder that only stood beside one.
- **Cargo libraries are never trimmed**: two current versions of one crate share a name.
- **A program is known by its number and its start time.** Windows gives an ended
  program's number to another, and a reviewer once closed the human's browser by it. The same words
  under another session are that session's: two threads each ran `sleep 5`, and one could not land.
- **An original an upgrade copied waits for the merge, and for its words in it.** 4.x kept
  `position/` out of git, so it is the only one. A page of that name proves nothing, nor
  does most of its text: reviews lost a file to an unrelated page, and one private section.
- **A removal is recorded before it starts**, so one killed midway is finished later.

## Runtimes

- **One whole plugin each.** Two runtimes claim the same `hooks.json` in different forms,
  and each caches only the plugin's own folder.
- **A timer's message comes from a template**, and what is special to a project stands in
  a file the beat reads, so a change there needs no new timer.
- **A written-out page links to one public file, named by its content.** An old page keeps
  its look, and an agent writes a third of the text. In the Claude app a page may load nothing
  from outside, so there the file carries its style and pictures, and is sent by its path.
