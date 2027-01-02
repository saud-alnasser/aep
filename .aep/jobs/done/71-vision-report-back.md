# Efforts report back

## goal

A chat that leads several others wakes when one of them finishes, and starts what that one made possible, without the person stepping in.

- serves: none
- release: i1

## limits

- No change to the app the chats run in.

## decisions

- The report of the finished chat is the signal, since a message is sure to start a turn. What the app's own link between chats does was written nowhere, so nothing depends on it.
- The order that starts a chat stays short, and the brief stands in a file: one of 4,669 characters had been refused.

## done

- In main as 5366e4bd (pull request 71) on 2026-12-06, out as 5.1.3. All 7 checks were ticked, each with what came out.
- The whole record: `git show 59e6eb47:.aep/efforts/71-vision-report-back/spec.md`.

## next

- Nothing.
