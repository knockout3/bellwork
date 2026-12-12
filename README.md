# Bellwork

Personal workout tracker for kettlebell days and the Fit For Golf 30-minute gym program. It is a static PWA: no build step and no account. Workouts stay in this browser under the `localStorage` key `bellwork.v1`.

## Use

Open `index.html`, or serve this folder (`python3 -m http.server`) and add it to your home screen. Paths are relative, so GitHub Pages can deploy from the `main` branch at the repository root and the app still works at `/bellwork/`.

## Screens

- **Today** — the next strength day (Day 1 → Day 2 → Day 3), the warm-ups, and Fit For Golf
- **Workout** — log sets, reps, and weight for the session in progress
- **Progress** — history of finished workouts
- **Plans** — read-only Day 1–3, the kettlebell warm-up, the golf warm-ups, and the 12-week Fit For Golf program

Fit For Golf — 30 Minute Gym is three phases (weeks 1–4, 5–8, and 9–12). Each phase has Workout A, B, and C. Finishing one does not advance the kettlebell rotation. Reps are editable targets. The 10-minute dynamic warm-up is optional. Circuits rest about 30 seconds, accessories about 45, and the main lifts 60–75, so a session with the warm-up lands around 30 minutes.

The rest timer is in the header on every screen. It defaults to 75 seconds on Days 1 and 2, and 90 seconds on Day 3. Settings cover pounds or kilograms, plus JSON export and import.

## Tests

```bash
node --test
```
