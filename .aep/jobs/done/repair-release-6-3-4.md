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
7. The guard stops no clearing of a project's own `.aep/held`, lets no original be moved in there, and stops no `rmdir` that can take nothing, and the way out it names covers all files.

## limits

- Nothing else comes in. The release waits for the person's own yes: no merge before it.
- No new question where nothing is loosened.

## proof

- Each of the seven: a test that fails with 6.3.3 and passes now.
- The whole check here and on GitHub, on the branch; then a look with fresh eyes.


- Seen: each of the seven failed in a test with 6.3.3 and passes now. On GitHub 219 of 219 on commit a983b88f; here too, once as it is and once without the chat's variables on few cores.
- A look with fresh eyes found two gaps, both closed: `cmd`'s `rmdir /s/q` got past, and a rule reworded without certain words went in. A second one found two more: the line on `held` below, and PowerShell's `rmdir -Recurse` started from Bash. Four more rounds over the door of `held` ran every line in the old guard and the new one, both steps, and looked whether the file was still there: each found less usual spellings, all closed.
- Still gets in: a move inside a script or program code, and `env -C <folder> mv`. Into `scratch` a move that can't be read is not stopped, as before.
- Not shown: an upgrade in a real project that renews its Board, and a loosening change in a real one. The guard doesn't stop such a merge; the agent is told.

## decisions

- 2027-01-02: `auto-merge` is the line for 2. It may be lower than the table, not only higher. A rule in plain words can't be read by a program for sure, so such a rule needs the line beside it.
- 2027-01-02: 1 is told by `merge.mjs`, by the start of a chat and by `check.mjs`, which runs before each merge. The guard doesn't stop it, as it stops no merge for its risk: a yes the person gave in other words would count for nothing there.

- 2027-01-02: of changed rules the agent gets every line, not only those with certain words: a first list of words missed "the person decides" and "confirms each payment".
- 2027-01-02: stage and users written for the first time ask nothing: a trial, an agent with a one-sentence fix, showed a question that nobody needs. A line taken out asks, so that it can't be written anew.
- 2027-01-02, the person's word: what lies in AEP's work folders is the agent's and goes without a question, because what comes from outside is only ever a copy. So a project's `.aep/held` counts like `~/.aep/held`, and the guard stops the original at the door. A first repair went by the name `work-…` alone; a fresh look moved a person's `work-photos` in and deleted it.

## next

- Nothing. It is in main as 8d58e664 (pull request 118), released as 6.3.4 on 2027-01-02 with the person's yes.
