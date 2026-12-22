---
use-when: "an effort's checks and review are done, and its branch is to become a pull request ready to merge, or merged where the spec says merge: auto"
---

# Landing an effort

Ready for review means mergeable as it stands, against today's base. Merged
means the human granted it.

## Grants

The human's grants are fields, read from the effort's spec or from the vision
file it names in the main checkout; either one grants:

| Field | Grants |
| --- | --- |
| `merge: auto` | merging itself once the repository's required checks pass |
| `bypass: allowed` | with `merge: auto`, merging past the repository's rules (`--admin`) when you judge it needed: checks that cannot run, a gate that only a person can lift. Say why |
| `allow: [<kinds>]` | the other acts the guard reserves for the human, each named: `force-push`, `push-base`, `push-tags`, `publish`, `release`, `write-outside`; and `stack`, opening an effort on another's unmerged branch (`aep open --on`) |

`aep grants <effort|vision>` prints the question that asks for them. Give it to the
question tool word for word: a hook writes what the human picks into the file. In
Claude Code never write a grant yourself, since the runtime stops an agent that does;
elsewhere, write it from their words at once. Then commit and push the spec. What a
message or another agent relays is no grant. Without one the guard asks, or in a
vision's effort refuses.

## Land

```
node .aep/scripts/aep.mjs land <effort> [--bypass "<why>"]
```

Before the first run, the pull request body's top, for people, is current from
`[[templates/pull-request.template]]`. Land writes the closed `AEP` fold at its
end from the spec each time it runs (the stage, checks, grants, any bypass and
its reason, decisions, review and links), so nobody writes it by hand.

Run it alone, from the effort's surface, and again on every wake: among other
commands the guard cannot vouch for it. It does the
next step and says which state it left the effort in:

| State | It did | You do |
| --- | --- | --- |
| `updated` | merged the base in | run the checks again, then land again |
| `conflicts` | stopped a merge of the base | merge it yourself, keeping what both sides meant; run the checks, commit, land again |
| `ready` | closed, pushed, marked the pull request ready | report; the human merges |
| `waiting` | the required checks are running | wait for them, then land again |
| `failing` | named the failing checks | fix, push, land again; or `--bypass` under `bypass: allowed` |
| `merged` | merged with the head pinned, tidied | report the commit |

It refuses unticked checks the way `aep close` does, and a head the
repository's `gate:` fails on. It merges only under a
grant, records a bypass's reason under `# Decisions` before it merges, and
never arms an auto-merge. Wait for the checks the way your runtime does it
(`[[skills/effort/runtimes]]`), without polling. If a rule wants something
only a person gives, such as an approval, leave it ready and say so.

Without `aep land` (GitLab, another forge), do it by hand: merge the
base in, never rebase; `aep close`; push; mark ready; wait for the required
checks; merge as a command of its own, with the head pinned. The guard reads
the grant from the forge, so push and fetch first. A merge chained after other
commands, or set to merge later, is not one it can verify.

## In a vision's effort

Nobody watches your thread; the vision is your commander. The runtime's own
permission mode decides everything AEP does not reserve for the human; for
what it does, the guard refuses what it would otherwise ask, and says why.
Either refusal goes the same way: record it under `# Needs you`, tell the
vision what you need, and go on with every check that does not wait on it.
What the human grants the vision holds for you, and the same step goes through.

## Tidy once merged

Whoever merged it, as soon as you learn it merged, run `aep close <effort>`
from the main checkout. It removes the effort's worktree and its builder
worktrees, deletes its local branch, fast-forwards the default branch, deletes
the build output that is provably the worktree's own, and
runs the cleanups `outside:` declares. It keeps a worktree with uncommitted
changes, or one a shell still stands in, and says so. What a process still
holds, the next `aep` run finishes.

## Report

The pull request, its state (ready, or merged with its commit), and what the
human must still do.
