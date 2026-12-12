const test = require("node:test");
const assert = require("node:assert/strict");
const model = require("../model.js");

function names(planId) {
  return model.planById(planId).exercises.map((ex) => ex.name);
}

test("storage key is bellwork.v1", () => {
  assert.equal(model.STORAGE_KEY, "bellwork.v1");
});

test("strength days, warm-up, and golf plans match the program", () => {
  assert.deepEqual(names("day1"), [
    "Goblet squats",
    "Two-hand swings",
    "Reverse lunges",
    "Floor press",
    "Push-ups",
  ]);
  assert.deepEqual(
    model.planById("day1").exercises.map((ex) => ex.prescription),
    ["8", "12", "8/side", "8/side", "10"]
  );
  assert.equal(model.planById("day1").rounds, 4);
  assert.equal(model.planById("day1").restDefault, 75);
  assert.match(model.planById("day1").summary, /60–90s/);

  assert.deepEqual(names("day2"), [
    "Rows",
    "Strict press",
    "Pullovers",
    "Curls",
    "Overhead triceps extensions",
    "Halos",
  ]);
  assert.deepEqual(
    model.planById("day2").exercises.map((ex) => ex.prescription),
    ["8/side", "6/side", "10", "10", "10", "10"]
  );
  assert.equal(model.planById("day2").rounds, 4);
  assert.equal(model.planById("day2").restDefault, 75);

  assert.deepEqual(names("day3"), [
    "Cleans",
    "Clean-and-press",
    "Swings",
    "Goblet squats",
    "Suitcase carry",
  ]);
  assert.equal(model.planById("day3").rounds, 5);
  assert.equal(model.planById("day3").restDefault, 90);
  const slowSquat = model.planById("day3").exercises[3];
  assert.match(slowSquat.prescription, /3s lowering/);
  assert.equal(model.planById("day3").exercises[4].tracking, "seconds-side");
  assert.equal(model.planById("day3").exercises[4].target, 30);

  assert.deepEqual(names("kb-warmup"), [
    "Cat-cows",
    "Good mornings",
    "World's greatest stretch",
    "Halos",
    "Pause goblet squats",
    "Light swings",
  ]);
  assert.deepEqual(
    model.planById("kb-warmup").exercises.map((ex) => ex.prescription),
    ["10", "10", "8/side", "10", "8", "10"]
  );

  assert.deepEqual(names("golf-range"), [
    "Leg swings",
    "Lateral leg swings",
    "Hip stepovers",
    "Pelvis rotations",
    "Golf posture rotations",
    "Back and forward bends",
    "Arms opening and closing",
    "Arm circles",
    "Neck rotations",
  ]);
  assert.equal(model.planById("golf-mobility").name, "10-min Mobility A");
  assert.equal(model.planById("golf-mobility").exercises[0].name, "Mobility A");
  assert.equal(model.planById("golf-mobility").exercises[0].target, 10);
  assert.match(model.planById("golf-mobility").summary, /10 minutes/);
});

test("rest defaults are 75s except Day 3", () => {
  assert.equal(model.defaultRest("day1"), 75);
  assert.equal(model.defaultRest("day2"), 75);
  assert.equal(model.defaultRest("day3"), 90);
  assert.equal(model.defaultRest("kb-warmup"), 75);
  assert.equal(model.defaultRest("golf-range"), 75);
  assert.equal(model.defaultRest("missing"), 75);
});

test("strength rotation skips warm-ups and wraps after Day 3", () => {
  assert.equal(model.nextStrengthPlanId([]), "day1");
  assert.equal(model.nextStrengthPlanId([{ planId: "day1" }]), "day2");
  assert.equal(model.nextStrengthPlanId([{ planId: "kb-warmup" }, { planId: "day2" }]), "day3");
  assert.equal(model.nextStrengthPlanId([{ planId: "golf-range" }, { planId: "day3" }]), "day1");
});

test("sessions are seeded with rounds, targets, and last weight", () => {
  const day1 = model.createSession(model.planById("day1"), {
    unit: "lb",
    id: "s1",
    startedAt: "2026-12-06T12:00:00.000Z",
    lastWeights: { "Goblet squats": { weight: 35, unit: "lb" } },
  });
  assert.equal(day1.exercises[0].sets.length, 4);
  assert.equal(day1.exercises[0].sets[0].reps, "8");
  assert.equal(day1.exercises[0].sets[0].weight, 35);
  assert.equal(day1.exercises[4].weighted, false);
  assert.equal(day1.restDefault, 75);

  const day3 = model.createSession(model.planById("day3"), { unit: "kg" });
  assert.equal(day3.exercises[0].sets.length, 5);
  assert.equal(day3.exercises[4].sets[0].reps, "30");
  assert.equal(day3.restDefault, 90);

  const golf = model.createSession(model.planById("golf-range"), { unit: "lb" });
  assert.equal(golf.exercises.length, 9);
  assert.equal(golf.exercises[0].sets.length, 1);
  assert.equal(golf.exercises[0].tracking, "check");
});

test("weights convert between lb and kg", () => {
  assert.equal(model.convertWeight(35, "lb", "kg"), 15.9);
  assert.equal(model.convertWeight(16, "kg", "lb"), 35.3);
  assert.equal(model.convertWeight(24, "kg", "kg"), 24);
  assert.equal(model.convertWeight("", "lb", "kg"), null);
});

test("clock format", () => {
  assert.equal(model.formatClock(75), "1:15");
  assert.equal(model.formatClock(90), "1:30");
  assert.equal(model.formatClock(0), "0:00");
});

test("5-minute daily dumbbell matches the 7-day program", () => {
  const days = [
    {
      id: "db-mon",
      weekday: 1,
      name: "Mon — Push & Core",
      format: "emom",
      exercises: [
        ["DB floor press", "10", "reps", 10],
        ["DB dead-bug press", "8/side", "reps-side", 8],
      ],
    },
    {
      id: "db-tue",
      weekday: 2,
      name: "Tue — Hips & Glutes",
      format: "emom",
      exercises: [
        ["DB goblet squat", "10", "reps", 10],
        ["DB Romanian deadlift", "10", "reps", 10],
      ],
    },
    {
      id: "db-wed",
      weekday: 3,
      name: "Wed — Pull & Posture",
      format: "emom",
      exercises: [
        ["DB row", "8/side", "reps-side", 8],
        ["DB bent-over rear-delt fly", "12", "reps", 12],
      ],
    },
    {
      id: "db-thu",
      weekday: 4,
      name: "Thu — Golf Core & Grip",
      format: "emom",
      exercises: [
        ["DB woodchop", "8/side", "reps-side", 8],
        ["DB suitcase march", "30s/side", "seconds-side", 30],
      ],
    },
    {
      id: "db-fri",
      weekday: 5,
      name: "Fri — Full-Body Burner",
      format: "emom",
      exercises: [
        ["DB goblet thruster", "8", "reps", 8],
        ["DB alternating snatch or swing", "10", "reps", 10],
      ],
    },
    {
      id: "db-sat",
      weekday: 6,
      name: "Sat — Arms & Forearms",
      format: "emom",
      exercises: [
        ["DB hammer curl", "12", "reps", 12],
        ["DB overhead triceps extension", "12", "reps", 12],
      ],
    },
    {
      id: "db-sun",
      weekday: 0,
      name: "Sun — Mobility Reset",
      format: "flow",
      exercises: [
        ["DB goblet squat hold", "light hold", "seconds", null],
        ["DB windmill", "6/side", "reps-side", 6],
        ["DB thoracic rotation", "6/side", "reps-side", 6],
      ],
    },
  ];

  assert.equal(model.PLANS.filter((plan) => plan.group === "daily").length, 7);

  for (const day of days) {
    const plan = model.planById(day.id);
    assert.equal(plan.name, day.name);
    assert.equal(plan.group, "daily");
    assert.equal(plan.weekday, day.weekday);
    assert.equal(plan.format, day.format);
    assert.equal(plan.durationSeconds, 300);
    assert.equal(plan.rounds, 1);
    assert.equal(plan.summary, day.format === "flow" ? "5-min flow" : "5-min EMOM");
    assert.deepEqual(
      plan.exercises.map((ex) => [ex.name, ex.prescription, ex.tracking, ex.target == null ? null : ex.target]),
      day.exercises
    );
  }

  const week = [
    [13, "db-sun"],
    [14, "db-mon"],
    [15, "db-tue"],
    [16, "db-wed"],
    [17, "db-thu"],
    [18, "db-fri"],
    [19, "db-sat"],
  ];
  for (const [date, id] of week) {
    const plan = model.dailyPlanForDate(new Date(2026, 11, date, 12, 0, 0));
    assert.equal(plan.id, id);
  }
  assert.equal(new Date(2026, 11, 13, 12, 0, 0).getDay(), 0);
  assert.equal(new Date(2026, 11, 12, 12, 0, 0).getDay(), 6);
  assert.equal(model.dailyPlanForDate(new Date(2026, 11, 12, 12, 0, 0)).name, "Sat — Arms & Forearms");
});

test("Mon–Sat EMOM alternates exercises across minutes 1–5", () => {
  const pairs = [
    ["db-mon", "DB floor press", "DB dead-bug press"],
    ["db-tue", "DB goblet squat", "DB Romanian deadlift"],
    ["db-wed", "DB row", "DB bent-over rear-delt fly"],
    ["db-thu", "DB woodchop", "DB suitcase march"],
    ["db-fri", "DB goblet thruster", "DB alternating snatch or swing"],
    ["db-sat", "DB hammer curl", "DB overhead triceps extension"],
  ];
  for (const [id, a, b] of pairs) {
    const plan = model.planById(id);
    assert.equal(plan.format, "emom");
    const order = [a, b, a, b, a];
    order.forEach((name, index) => {
      const cue = model.emomCue(index * 60 * 1000, plan.exercises.length);
      assert.equal(cue.minute, index + 1);
      assert.equal(cue.done, false);
      assert.equal(cue.exerciseIndex, index % 2);
      assert.equal(plan.exercises[cue.exerciseIndex].name, name);
      assert.equal(cue.segmentRemainingMs, 60000);
      assert.equal(model.clockReadout({ mode: "emom", segmentRemainingMs: cue.segmentRemainingMs }), "1:00");
    });
    const almost = model.emomCue(4 * 60 * 1000 + 59 * 1000, 2);
    assert.equal(almost.minute, 5);
    assert.equal(almost.exerciseIndex, 0);
    assert.equal(plan.exercises[almost.exerciseIndex].name, a);
    assert.equal(model.clockReadout({ mode: "emom", segmentRemainingMs: almost.segmentRemainingMs }), "0:01");
    const done = model.emomCue(5 * 60 * 1000, 2);
    assert.equal(done.done, true);
    assert.equal(done.minute, 5);
    assert.equal(done.exerciseIndex, 0);
    assert.equal(done.segmentRemainingMs, 0);
    assert.equal(model.clockReadout({ mode: "emom", segmentRemainingMs: done.segmentRemainingMs }), "0:00");
  }

  const late = model.emomCue(59 * 1000, 2);
  assert.equal(late.minute, 1);
  assert.equal(late.exerciseIndex, 0);
  assert.equal(model.clockReadout({ mode: "emom", segmentRemainingMs: late.segmentRemainingMs }), "0:01");
  const flipped = model.emomCue(60 * 1000, 2);
  assert.equal(flipped.minute, 2);
  assert.equal(flipped.exerciseIndex, 1);
  assert.equal(model.clockReadout({ mode: "emom", segmentRemainingMs: flipped.segmentRemainingMs }), "1:00");
});

test("EMOM position follows the wall clock and ignores a stale remaining value", () => {
  const now = 5000000;
  const running = {
    mode: "emom",
    totalMs: 300000,
    segmentMs: 60000,
    running: true,
    endsAt: now + (300000 - 125000),
    remainingMs: 300000,
  };
  const snap = model.clockSnapshot(running, now, 2);
  assert.equal(snap.mode, "emom");
  assert.equal(snap.elapsedMs, 125000);
  assert.equal(snap.minute, 3);
  assert.equal(snap.exerciseIndex, 0);
  assert.equal(snap.segmentRemainingMs, 55000);
  assert.equal(snap.done, false);
  assert.equal(model.clockReadout(snap), "0:55");

  const paused = {
    mode: "emom",
    totalMs: 300000,
    segmentMs: 60000,
    running: false,
    endsAt: now,
    remainingMs: 180000,
  };
  const held = model.clockSnapshot(paused, now + 60000, 2);
  assert.equal(held.elapsedMs, 120000);
  assert.equal(held.minute, 3);
  assert.equal(held.exerciseIndex, 0);
  assert.equal(model.clockReadout(held), "1:00");
});

test("Sunday is a 5-minute flow, not an alternating EMOM", () => {
  const sun = model.planById("db-sun");
  assert.equal(sun.format, "flow");
  assert.equal(sun.exercises.length, 3);
  const start = model.flowCue(0);
  assert.equal(start.done, false);
  assert.equal(start.remainingMs, 300000);
  assert.equal(model.clockReadout({ mode: "flow", remainingMs: start.remainingMs }), "5:00");

  const now = 1500000;
  const snap = model.clockSnapshot(
    { mode: "flow", totalMs: 300000, running: true, endsAt: now + 180000, remainingMs: 300000 },
    now,
    3
  );
  assert.equal(snap.mode, "flow");
  assert.equal(snap.remainingMs, 180000);
  assert.equal(snap.done, false);
  assert.equal(model.clockReadout(snap), "3:00");

  const paused = model.clockSnapshot(
    { mode: "flow", totalMs: 300000, running: false, endsAt: now, remainingMs: 240000 },
    now + 90000,
    3
  );
  assert.equal(paused.remainingMs, 240000);
  assert.equal(model.clockReadout(paused), "4:00");
  assert.equal(model.flowCue(300000).done, true);
  assert.equal(model.clockReadout({ mode: "flow", remainingMs: 0 }), "0:00");
  assert.equal(model.clockReadout(model.clockSnapshot(
    { mode: "flow", totalMs: 300000, running: false, remainingMs: 299000 },
    0,
    3
  )), "4:59");
});

test("daily sessions prefill reps and weight, and Day 1 has no session clock", () => {
  const monday = model.createSession(model.planById("db-mon"), {
    unit: "lb",
    id: "mon",
    startedAt: "2026-12-14T12:00:00.000Z",
    lastWeights: { "DB floor press": { weight: 25, unit: "lb" } },
  });
  assert.equal(monday.clock.mode, "emom");
  assert.equal(monday.clock.running, false);
  assert.equal(monday.clock.totalMs, 300000);
  assert.equal(monday.clock.remainingMs, 300000);
  assert.equal(monday.clock.endsAt, null);
  assert.equal(monday.exercises[0].sets.length, 1);
  assert.equal(monday.exercises[0].sets[0].reps, "10");
  assert.equal(monday.exercises[0].sets[0].weight, 25);
  assert.equal(monday.exercises[0].weighted, true);
  assert.equal(monday.exercises[1].sets[0].reps, "8");
  assert.equal(monday.exercises[1].tracking, "reps-side");

  const thursday = model.createSession(model.planById("db-thu"), { unit: "kg" });
  assert.equal(thursday.exercises[1].sets[0].reps, "30");
  assert.equal(thursday.exercises[1].tracking, "seconds-side");
  assert.equal(thursday.exercises[1].weighted, true);

  const sunday = model.createSession(model.planById("db-sun"), {
    unit: "lb",
    lastWeights: { "DB goblet squat hold": { weight: 15, unit: "lb" }, "DB windmill": { weight: 10, unit: "lb" } },
  });
  assert.equal(sunday.clock.mode, "flow");
  assert.equal(sunday.clock.running, false);
  assert.equal(sunday.clock.remainingMs, 300000);
  assert.equal(sunday.exercises.length, 3);
  assert.equal(sunday.exercises[0].sets[0].reps, "");
  assert.equal(sunday.exercises[0].sets[0].weight, 15);
  assert.equal(sunday.exercises[0].weighted, true);
  assert.equal(sunday.exercises[0].tracking, "seconds");
  assert.equal(sunday.exercises[1].sets[0].reps, "6");
  assert.equal(sunday.exercises[1].sets[0].weight, 10);
  assert.equal(sunday.exercises[2].sets[0].reps, "6");

  const day1 = model.createSession(model.planById("day1"), { unit: "lb" });
  assert.equal(day1.clock, undefined);
  assert.equal(day1.exercises[0].sets.length, 4);
});

test("daily dumbbell sessions do not advance the Day 1–3 rotation", () => {
  assert.equal(model.nextStrengthPlanId([]), "day1");
  assert.equal(model.nextStrengthPlanId([{ planId: "db-mon" }]), "day1");
  assert.equal(model.nextStrengthPlanId([{ planId: "db-sun" }, { planId: "db-fri" }]), "day1");
  assert.equal(model.nextStrengthPlanId([{ planId: "db-sat" }, { planId: "day1" }]), "day2");
  assert.equal(model.nextStrengthPlanId([{ planId: "db-wed" }, { planId: "kb-warmup" }, { planId: "day2" }]), "day3");
  assert.equal(model.nextStrengthPlanId([{ planId: "db-thu" }, { planId: "golf-range" }, { planId: "day3" }]), "day1");
  for (const id of ["db-mon", "db-tue", "db-wed", "db-thu", "db-fri", "db-sat", "db-sun"]) {
    assert.equal(model.nextStrengthPlanId([{ planId: id }, { planId: "day2" }]), "day3");
  }
});

test("legacy bellwork.v1 data still loads, and a daily clock round-trips", () => {
  const legacy = {
    version: 1,
    settings: { unit: "lb", lastWeights: { "Goblet squats": { weight: 35, unit: "lb" } } },
    history: [
      {
        id: "old",
        planId: "day1",
        name: "Day 1 — Legs + push",
        startedAt: "2026-12-01T12:00:00.000Z",
        completedAt: "2026-12-01T12:40:00.000Z",
        notes: "",
        restDefault: 75,
        exercises: [
          {
            name: "Goblet squats",
            prescription: "8",
            tracking: "reps",
            note: "",
            weighted: true,
            sets: [{ reps: "8", weight: 35, unit: "lb", done: true }],
          },
        ],
      },
    ],
    active: null,
  };
  const clean = model.sanitizeState(legacy);
  assert.equal(clean.version, 1);
  assert.equal(clean.history[0].planId, "day1");
  assert.equal(clean.history[0].clock, undefined);
  assert.equal(clean.history[0].exercises[0].sets[0].weight, 35);
  assert.equal(clean.settings.lastWeights["Goblet squats"].weight, 35);
  assert.equal(model.nextStrengthPlanId(clean.history), "day2");

  const sunday = model.createSession(model.planById("db-sun"), {
    unit: "lb",
    id: "sun1",
    startedAt: "2026-12-13T15:00:00.000Z",
  });
  sunday.exercises[0].sets[0].reps = "45";
  sunday.exercises[0].sets[0].weight = 15;
  sunday.exercises[0].sets[0].done = true;
  sunday.clock.running = true;
  sunday.clock.endsAt = 9000000;
  sunday.clock.remainingMs = 200000;
  const stored = model.sanitizeState({
    version: 1,
    settings: { unit: "lb", lastWeights: {} },
    history: [],
    active: sunday,
  });
  assert.equal(stored.active.clock.mode, "flow");
  assert.equal(stored.active.clock.running, true);
  assert.equal(stored.active.clock.endsAt, 9000000);
  assert.equal(stored.active.clock.remainingMs, 200000);
  assert.equal(stored.active.clock.totalMs, 300000);
  assert.equal(stored.active.exercises[0].tracking, "seconds");
  assert.equal(stored.active.exercises[0].sets[0].reps, "45");
  assert.equal(stored.active.exercises[0].sets[0].weight, 15);
  assert.equal(stored.active.exercises[0].sets[0].done, true);
  assert.equal(stored.active.exercises[0].weighted, true);
  assert.equal(model.clockSnapshot(stored.active.clock, 9000000 - 200000, 3).remainingMs, 200000);
});

test("import keeps a real export and rejects other JSON", () => {
  const session = model.createSession(model.planById("day2"), {
    unit: "kg",
    id: "day2-session",
    startedAt: "2026-12-06T12:00:00.000Z",
  });
  session.completedAt = "2026-12-06T12:40:00.000Z";
  session.exercises[1].sets[0].weight = 16;
  session.exercises[1].sets[0].unit = "kg";
  session.exercises[1].sets[0].done = true;
  session.notes = "Easy strict press";

  const clean = model.sanitizeState({
    version: 1,
    settings: { unit: "kg", lastWeights: { "Strict press": { weight: 16, unit: "kg" } } },
    history: [session],
    active: null,
  });
  assert.equal(clean.settings.unit, "kg");
  assert.equal(clean.history[0].name, "Day 2 — Back, shoulders, arms");
  assert.equal(clean.history[0].exercises[1].sets[0].weight, 16);
  assert.equal(clean.history[0].exercises[1].sets[0].done, true);
  assert.equal(clean.history[0].notes, "Easy strict press");
  assert.equal(clean.settings.lastWeights["Strict press"].unit, "kg");

  assert.equal(model.sanitizeState(null), null);
  assert.equal(model.sanitizeState([]), null);
  assert.equal(model.sanitizeState({ version: 2 }), null);
  assert.equal(model.sanitizeState({ version: 1, history: [{ name: "" }] }).history.length, 0);
});
