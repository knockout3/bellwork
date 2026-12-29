const test = require("node:test");
const assert = require("node:assert/strict");
const model = require("../model.js");

function session(id, when, exercises) {
  return {
    id: id,
    planId: "day1",
    name: "Day 1 — Legs + push",
    startedAt: when,
    completedAt: when,
    notes: "",
    restDefault: 75,
    exercises: exercises,
  };
}

function goblet(weight, reps, done, extra) {
  const set = { reps: String(reps), weight: weight, unit: "lb", done: done !== false };
  if (extra && extra.kind) set.kind = extra.kind;
  if (extra && extra.unit) set.unit = extra.unit;
  return {
    name: "Goblet squats",
    prescription: "8",
    tracking: "reps",
    note: "",
    weighted: true,
    sets: extra && extra.sets ? extra.sets : [set],
  };
}

test("every plan exercise has a shared form guide and a YouTube search demo link", () => {
  const names = model.planExerciseNames();
  assert.ok(names.length >= 80);
  assert.equal(new Set(names).size, names.length);
  names.forEach((name) => {
    const guide = model.guideFor(name);
    assert.ok(guide, name);
    assert.equal(guide.name, name);
    assert.ok(guide.cues.length >= 2 && guide.cues.length <= 3, name);
    guide.cues.forEach((cue) => {
      assert.equal(typeof cue, "string");
      assert.ok(cue.length > 12 && cue.length <= 140, name + " " + cue);
    });
    assert.match(guide.demoUrl, /^https:\/\/www\.youtube\.com\/results\?search_query=/);
    assert.doesNotMatch(guide.demoUrl, /watch\?v=/);
    const query = decodeURIComponent(guide.demoUrl.split("search_query=")[1]);
    assert.equal(query, name + " form demo");
  });
  assert.deepEqual(Object.keys(model.GUIDES).sort(), names.slice().sort());
  assert.equal(model.guideFor("Goblet squats").cues.join(" "), model.guideFor("Goblet squats").cues.join(" "));
  assert.equal(model.guideFor("Missing move"), null);
  model.PLANS.forEach((plan) => {
    plan.exercises.forEach((ex) => {
      assert.ok(model.guideFor(ex.name), plan.id + " " + ex.name);
    });
  });
});

test("chart series aggregates max weight and volume per session", () => {
  const history = [
    session("new", "2026-12-20T18:00:00.000Z", [
      goblet(40, 8, true, {
        sets: [
          { reps: "6", weight: 24, unit: "lb", done: true, kind: "warmup" },
          { reps: "8", weight: 40, unit: "lb", done: true },
          { reps: "8", weight: 35, unit: "lb", done: true },
          { reps: "8", weight: 50, unit: "lb", done: false },
        ],
      }),
    ]),
    session("old", "2026-12-10T18:00:00.000Z", [goblet(35, 8)]),
  ];

  const weight = model.chartSeries(history, "Goblet squats", { metric: "weight", unit: "lb" });
  assert.equal(weight.empty, false);
  assert.equal(weight.single, false);
  assert.equal(weight.points.length, 2);
  assert.equal(weight.points[0].sessionId, "old");
  assert.equal(weight.points[0].maxWeight, 35);
  assert.equal(weight.points[0].volume, 280);
  assert.equal(weight.points[0].value, 35);
  assert.equal(weight.points[1].sessionId, "new");
  assert.equal(weight.points[1].maxWeight, 40);
  assert.equal(weight.points[1].volume, 600);
  assert.equal(weight.points[1].value, 40);

  const volume = model.chartSeries(history, "Goblet squats", { metric: "volume", unit: "lb" });
  assert.equal(volume.points[0].value, 280);
  assert.equal(volume.points[1].value, 600);

  const kg = model.chartSeries(history, "Goblet squats", { metric: "weight", unit: "kg" });
  assert.equal(kg.points[0].maxWeight, 15.9);
  assert.equal(kg.unit, "kg");

  const missing = model.chartSeries(history, "Halos", { metric: "weight", unit: "lb" });
  assert.equal(missing.empty, true);
  assert.equal(missing.points.length, 0);

  const single = model.chartSeries([history[1]], "Goblet squats", { metric: "weight", unit: "lb" });
  assert.equal(single.single, true);
  assert.equal(single.points.length, 1);

  const bodyweight = model.chartSeries(
    [
      session("bw", "2026-12-11T18:00:00.000Z", [
        {
          name: "Push-ups",
          tracking: "reps",
          weighted: false,
          sets: [{ reps: "10", weight: "", unit: "lb", done: true }],
        },
      ]),
    ],
    "Push-ups",
    { metric: "volume", unit: "lb" }
  );
  assert.equal(bodyweight.points[0].maxWeight, null);
  assert.equal(bodyweight.points[0].volume, 10);
  assert.equal(bodyweight.points[0].value, 10);

  assert.deepEqual(model.chartExerciseNames(history), ["Goblet squats"]);
  assert.deepEqual(model.chartExerciseNames([]), []);
});

test("weekly streak counts Monday-start weeks and keeps an empty current week alive", () => {
  const now = new Date(2026, 11, 28, 15, 0, 0); // Monday
  assert.equal(now.getDay(), 1);
  assert.equal(model.weekKey(now), "2026-12-28");
  assert.equal(model.weekKey(new Date(2026, 11, 27, 12, 0, 0)), "2026-12-21");

  const empty = model.weeklyConsistency([], now, 8);
  assert.equal(empty.current, 0);
  assert.equal(empty.best, 0);
  assert.equal(empty.thisWeek, 0);
  assert.equal(empty.recent.length, 8);
  assert.ok(empty.recent.every((week) => week.count === 0));

  const history = [
    session("w0a", new Date(2026, 11, 28, 9, 0, 0).toISOString(), [goblet(35, 8)]),
    session("w0b", new Date(2026, 11, 29, 9, 0, 0).toISOString(), [goblet(35, 8)]),
    session("w1", new Date(2026, 11, 22, 9, 0, 0).toISOString(), [goblet(35, 8)]),
    session("w2", new Date(2026, 11, 16, 9, 0, 0).toISOString(), [goblet(35, 8)]),
    session("gap", new Date(2026, 11, 2, 9, 0, 0).toISOString(), [goblet(35, 8)]),
    session("old1", new Date(2026, 10, 25, 9, 0, 0).toISOString(), [goblet(35, 8)]),
    session("old2", new Date(2026, 10, 18, 9, 0, 0).toISOString(), [goblet(35, 8)]),
    session("old3", new Date(2026, 10, 11, 9, 0, 0).toISOString(), [goblet(35, 8)]),
  ];
  const weeks = model.weeklyConsistency(history, now, 8);
  assert.equal(weeks.thisWeek, 2);
  assert.equal(weeks.current, 3);
  assert.equal(weeks.best, 4);
  assert.equal(weeks.recent[weeks.recent.length - 1].count, 2);
  assert.equal(weeks.recent[weeks.recent.length - 1].start, "2026-12-28");

  const nextMonday = new Date(2027, 0, 4, 12, 0, 0);
  assert.equal(nextMonday.getDay(), 1);
  const carried = model.weeklyConsistency(history, nextMonday, 8);
  assert.equal(carried.thisWeek, 0);
  assert.equal(carried.current, 3);

  const broken = model.weeklyConsistency(history, new Date(2027, 0, 11, 12, 0, 0), 8);
  assert.equal(broken.thisWeek, 0);
  assert.equal(broken.current, 0);

  const stillAlive = model.weeklyConsistency(
    history.filter((item) => item.id !== "w0a" && item.id !== "w0b"),
    now,
    8
  );
  assert.equal(stillAlive.thisWeek, 0);
  assert.equal(stillAlive.current, 2);
  assert.equal(stillAlive.best, 4);
});

test("legacy bellwork.v1 history still sanitizes and feeds charts and streaks", () => {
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
  assert.equal(clean.history[0].exercises[0].sets[0].weight, 35);
  assert.equal(clean.settings.lastWeights["Goblet squats"].weight, 35);
  assert.equal(model.STORAGE_KEY, "bellwork.v1");

  const series = model.chartSeries(clean.history, "Goblet squats", { metric: "weight", unit: "lb" });
  assert.equal(series.single, true);
  assert.equal(series.points[0].maxWeight, 35);
  assert.equal(series.points[0].volume, 280);

  const weeks = model.weeklyConsistency(clean.history, new Date(2026, 11, 3, 12, 0, 0), 4);
  assert.equal(weeks.best, 1);
  assert.equal(weeks.current, 1);
  assert.equal(weeks.thisWeek, 1);
  assert.equal(model.nextStrengthPlanId(clean.history), "day2");
});
