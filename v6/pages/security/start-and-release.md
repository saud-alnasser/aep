---
when: a project starts, a package is added or updated, a check on GitHub is changed, a project is made public, or a release is made
---
# Security at the start and at a release

**How sure:** written from sources and practice; no test job has used this page yet.

## The floor, from the first day

- Files with keys are ignored by Git before the first one exists: `.env*`, `*.pem`, `*.key`. An example file without values may stand in their place.
- Keys come from the environment or the system's own store, never from the code.
- Keys are searched for before anything leaves: a commit and a push are looked at on this computer.
- One lock file, committed. Checks install from it alone, such as `npm ci`.
- New versions wait three days, set in the package manager. The one way through is a version that a public warning names as the repair.
- GitHub's warnings and its key search are on, where the project may use them.
- Checks on GitHub name each foreign step by its full commit, and get only the rights they need.

## A new package

Is it the one that is meant? Look at the spelling, the source, how long it is
there, who keeps it, and what runs at its install. A few lines of one's own are
often the better choice.

## A release

- Each branch that touches sign-in, permissions, money, people's data, uploads or checks had its `/security-review` before the merge. It sees only what is not merged yet.
- At the release a fresh agent reads everything since the last tag for holes.
- The package manager's own look at known holes. Each finding: repaired, or one line why it does not reach us.
- What is packed is looked at itself: no keys, no maps of private code, no files of this computer.
- What users get can be traced to one commit.
- Once it is out, keep a copy of its words and files on this computer: an agent with access could delete a release, and nothing brings it back.
- **Guided, not held:** GitHub lets no agent put out a release, but the right that pushes a branch also deletes one, for good: its number never comes back. On this computer a hook stops the plain commands. A cloud thread or a script gets around it.

## Before a project goes public

Search its files, its whole history, and the texts of its pull requests and
issues, for keys and for private lines. A key that was ever in there is made
new first. Going public cannot be taken back, so the person presses.
