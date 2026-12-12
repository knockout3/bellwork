/* Bellwork data: plans, storage shape, and pure helpers. No DOM. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.BellworkModel = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const STORAGE_KEY = "bellwork.v1";
  const EMOM_STORAGE_KEY = "bellwork.emom";
  const CORRUPT_STORAGE_KEY = "bellwork.v1.corrupt";
  const EXPORT_STORAGE_KEY = "bellwork.exportedAt";
  const BACKUP_STALE_MS = 14 * 24 * 60 * 60 * 1000;
  const LB_PER_KG = 2.2046226218;

  const FIT_FOR_GOLF = {
    name: "Fit For Golf — 30 Minute Gym",
    description: "Designed for those who only have about 30 minutes to work out in the gym.",
    cadence:
      "Weeks 1–4 are Phase 1, weeks 5–8 are Phase 2, and weeks 9–12 are Phase 3. Do Workout A, B, and C once each week, with a day between sessions.",
  };

  function ffgWarmup(letter) {
    return {
      name: "Dynamic Warm-Up " + letter,
      prescription: "10 min · optional",
      tracking: "check",
      weighted: false,
      optional: true,
      step: "W",
      note: "16 exercises & guided video",
    };
  }

  function ffgMove(step, item, name, reps, options) {
    const opts = options || {};
    const side = Boolean(opts.side);
    return {
      name: name,
      prescription: "2 sets · " + reps + (side ? "/side" : ""),
      tracking: side ? "reps-side" : "reps",
      target: reps,
      weighted: Boolean(opts.weighted),
      step: String(step) + item,
      block: "c" + step,
      blockLabel: "Superset · 2 sets as a circuit",
      blockItem: item,
      restSeconds: 30,
      sets: [
        { kind: "work", target: reps },
        { kind: "work", target: reps },
      ],
    };
  }

  function ffgLift(step, name, options) {
    const opts = options || {};
    const side = Boolean(opts.side);
    const work = opts.work;
    const workSets = opts.workSets;
    const warmup = opts.warmup || 0;
    const sets = [];
    if (warmup) sets.push({ kind: "warmup", target: warmup });
    for (let i = 0; i < workSets; i++) sets.push({ kind: "work", target: work });
    const amount = String(work) + (side ? "/side" : "");
    const prescription = warmup
      ? "1 warm-up, then " + workSets + " work sets · " + amount
      : workSets + " work sets · " + amount;
    return {
      name: name,
      prescription: prescription,
      tracking: side ? "reps-side" : "reps",
      target: work,
      weighted: opts.weighted !== false,
      step: String(step),
      restSeconds: opts.rest,
      sets: sets,
    };
  }

  function ffgPlan(phase, letter, weeks, exercises) {
    const rests = [];
    exercises.forEach((ex) => {
      if (ex.restSeconds) rests.push(ex.restSeconds);
    });
    const low = Math.min.apply(null, rests);
    const high = Math.max.apply(null, rests);
    return {
      id: "ffg-p" + phase + "-" + letter.toLowerCase(),
      group: "ffg",
      phase: phase,
      workout: letter,
      weeks: weeks,
      name: "Phase " + phase + " — Workout " + letter,
      rounds: 1,
      restLabel: low + "–" + high + "s",
      restDefault: high >= 75 ? 75 : 60,
      summary: "Weeks " + weeks + " · ~30 min",
      exercises: exercises,
    };
  }

  function ffgPlans() {
    const p1 = { warmup: 6, work: 8, workSets: 2, rest: 75 };
    const p2 = { work: 6, workSets: 3, rest: 60 };
    const p3 = { work: 5, workSets: 3, rest: 60 };
    return [
      ffgPlan(1, "A", "1–4", [
        ffgWarmup("A"),
        ffgMove(1, "A", "Countermovement Jump (CMJ)", 5),
        ffgMove(1, "B", "Band Transition (speed)", 5, { side: true }),
        ffgMove(1, "C", "Hands Elevated Ballistic Push-Up #2", 5),
        ffgLift(2, "Barbell Heels Elevated Full Squat", p1),
        ffgLift(3, "Barbell Bench Press", p1),
        ffgLift(4, "Lat Pull Down - Overhand", { work: 10, workSets: 2, rest: 45 }),
        ffgLift(5, "Downward Cable Rotation", { work: 10, workSets: 2, side: true, rest: 45 }),
      ]),
      ffgPlan(1, "B", "1–4", [
        ffgWarmup("B"),
        ffgMove(1, "A", "Alternate Lateral Jump", 4, { side: true }),
        ffgMove(1, "B", "Band Rotation (speed)", 5, { side: true }),
        ffgMove(1, "C", "Band Chest Press (speed)", 6),
        ffgLift(2, "Barbell Split Squat", { warmup: 6, work: 8, workSets: 2, side: true, rest: 75 }),
        ffgLift(3, "Pull-Up - Underhand", { work: 8, workSets: 2, weighted: false, rest: 75 }),
        ffgMove(4, "A", "Dumbbell Overhead Press", 10, { weighted: true }),
        ffgMove(4, "B", "Ab Wheel Rollout", 10),
      ]),
      ffgPlan(1, "C", "1–4", [
        ffgWarmup("C"),
        ffgMove(1, "A", "Broad Jump", 5),
        ffgMove(1, "B", "Med Ball Pull Down", 6, { weighted: true }),
        ffgMove(1, "C", "Band Row (speed)", 6),
        ffgLift(2, "Hex Bar Deadlift", p1),
        ffgLift(3, "Incline Barbell Bench Press", p1),
        ffgLift(4, "Calf Raise - Leg Press Machine", { work: 12, workSets: 2, rest: 45 }),
        ffgLift(5, "Single Arm Cable Row", { work: 10, workSets: 2, side: true, rest: 45 }),
        ffgLift(6, "Dumbbell Side Bend", { work: 10, workSets: 2, side: true, rest: 45 }),
      ]),
      ffgPlan(2, "A", "5–8", [
        ffgWarmup("A"),
        ffgMove(1, "A", "Repeated Counter Movement Jump", 5),
        ffgMove(1, "B", "Med Ball Pull Down", 6, { weighted: true }),
        ffgMove(1, "C", "Hands Elevated Ballistic Push-Up #1", 5),
        ffgLift(2, "Paused Barbell Squat", p2),
        ffgLift(3, "Paused Barbell Bench Press", p2),
        ffgLift(4, "Lat Pull Down - Underhand", { work: 10, workSets: 2, rest: 45 }),
        ffgLift(5, "Cable Transition", { work: 10, workSets: 2, side: true, rest: 45 }),
      ]),
      ffgPlan(2, "B", "5–8", [
        ffgWarmup("B"),
        ffgMove(1, "A", "Band Resisted Lateral Jump", 4, { side: true }),
        ffgMove(1, "B", "Band Rotation (speed)", 5, { side: true }),
        ffgMove(1, "C", "Band Chest Press (speed)", 6),
        ffgLift(2, "Dumbbell RFE Split Squat", { warmup: 5, work: 6, workSets: 2, side: true, rest: 75 }),
        ffgLift(3, "Pull-Up - Underhand", { work: 6, workSets: 3, weighted: false, rest: 60 }),
        ffgMove(4, "A", "Single Arm Dumbbell Overhead Press", 8, { side: true, weighted: true }),
        ffgMove(4, "B", "Ab Wheel Rollout", 10),
      ]),
      ffgPlan(2, "C", "5–8", [
        ffgWarmup("C"),
        ffgMove(1, "A", "Broad Jump", 5),
        ffgMove(1, "B", "Med Ball Pull Down", 6, { weighted: true }),
        ffgMove(1, "C", "Band Row (speed)", 6),
        ffgLift(2, "Hex Bar Deadlift", p2),
        ffgLift(3, "Incline Barbell Bench Press", p2),
        ffgLift(4, "Calf Raise - Leg Press Machine", { work: 12, workSets: 2, rest: 45 }),
        ffgLift(5, "Single Arm Dumbbell Row", { work: 10, workSets: 2, side: true, rest: 45 }),
        ffgLift(6, "Dumbbell Side Bend", { work: 10, workSets: 2, side: true, rest: 45 }),
      ]),
      ffgPlan(3, "A", "9–12", [
        ffgWarmup("A"),
        ffgMove(1, "A", "Weighted Countermovement Jump", 4, { weighted: true }),
        ffgMove(1, "B", "Med Ball Pull Down", 6, { weighted: true }),
        ffgMove(1, "C", "Hands Elevated Ballistic Push-Up #3", 5),
        ffgLift(2, "Barbell Squat", p3),
        ffgLift(3, "Barbell Bench Press", p3),
        ffgLift(4, "Lat Pull Down - Neutral Grip", { work: 8, workSets: 2, rest: 45 }),
        ffgLift(5, "Downward Cable Rotation", { work: 10, workSets: 2, side: true, rest: 45 }),
      ]),
      ffgPlan(3, "B", "9–12", [
        ffgWarmup("B"),
        ffgMove(1, "A", "Lateral Jump with 1/4 Turn", 4, { side: true }),
        ffgMove(1, "B", "Band Rotation (speed)", 5, { side: true }),
        ffgMove(1, "C", "Band Chest Press (speed)", 6),
        ffgLift(2, "Dumbbell BFE Split Squat", { work: 5, workSets: 3, side: true, rest: 60 }),
        ffgLift(3, "Pull-Up - Overhand", { work: 5, workSets: 3, weighted: false, rest: 60 }),
        ffgMove(4, "A", "Eccentric Overload Dumbbell Overhead Press", 8, { weighted: true }),
        ffgMove(4, "B", "Ab Wheel Rollout", 8),
      ]),
      ffgPlan(3, "C", "9–12", [
        ffgWarmup("C"),
        ffgMove(1, "A", "180 Degree Jump", 4),
        ffgMove(1, "B", "Med Ball Pull Down", 6, { weighted: true }),
        ffgMove(1, "C", "Band Row (speed)", 6),
        ffgLift(2, "Hex Bar Deadlift", p3),
        ffgLift(3, "Incline Barbell Bench Press", p3),
        ffgLift(4, "Calf Raise - Leg Press Machine", { work: 12, workSets: 2, rest: 45 }),
        ffgLift(5, "Dumbbell Side Bend", { work: 10, workSets: 2, side: true, rest: 45 }),
        ffgLift(6, "Single Arm Dumbbell Row", { work: 10, workSets: 2, side: true, rest: 45 }),
      ]),
    ];
  }

  const PLANS = [
    {
      id: "day1",
      group: "days",
      name: "Day 1 — Legs + push",
      rounds: 4,
      restLabel: "60–90s",
      restDefault: 75,
      summary: "4 rounds · rest 60–90s",
      exercises: [
        { name: "Goblet squats", prescription: "8", tracking: "reps", target: 8 },
        { name: "Two-hand swings", prescription: "12", tracking: "reps", target: 12 },
        { name: "Reverse lunges", prescription: "8/side", tracking: "reps-side", target: 8 },
        { name: "Floor press", prescription: "8/side", tracking: "reps-side", target: 8 },
        { name: "Push-ups", prescription: "10", tracking: "reps", target: 10, weighted: false },
      ],
    },
    {
      id: "day2",
      group: "days",
      name: "Day 2 — Back, shoulders, arms",
      rounds: 4,
      restLabel: "75s",
      restDefault: 75,
      summary: "4 rounds · rest 75s",
      exercises: [
        { name: "Rows", prescription: "8/side", tracking: "reps-side", target: 8 },
        { name: "Strict press", prescription: "6/side", tracking: "reps-side", target: 6 },
        { name: "Pullovers", prescription: "10", tracking: "reps", target: 10 },
        { name: "Curls", prescription: "10", tracking: "reps", target: 10 },
        { name: "Overhead triceps extensions", prescription: "10", tracking: "reps", target: 10 },
        { name: "Halos", prescription: "10", tracking: "reps", target: 10 },
      ],
    },
    {
      id: "day3",
      group: "days",
      name: "Day 3 — Full-body power",
      rounds: 5,
      restLabel: "90s",
      restDefault: 90,
      summary: "5 rounds · rest 90s",
      exercises: [
        { name: "Cleans", prescription: "5/side", tracking: "reps-side", target: 5 },
        { name: "Clean-and-press", prescription: "5/side", tracking: "reps-side", target: 5 },
        { name: "Swings", prescription: "15", tracking: "reps", target: 15 },
        {
          name: "Goblet squats",
          prescription: "5 · 3s lowering",
          tracking: "reps",
          target: 5,
          note: "Lower for 3 seconds",
        },
        { name: "Suitcase carry", prescription: "30s/side", tracking: "seconds-side", target: 30 },
      ],
    },
    {
      id: "full-body-30",
      group: "standalone",
      name: "30-Minute Full Body",
      rounds: 5,
      restLabel: "EMOM",
      restDefault: 60,
      summary: "30 min · EMOM · one kettlebell",
      cue: "Do the reps at the start of each minute, then rest. Minute 6 is a full rest. Five rounds is 30 minutes.",
      emom: { interval: 60, roundMinutes: 6 },
      exercises: [
        {
          name: "Push-ups",
          prescription: "10",
          tracking: "reps",
          target: 10,
          weighted: false,
          minute: 1,
          note: "Minute 1 · bodyweight",
        },
        {
          name: "Two-hand swings",
          prescription: "10",
          tracking: "reps",
          target: 10,
          minute: 2,
          note: "Minute 2 · two-handed kettlebell swings",
        },
        {
          name: "Goblet squats",
          prescription: "10",
          tracking: "reps",
          target: 10,
          minute: 3,
          note: "Minute 3 · hold the bell at chest height",
        },
        {
          name: "Rows",
          prescription: "5/side",
          tracking: "reps-side",
          target: 5,
          minute: 4,
          note: "Minute 4 · bent-over single-arm rows, 5 each side",
        },
        {
          name: "Two-hand press",
          prescription: "10",
          tracking: "reps",
          target: 10,
          minute: 5,
          note: "Minute 5 · standing two-handed overhead press",
        },
      ],
    },
    {
      id: "kb-warmup",
      group: "warmup",
      name: "Kettlebell warm-up",
      rounds: 1,
      restLabel: "as needed",
      restDefault: 75,
      summary: "Before the bell work",
      exercises: [
        { name: "Cat-cows", prescription: "10", tracking: "reps", target: 10, weighted: false },
        { name: "Good mornings", prescription: "10", tracking: "reps", target: 10 },
        {
          name: "World's greatest stretch",
          prescription: "8/side",
          tracking: "reps-side",
          target: 8,
          weighted: false,
        },
        { name: "Halos", prescription: "10", tracking: "reps", target: 10 },
        { name: "Pause goblet squats", prescription: "8", tracking: "reps", target: 8 },
        { name: "Light swings", prescription: "10", tracking: "reps", target: 10 },
      ],
    },
    {
      id: "golf-range",
      group: "golf",
      name: "5-min range warm-up",
      rounds: 1,
      restLabel: "as needed",
      restDefault: 75,
      summary: "5 minutes",
      exercises: [
        { name: "Leg swings", tracking: "check" },
        { name: "Lateral leg swings", tracking: "check" },
        { name: "Hip stepovers", tracking: "check" },
        { name: "Pelvis rotations", tracking: "check" },
        { name: "Golf posture rotations", tracking: "check" },
        { name: "Back and forward bends", tracking: "check" },
        { name: "Arms opening and closing", tracking: "check" },
        { name: "Arm circles", tracking: "check" },
        { name: "Neck rotations", tracking: "check" },
      ],
    },
    {
      id: "golf-mobility",
      group: "golf",
      name: "10-min Mobility A",
      rounds: 1,
      restLabel: "as needed",
      restDefault: 75,
      summary: "10 minutes",
      exercises: [
        { name: "Mobility A", prescription: "10 min", tracking: "minutes", target: 10, weighted: false },
      ],
    },
    {
      id: "db-mon",
      group: "daily",
      weekday: 1,
      format: "emom",
      durationSeconds: 300,
      name: "Mon — Push & Core",
      rounds: 1,
      restLabel: "EMOM",
      restDefault: 75,
      summary: "5-min EMOM",
      exercises: [
        { name: "DB floor press", prescription: "10", tracking: "reps", target: 10 },
        { name: "DB dead-bug press", prescription: "8/side", tracking: "reps-side", target: 8 },
      ],
    },
    {
      id: "db-tue",
      group: "daily",
      weekday: 2,
      format: "emom",
      durationSeconds: 300,
      name: "Tue — Hips & Glutes",
      rounds: 1,
      restLabel: "EMOM",
      restDefault: 75,
      summary: "5-min EMOM",
      exercises: [
        { name: "DB goblet squat", prescription: "10", tracking: "reps", target: 10 },
        { name: "DB Romanian deadlift", prescription: "10", tracking: "reps", target: 10 },
      ],
    },
    {
      id: "db-wed",
      group: "daily",
      weekday: 3,
      format: "emom",
      durationSeconds: 300,
      name: "Wed — Pull & Posture",
      rounds: 1,
      restLabel: "EMOM",
      restDefault: 75,
      summary: "5-min EMOM",
      exercises: [
        { name: "DB row", prescription: "8/side", tracking: "reps-side", target: 8 },
        { name: "DB bent-over rear-delt fly", prescription: "12", tracking: "reps", target: 12 },
      ],
    },
    {
      id: "db-thu",
      group: "daily",
      weekday: 4,
      format: "emom",
      durationSeconds: 300,
      name: "Thu — Golf Core & Grip",
      rounds: 1,
      restLabel: "EMOM",
      restDefault: 75,
      summary: "5-min EMOM",
      exercises: [
        { name: "DB woodchop", prescription: "8/side", tracking: "reps-side", target: 8 },
        { name: "DB suitcase march", prescription: "30s/side", tracking: "seconds-side", target: 30 },
      ],
    },
    {
      id: "db-fri",
      group: "daily",
      weekday: 5,
      format: "emom",
      durationSeconds: 300,
      name: "Fri — Full-Body Burner",
      rounds: 1,
      restLabel: "EMOM",
      restDefault: 75,
      summary: "5-min EMOM",
      exercises: [
        { name: "DB goblet thruster", prescription: "8", tracking: "reps", target: 8 },
        { name: "DB alternating snatch or swing", prescription: "10", tracking: "reps", target: 10 },
      ],
    },
    {
      id: "db-sat",
      group: "daily",
      weekday: 6,
      format: "emom",
      durationSeconds: 300,
      name: "Sat — Arms & Forearms",
      rounds: 1,
      restLabel: "EMOM",
      restDefault: 75,
      summary: "5-min EMOM",
      exercises: [
        { name: "DB hammer curl", prescription: "12", tracking: "reps", target: 12 },
        { name: "DB overhead triceps extension", prescription: "12", tracking: "reps", target: 12 },
      ],
    },
    {
      id: "db-sun",
      group: "daily",
      weekday: 0,
      format: "flow",
      durationSeconds: 300,
      name: "Sun — Mobility Reset",
      rounds: 1,
      restLabel: "flow",
      restDefault: 75,
      summary: "5-min flow",
      exercises: [
        { name: "DB goblet squat hold", prescription: "light hold", tracking: "seconds", note: "Light dumbbell" },
        { name: "DB windmill", prescription: "6/side", tracking: "reps-side", target: 6 },
        { name: "DB thoracic rotation", prescription: "6/side", tracking: "reps-side", target: 6 },
      ],
    },
  ].concat(ffgPlans());

  const DAILY_MS = 5 * 60 * 1000;
  const EMOM_SEGMENT_MS = 60 * 1000;

  const TRACKING = { reps: 1, "reps-side": 1, "seconds-side": 1, seconds: 1, minutes: 1, check: 1 };

  function planById(id) {
    return PLANS.find((plan) => plan.id === id) || null;
  }

  function defaultRest(planId) {
    const plan = planById(planId);
    if (plan) return plan.restDefault;
    return 75;
  }

  function roundWeight(n) {
    return Math.round(n * 10) / 10;
  }

  function convertWeight(value, from, to) {
    if (value === "" || value == null) return null;
    const n = typeof value === "number" ? value : Number(value);
    if (!Number.isFinite(n)) return null;
    if (from === to) return roundWeight(n);
    if (from === "lb" && to === "kg") return roundWeight(n / LB_PER_KG);
    if (from === "kg" && to === "lb") return roundWeight(n * LB_PER_KG);
    return roundWeight(n);
  }

  function uid() {
    return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  }

  /* history is newest first. Warm-ups, the 30-minute EMOM, Fit For Golf, and the 5-minute daily dumbbell do not advance the strength rotation. */
  function nextStrengthPlanId(history) {
    const order = ["day1", "day2", "day3"];
    const list = Array.isArray(history) ? history : [];
    for (let i = 0; i < list.length; i++) {
      const id = list[i] && list[i].planId;
      const idx = order.indexOf(id);
      if (idx !== -1) return order[(idx + 1) % order.length];
    }
    return "day1";
  }

  function showsWeight(ex) {
    if (!ex || ex.weighted === false) return false;
    return (
      ex.tracking === "reps" ||
      ex.tracking === "reps-side" ||
      ex.tracking === "seconds-side" ||
      ex.tracking === "seconds"
    );
  }

  /* Today's 5-minute dumbbell. weekday matches Date#getDay (0 Sunday). */
  function dailyPlanForDate(date) {
    const d = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
    const weekday = d.getDay();
    return PLANS.find((plan) => plan.group === "daily" && plan.weekday === weekday) || null;
  }

  function blankClock(plan) {
    if (!plan || (plan.format !== "emom" && plan.format !== "flow")) return null;
    const totalMs = (plan.durationSeconds > 0 ? plan.durationSeconds : 300) * 1000;
    return {
      mode: plan.format,
      totalMs: totalMs,
      segmentMs: plan.format === "emom" ? EMOM_SEGMENT_MS : totalMs,
      running: false,
      endsAt: null,
      remainingMs: totalMs,
    };
  }

  /* 5-minute alternating EMOM. Minute 1 is exercise 0, minute 2 is exercise 1, then it repeats.
     elapsedMs is wall-clock time into the 5 minutes, not a tick count. */
  function emomCue(elapsedMs, exerciseCount) {
    const total = DAILY_MS;
    const segment = EMOM_SEGMENT_MS;
    const minutes = total / segment;
    let elapsed = Number(elapsedMs);
    if (!Number.isFinite(elapsed) || elapsed < 0) elapsed = 0;
    if (elapsed > total) elapsed = total;
    const done = elapsed >= total;
    const minuteIndex = done ? minutes - 1 : Math.floor(elapsed / segment);
    const count = exerciseCount >= 1 ? Math.floor(exerciseCount) : 2;
    const into = elapsed - minuteIndex * segment;
    return {
      minute: minuteIndex + 1,
      exerciseIndex: minuteIndex % count,
      segmentRemainingMs: done ? 0 : segment - into,
      elapsedMs: elapsed,
      remainingMs: total - elapsed,
      done: done,
    };
  }

  function flowCue(elapsedMs) {
    let elapsed = Number(elapsedMs);
    if (!Number.isFinite(elapsed) || elapsed < 0) elapsed = 0;
    if (elapsed > DAILY_MS) elapsed = DAILY_MS;
    return {
      mode: "flow",
      elapsedMs: elapsed,
      remainingMs: DAILY_MS - elapsed,
      done: elapsed >= DAILY_MS,
    };
  }

  /* Running clocks read endsAt - now so the display does not depend on tick spacing. */
  function clockSnapshot(clock, nowMs, exerciseCount) {
    if (!clock || (clock.mode !== "emom" && clock.mode !== "flow")) return null;
    const total = Number.isFinite(Number(clock.totalMs)) && Number(clock.totalMs) > 0 ? Number(clock.totalMs) : DAILY_MS;
    let remaining = Number(clock.remainingMs);
    if (!Number.isFinite(remaining)) remaining = total;
    if (clock.running && Number.isFinite(Number(clock.endsAt))) {
      remaining = Number(clock.endsAt) - Number(nowMs);
    }
    if (remaining < 0) remaining = 0;
    if (remaining > total) remaining = total;
    const elapsed = total - remaining;
    if (clock.mode === "flow") {
      const cue = flowCue(elapsed);
      return {
        mode: "flow",
        elapsedMs: cue.elapsedMs,
        remainingMs: cue.remainingMs,
        done: cue.done,
        minute: 1,
        exerciseIndex: 0,
        segmentRemainingMs: cue.remainingMs,
      };
    }
    const cue = emomCue(elapsed, exerciseCount);
    return {
      mode: "emom",
      elapsedMs: cue.elapsedMs,
      remainingMs: cue.remainingMs,
      done: cue.done,
      minute: cue.minute,
      exerciseIndex: cue.exerciseIndex,
      segmentRemainingMs: cue.segmentRemainingMs,
    };
  }

  function clockReadout(snap) {
    if (!snap) return formatClock(0);
    const ms = snap.mode === "flow" ? snap.remainingMs : snap.segmentRemainingMs;
    const seconds = !(ms > 0) ? 0 : Math.ceil(ms / 1000);
    return formatClock(seconds);
  }

  function sanitizeClock(clock) {
    if (!clock || typeof clock !== "object") return null;
    if (clock.mode !== "emom" && clock.mode !== "flow") return null;
    const totalMs = DAILY_MS;
    let remainingMs = Math.round(Number(clock.remainingMs));
    if (!Number.isFinite(remainingMs)) remainingMs = totalMs;
    remainingMs = Math.max(0, Math.min(totalMs, remainingMs));
    let running = Boolean(clock.running) && remainingMs > 0;
    let endsAt = null;
    if (running) {
      const n = Number(clock.endsAt);
      if (Number.isFinite(n)) endsAt = Math.round(n);
      else running = false;
    }
    return {
      mode: clock.mode,
      totalMs: totalMs,
      segmentMs: clock.mode === "emom" ? EMOM_SEGMENT_MS : totalMs,
      running: running,
      endsAt: endsAt,
      remainingMs: remainingMs,
    };
  }

  function blankSet(ex, unit, seeded, spec) {
    const weightUnit = seeded && (seeded.unit === "kg" || seeded.unit === "lb") ? seeded.unit : unit;
    let weight = "";
    if (seeded && seeded.weight !== "" && seeded.weight != null && showsWeight(ex)) {
      const n = Number(seeded.weight);
      if (Number.isFinite(n)) weight = roundWeight(n);
    }
    if (ex.tracking === "check") {
      return { reps: "", weight: "", unit: weightUnit, done: false };
    }
    const target = spec && spec.target != null ? spec.target : ex.target;
    const set = {
      reps: target != null ? String(target) : "",
      weight: weight,
      unit: weightUnit,
      done: false,
    };
    if (spec && spec.kind === "warmup") set.kind = "warmup";
    return set;
  }

  /* Per-exercise set templates win. Otherwise every round is a work set.
     Warm-up sets are not seeded with the last work weight. */
  function plannedSets(ex, rounds) {
    if (ex.tracking === "check") return [null];
    if (Array.isArray(ex.sets) && ex.sets.length) return ex.sets;
    const count = rounds || 1;
    const specs = [];
    for (let i = 0; i < count; i++) specs.push(null);
    return specs;
  }

  function sessionExercise(ex, unit, lastWeights, rounds) {
    const specs = plannedSets(ex, rounds);
    const sets = [];
    for (let i = 0; i < specs.length; i++) {
      const spec = specs[i];
      const seed = spec && spec.kind === "warmup" ? null : lastWeights[ex.name];
      sets.push(blankSet(ex, unit, seed, spec));
    }
    const logged = {
      name: ex.name,
      prescription: ex.prescription || "",
      tracking: ex.tracking,
      note: ex.note || "",
      weighted: showsWeight(ex),
      sets: sets,
    };
    if (ex.step) logged.step = ex.step;
    if (ex.block) logged.block = ex.block;
    if (ex.blockLabel) logged.blockLabel = ex.blockLabel;
    if (ex.blockItem) logged.blockItem = ex.blockItem;
    if (ex.optional) logged.optional = true;
    if (typeof ex.restSeconds === "number") logged.restSeconds = ex.restSeconds;
    return logged;
  }

  function createSession(plan, opts) {
    const options = opts || {};
    const unit = options.unit === "kg" ? "kg" : "lb";
    const lastWeights = options.lastWeights || {};
    const rounds = plan.rounds || 1;
    const session = {
      id: options.id || uid(),
      planId: plan.id,
      name: plan.name,
      startedAt: options.startedAt || new Date().toISOString(),
      completedAt: null,
      notes: "",
      restDefault: plan.restDefault,
      exercises: plan.exercises.map((ex) => sessionExercise(ex, unit, lastWeights, rounds)),
    };
    const clock = blankClock(plan);
    if (clock) session.clock = clock;
    return session;
  }

  function cloneSet(set, unit) {
    const next = {
      reps: set && set.reps != null ? String(set.reps) : "",
      weight: set && set.weight != null ? set.weight : "",
      unit: set && (set.unit === "kg" || set.unit === "lb") ? set.unit : unit,
      done: false,
    };
    if (set && set.kind === "warmup") next.kind = "warmup";
    return next;
  }

  function sanitizeSet(set, unit) {
    if (!set || typeof set !== "object") return null;
    const u = set.unit === "kg" || set.unit === "lb" ? set.unit : unit;
    let weight = "";
    if (set.weight !== "" && set.weight != null) {
      const n = Number(set.weight);
      if (Number.isFinite(n) && n >= 0 && n < 10000) weight = roundWeight(n);
    }
    let reps = "";
    if (set.reps !== "" && set.reps != null) {
      const r = Number(set.reps);
      if (Number.isFinite(r) && r >= 0 && r < 10000) reps = String(roundWeight(r));
    }
    const clean = { reps: reps, weight: weight, unit: u, done: Boolean(set.done) };
    if (set.kind === "warmup") clean.kind = "warmup";
    return clean;
  }

  function sanitizeSession(session, unit) {
    if (!session || typeof session !== "object") return null;
    if (typeof session.name !== "string" || !session.name.trim()) return null;
    const exercises = Array.isArray(session.exercises)
      ? session.exercises.slice(0, 40).map((ex) => {
          if (!ex || typeof ex.name !== "string" || !ex.name.trim()) return null;
          const tracking = TRACKING[ex.tracking] ? ex.tracking : "reps";
          const setsIn = Array.isArray(ex.sets) ? ex.sets.slice(0, 30) : [];
          const sets = setsIn.map((s) => sanitizeSet(s, unit)).filter(Boolean);
          if (!sets.length) sets.push({ reps: "", weight: "", unit: unit, done: false });
          const logged = {
            name: ex.name.trim().slice(0, 80),
            prescription: typeof ex.prescription === "string" ? ex.prescription.slice(0, 40) : "",
            tracking: tracking,
            note: typeof ex.note === "string" ? ex.note.slice(0, 120) : "",
            weighted: ex.weighted !== false && tracking !== "check" && tracking !== "minutes",
            sets: sets,
          };
          if (typeof ex.step === "string" && ex.step) logged.step = ex.step.slice(0, 8);
          if (typeof ex.block === "string" && ex.block) logged.block = ex.block.slice(0, 40);
          if (typeof ex.blockLabel === "string" && ex.blockLabel) logged.blockLabel = ex.blockLabel.slice(0, 80);
          if (typeof ex.blockItem === "string" && ex.blockItem) logged.blockItem = ex.blockItem.slice(0, 4);
          if (ex.optional === true) logged.optional = true;
          if (ex.skipped === true) logged.skipped = true;
          if (typeof ex.restSeconds === "number" && ex.restSeconds >= 15 && ex.restSeconds <= 180) {
            logged.restSeconds = Math.round(ex.restSeconds);
          }
          return logged;
        }).filter(Boolean)
      : [];
    if (!exercises.length) return null;
    let restDefault = 75;
    if (session.restDefault === 90 || session.planId === "day3") restDefault = 90;
    else if (typeof session.restDefault === "number" && session.restDefault >= 15 && session.restDefault <= 300) {
      restDefault = Math.round(session.restDefault);
    }
    const clean = {
      id: typeof session.id === "string" && session.id ? session.id.slice(0, 40) : uid(),
      planId: typeof session.planId === "string" ? session.planId.slice(0, 40) : "custom",
      name: session.name.trim().slice(0, 80),
      startedAt: typeof session.startedAt === "string" ? session.startedAt : new Date().toISOString(),
      completedAt: typeof session.completedAt === "string" ? session.completedAt : null,
      notes: typeof session.notes === "string" ? session.notes.slice(0, 500) : "",
      restDefault: restDefault,
      exercises: exercises,
    };
    const clock = sanitizeClock(session.clock);
    if (clock) clean.clock = clock;
    return clean;
  }

  function sanitizeWeights(raw) {
    const out = {};
    if (!raw || typeof raw !== "object") return out;
    Object.keys(raw).slice(0, 200).forEach((key) => {
      const entry = raw[key];
      if (!entry || typeof entry !== "object") return;
      const n = Number(entry.weight);
      if (!Number.isFinite(n) || n < 0 || n >= 10000) return;
      const u = entry.unit === "kg" || entry.unit === "lb" ? entry.unit : "lb";
      out[String(key).slice(0, 80)] = { weight: roundWeight(n), unit: u };
    });
    return out;
  }

  /* Move a stored document forward to version 1. Unknown versions stay rejected. */
  function applyMigrations(data, migrations) {
    if (!data || typeof data !== "object" || Array.isArray(data)) return null;
    if (typeof data.version !== "number" || !Number.isFinite(data.version)) return null;
    const steps = migrations || {};
    let current = data;
    for (let guard = 0; current.version !== 1; guard += 1) {
      if (guard > 20) return null;
      const step = steps[current.version];
      if (typeof step !== "function") return null;
      current = step(current);
      if (!current || typeof current !== "object" || Array.isArray(current)) return null;
      if (typeof current.version !== "number" || !Number.isFinite(current.version)) return null;
    }
    return current;
  }

  function sanitizeState(data, migrations) {
    const migrated = applyMigrations(data, migrations);
    if (!migrated) return null;
    const unit = migrated.settings && migrated.settings.unit === "kg" ? "kg" : "lb";
    const history = Array.isArray(migrated.history)
      ? migrated.history.slice(0, 500).map((session) => sanitizeSession(session, unit)).filter(Boolean)
      : [];
    const active = migrated.active ? sanitizeSession(migrated.active, unit) : null;
    return {
      version: 1,
      settings: {
        unit: unit,
        lastWeights: sanitizeWeights(migrated.settings && migrated.settings.lastWeights),
      },
      history: history,
      active: active,
    };
  }

  function emptyState() {
    return {
      version: 1,
      settings: { unit: "lb", lastWeights: {} },
      history: [],
      active: null,
    };
  }

  function trackingLabel(tracking) {
    if (tracking === "reps-side") return "reps/side";
    if (tracking === "seconds-side") return "sec/side";
    if (tracking === "seconds") return "sec";
    if (tracking === "minutes") return "min";
    if (tracking === "check") return "";
    return "reps";
  }

  function formatClock(totalSeconds) {
    const s = Math.max(0, Math.floor(Number(totalSeconds) || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return m + ":" + String(r).padStart(2, "0");
  }

  /* Where an EMOM clock is in the circuit. elapsedSeconds is from the start. */
  function emomPosition(elapsedSeconds, plan) {
    const em = plan && plan.emom ? plan.emom : {};
    const interval = em.interval > 0 ? em.interval : 60;
    const roundMinutes = em.roundMinutes > 0 ? em.roundMinutes : 6;
    const rounds = plan && plan.rounds > 0 ? plan.rounds : 1;
    const total = interval * roundMinutes * rounds;
    const raw = Number(elapsedSeconds);
    const elapsed = Math.min(total, Math.max(0, Math.floor(Number.isFinite(raw) ? raw : 0)));
    const done = total > 0 && elapsed >= total;
    const roundLength = interval * roundMinutes;
    let round = 1;
    let minute = 1;
    let remaining = interval;
    if (done) {
      round = rounds;
      minute = roundMinutes;
      remaining = 0;
    } else {
      round = Math.floor(elapsed / roundLength) + 1;
      const intoRound = elapsed % roundLength;
      minute = Math.floor(intoRound / interval) + 1;
      remaining = interval - (intoRound % interval);
    }
    const exercises = plan && Array.isArray(plan.exercises) ? plan.exercises : [];
    const exercise = exercises.find((ex) => ex.minute === minute) || null;
    return {
      elapsed: elapsed,
      total: total,
      done: done,
      round: round,
      rounds: rounds,
      minute: minute,
      minutes: roundMinutes,
      remaining: remaining,
      resting: !exercise,
      name: done ? "Done" : exercise ? exercise.name : "Rest",
    };
  }

  function stationDetail(ex) {
    if (!ex || ex.target == null) return "";
    if (ex.tracking === "reps-side") return ex.target + "/side";
    if (ex.tracking === "seconds-side") return ex.target + "s/side";
    if (ex.tracking === "minutes") return ex.target + " min";
    if (ex.tracking === "check") return "";
    return ex.target + " reps";
  }

  /* Work minutes from the plan, plus the full rest minute that is not logged. */
  function circuitStations(plan) {
    if (!plan || !plan.emom) return null;
    const stations = (plan.exercises || []).map((ex) => ({
      minute: ex.minute,
      name: ex.name,
      detail: stationDetail(ex),
    }));
    const restMinute = plan.emom.roundMinutes;
    if (!stations.some((station) => station.minute === restMinute)) {
      stations.push({ minute: restMinute, name: "Rest", detail: "Full minute" });
    }
    stations.sort((a, b) => a.minute - b.minute);
    return stations;
  }

  function backupReminder(exportedAt, now, hasWorkouts) {
    if (!hasWorkouts) return "";
    const stamped = Number(exportedAt);
    if (!Number.isFinite(stamped) || stamped <= 0) {
      return "No backup yet. Export a copy so a browser reset does not erase your workouts.";
    }
    if (now - stamped < BACKUP_STALE_MS) return "";
    const days = Math.max(1, Math.floor((now - stamped) / 86400000));
    return "Last backup was " + days + " days ago. A fresh export keeps your history safe.";
  }

  /* EMOM clock. banked seconds survive pause; a running clock adds wall time since startedAt. */
  function emptyEmomClock() {
    return { running: false, banked: 0, startedAt: 0, mark: "", armed: false };
  }

  function clockFrom(clock) {
    const base = clock && typeof clock === "object" ? clock : {};
    const banked = Number(base.banked);
    const startedAt = Number(base.startedAt);
    return {
      running: base.running === true,
      banked: Number.isFinite(banked) && banked > 0 ? banked : 0,
      startedAt: Number.isFinite(startedAt) && startedAt > 0 ? startedAt : 0,
      mark: typeof base.mark === "string" ? base.mark : "",
      armed: base.armed === true,
    };
  }

  function emomElapsedSeconds(clock, now) {
    const current = clockFrom(clock);
    let seconds = current.banked;
    if (current.running && current.startedAt) {
      const t = Number(now);
      if (Number.isFinite(t)) seconds += Math.max(0, (t - current.startedAt) / 1000);
    }
    return seconds;
  }

  function emomStart(clock, now, done) {
    const current = clockFrom(clock);
    if (current.running && !done) return current;
    const next = done ? emptyEmomClock() : current;
    next.running = true;
    next.startedAt = Number(now) > 0 ? Number(now) : 0;
    next.armed = false;
    if (done) {
      next.banked = 0;
      next.mark = "";
    }
    return next;
  }

  function emomPause(clock, now) {
    const current = clockFrom(clock);
    if (!current.running) return current;
    current.banked = emomElapsedSeconds(current, now);
    current.running = false;
    current.startedAt = 0;
    current.armed = false;
    return current;
  }

  function emomResume(clock, now) {
    if (clockFrom(clock).running) return clockFrom(clock);
    return emomStart(clock, now, false);
  }

  function emomRestart(clock, now) {
    return emomStart(clock, now, true);
  }

  function emomReset() {
    return emptyEmomClock();
  }

  function serializeEmomClock(clock, sessionId) {
    const current = clockFrom(clock);
    return {
      sessionId: sessionId,
      running: current.running,
      banked: current.banked,
      startedAt: current.startedAt,
      mark: current.mark,
      armed: current.armed,
    };
  }

  /* Reload only the clock that belongs to this session. A different session is left alone. */
  function emomRestore(saved, sessionId) {
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return emptyEmomClock();
    if (!sessionId || saved.sessionId !== sessionId) return emptyEmomClock();
    const clock = clockFrom(saved);
    if (clock.running && !clock.startedAt) clock.running = false;
    if (!clock.running) {
      clock.startedAt = 0;
      clock.armed = false;
    }
    return clock;
  }

  function stationIndex(pos) {
    const minutes = pos.minutes > 0 ? pos.minutes : 1;
    if (pos.done) return pos.rounds * minutes + 1;
    return (pos.round - 1) * minutes + pos.minute;
  }

  function markIndex(mark, minutes) {
    const match = /^(\d+):(\d+)$/.exec(mark || "");
    if (!match) return null;
    const round = Number(match[1]);
    const minute = Number(match[2]);
    if (round < 1 || minute < 1) return null;
    return (round - 1) * minutes + minute;
  }

  /* Arm on the current minute. Chime the next single boundary. Skip a stale chime after a long gap. */
  function emomSync(clock, pos) {
    const current = clockFrom(clock);
    const mark = pos.done ? "done" : pos.round + ":" + pos.minute;
    let chime = false;
    let notice = null;
    if (current.armed && mark !== current.mark) {
      const minutes = pos.minutes > 0 ? pos.minutes : 1;
      const prevIndex = markIndex(current.mark, minutes);
      const steps = prevIndex == null ? null : stationIndex(pos) - prevIndex;
      if (pos.done) {
        chime = true;
        notice = { kind: "done", text: "30 minutes complete" };
      } else if (prevIndex == null || steps > 1) {
        chime = false;
        notice = steps > 1 ? { kind: "skipped", minutes: steps, text: "Skipped " + steps + " minutes" } : null;
      } else if (steps === 1) {
        chime = true;
        notice = { kind: "station", text: "Round " + pos.round + " · " + pos.name };
      }
    }
    return {
      clock: {
        running: pos.done ? false : current.running,
        banked: pos.done ? pos.total : current.banked,
        startedAt: pos.done ? 0 : current.startedAt,
        mark: mark,
        armed: pos.done ? false : current.running,
      },
      chime: chime,
      notice: notice,
    };
  }

  /* storage events: same-session workout writes keep the clock; another session's clock is ignored. */
  function emomOnStorage(event) {
    const key = event ? event.key : undefined;
    const activeSessionId = event ? event.activeSessionId : null;
    const nextSessionId = event ? event.nextSessionId : null;
    if (key !== EMOM_STORAGE_KEY && key !== STORAGE_KEY && key != null) {
      return { ignore: true, reloadWorkout: false, keepClock: true, clock: null };
    }
    if (key == null || key === STORAGE_KEY) {
      return {
        ignore: false,
        reloadWorkout: true,
        keepClock: key != null && activeSessionId === nextSessionId,
        clock: null,
      };
    }
    const saved = event.saved;
    if (saved && saved.sessionId !== activeSessionId) {
      return { ignore: true, reloadWorkout: false, keepClock: true, clock: null };
    }
    return {
      ignore: false,
      reloadWorkout: false,
      keepClock: false,
      clock: emomRestore(saved, activeSessionId),
    };
  }

  return {
    STORAGE_KEY: STORAGE_KEY,
    FIT_FOR_GOLF: FIT_FOR_GOLF,
    EMOM_STORAGE_KEY: EMOM_STORAGE_KEY,
    CORRUPT_STORAGE_KEY: CORRUPT_STORAGE_KEY,
    EXPORT_STORAGE_KEY: EXPORT_STORAGE_KEY,
    BACKUP_STALE_MS: BACKUP_STALE_MS,
    PLANS: PLANS,
    planById: planById,
    defaultRest: defaultRest,
    roundWeight: roundWeight,
    convertWeight: convertWeight,
    uid: uid,
    nextStrengthPlanId: nextStrengthPlanId,
    dailyPlanForDate: dailyPlanForDate,
    emomCue: emomCue,
    flowCue: flowCue,
    clockSnapshot: clockSnapshot,
    clockReadout: clockReadout,
    createSession: createSession,
    cloneSet: cloneSet,
    sanitizeState: sanitizeState,
    applyMigrations: applyMigrations,
    emptyState: emptyState,
    trackingLabel: trackingLabel,
    formatClock: formatClock,
    showsWeight: showsWeight,
    emomPosition: emomPosition,
    circuitStations: circuitStations,
    backupReminder: backupReminder,
    emomElapsedSeconds: emomElapsedSeconds,
    emomStart: emomStart,
    emomPause: emomPause,
    emomResume: emomResume,
    emomRestart: emomRestart,
    emomReset: emomReset,
    serializeEmomClock: serializeEmomClock,
    emomRestore: emomRestore,
    emomSync: emomSync,
    emomOnStorage: emomOnStorage,
  };
});
