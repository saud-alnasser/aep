# Repair release 6.3.4

## goal

- serves: none
- release: 6.3.4

1. A change that loosens what waits for a yes waits for the person, whatever its risk, also where it touches only `.aep/`.
2. A project's own stricter line for a risk counts in `merge.mjs`.
3. Work on another project's folder keeps that project's Board going.
4. The Board is set up or renewed when an upgrade of AEP comes into a project.
5. A press of the play button opens the app once.
6. `leftovers.mjs` doesn't break off where another chat's file vanishes.

## limits

- Nothing else comes in. The release waits for the person's own yes: no merge before it.
- No new question where nothing is loosened.

## proof

- Each of the six: a test that fails with 6.3.3 and passes now.
- The whole check here and on GitHub, on the branch; then a look with fresh eyes.

## decisions

- 2027-01-02: `auto-merge` is the line for 2. It may be lower than the table, not only higher. A rule in plain words can't be read by a program for sure, so `merge.mjs` only shows such a line.
- 2027-01-02: 1 is told by `merge.mjs`, by the start of a chat and by `check.mjs`, which runs before each merge. The guard doesn't stop it, as it stops no merge for its risk: a yes the person gave in other words would count for nothing there.

## next

- The tests first.
