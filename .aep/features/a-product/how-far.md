---
iteration: i5
proof: `tests/finish.test.mjs "how far an iteration is comes from its lines, and a tick without a standing proof is not known"`
---
# "How far are we?" is counted, never guessed

A tick whose proof is missing or gone counts as not known. It doesn't run the tests: one that is there and fails still counts, until the check says so.
