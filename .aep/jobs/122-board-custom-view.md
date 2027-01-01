# The Board in Claude with nothing to install

## goal

The person adds the Board beside a project's chat as a Custom view, and it shows the project's real work. "It shouldn't be a program."

- serves: The Board shows real projects in Claude
- One page named "Board" for each project, private, with an icon.
- It shows real data without an install or an "Allow".
- A chat makes it by itself, and it stays current by itself.

## limits

- No tokens for what changes nothing. The page never looks fresher than it is.
- What is private, or opens on this computer alone, never goes there. Nobody else's project without the person's yes.
- Nothing of the person's other projects in this repository.

## proof

- `tests/feed.test.mjs`; the whole check; the page seen in Claude with this project's data.

## decisions

- 2027-01-01, the person: no program. The "Boards" page for all projects goes with it, since it needed one.
- A chat writes, from a file: the contents don't pass through the model. A hook that calls the tool by itself would cost nothing, but wasn't proven: the
  one try in a work folder never ran, and putting it into the main folder was refused.
- It is said at a start or at the end of a turn, once for each state, and only where a card moved, came, went or wants something. So it can be as old as the
  last such turn, and work that a chat does this minute shows late. After 30 minutes without a word nothing looks as if it still ran.
- The version of the document is read from the chat's own record, so that nobody has to report it.
- The data goes up without a question only where the project is known as the person's and they let something stand in Claude before. Before, the page went up empty.
- Why no project had put one up: the line at a start sounded optional and sent the chat to another page, and a chat may hand over no file from `~/.aep`.

## done

- The page, its programs, the two hooks, the texts and the tests.

## next

- The check, one look with fresh eyes, the pull request. The release waits for the person's yes.
