---
when: a security hole or a leaked key turns up in something that is already out
---
# A hole found later

**How sure:** written from sources and practice; no test job has used this page yet.

Tell the person at once, alone, in three lines: what somebody can do with it,
who is touched, what you would do now. Nothing goes into a public issue, commit
message or branch name before the repair is out.

1. **Stop the harm.** A leaked key: the person makes a new one and ends the old; taking it out of the history does not make it safe. A hole: switch off that one path, where the person agrees.
2. **Look how far it went.** Logs, since when, whose data. Keep them; they are deleted soon elsewhere.
3. **Repair the cause,** with a test that fails while the hole is there and passes after. Look for the same shape in the rest of the code.
4. **Deliver.** It is a high risk, so the person presses. On GitHub a private security advisory gives the repair a place that others do not see. No checks run there, so run them all here first.
5. **Say it.** To users in plain words: what happened, what they should do. Whether an office has to be told, and by when, the person decides, with somebody who knows the law; some deadlines are 24 hours, so ask on the first day.
6. **Afterwards** a line in the project's rules, or a check that would have caught it.

A hole in somebody else's project goes to them on the private way they name, by
the person, never by an agent.
