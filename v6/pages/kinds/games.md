---
when: something is made to be played: a game loop, levels, controls, a score, a game engine such as Godot, Unity or Unreal
checked: 2026-12-28
---
# Games

- **Way:** try it. Rules, balance and saved games are proven instead: right answers exist there.
- **How sure:** widely shared among people who shipped games; how long to stay rough is disputed. The tools below are a judgement.

## First

- Write down the one question that playing should answer. Build the roughest thing that answers it: boxes, no art, no menu.
- Then one small part at final quality, before the rest is planned: it shows whether the game can be made this good, and what the rest will cost. **Not** in a game of connected systems, such as a simulation: there one polished piece shows little, so put every system in roughly, at once.
- Keep the rules apart from the drawing, with a fixed time step and a seed. Then a run without a window repeats exactly, and rules can be tested.

## How it fails

- A new screen drifts from the ones beside it, or gives a sign that people know a second meaning. Before it is built: `kinds/designed-screens.md`.
- It runs, every test passes, and it is no fun. No test says so.
- Feel is tuned by an agent that cannot feel it. Put the numbers of a jump or a shot on sliders, so the person tunes them while playing.
- A change of balance breaks something three levels on. Let a scripted player run whole games, and compare win rates and dead ends before and after.
- Old saved games no longer open.

## Look at it

The person plays it, early and again. Then someone who never saw it, while you watch and say nothing: whoever made it is no fresh player. A picture shows a crash or a missing texture, never the feel.

## Try it in seconds

A command that starts at a named state, one that runs forward in time, one that plays a recorded input again and takes a picture. They stay out of what players get.

## Sources

- [The stages of making a game](https://www.gamedevfoundry.com/StagesOfGameDevelopment.html)
- [One finished part before production is planned](https://www.slideshare.net/holtt/cerny-method)
- [Connected systems, playable at once](https://www.gamedeveloper.com/production/building-simulations-part-4-the-connected-systems-playable)
- [Watching new players](https://gamedeveloper.com/design/best-practices-five-tips-for-better-playtesting)
- [Against long prototypes](https://jmargaris.substack.com/p/prototyping-is-often-a-waste-of-time)
