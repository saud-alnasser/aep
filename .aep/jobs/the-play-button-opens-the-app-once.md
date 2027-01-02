# The play button opens once

## goal

- serves: none
- release: 6.4.1

A second press of the play button, on its way while the app comes up, opened it twice. 6.3.3 repaired only part of it: main's check on GitHub failed on that on 2027-01-02.

## limits

- It waits for the next release: what changes `lib/` in main is one, and this is rare and harmless.

## proof

- A press that hears the app answer only after it was opened opened it a second time in four runs of four; now it opens once in four of four (2027-01-02).

## next

- The repair is ready on the branch `the-play-button-opens-the-app-once`, commit `b68ffe05`, and was forgotten when 6.4.0 went out. It goes into the next release. Until then `tests/app.test.mjs` fails now and then on GitHub, as it did on pull request 122.
