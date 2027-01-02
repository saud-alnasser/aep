# Merges ask by stage and users

## goal

- serves: none
- release: 6.3.3
- In the person's own project that is neither live nor used, no agent asks about a merge.
- In their own live one, a low-risk change that only collects in main goes in by itself. The merge that brings it to people asks.
- Where the stage or the users are not written down, AEP works them out from what can be seen, says so, and asks about them once, not at each merge.
- A program answers "goes in" or "asks, because …".

## limits

- Someone else's project, what can't be undone, money, keys and a release of AEP always wait.
- A failed check stops a merge. Unclear, with signs of users: careful.
- No other project's pages are changed from here.

## proof

- Invented projects of each kind, each with its right answer.
- A list for the person, before and after.

## decisions

- 2027-01-02: which merge reaches people is read from the project's own set-up on GitHub: every merge to main, or a release step of its own.
- 2027-01-02, the person: the table, and that whose project it is comes first. It is built into AEP, and a project writes only where it differs.
- Live and used, and main only collects: low goes in, as the person said of it, medium and high ask. `auto-merge: low` lets low in also where each merge is the release.
- High risk and what can't be undone are two things. The second waits everywhere.
- `auto-merge` counts only where a project is live and used: many carry an old `low` that would have held back what now goes in.

## done

- `lib/merge.mjs`, the start of a chat, the pages, this project's own lines.
