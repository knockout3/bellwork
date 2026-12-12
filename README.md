# Bellwork

Personal kettlebell workout tracker with a 5-minute daily dumbbell. It is a static PWA: no build step and no account. Workouts stay in this browser under the `localStorage` key `bellwork.v1`.

## Use

Open `index.html`, or serve this folder (`python3 -m http.server`) and add it to your home screen. Paths are relative, so GitHub Pages can deploy from the `main` branch at the repository root and the app still works at `/bellwork/`.

## Screens

- **Today** — the next strength day (Day 1 → Day 2 → Day 3), today's 5-minute dumbbell, and the warm-ups
- **Workout** — log sets, reps, and weight. Monday–Saturday dumbbell days run a 5-minute alternating EMOM; Sunday is a 5-minute mobility flow
- **Progress** — history of finished workouts
- **Plans** — read-only Day 1–3, the kettlebell warm-up, the 5-minute range warm-up, 10-minute Mobility A, and the 7-day 5-minute dumbbell

Finishing a 5-minute dumbbell session does not advance the Day 1–3 rotation. Weight for each movement is remembered by its name, same as the kettlebell plans.

The rest timer is in the header on every screen. It defaults to 75 seconds on Days 1 and 2, and 90 seconds on Day 3. Settings cover pounds or kilograms, plus JSON export and import.

## Tests

```bash
node --test
```
