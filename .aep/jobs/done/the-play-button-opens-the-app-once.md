# The play button opens the app once

## goal

- serves: none
- release: i6

A second press of the play button, on its way while the app comes up, opened it twice. 6.3.3 repaired only part of it: main's check on GitHub failed on that on 2027-01-02.

## limits

- It waits for the next release: what changes `lib/` in main is one, and this is rare and harmless.

## proof

- A press that hears the app answer only after it was opened opened it a second time in four runs of four; now it opens once in four of four (2027-01-02).
