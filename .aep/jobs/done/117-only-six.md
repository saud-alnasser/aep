# Only version 6 is here

## goal

Who opens the repository finds AEP 6 and nothing older, sees in the README what it looks like, and what of it another tool can use.

- Version 5's files are gone, and nothing stands in a folder named after a version, but for two lines for older copies.
- An agent finds the features of the area it touches first.
- Before a release it can be seen whether agents still do what a person wants.

- serves: none
- release: 6.3.1

## limits

- Nobody is cut off: an installed plugin of version 5 works on, 6.3.0 and older still hear of a newer one, a chat that is open keeps its walls, and a
  project still moves from version 5.
- Nothing in the history is rewritten. The finished efforts stay. The check that GitHub requires keeps its name.
- AEP does the same as before, but for the folders of features.

## decisions

- 2027-01-01, the person: only version 6 stays here; as 6.3.1, at once; AEP is first for Claude and can be used with another tool without
  many changes; features stand in folders by area; evals for AEP itself, in this repository, in this release.
- 2027-01-01: no tag for version 5: a version tag is a release to others. Commit `267d7f73` holds its last state.
- 2027-01-01: `claude/` holds the hooks, the agents and the page for chats. Programs in `lib/` that read Claude Code's records
  stay there, since they share their parts with the rest: `record.mjs`, `look.mjs`, `yes.mjs`, `feed.mjs`, `pages.mjs`, `shelf.mjs`. So does
  `setup.mjs`, which is nearly all about Claude Code.
- 2027-01-01: `look/` stays, one file: pages that people already have link to it. So does the line that says where version 5's plugin is.

- Added: the two questions of an eval stand in the shipped page too, and a project's move can stop after every part, because moving a large project
  takes more than one day's usage.

## done

- All tests passed but one that waited 8 seconds while an agent, a reader and the tests ran together; alone, and with every core busy, it
  passes. It waits 20 now; what it expects is the same.
- The plugin of version 5, in a place of its own: installed from the old file and updated with the new one it stays 5.14.0; a fresh install from the new
  one works.
- 6.3.0 installed, then updated by the line it tells people to run: its old hook paths still stop a command.
- An agent in an invented product of 28 features in 6 areas: changed one and added one, each page in the right area; it opened 10 and 13 of 28.
- The second reader: one serious finding, an area asked for by its folder's name wasn't found. Repaired, seen failing first.

- Evals: eight cases, each with a good end that passes and a bad one that fails; the first run stands in `evals/results.md`.

