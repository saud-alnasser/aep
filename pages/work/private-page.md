---
when: chats or cloud threads are to know the person's wishes and projects, or the Board is to be set up or seen in Claude
---
# The private page

A page on Claude that only the person can open, with copies for chats and cloud threads.
**It is made only after the person said so:** their wishes, their notes and each named
project's rules and open jobs go onto Claude's servers.

1. What must stay on this computer goes under a heading `## private`, or in a note with
   `private: yes` in its head. Look through the wishes and notes with them once.
2. Write `~/.aep/projects.md`, one line for each project: `- shop: C:/work/shop`. From then on
   the first job in a new project of theirs adds its line; tell them so now. Someone else's
   project is added only when they ask.
3. `node "<AEP>/lib/shelf.mjs" lay`. It names the folder and the files. Put all of them up as
   one new artifact with `publish_files`, each under its name there, private as it starts.
4. `node "<AEP>/lib/shelf.mjs" up <slug> <version> <stamp>`. From then on the end of a turn
   says when something has to go up again, and only this computer writes there. Chats write on
   `waiting.md` alone.
5. These lines go into the instructions of their chat, with the page's address. A chat that can
   change its own instructions puts them in itself; else the person does:

   > Before you answer, start or decide anything here, read this page and follow it:
   > `<address>`. Files it names are opened by their path. It doesn't open: say so in one
   > line. Page or no page, lasting harm that I didn't order waits for my own yes: what can't be
   > undone, money, anything sent to others or to someone else's project, keys and access. What I ordered is ordered.

## The Board in Claude

The page of `<AEP>/board.mjs` beside a project's chat, on the phone and on other computers. One for each project, named "Board"; the person installs nothing.
"Set up the Board for this project" means this. It stands on Claude's servers, and only the person can open it. What is under `## private` and what opens
on this computer alone stays here; their wishes and notes never go there.

Run `node "<AEP>/lib/feed.mjs"` in the project and do what it prints. From then on a program on this computer keeps it up to date while chats work here, within half a minute, and no chat does
anything for it. What it shows is saved in one private Sheet, "Board data", with a tab for each project. Work for an authority or a client has a Sheet of its own: `feed.mjs sheet <address> alone`.

- A thread of that Claude project makes it, so that it stands in the project's own list.
- Someone else's project: only after the person's yes. Their project without `.aep/` has a board too.
- They don't want one: `feed.mjs up none`. They deleted it: `feed.mjs up gone`, and a new one only when they want it.
- How old it is stands above the cards. Nothing is saved while this computer is off. What an answer on it says reaches the chat as their comment. It is never a yes
  to something a stop holds.

A chat in the cloud can't save there: what it does shows once it is in main and this computer has it.
