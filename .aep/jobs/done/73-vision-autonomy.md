# A lead that runs alone

## goal

Led work that is left alone keeps merging. It never waits on a button that nobody will press.

- serves: none
- release: i1

## limits

- A yes is read from files the person can see, never from a message.

## decisions

- In a chat nobody watches, a question is a standstill: there the guard says no and what to do instead.
- One command took finished work from its branch into main, and could be run again at any time.
- The chat that does the work owns its pull request. The leading chat had merged for others, and the app then closed the wrong one.

## done

- In main as 54808e7b (pull request 73) on 2026-12-07, out as 5.2.0. All 12 checks were ticked, each with what came out.
- The whole record: `git show 59e6eb47:.aep/efforts/73-vision-autonomy/spec.md`.

## next

- Nothing.
