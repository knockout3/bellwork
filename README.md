# Bellwork

Personal workout tracker for kettlebell days, a 30-minute EMOM, a Full Body Kettlebell (Muscle Freak) circuit, a 5-minute daily dumbbell, and the Fit For Golf 30-minute gym program. It is a static PWA: no build step and no account. Workouts stay in this browser under the `localStorage` key `bellwork.v1`.

## Use

Open `index.html`, or serve this folder (`python3 -m http.server`) and add it to your home screen. Paths are relative, so GitHub Pages can deploy from the `main` branch at the repository root and the app still works at `/bellwork/`.

## Screens

A floating tab bar keeps the four main sections one tap away: **Today**, **Workout**, **Progress**, and **Plans**. Settings and the rest timer stay in the header. Deep links use `#today`, `#workout`, `#progress`, and `#plans`.

- **Today** — the next strength day (Day 1 → Day 2 → Day 3), today's 5-minute dumbbell, the standalone 30-minute full body, the Full Body Kettlebell (Muscle Freak) circuit, Fit For Golf, and the warm-ups
- **Workout** — log sets, reps, and weight. Monday–Saturday dumbbell days run a 5-minute alternating EMOM; Sunday is a 5-minute mobility flow. The 30-minute full body has its own 60-second EMOM clock
- **Progress** — weekly streaks, an exercise weight/volume chart, and history of finished workouts
- **Plans** — Day 1–3, the 7-day 5-minute dumbbell, the standalone 30-minute full body, the Full Body Kettlebell (Muscle Freak) circuit, the kettlebell warm-up, the golf warm-ups, and the 12-week Fit For Golf program. Each movement has a Form toggle with cues and a demo search link

Finishing a 5-minute dumbbell session, the 30-minute full body, the Muscle Freak circuit, or a Fit For Golf workout does not advance the Day 1–3 rotation. Weight for each movement is remembered by its name.

On Workout and Plans, tap **Form** for two or three cues and a YouTube search for that movement. Progress charts are drawn as inline SVG, so they work offline. Demo links need a network connection.

The 30-minute full body clock counts each minute of a 6-minute circuit (five work minutes and one rest) for 5 rounds.

Full Body Kettlebell (Muscle Freak) is one kettlebell, one circuit of 9 moves, 5 rounds, with 2–3 minutes of rest between rounds. The rest timer defaults to 150 seconds and is editable like the other routines. Rows and cleans are logged as 5 reps. The cue is: Drive from the hips on the swings and cleans.

Fit For Golf — 30 Minute Gym is three phases (weeks 1–4, 5–8, and 9–12). Each phase has Workout A, B, and C. Reps are editable targets. The 10-minute dynamic warm-up is optional. Circuits rest about 30 seconds, accessories about 45, and the main lifts 60–75, so a session with the warm-up lands around 30 minutes.

The rest timer is in the header on every screen. It defaults to 75 seconds on Days 1 and 2, and 90 seconds on Day 3. Settings cover pounds or kilograms, plus JSON export and import.

## Tests

```bash
node --test
```
