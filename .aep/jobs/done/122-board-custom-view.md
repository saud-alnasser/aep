# The Board in Claude shows only real work, and keeps itself up to date

## goal

The Board beside a project's chat shows the project's real work, card by card, and follows it by itself without tokens. It can be read on the phone.

- serves: none
- release: 6.3.3
- A card is a line of the plan or a job. A chat makes none: it shows on the card of the job it works on, with its helpers and what each is for.
- Only the project's own chats count. What is only suggested looks like a suggestion.
- A pull request shows its state and its checks.
- A repair release that is worked on has its own place in the line.

## limits

- No tokens for what changes nothing. The page never looks fresher than it is.
- What is private, or opens on this computer alone, never goes there. Nobody else's project without the person's yes.
- Nothing of the person's other projects in this repository.

## proof

- `tests/feed.test.mjs`; the whole check; the page seen in Claude with this project's data.

## decisions

- 2027-01-02, the person: accurate comes first. It was not: chats of another project that began in this folder stood on it as cards.
- 2027-01-02, the person: no extension after all, and no chat that writes: a program does it, by the way Claude Code gives to programs.
- It calls the tool of the Claude Docs connector itself, and no model is asked. One private Sheet for all projects, a tab for each, a column for each computer: making a Sheet
  takes a chat, so it is made once. Work that must stand apart has its own.
- It saves within ten seconds where a person would notice, every two minutes where only small text moved, every twenty while work goes on, and ends ten minutes after the last.
- 2027-01-02: a chat in the cloud has the connector under another name and no list of it for programs. The Board says so instead of showing nothing.

## done

- Seen in Claude with this project's data, on the computer and the phone: three helpers appeared within a minute, by themselves, and left again.
- A chat that waits for the person was tried with invented data only.
