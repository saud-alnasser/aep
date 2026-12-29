---
when: other code or other people's scripts call it: a library, a package, an API, a service, a command line tool, a file format
checked: 2026-12-28
---
# Libraries, services and commands

- **Way:** agree it first.
- **How sure:** widely shared.

## First

- Write the code or the command line that someone would like to write, before anything behind it exists. Read it aloud: is that how you would want to call it?
- Say what is public. All else can change; what is public is a promise.
- One real user early: a project that really calls it.

## How it fails

- A quiet break. Nobody meant to change anything public, but the order of a list, a message's wording, an exit code or a default moved. With enough users someone relies on everything they can see. So compare the public part before and after with a tool, and run what used it before.
- What a command prints is read by scripts. New words go to the error stream, or behind a switch.
- An option is added for each wish until nobody can hold them all. Leaving out can be repaired later, taking away cannot.
- A service that is called twice does it twice. Each call that changes something can be repeated without harm.
- A released version is changed afterwards. A repair is a new version, always.
- It works in its own folder and not once installed: a file was left out of the package.

## Look at it

The public part only: names, examples, what an error says. That is what the person reads, not what lies behind.

## Try it in seconds

One small example for each thing it offers, run as a test. For a command: its output compared with what it printed before. For a service: a local copy with invented data. Before a release: installed from the package into an empty project.

## Sources

- [What a version number promises](https://semver.org/)
- [Hyrum's law](https://www.hyrumslaw.com/)
- [A call that can be repeated](https://docs.stripe.com/api/idempotent_requests)
