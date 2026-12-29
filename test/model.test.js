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

test("strength rotation skips warm-ups, the 30-minute full body, the Muscle Freak circuit, and Fit For Golf", () => {
  assert.equal(model.nextStrengthPlanId([]), "day1");
  assert.equal(model.nextStrengthPlanId([{ planId: "day1" }]), "day2");
  assert.equal(model.nextStrengthPlanId([{ planId: "kb-warmup" }, { planId: "day2" }]), "day3");
  assert.equal(model.nextStrengthPlanId([{ planId: "golf-range" }, { planId: "day3" }]), "day1");
  assert.equal(model.nextStrengthPlanId([{ planId: "ffg-p1-a" }]), "day1");
  assert.equal(model.nextStrengthPlanId([{ planId: "ffg-p2-b" }, { planId: "ffg-p1-c" }]), "day1");
  assert.equal(model.nextStrengthPlanId([{ planId: "ffg-p3-c" }, { planId: "day2" }]), "day3");
  assert.equal(model.nextStrengthPlanId([{ planId: "day1" }, { planId: "ffg-p1-a" }]), "day2");
  assert.equal(model.nextStrengthPlanId([{ planId: "full-body-30" }]), "day1");
  assert.equal(model.nextStrengthPlanId([{ planId: "full-body-30" }, { planId: "day2" }]), "day3");
  assert.equal(model.nextStrengthPlanId([{ planId: "ffg-p1-a" }, { planId: "full-body-30" }, { planId: "day3" }]), "day1");
  assert.equal(model.nextStrengthPlanId([{ planId: "muscle-freak" }]), "day1");
  assert.equal(model.nextStrengthPlanId([{ planId: "muscle-freak" }, { planId: "day2" }]), "day3");
});

test("Full Body Kettlebell (Muscle Freak) is a standalone circuit with 9 moves, 5 rounds, and 150s rest", () => {
  assert.deepEqual(
    model.PLANS.filter((plan) => plan.group === "days").map((plan) => plan.id),
    ["day1", "day2", "day3"]
  );
  const plan = model.planById("muscle-freak");
  assert.ok(plan);
  assert.equal(plan.group, "standalone");
  assert.equal(plan.name, "Full Body Kettlebell (Muscle Freak)");
  assert.equal(plan.rounds, 5);
  assert.equal(plan.restDefault, 150);
  assert.equal(model.defaultRest("muscle-freak"), 150);
  assert.match(plan.summary, /one kettlebell/);
  assert.equal(plan.cue, "Drive from the hips on the swings and cleans.");
  assert.equal(plan.emom, undefined);
  assert.deepEqual(names("muscle-freak"), [
    "Rows",
    "Cleans",
    "Swings",
    "Goblet squats",
    "Biceps curls",
    "Triceps extensions",
    "Pullovers",
    "Alternating halos",
    "Push-ups",
  ]);
  assert.equal(plan.exercises.length, 9);
  assert.deepEqual(
    plan.exercises.map((ex) => ex.target),
    [5, 5, 5, 5, 5, 5, 5, 10, 10]
  );
  assert.deepEqual(
    plan.exercises.map((ex) => ex.prescription),
    ["5", "5", "5", "5", "5", "5", "5", "10", "10"]
  );
  plan.exercises.forEach((ex) => {
    assert.equal(ex.tracking, "reps");
    assert.doesNotMatch(ex.prescription, /side/i);
  });
  assert.equal(plan.exercises[8].weighted, false);

  const session = model.createSession(plan, {
    unit: "lb",
    id: "mf-1",
    startedAt: "2026-12-29T12:00:00.000Z",
  });
  assert.equal(session.planId, "muscle-freak");
  assert.equal(session.restDefault, 150);
  assert.equal(session.exercises.length, 9);
  session.exercises.forEach((ex, index) => {
    assert.equal(ex.sets.length, 5);
    assert.equal(ex.sets[0].reps, String(plan.exercises[index].target));
  });
  assert.equal(session.exercises[0].tracking, "reps");
  assert.equal(session.exercises[1].tracking, "reps");
  assert.equal(session.exercises[8].weighted, false);
});

test("30-minute full body is a standalone EMOM and does not replace the training days", () => {
  assert.deepEqual(
    model.PLANS.filter((plan) => plan.group === "days").map((plan) => plan.id),
    ["day1", "day2", "day3"]
  );
  const plan = model.planById("full-body-30");
  assert.equal(plan.group, "standalone");
  assert.equal(plan.name, "30-Minute Full Body");
  assert.equal(plan.rounds, 5);
  assert.equal(plan.restDefault, 60);
  assert.equal(plan.emom.interval, 60);
  assert.equal(plan.emom.roundMinutes, 6);
  assert.match(plan.summary, /EMOM/);
  assert.match(plan.summary, /one kettlebell/);
  assert.deepEqual(names("full-body-30"), [
    "Push-ups",
    "Two-hand swings",
    "Goblet squats",
    "Rows",
    "Two-hand press",
  ]);
  assert.deepEqual(
    plan.exercises.map((ex) => ex.prescription),
    ["10", "10", "10", "5/side", "10"]
  );
  assert.deepEqual(
    plan.exercises.map((ex) => ex.minute),
    [1, 2, 3, 4, 5]
  );
  assert.equal(plan.exercises[0].weighted, false);
  assert.equal(plan.exercises[0].target, 10);
  assert.equal(plan.exercises[3].tracking, "reps-side");
  assert.equal(plan.exercises[3].target, 5);
  assert.match(plan.exercises[1].note, /two-handed/);
  assert.match(plan.exercises[2].note, /chest/);
  assert.match(plan.exercises[3].note, /each side/);
  assert.match(plan.exercises[4].note, /overhead/);
  assert.deepEqual(model.circuitStations(plan), [
    { minute: 1, name: "Push-ups", detail: "10 reps" },
    { minute: 2, name: "Two-hand swings", detail: "10 reps" },
    { minute: 3, name: "Goblet squats", detail: "10 reps" },
    { minute: 4, name: "Rows", detail: "5/side" },
    { minute: 5, name: "Two-hand press", detail: "10 reps" },
    { minute: 6, name: "Rest", detail: "Full minute" },
  ]);
  assert.equal(model.defaultRest("full-body-30"), 60);
  assert.equal(model.defaultRest("day1"), 75);
  assert.equal(model.defaultRest("day3"), 90);

  const session = model.createSession(plan, {
    unit: "lb",
    id: "emom-1",
    startedAt: "2026-12-11T12:00:00.000Z",
    lastWeights: { "Two-hand swings": { weight: 35, unit: "lb" }, "Strict press": { weight: 24, unit: "lb" } },
  });
  assert.equal(session.planId, "full-body-30");
  assert.equal(session.restDefault, 60);
  assert.equal(session.exercises.length, 5);
  assert.equal(session.exercises[0].sets.length, 5);
  assert.equal(session.exercises[0].sets[0].reps, "10");
  assert.equal(session.exercises[0].weighted, false);
  assert.equal(session.exercises[1].sets[0].weight, 35);
  assert.equal(session.exercises[1].sets[0].reps, "10");
  assert.equal(session.exercises[3].sets[0].reps, "5");
  assert.equal(session.exercises[3].tracking, "reps-side");
  assert.equal(session.exercises[4].weighted, true);
  assert.equal(session.exercises[4].sets[0].weight, "");

  assert.deepEqual(model.emomPosition(0, plan), {
    elapsed: 0,
    total: 1800,
    done: false,
    round: 1,
    rounds: 5,
    minute: 1,
    minutes: 6,
    remaining: 60,
    resting: false,
    name: "Push-ups",
  });
  assert.equal(model.emomPosition(59, plan).minute, 1);
  assert.equal(model.emomPosition(59, plan).remaining, 1);
  const swings = model.emomPosition(60, plan);
  assert.equal(swings.round, 1);
  assert.equal(swings.minute, 2);
  assert.equal(swings.remaining, 60);
  assert.equal(swings.name, "Two-hand swings");
  assert.equal(model.emomPosition(3 * 60, plan).name, "Rows");
  const rest = model.emomPosition(5 * 60, plan);
  assert.equal(rest.minute, 6);
  assert.equal(rest.name, "Rest");
  assert.equal(rest.resting, true);
  assert.equal(rest.remaining, 60);
  const round2 = model.emomPosition(6 * 60, plan);
  assert.equal(round2.round, 2);
  assert.equal(round2.minute, 1);
  assert.equal(round2.name, "Push-ups");
  const done = model.emomPosition(30 * 60, plan);
  assert.equal(done.done, true);
  assert.equal(done.remaining, 0);
  assert.equal(done.round, 5);
  assert.equal(done.name, "Done");
  assert.equal(model.emomPosition(30 * 60 + 15, plan).done, true);
  assert.equal(model.emomPosition(-4, plan).elapsed, 0);
  assert.equal(model.circuitStations(model.planById("day1")), null);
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

test("version migrations run before v1 validation and unknown versions stay rejected", () => {
  assert.equal(model.applyMigrations({ version: 1, settings: { unit: "lb" } }).version, 1);
  assert.equal(model.applyMigrations({ version: 2 }), null);
  assert.equal(model.sanitizeState({ version: "1" }), null);

  const migrated = model.sanitizeState(
    { version: 2, settings: { unit: "kg", lastWeights: {} }, history: [], active: null },
    {
      2: (data) => ({
        version: 1,
        settings: data.settings,
        history: data.history,
        active: data.active,
      }),
    }
  );
  assert.equal(migrated.version, 1);
  assert.equal(migrated.settings.unit, "kg");
  assert.equal(model.sanitizeState({ version: 3 }, { 3: () => ({ version: 3 }) }), null);
});

test("backup reminder stays quiet until workouts need an export", () => {
  const now = Date.UTC(2026, 11, 12);
  assert.equal(model.backupReminder(null, now, false), "");
  assert.match(model.backupReminder(null, now, true), /No backup yet/);
  assert.equal(model.backupReminder(String(now - 2 * 86400000), now, true), "");
  assert.match(model.backupReminder(String(now - model.BACKUP_STALE_MS), now, true), /14 days ago/);
  assert.equal(model.EXPORT_STORAGE_KEY, "bellwork.exportedAt");
  assert.equal(model.CORRUPT_STORAGE_KEY, "bellwork.v1.corrupt");
  assert.equal(model.EMOM_STORAGE_KEY, "bellwork.emom");
});

test("emom clock starts, pauses, resumes, restarts, and resets", () => {
  const t0 = 1_700_000_000_000;
  let clock = model.emomStart(null, t0, false);
  assert.equal(clock.running, true);
  assert.equal(clock.startedAt, t0);
  assert.equal(clock.banked, 0);
  assert.equal(clock.armed, false);
  assert.equal(model.emomStart(clock, t0 + 5000, false).startedAt, t0);

  clock = model.emomPause(clock, t0 + 12500);
  assert.equal(clock.running, false);
  assert.equal(clock.startedAt, 0);
  assert.equal(clock.armed, false);
  assert.equal(clock.banked, 12.5);
  assert.equal(model.emomPause(clock, t0 + 20000).banked, 12.5);

  clock = model.emomResume(clock, t0 + 20000);
  assert.equal(clock.running, true);
  assert.equal(clock.banked, 12.5);
  assert.equal(model.emomElapsedSeconds(clock, t0 + 20000), 12.5);
  assert.equal(model.emomElapsedSeconds(clock, t0 + 23000), 15.5);

  clock = model.emomRestart(clock, t0 + 30000);
  assert.equal(clock.running, true);
  assert.equal(clock.banked, 0);
  assert.equal(clock.mark, "");
  assert.equal(clock.startedAt, t0 + 30000);

  assert.deepEqual(model.emomReset(), {
    running: false,
    banked: 0,
    startedAt: 0,
    mark: "",
    armed: false,
  });
});

test("emom reload restores running wall time and a paused clock", () => {
  const plan = model.planById("full-body-30");
  const t0 = 1_700_000_000_000;
  let clock = model.emomStart(null, t0, false);
  clock = model.emomSync(clock, model.emomPosition(0, plan)).clock;
  const saved = model.serializeEmomClock(clock, "sess-a");

  const restored = model.emomRestore(saved, "sess-a");
  assert.equal(restored.running, true);
  assert.equal(restored.startedAt, t0);
  assert.equal(restored.armed, true);
  const elapsed = model.emomElapsedSeconds(restored, t0 + 125000);
  assert.ok(Math.abs(elapsed - 125) < 0.001);
  const pos = model.emomPosition(elapsed, plan);
  assert.equal(pos.minute, 3);
  assert.equal(pos.round, 1);
  assert.equal(pos.name, "Goblet squats");

  const paused = model.emomPause(model.emomStart(null, t0, false), t0 + 40000);
  const pausedSaved = model.serializeEmomClock(paused, "sess-a");
  const pausedAgain = model.emomRestore(pausedSaved, "sess-a");
  assert.equal(pausedAgain.running, false);
  assert.equal(pausedAgain.banked, 40);
  assert.equal(model.emomElapsedSeconds(pausedAgain, t0 + 90000), 40);

  assert.equal(model.emomRestore(saved, "sess-b").running, false);
  assert.equal(model.emomRestore(saved, "sess-b").banked, 0);
  assert.equal(model.emomRestore(null, "sess-a").banked, 0);
});

test("emom chime arms on the current minute and skips a stale boundary", () => {
  const plan = model.planById("full-body-30");
  let clock = model.emomStart(null, 1_000, false);
  let sync = model.emomSync(clock, model.emomPosition(0, plan));
  assert.equal(sync.chime, false);
  assert.equal(sync.notice, null);
  assert.equal(sync.clock.armed, true);
  assert.equal(sync.clock.mark, "1:1");
  clock = sync.clock;

  sync = model.emomSync(clock, model.emomPosition(59, plan));
  assert.equal(sync.chime, false);
  clock = sync.clock;

  sync = model.emomSync(clock, model.emomPosition(60, plan));
  assert.equal(sync.chime, true);
  assert.equal(sync.notice.kind, "station");
  assert.match(sync.notice.text, /Two-hand swings/);
  clock = sync.clock;

  sync = model.emomSync(clock, model.emomPosition(4 * 60, plan));
  assert.equal(sync.chime, false);
  assert.equal(sync.notice.kind, "skipped");
  assert.equal(sync.notice.minutes, 3);
  assert.match(sync.notice.text, /Skipped 3 minutes/);
  clock = sync.clock;
  assert.equal(clock.mark, "1:5");

  const nearEnd = model.emomSync(clock, model.emomPosition(29 * 60 + 59, plan)).clock;
  sync = model.emomSync(nearEnd, model.emomPosition(30 * 60, plan));
  assert.equal(sync.chime, true);
  assert.equal(sync.notice.kind, "done");
  assert.equal(sync.clock.running, false);
  assert.equal(sync.clock.armed, false);
  assert.equal(sync.clock.banked, 1800);

  const paused = model.emomPause(model.emomStart(null, 5_000, false), 8_000);
  sync = model.emomSync(paused, model.emomPosition(60, plan));
  assert.equal(sync.chime, false);
  assert.equal(sync.clock.running, false);
});

test("storage events keep the clock unless the session or its own record changed", () => {
  const running = {
    sessionId: "sess-a",
    running: true,
    banked: 0,
    startedAt: 50_000,
    mark: "1:2",
    armed: true,
  };

  const sameWorkout = model.emomOnStorage({
    key: model.STORAGE_KEY,
    activeSessionId: "sess-a",
    nextSessionId: "sess-a",
  });
  assert.equal(sameWorkout.reloadWorkout, true);
  assert.equal(sameWorkout.keepClock, true);

  const replaced = model.emomOnStorage({
    key: model.STORAGE_KEY,
    activeSessionId: "sess-a",
    nextSessionId: "sess-b",
  });
  assert.equal(replaced.keepClock, false);

  const unrelated = model.emomOnStorage({
    key: model.EMOM_STORAGE_KEY,
    saved: { ...running, sessionId: "sess-b" },
    activeSessionId: "sess-a",
    nextSessionId: "sess-a",
  });
  assert.equal(unrelated.ignore, true);
  assert.equal(unrelated.clock, null);

  const adopted = model.emomOnStorage({
    key: model.EMOM_STORAGE_KEY,
    saved: running,
    activeSessionId: "sess-a",
    nextSessionId: "sess-a",
  });
  assert.equal(adopted.ignore, false);
  assert.equal(adopted.clock.running, true);
  assert.equal(adopted.clock.mark, "1:2");

  const cleared = model.emomOnStorage({
    key: model.EMOM_STORAGE_KEY,
    saved: null,
    activeSessionId: "sess-a",
    nextSessionId: "sess-a",
  });
  assert.equal(cleared.ignore, false);
  assert.equal(cleared.clock.running, false);
  assert.equal(cleared.clock.banked, 0);

  const otherKey = model.emomOnStorage({
    key: model.EXPORT_STORAGE_KEY,
    activeSessionId: "sess-a",
    nextSessionId: "sess-a",
  });
  assert.equal(otherKey.ignore, true);
  assert.equal(otherKey.keepClock, true);
});
