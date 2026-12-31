---
when: chats or cloud threads are to know the person's wishes and projects, or the private page for them is made, moved or doesn't open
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
