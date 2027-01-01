---
when: chats or cloud threads are to know the person's wishes and projects, the private page for them is made, moved or doesn't open, or the Board is wanted in Claude or on the phone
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
   > line. Always wait for my own yes, page or no page: what can't be undone, money, anything
   > sent to others or to someone else's project, keys and access.

## The Board in Claude

Seen with invented projects only.

It is the page of `<AEP>/board.mjs`, for the phone, other computers and beside a project's chat. It puts what the board shows of every project
in `~/.aep/projects.md` onto Claude's servers, on a page that only the person can open: made only after they said so, and what
stands under `## private` stays here.

1. Once for all projects, in a chat on this computer: `node "<AEP>/lib/feed.mjs" page` names a file. Publish it as a new artifact, private as
   it starts, with a database that only its owner reads and writes (collection `boards`) and the desktop ability with full access; its
   address goes to the last line of `~/.aep/projects.md`, `board: <address>`. Once a release changed the page, publish it there anew.
2. The person opens it in the Claude app on the computer, presses "Install on this computer", and in the app that opens
   "Send my boards from this computer". Claude asks whether it may read there: that yes is theirs alone. The app stays open, and it sends. After a
   new version Claude asks again. Another computer that works on the projects does the same.
3. Once for each project, in that project's own chat: `node "<AEP>/lib/feed.mjs" page <name> <address>` with its name from
   `projects.md`. Publish the file as an artifact of that chat with the comments ability, and watch it. In the project's
   view they pick this small page. What they answer on it comes into that chat as their comment, one prompt for all of it. No second
   page for the same project: look through the chat's artifacts first.

A computer that is off shows when it was last heard. A chat in the cloud has no board of its own: what it does shows once it is in main.
