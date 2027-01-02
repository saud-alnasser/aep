# Writing what ships

## Every change brings its test in the same pass

`node --test "tests/*.test.mjs"`, or the one file for the part you work on. A change that promises something new without a test is untested.
What people get changes: its page in `.aep/features/` changes with it.

## See a new guard fire

A guard can match something that travels with the thing it checks, and pass while the fault stands. Write it, break the
thing on purpose, and watch it fail by name.

## Name only what exists where the text is read

It is read in whatever project AEP works in, where this repository's own files don't exist. Say the reason itself instead of
pointing to where it stands.

## Write what a current model would not do unasked

Before a line goes onto a page, ask what goes wrong without it, and whether a program or a tool limit could hold it
instead. General craft, emphasis and steps that the model takes anyway cost every project tokens and change nothing.

**Point, don't script.** Say what shall be true at the end and why. How to get there is written only where it prevents real harm, or where a program or another person depends on that very form.

## The simplest repair first, at the cause

This is for what guides agents, not for a project's own code. Ask first which rule of ours made the fault happen, and whether it can go: an exception beside it leaves the cause standing. A fault gets the smallest change that ends it: a word
taken out, then a line, then a program. The time that AEP adds to a job only shrinks: measure it before and after a
change, and with each new model look at what can go.

## Every word is paid for

`pages/aep.md` is read at every start and after every shortened chat, and a test holds its limit. Cut before you add.

## Where a new file stands

What any tool could use: `pages/`, `forms/`, `lib/`. What only Claude Code understands: `claude/`; the programs that its
hooks call stay in `lib/`, since they share their parts with the rest. `node tools/index.mjs --write` writes the list of pages in
`pages/aep.md`. `look/<hash>.css` is linked by pages that people already have, so it is never changed or removed.

## Text from elsewhere

Nothing that ships is copied from another project. If text ever is, the file says so, its licence stands beside it, and a
test holds that. An idea that was taken over is no copy and needs no notice.
