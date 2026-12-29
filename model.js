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
  const TABS = ["today", "workout", "progress", "plans"];
  const TAB_ALIASES = {
    train: "workout",
    log: "workout",
    history: "progress",
    charts: "progress",
    guides: "plans",
    guide: "plans",
    programs: "plans",
  };

  function parseTab(value) {
    const raw = String(value == null ? "" : value)
      .trim()
      .replace(/^#/, "")
      .split(/[/?#]/)[0]
      .toLowerCase();
    if (TABS.indexOf(raw) !== -1) return raw;
    if (TAB_ALIASES[raw]) return TAB_ALIASES[raw];
    return "today";
  }

  function tabHash(tab) {
    return "#" + parseTab(tab);
  }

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
      id: "muscle-freak",
      group: "standalone",
      name: "Full Body Kettlebell (Muscle Freak)",
      rounds: 5,
      restLabel: "2–3 min",
      restDefault: 150,
      summary: "5 rounds · rest 2–3 min · one kettlebell",
      cue: "Drive from the hips on the swings and cleans.",
      exercises: [
        { name: "Rows", prescription: "5", tracking: "reps", target: 5 },
        { name: "Cleans", prescription: "5", tracking: "reps", target: 5 },
        { name: "Swings", prescription: "5", tracking: "reps", target: 5 },
        { name: "Goblet squats", prescription: "5", tracking: "reps", target: 5 },
        { name: "Biceps curls", prescription: "5", tracking: "reps", target: 5 },
        { name: "Triceps extensions", prescription: "5", tracking: "reps", target: 5 },
        { name: "Pullovers", prescription: "5", tracking: "reps", target: 5 },
        { name: "Alternating halos", prescription: "10", tracking: "reps", target: 10 },
        { name: "Push-ups", prescription: "10", tracking: "reps", target: 10, weighted: false },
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

  /* Form notes keyed by movement name so shared exercises reuse one guide. */
  const GUIDES = {
    "Goblet squats": [
      "Hold the bell at chest height with elbows tucked close to the ribs.",
      "Sit between the heels, knees tracking over the toes, chest tall.",
      "Drive through the whole foot to stand; do not let the knees cave in.",
    ],
    "Two-hand swings": [
      "Hinge at the hips and hike the bell back, then snap the hips forward.",
      "Keep the arms long; the bell floats to about chest height from hip drive.",
      "Stand tall at the top with glutes squeezed and ribs down.",
    ],
    "Reverse lunges": [
      "Step back far enough that both knees can bend to about 90 degrees.",
      "Keep the front heel planted and the torso stacked over the hips.",
      "Push through the front foot to return; finish all reps on one side first.",
    ],
    "Floor press": [
      "Lie on your back, upper arms about 45 degrees from the torso.",
      "Lower until the triceps touch the floor, then press without bouncing.",
      "Keep wrists stacked over elbows and ribs from flaring.",
    ],
    "Push-ups": [
      "Hands under the shoulders, body in one line from head to heels.",
      "Lower the chest between the hands with elbows about 45 degrees out.",
      "Press the floor away and keep the hips from sagging or piking.",
    ],
    Rows: [
      "Hinge with a flat back and brace the free hand on a bench or thigh.",
      "Pull the bell to the hip, leading with the elbow, not the hand.",
      "Pause briefly at the top, then lower under control without twisting.",
    ],
    "Strict press": [
      "Start with the bell in the rack, wrist straight and elbow under the bell.",
      "Press overhead without leaning back or using the legs.",
      "Finish with the biceps by the ear and the bell stacked over the shoulder.",
    ],
    Pullovers: [
      "Lie on your back and hold the bell over the chest with both hands.",
      "Lower the bell behind the head with a slight elbow bend, ribs down.",
      "Pull the bell back over the chest using the lats, not a sit-up.",
    ],
    Curls: [
      "Stand tall, elbows pinned near the sides, palms facing forward or as prescribed.",
      "Curl without swinging the torso or letting the elbows drift forward.",
      "Lower until the arms are long; keep the wrists neutral.",
    ],
    "Biceps curls": [
      "Stand tall, elbows pinned near the sides, and hold the kettlebell with both hands.",
      "Curl without swinging the torso or letting the elbows drift forward.",
      "Lower until the arms are long; keep the wrists neutral.",
    ],
    "Overhead triceps extensions": [
      "Hold the bell overhead or behind the head with elbows pointing forward.",
      "Bend only at the elbows to lower the bell behind the head.",
      "Extend without flaring the elbows or arching the lower back.",
    ],
    "Triceps extensions": [
      "Hold the kettlebell overhead or behind the head with elbows pointing forward.",
      "Bend only at the elbows to lower the bell behind the head.",
      "Extend without flaring the elbows or arching the lower back.",
    ],
    Halos: [
      "Hold the bell by the horns at chest height, close to the body.",
      "Circle the bell around the head slowly, keeping the ribs down.",
      "Move from the shoulders; do not crank the neck or lean away.",
    ],
    "Alternating halos": [
      "Hold the bell by the horns at chest height, close to the body.",
      "Circle the bell around the head, then reverse direction on the next rep.",
      "Keep the ribs down and move from the shoulders, not the neck.",
    ],
    Cleans: [
      "Hike the bell, then snap the hips so the bell travels close to the body.",
      "Punch the hand through as the bell turns over into the rack.",
      "Catch with a tall posture; do not let the bell crash onto the forearm.",
    ],
    "Clean-and-press": [
      "Clean the bell to a quiet rack first, then press overhead.",
      "Keep the wrist straight in the rack and the elbow under the bell.",
      "Press without leaning; lower to the rack before the next clean.",
    ],
    Swings: [
      "Hinge, hike the bell, and drive the hips so the bell floats up.",
      "Keep a packed shoulder and a long spine through the hinge.",
      "The arms guide the bell; the hips supply the power.",
    ],
    "Suitcase carry": [
      "Hold one bell at your side and stand tall, shoulders level.",
      "Walk with short, quiet steps and resist leaning toward or away from the bell.",
      "Brace as if someone might bump you; switch sides after the timed carry.",
    ],
    "Two-hand press": [
      "Hold the bell by the horns at chest height, elbows under the hands.",
      "Press straight overhead without leaning back or flaring the ribs.",
      "Lock out with the bell stacked over the shoulders, then lower with control.",
    ],
    "Cat-cows": [
      "Start on hands and knees with wrists under shoulders and knees under hips.",
      "Round the spine on the exhale, then gently extend on the inhale.",
      "Move slowly through the whole back; do not force the neck.",
    ],
    "Good mornings": [
      "Stand with a soft knee bend and the bell held at the chest or on the back.",
      "Hinge at the hips, sending them back while the spine stays long.",
      "Stop when the hamstrings load, then drive the hips forward to stand.",
    ],
    "World's greatest stretch": [
      "From a long lunge, plant the inside hand and rotate the other arm open.",
      "Keep the back knee off the floor if you can, hips square as you rotate.",
      "Breathe into the stretch; switch sides after the prescribed reps.",
    ],
    "Pause goblet squats": [
      "Hold the bell at the chest and squat to a comfortable depth.",
      "Pause for a beat at the bottom without relaxing the brace.",
      "Stand by driving the floor away; keep the knees tracking over the toes.",
    ],
    "Light swings": [
      "Use a lighter bell and the same hip-hinge pattern as a working swing.",
      "Keep the bell close on the hike and snap the hips, not the arms.",
      "Stop the set if the lower back takes over from the hips.",
    ],
    "Leg swings": [
      "Hold a support and swing one leg forward and back in a relaxed arc.",
      "Keep the torso tall; let the hip move, not the lower back.",
      "Start small and gradually increase the range.",
    ],
    "Lateral leg swings": [
      "Face a support and swing one leg across the body, then out to the side.",
      "Keep the standing hip stacked and the toes mostly forward.",
      "Use a smooth tempo; do not whip the leg with momentum.",
    ],
    "Hip stepovers": [
      "Stand beside an imaginary hurdle and step one leg over, then the other.",
      "Lift the knee, rotate the hip, and place the foot quietly.",
      "Stay tall through the torso as the hip opens.",
    ],
    "Pelvis rotations": [
      "Stand with feet under hips and hands on the hips or a club across the chest.",
      "Rotate the pelvis left and right without twisting the knees.",
      "Keep the motion smooth and stop before the lower back pinches.",
    ],
    "Golf posture rotations": [
      "Hinge into golf posture with a long spine and soft knees.",
      "Rotate the chest over a stable pelvis, as if starting a backswing.",
      "Keep the head quiet and the hips from sliding sideways.",
    ],
    "Back and forward bends": [
      "Stand tall, then hinge or bend only as far as the hamstrings and back allow.",
      "Keep the knees soft and the motion controlled in both directions.",
      "Return to standing by stacking the ribs over the pelvis.",
    ],
    "Arms opening and closing": [
      "Stand tall and open the arms wide, then wrap them across the chest.",
      "Move through a comfortable shoulder range without shrugging.",
      "Keep the ribs down so the motion stays in the upper back and shoulders.",
    ],
    "Arm circles": [
      "Stand tall and draw slow circles with both arms, forward then backward.",
      "Start small and grow the circle only while the shoulders stay relaxed.",
      "Keep the neck long; do not hike the shoulders toward the ears.",
    ],
    "Neck rotations": [
      "Sit or stand tall and turn the head slowly left, then right.",
      "Keep the motion pain-free and stop short of any pinch.",
      "Move only the neck; leave the shoulders quiet.",
    ],
    "Mobility A": [
      "Move through the 10-minute mobility sequence at an easy, nasal-breathing pace.",
      "Keep each position controlled; do not bounce into end range.",
      "Stop any drill that causes sharp pain and switch to an easier range.",
    ],
    "DB floor press": [
      "Lie on your back with dumbbells over the chest, upper arms about 45 degrees out.",
      "Lower until the triceps touch the floor, then press without bouncing.",
      "Keep wrists stacked over elbows and the lower back gently on the floor.",
    ],
    "DB dead-bug press": [
      "Lie on your back, opposite arm and leg reaching long while the low back stays down.",
      "Press the dumbbell without letting the ribs flare or the back arch.",
      "Move slowly; switch sides after the prescribed reps.",
    ],
    "DB goblet squat": [
      "Hold one dumbbell vertically at the chest, elbows tucked.",
      "Sit between the heels with the chest tall and knees tracking over the toes.",
      "Stand by driving through the whole foot.",
    ],
    "DB Romanian deadlift": [
      "Hold dumbbells in front of the thighs, knees softly bent.",
      "Hinge the hips back, sliding the bells down the legs with a long spine.",
      "Stop when the hamstrings load, then drive the hips forward to stand.",
    ],
    "DB row": [
      "Hinge with a flat back and let the working arm hang long.",
      "Pull the dumbbell to the hip, leading with the elbow.",
      "Lower under control; finish all reps on one side before switching.",
    ],
    "DB bent-over rear-delt fly": [
      "Hinge forward with a flat back and a slight elbow bend.",
      "Raise the dumbbells out to the sides until the arms are about parallel to the floor.",
      "Lead with the elbows and avoid shrugging or swinging.",
    ],
    "DB woodchop": [
      "Stand tall and hold one dumbbell with both hands.",
      "Rotate from high on one side to low on the opposite hip, or the reverse.",
      "Turn through the torso and hips; keep the arms as guides, not the engine.",
    ],
    "DB suitcase march": [
      "Hold one dumbbell at your side and stand tall, shoulders level.",
      "March in place with controlled steps, resisting a lean toward the weight.",
      "Brace the trunk; switch sides after the timed interval.",
    ],
    "DB goblet thruster": [
      "Hold the dumbbell at the chest and squat to a comfortable depth.",
      "Stand and press the bell overhead in one smooth motion.",
      "Lower the bell back to the chest before the next squat.",
    ],
    "DB alternating snatch or swing": [
      "Hike the dumbbell, then drive the hips so it travels close to the body.",
      "For a snatch, punch through to lockout overhead; for a swing, stop near chest height.",
      "Alternate arms each rep and keep the spine long on the hinge.",
    ],
    "DB hammer curl": [
      "Stand tall with palms facing each other and elbows near the sides.",
      "Curl without swinging the torso or drifting the elbows forward.",
      "Lower until the arms are long; keep the wrists neutral.",
    ],
    "DB overhead triceps extension": [
      "Hold one dumbbell overhead with both hands, elbows pointing forward.",
      "Bend the elbows to lower the bell behind the head.",
      "Extend without flaring the elbows or arching the lower back.",
    ],
    "DB goblet squat hold": [
      "Hold a light dumbbell at the chest and sit into a comfortable squat.",
      "Keep the chest tall, heels down, and knees tracking over the toes.",
      "Breathe steadily for the hold; stand up if the position breaks down.",
    ],
    "DB windmill": [
      "Press or hold the dumbbell overhead and turn the feet slightly away from that arm.",
      "Hinge and reach the free hand down the inside of the front leg.",
      "Keep the overhead arm stacked and the eyes on the bell; switch sides after the reps.",
    ],
    "DB thoracic rotation": [
      "Start on all fours or in a half-kneeling stance with the dumbbell as a light guide.",
      "Rotate the upper back open, following the bell with the eyes.",
      "Keep the hips quiet so the motion stays in the mid-back.",
    ],
    "Dynamic Warm-Up A": [
      "Move through the guided 10-minute warm-up before Workout A.",
      "Keep each drill crisp and controlled; the goal is to raise temperature, not fatigue.",
      "Skip any drill that causes sharp pain and continue with the rest of the sequence.",
    ],
    "Dynamic Warm-Up B": [
      "Move through the guided 10-minute warm-up before Workout B.",
      "Keep each drill crisp and controlled; the goal is to raise temperature, not fatigue.",
      "Skip any drill that causes sharp pain and continue with the rest of the sequence.",
    ],
    "Dynamic Warm-Up C": [
      "Move through the guided 10-minute warm-up before Workout C.",
      "Keep each drill crisp and controlled; the goal is to raise temperature, not fatigue.",
      "Skip any drill that causes sharp pain and continue with the rest of the sequence.",
    ],
    "Countermovement Jump (CMJ)": [
      "Dip quickly into a quarter squat, then jump as high as you can.",
      "Swing the arms and land softly with knees tracking over the toes.",
      "Reset fully between reps; quality of jump matters more than speed.",
    ],
    "Band Transition (speed)": [
      "Set the band so it pulls you into rotation, then reverse that pull quickly.",
      "Keep the hips and chest turning together, like a golf transition.",
      "Move fast but stay balanced; finish all reps on one side first.",
    ],
    "Hands Elevated Ballistic Push-Up #2": [
      "Place the hands on a bench or box and keep the body in one line.",
      "Lower under control, then push hard enough that the hands leave the support.",
      "Land softly and go straight into the next rep.",
    ],
    "Barbell Heels Elevated Full Squat": [
      "Elevate the heels slightly and squat as deep as you can with a tall chest.",
      "Keep the bar over mid-foot and the knees tracking over the toes.",
      "Drive up without the hips shooting back first.",
    ],
    "Barbell Bench Press": [
      "Lie with eyes under the bar, feet planted, and shoulder blades set.",
      "Lower the bar to the lower chest with elbows about 45 degrees out.",
      "Press up and slightly back; keep wrists stacked over the elbows.",
    ],
    "Lat Pull Down - Overhand": [
      "Take an overhand grip a bit wider than the shoulders.",
      "Pull the bar to the upper chest, leading with the elbows.",
      "Control the return until the arms are long; do not lean way back.",
    ],
    "Downward Cable Rotation": [
      "Set the cable high and stand side-on, arms long toward the stack.",
      "Rotate down and across the body, finishing with the hands near the opposite hip.",
      "Turn through the torso; keep the arms from doing all the work.",
    ],
    "Alternate Lateral Jump": [
      "Jump sideways off one leg and land softly on the other.",
      "Stick the landing for a beat with the knee tracking over the toes.",
      "Stay low and athletic; do not let the knee cave inward.",
    ],
    "Band Rotation (speed)": [
      "Anchor the band at chest height and stand side-on.",
      "Rotate the torso quickly away from the anchor, then return under control.",
      "Keep the hips and chest turning together; finish all reps on one side.",
    ],
    "Band Chest Press (speed)": [
      "Anchor the band behind you at chest height and hold the handles at the chest.",
      "Press forward quickly, then return with control.",
      "Keep the ribs down and the shoulders from shrugging.",
    ],
    "Barbell Split Squat": [
      "Take a split stance with the front heel planted and the back knee under the hip.",
      "Lower until both knees bend to about 90 degrees.",
      "Drive through the front foot to stand; finish all reps on one side first.",
    ],
    "Pull-Up - Underhand": [
      "Take an underhand grip about shoulder width and hang with the arms long.",
      "Pull until the chin clears the bar, leading with the chest.",
      "Lower under control; use a band or jump if you cannot complete the reps.",
    ],
    "Dumbbell Overhead Press": [
      "Hold dumbbells at shoulder height with wrists stacked over elbows.",
      "Press overhead without leaning back or flaring the ribs.",
      "Lock out with the bells over the shoulders, then lower with control.",
    ],
    "Ab Wheel Rollout": [
      "Kneel and hold the wheel under the shoulders, ribs down.",
      "Roll forward only as far as you can keep the lower back from sagging.",
      "Pull back with the abs and lats; shorten the range if the hips pike.",
    ],
    "Broad Jump": [
      "Dip into a quarter squat, swing the arms, and jump forward for distance.",
      "Land softly on both feet with the knees tracking over the toes.",
      "Stick the landing before the next jump.",
    ],
    "Med Ball Pull Down": [
      "Hold a med ball overhead or at the high cable and brace the trunk.",
      "Pull the ball down toward the hips or chest with speed, then reset.",
      "Keep the ribs from flaring; the lats and trunk do the work.",
    ],
    "Band Row (speed)": [
      "Anchor the band at chest height and stand tall with arms long.",
      "Row the handles quickly to the ribs, squeezing the shoulder blades.",
      "Return under control without rounding the upper back.",
    ],
    "Hex Bar Deadlift": [
      "Stand in the hex bar with feet under hips and handles at your sides.",
      "Brace, push the floor away, and stand tall without hyperextending.",
      "Hinge the hips back to lower; keep the bar close and the spine long.",
    ],
    "Incline Barbell Bench Press": [
      "Set the bench to a modest incline and set the shoulder blades.",
      "Lower the bar to the upper chest with elbows about 45 degrees out.",
      "Press up without bouncing the bar or lifting the hips.",
    ],
    "Calf Raise - Leg Press Machine": [
      "Place the balls of the feet on the platform with the legs nearly straight.",
      "Lower the heels for a full stretch, then press through the toes.",
      "Pause briefly at the top; do not bounce out of the bottom.",
    ],
    "Single Arm Cable Row": [
      "Stand or sit tall and let the working arm reach long toward the stack.",
      "Row the handle to the hip, leading with the elbow.",
      "Keep the torso from twisting; finish all reps on one side first.",
    ],
    "Dumbbell Side Bend": [
      "Hold one dumbbell at your side and stand tall, feet under hips.",
      "Bend sideways toward the weight, then return by pulling with the opposite side.",
      "Keep the motion in the frontal plane; do not twist or lean forward.",
    ],
    "Repeated Counter Movement Jump": [
      "Dip and jump, land softly, and go straight into the next jump.",
      "Keep contacts short and the knees tracking over the toes.",
      "Stop the set if landings get loud or the knees cave in.",
    ],
    "Hands Elevated Ballistic Push-Up #1": [
      "Hands on a bench, body in one line, lower with control.",
      "Push explosively so the hands lighten or leave the bench.",
      "Land softly and keep the hips from sagging.",
    ],
    "Paused Barbell Squat": [
      "Squat to depth, then pause for a beat without relaxing the brace.",
      "Keep the bar over mid-foot and the chest tall during the pause.",
      "Drive up from the paused position without bouncing.",
    ],
    "Paused Barbell Bench Press": [
      "Lower the bar to the chest and pause briefly without sinking.",
      "Keep the shoulder blades set and the feet planted during the pause.",
      "Press from a dead stop; do not bounce the bar off the chest.",
    ],
    "Lat Pull Down - Underhand": [
      "Take an underhand grip about shoulder width.",
      "Pull the bar to the upper chest, elbows driving down.",
      "Control the return to a full hang; avoid swinging the torso.",
    ],
    "Cable Transition": [
      "Set the cable so it loads rotation, then reverse direction quickly.",
      "Turn the hips and chest together, as in a golf transition.",
      "Stay balanced and finish all reps on one side first.",
    ],
    "Band Resisted Lateral Jump": [
      "Attach a band for light lateral resistance and jump sideways.",
      "Land softly on the outside leg with the knee tracking over the toes.",
      "Stick the landing before jumping back.",
    ],
    "Dumbbell RFE Split Squat": [
      "Place the rear foot on a bench and hold dumbbells at the sides.",
      "Lower until the front thigh is about parallel, torso tall.",
      "Drive through the front heel; finish all reps on one side first.",
    ],
    "Single Arm Dumbbell Overhead Press": [
      "Hold one dumbbell at the shoulder, wrist stacked, ribs down.",
      "Press overhead without leaning away from the weight.",
      "Lock out over the shoulder, then lower with control; switch sides after the reps.",
    ],
    "Single Arm Dumbbell Row": [
      "Hinge or brace one hand on a bench and let the working arm hang.",
      "Row the dumbbell to the hip without twisting the torso.",
      "Lower under control; finish all reps on one side first.",
    ],
    "Weighted Countermovement Jump": [
      "Hold a light load, dip quickly, and jump as high as you can.",
      "Land softly with knees tracking over the toes.",
      "Keep the load light enough that the jump stays fast and quiet.",
    ],
    "Hands Elevated Ballistic Push-Up #3": [
      "Use a lower hand support than the earlier ballistic push-up variations.",
      "Lower with control, then push hard enough that the hands leave the support.",
      "Land softly and keep the body in one line.",
    ],
    "Barbell Squat": [
      "Set the bar on the upper back, brace, and squat to a depth you can own.",
      "Keep the bar over mid-foot and the knees tracking over the toes.",
      "Drive up without the hips shooting back or the chest collapsing.",
    ],
    "Lat Pull Down - Neutral Grip": [
      "Use a neutral handle and sit tall with thighs secured.",
      "Pull the handles to the upper chest, elbows driving down.",
      "Control the return until the arms are long.",
    ],
    "Lateral Jump with 1/4 Turn": [
      "Jump laterally and rotate about a quarter turn in the air.",
      "Land softly, stick the landing, and face the new direction.",
      "Keep the knee tracking over the toes on every landing.",
    ],
    "Dumbbell BFE Split Squat": [
      "Place the front foot on a small elevation and the rear foot on the floor.",
      "Lower straight down, keeping the front heel planted.",
      "Drive through the front foot; finish all reps on one side first.",
    ],
    "Pull-Up - Overhand": [
      "Take an overhand grip a bit wider than the shoulders and hang long.",
      "Pull until the chin clears the bar without kipping.",
      "Lower under control; use assistance if the reps break down.",
    ],
    "Eccentric Overload Dumbbell Overhead Press": [
      "Press the dumbbells up with both arms, or with help from the legs if needed.",
      "Lower slowly for about 3 seconds, resisting the whole way.",
      "Keep the ribs down and stop the set if the lower back arches.",
    ],
    "180 Degree Jump": [
      "Dip, jump, and rotate 180 degrees in the air.",
      "Land softly facing the opposite direction and stick the landing.",
      "Reset fully before the next jump; keep the knees tracking over the toes.",
    ],
  };

  function demoSearchUrl(name) {
    const query = String(name || "").trim() + " form demo";
    return "https://www.youtube.com/results?search_query=" + encodeURIComponent(query);
  }

  function guideFor(name) {
    const key = typeof name === "string" ? name : "";
    const cues = GUIDES[key];
    if (!cues || !cues.length) return null;
    return {
      name: key,
      cues: cues.slice(0, 3),
      demoUrl: demoSearchUrl(key),
    };
  }

  function planExerciseNames() {
    const seen = {};
    const names = [];
    PLANS.forEach((plan) => {
      (plan.exercises || []).forEach((ex) => {
        if (!ex || !ex.name || seen[ex.name]) return;
        seen[ex.name] = true;
        names.push(ex.name);
      });
    });
    return names;
  }

  function sessionWhen(session) {
    const iso = session && (session.completedAt || session.startedAt);
    if (typeof iso !== "string" || !iso) return null;
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  function doneWorkSets(ex) {
    if (!ex || !Array.isArray(ex.sets)) return [];
    return ex.sets.filter((set) => set && set.done && set.kind !== "warmup");
  }

  function setLoad(set, unit) {
    if (!set || set.weight === "" || set.weight == null) return null;
    const from = set.unit === "kg" || set.unit === "lb" ? set.unit : unit;
    return convertWeight(set.weight, from, unit);
  }

  function setAmount(set) {
    const n = Number(set && set.reps);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }

  /* One point per finished session that logged the named exercise.
     Max weight is the heaviest done work set. Volume is load × reps, or the
     reps/seconds themselves when no load was logged. Warm-up sets are ignored. */
  function chartSeries(history, exerciseName, opts) {
    const options = opts || {};
    const unit = options.unit === "kg" ? "kg" : "lb";
    const metric = options.metric === "volume" ? "volume" : "weight";
    const name = typeof exerciseName === "string" ? exerciseName : "";
    const list = Array.isArray(history) ? history : [];
    const points = [];
    for (let i = list.length - 1; i >= 0; i--) {
      const session = list[i];
      if (!session || !Array.isArray(session.exercises) || !name) continue;
      const when = sessionWhen(session);
      if (!when) continue;
      let maxWeight = null;
      let volume = 0;
      let logged = false;
      session.exercises.forEach((ex) => {
        if (!ex || ex.name !== name) return;
        doneWorkSets(ex).forEach((set) => {
          logged = true;
          const load = setLoad(set, unit);
          const amount = setAmount(set);
          if (load != null && (maxWeight == null || load > maxWeight)) maxWeight = load;
          if (ex.tracking === "check") volume += 1;
          else if (load != null && load > 0 && amount > 0) volume += load * amount;
          else if (amount > 0) volume += amount;
          else volume += 1;
        });
      });
      if (!logged) continue;
      const roundedVolume = roundWeight(volume);
      points.push({
        at: when.toISOString(),
        sessionId: typeof session.id === "string" ? session.id : "",
        maxWeight: maxWeight,
        volume: roundedVolume,
        value: metric === "volume" ? roundedVolume : maxWeight,
      });
    }
    return {
      exercise: name,
      metric: metric,
      unit: unit,
      points: points,
      empty: points.length === 0,
      single: points.length === 1,
    };
  }

  function chartExerciseNames(history) {
    const seen = {};
    const names = [];
    const list = Array.isArray(history) ? history : [];
    for (let i = list.length - 1; i >= 0; i--) {
      const session = list[i];
      if (!session || !Array.isArray(session.exercises)) continue;
      session.exercises.forEach((ex) => {
        if (!ex || typeof ex.name !== "string" || !ex.name || seen[ex.name]) return;
        if (!doneWorkSets(ex).length) return;
        seen[ex.name] = true;
        names.push(ex.name);
      });
    }
    names.sort((a, b) => a.localeCompare(b));
    return names;
  }

  function startOfWeek(date) {
    const d = date instanceof Date ? new Date(date.getTime()) : new Date(date);
    if (Number.isNaN(d.getTime())) return null;
    d.setHours(0, 0, 0, 0);
    const day = d.getDay();
    const back = day === 0 ? 6 : day - 1;
    d.setDate(d.getDate() - back);
    return d;
  }

  function addDays(date, days) {
    const d = new Date(date.getTime());
    d.setDate(d.getDate() + days);
    return d;
  }

  function weekKey(date) {
    const start = startOfWeek(date);
    if (!start) return "";
    const month = String(start.getMonth() + 1).padStart(2, "0");
    const day = String(start.getDate()).padStart(2, "0");
    return start.getFullYear() + "-" + month + "-" + day;
  }

  function parseWeekKey(key) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key || "");
    if (!match) return null;
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }

  /* Weekly streak counts consecutive Monday-start weeks with at least one workout.
     An empty current week still keeps the streak alive through last week. */
  function weeklyConsistency(history, now, weekCount) {
    const nowDate = now instanceof Date && !Number.isNaN(now.getTime()) ? now : new Date();
    const weeks = weekCount > 0 ? Math.floor(weekCount) : 8;
    const counts = {};
    (Array.isArray(history) ? history : []).forEach((session) => {
      const when = sessionWhen(session);
      if (!when) return;
      const key = weekKey(when);
      if (!key) return;
      counts[key] = (counts[key] || 0) + 1;
    });

    const thisStart = startOfWeek(nowDate);
    const recent = [];
    for (let i = weeks - 1; i >= 0; i--) {
      const start = addDays(thisStart, -7 * i);
      const key = weekKey(start);
      recent.push({ start: key, count: counts[key] || 0 });
    }

    function streakFrom(startDate) {
      let streak = 0;
      let cursor = startDate;
      while (cursor && counts[weekKey(cursor)] > 0) {
        streak += 1;
        cursor = addDays(cursor, -7);
      }
      return streak;
    }

    let current = streakFrom(thisStart);
    if (current === 0) current = streakFrom(addDays(thisStart, -7));

    let best = 0;
    const keys = Object.keys(counts).sort();
    let run = 0;
    let prev = null;
    keys.forEach((key) => {
      const start = parseWeekKey(key);
      const expected = prev ? weekKey(addDays(prev, 7)) : null;
      if (prev && expected === key) run += 1;
      else run = 1;
      if (run > best) best = run;
      prev = start;
    });

    return {
      current: current,
      best: best,
      recent: recent,
      thisWeek: counts[weekKey(thisStart)] || 0,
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
    GUIDES: GUIDES,
    demoSearchUrl: demoSearchUrl,
    guideFor: guideFor,
    planExerciseNames: planExerciseNames,
    chartSeries: chartSeries,
    chartExerciseNames: chartExerciseNames,
    weeklyConsistency: weeklyConsistency,
    weekKey: weekKey,
    TABS: TABS,
    parseTab: parseTab,
    tabHash: tabHash,
  };
});
