# Faster tasks

## goal

AEP's own commands answer in about two seconds, long tests run when they tell something, and a chat that waits for another one sleeps. An idea nobody is sure of is tried first as a rough prototype.

- serves: none
- release: i1

## limits

- A check that ran and failed is never passed over.
- Programs say facts; the agent decides what they mean.

## decisions

- Measured over 43 hours with six chats: of about 212 hours, 128 went to tests and builds, 46 to waiting, 20 to the model.
- Two jobs that touch the same files run side by side. Only what can't be finished without the other waits.
- Long tests run before the merge where nobody said otherwise: in some projects a merge is what people get.

## done

- In main as 9140f91b (pull request 95) on 2026-12-23, out as 5.9.0. All 16 checks were ticked, each with what came out.
- The whole record: `git show 59e6eb47:.aep/efforts/95-faster-tasks/spec.md`.

## next

- Nothing.
