# ⚽ TeamDrawer

A simple, frontend-only, mobile-first app for drawing **2vs2** foosball matches.
You enter a list of players and the app picks the line-up for each match so that:

- **everyone plays an equal number of matches** — the difference in games played between any two players never exceeds 1,
- **everyone mixes with different people** — repeated partnerships (same team) and repeated opponents are minimized.

Data is stored locally in the browser (`localStorage`) — nothing is sent to a server, and refreshing the phone doesn't lose your state.

## Features

- Draws a 2vs2 match + "Reshuffle" if the line-up doesn't suit you.
- Add / pause / remove players mid-session (people come and go).
  A latecomer starts "on par" with the least-played player, so they don't have to catch up dozens of games.
- Record match results (who won) + ranking and stats.
- "Who played with whom" — how many times each pair played together (🤝) and against each other (⚔️).
- Undo the last match, New session (reset scores), Clear everything.
- Dark mode (automatic, based on system settings).

## Getting started

Requires Node.js 18+.

```bash
npm install
npm run dev        # dev server, also exposed on the local network (--host)
```

The terminal will show a `Network: http://<your-ip>:5173/` address — open it on your phone on the same Wi-Fi network.

## Build and hosting

```bash
npm run build      # typecheck (tsc) + build into the dist/ directory
npm run preview    # preview the build locally
```

The contents of `dist/` are static files — drop them onto any static host (GitHub Pages, Netlify,
an internal static server). `base` is set to `./`, so it also works from a subdirectory.

### GitHub Pages (automated)

This repo ships a GitHub Actions workflow ([.github/workflows/deploy.yml](.github/workflows/deploy.yml))
that builds the app and publishes it to GitHub Pages on every push to `main`.

One-time setup:

1. In the repository, go to **Settings → Pages → Build and deployment** and set **Source** to **GitHub Actions**.
2. Push to `main` (or trigger the workflow manually from the **Actions** tab).
3. Open the URL from the workflow's `deploy` step on your phone and add it to your home screen.

No extra config is needed for the project subpath (`https://<user>.github.io/<repo>/`) —
Vite's `base` is set to `./`, so all asset paths are relative.

## How the draw works (in short)

1. **Who plays:** the players with the fewest games played take part (the hard fairness rule).
2. **Line-up + teams:** within that freedom, the app picks the foursome that has played together
   the least, then splits it into pairs so as to minimize repeated partnerships (tiebreaker:
   fresher opponents, and on a tie — random).

Algorithm code: [src/engine.ts](src/engine.ts).

## Structure

```
src/
  types.ts      # data models
  storage.ts    # localStorage read/write
  engine.ts     # draw algorithm (pure functions)
  store.ts      # application state + mutations
  ui.ts         # rendering + event handling
  main.ts       # entry point
  styles/       # SCSS (tokens + styles)
```
