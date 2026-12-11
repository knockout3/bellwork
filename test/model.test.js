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
  assert.equal(model.nextStrengthPlanId([{ planId: "full-body-30" }]), "day1");
  assert.equal(model.nextStrengthPlanId([{ planId: "full-body-30" }, { planId: "day2" }]), "day3");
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
