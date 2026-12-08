# Striker Showdown

An original 5-a-side arcade soccer game, built for the make.fun bounty
"Make the best soccer game". It plays offline in a desktop browser from its
own static files — no network requests, no libraries.

You control striker #9 of the Red Rovers against the Blue Bolts. First to 3
goals — or the most goals in 2:00 — wins the cup.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

## Controls

- **WASD / Arrow keys** — move
- **Space** — shoot at goal
- **Mouse click** — shoot / pass toward the click point
- **P** — pause, **R** — restart

## Layout

- `main.ts` — the make.fun entry program: copies `game/` and `screenshots/`
  to the output directory and writes `dossier.json`.
- `game/` — the playable game as static files (`index.html` + ES modules).
- `screenshots/` — 4 real renders of the game (title, play, goal, full time).
- `vendor/makefun-game.ts` — the vendored make.fun library (unchanged).
- `serve.ts` — tiny local static server for development.

## License

MIT — see `LICENSE`.
