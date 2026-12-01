# embervale-survival

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/ocha-works/embervale-survival/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/ocha-works/embervale-survival/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

Embervale is a small, complete survival game: Wren the forager must live five dawns in a valley where the dark hunts. Gather wood, stone, berries and moonfern by day, craft a campfire, a torch, a spear, berry stew and a pelt cloak — and choose, because wood burned as firelight cannot also become a spear. At night the duskhounds come, and they fear the flame.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network: the game is static files under `game/`, and every sound is synthesised with Web Audio.

## Play

- **WASD / arrows** — walk · **Shift** — run (hunger drains faster)
- **Click** — gather, chop, fight · **C** — craft · **1** — eat a berry · **2** — eat stew · **M** — mute · **P** — pause

Survive five dawns to win. Hunger falls all the time; at zero, health follows. A campfire's light keeps duskhounds away but eats a log from your satchel as it burns. A pelt cloak slows hunger. Berries eaten now cannot become stew later.

---

<sub>Entered on [make.fun](https://make.fun/?ref=ocha-works&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
