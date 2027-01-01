# AEP 6.2.1: nobody is asked twice, and not about AEP's own temporary places

## goal

The person isn't asked again for what they answered, and clearing `scratch`, `worktrees` and `held` asks nothing.

- "Yes, you may. Don't ask me again." is a yes, typed here or handed on from the project's chat.
- What an agent no longer needs in those three places goes without a question, `held/` included.
- Work in a work folder that is saved nowhere: the agent is told to save it first, and nobody is asked.
- An original of the person's comes in as a copy. It had to be moved: it goes back, and can't be deleted there, in no later chat either.

## limits

- The walls stay as strong everywhere else: wishes, notes, rules, job pages, other projects.
- Moving the only copy of something into one of the places and deleting it there is no way past the wall.
- What an agent wrote never counts as the person's yes. No new command, setting or step. Nothing of one computer goes in.

## proof

- The reported steps on 6.2.0 and on the repair, side by side: held there, free here.
- Tests, each seen failing on 6.2.0's programs; the whole check; the second reader.

## decisions

- 2027-01-01, the person: the three places are the agent's to manage. Something of theirs from outside comes in as a copy, and the
  copy may go; work files of AEP or the project that are no longer needed may go.
- 2027-01-01: the cause, from the record of the thread that reported it: the question stood word for word, the answer was attached to
  it and the server's rows were there. Only the words were more than a plain yes.
- 2027-01-01: "yes, you may delete anything under …" stays no yes for one line: it names more than the question, and a program can't
  tell how far it goes. With the three places free it isn't needed.
- 2027-01-01, after the second reader: ~~the wall looks back at what this chat moved in~~. It looks at the move itself, since a later
  chat can't know it and a move has many forms. An original goes to `held/theirs-…`. A folder under a bare number, as 6.2.0 named
  them, is looked into before it goes.

- 2027-01-01: work that leaves a work folder unsaved goes under `held/work-…`, so that a later chat looks before it clears.
- 2027-01-01, known and left: folders in `held` that an older AEP named `<date>-<what>` carry no mark, and a move inside a script isn't seen.

## done

- The reported steps, run on both versions: 6.2.0 asks at the folder in `held`, again after the answer, and at "Yes, you may. Don't ask me
  again." elsewhere. 6.2.1 asks at none of them. Wishes, notes and `~/.aep` itself are asked about in both.
- 6.2.0 let an original be moved into `held` and deleted there in one line; 6.2.1 holds the move.
- One old test expects something else: deleting a work folder's unsaved list. Was: the person is asked. Is: the agent saves it and asks
  nobody. The person's words: "scratch, worktress, held these are managed by the agent".
- The second reader looked three times. Each finding is repaired and has its line in `v6/tests/places.test.mjs`; the repairs of the last
  two were seen by the tests alone.

## next

- Nothing. It is in main as 332739de (pull request 110), released as 6.2.1 on 2027-01-01 with the person's yes.
