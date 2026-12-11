# Bellwork

Personal kettlebell workout tracker. It is a static PWA: no build step and no account. Workouts stay in this browser under the `localStorage` key `bellwork.v1`.

## Use

Open `index.html`, or serve this folder (`python3 -m http.server`) and add it to your home screen. Paths are relative, so GitHub Pages can deploy from the `main` branch at the repository root and the app still works at `/bellwork/`.

## Screens

- **Today** — the next strength day (Day 1 → Day 2 → Day 3), the standalone 30-minute full body, and the warm-ups
- **Workout** — log sets, reps, and weight for the session in progress. The 30-minute full body has a 60-second EMOM clock on this screen
- **Progress** — history of finished workouts
- **Plans** — read-only Day 1–3, the standalone 30-minute full body, the kettlebell warm-up, the 5-minute range warm-up, and 10-minute Mobility A

The rest timer is in the header on every screen. It defaults to 75 seconds on Days 1 and 2, and 90 seconds on Day 3. The 30-minute full body is not part of that rotation. Its clock counts each minute of a 6-minute circuit (five work minutes and one rest) for 5 rounds. Settings cover pounds or kilograms, plus JSON export and import.

## Tests

```bash
node --test
```
