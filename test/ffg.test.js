const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const model = require("../model.js");

const root = path.join(__dirname, "..");
const read = (name) => fs.readFileSync(path.join(root, name), "utf8");

const NAMES = {
  "ffg-p1-a": [
    "Dynamic Warm-Up A",
    "Countermovement Jump (CMJ)",
    "Band Transition (speed)",
    "Hands Elevated Ballistic Push-Up #2",
    "Barbell Heels Elevated Full Squat",
    "Barbell Bench Press",
    "Lat Pull Down - Overhand",
    "Downward Cable Rotation",
  ],
  "ffg-p1-b": [
    "Dynamic Warm-Up B",
    "Alternate Lateral Jump",
    "Band Rotation (speed)",
    "Band Chest Press (speed)",
    "Barbell Split Squat",
    "Pull-Up - Underhand",
    "Dumbbell Overhead Press",
    "Ab Wheel Rollout",
  ],
  "ffg-p1-c": [
    "Dynamic Warm-Up C",
    "Broad Jump",
    "Med Ball Pull Down",
    "Band Row (speed)",
    "Hex Bar Deadlift",
    "Incline Barbell Bench Press",
    "Calf Raise - Leg Press Machine",
    "Single Arm Cable Row",
    "Dumbbell Side Bend",
  ],
  "ffg-p2-a": [
    "Dynamic Warm-Up A",
    "Repeated Counter Movement Jump",
    "Med Ball Pull Down",
    "Hands Elevated Ballistic Push-Up #1",
    "Paused Barbell Squat",
    "Paused Barbell Bench Press",
    "Lat Pull Down - Underhand",
    "Cable Transition",
  ],
  "ffg-p2-b": [
    "Dynamic Warm-Up B",
    "Band Resisted Lateral Jump",
    "Band Rotation (speed)",
    "Band Chest Press (speed)",
    "Dumbbell RFE Split Squat",
    "Pull-Up - Underhand",
    "Single Arm Dumbbell Overhead Press",
    "Ab Wheel Rollout",
  ],
  "ffg-p2-c": [
    "Dynamic Warm-Up C",
    "Broad Jump",
    "Med Ball Pull Down",
    "Band Row (speed)",
    "Hex Bar Deadlift",
    "Incline Barbell Bench Press",
    "Calf Raise - Leg Press Machine",
    "Single Arm Dumbbell Row",
    "Dumbbell Side Bend",
  ],
  "ffg-p3-a": [
    "Dynamic Warm-Up A",
    "Weighted Countermovement Jump",
    "Med Ball Pull Down",
    "Hands Elevated Ballistic Push-Up #3",
    "Barbell Squat",
    "Barbell Bench Press",
    "Lat Pull Down - Neutral Grip",
    "Downward Cable Rotation",
  ],
  "ffg-p3-b": [
    "Dynamic Warm-Up B",
    "Lateral Jump with 1/4 Turn",
    "Band Rotation (speed)",
    "Band Chest Press (speed)",
    "Dumbbell BFE Split Squat",
    "Pull-Up - Overhand",
    "Eccentric Overload Dumbbell Overhead Press",
    "Ab Wheel Rollout",
  ],
  "ffg-p3-c": [
    "Dynamic Warm-Up C",
    "180 Degree Jump",
    "Med Ball Pull Down",
    "Band Row (speed)",
    "Hex Bar Deadlift",
    "Incline Barbell Bench Press",
    "Calf Raise - Leg Press Machine",
    "Dumbbell Side Bend",
    "Single Arm Dumbbell Row",
  ],
};

/* Source program: one warm-up set, then two work sets. Phase 3 repeats of these
   lifts drop the warm-up set, so this is keyed by workout. */
const WARMUP_THEN_TWO = {
  "ffg-p1-a": ["Barbell Heels Elevated Full Squat", "Barbell Bench Press"],
  "ffg-p1-b": ["Barbell Split Squat"],
  "ffg-p1-c": ["Hex Bar Deadlift", "Incline Barbell Bench Press"],
  "ffg-p2-b": ["Dumbbell RFE Split Squat"],
};

const THREE_WORK = {
  "ffg-p2-a": ["Paused Barbell Squat", "Paused Barbell Bench Press"],
  "ffg-p2-b": ["Pull-Up - Underhand"],
  "ffg-p2-c": ["Hex Bar Deadlift", "Incline Barbell Bench Press"],
  "ffg-p3-a": ["Barbell Squat", "Barbell Bench Press"],
  "ffg-p3-b": ["Dumbbell BFE Split Squat", "Pull-Up - Overhand"],
  "ffg-p3-c": ["Hex Bar Deadlift", "Incline Barbell Bench Press"],
};

const CIRCUITS = {
  "ffg-p1-a": [["Countermovement Jump (CMJ)", "Band Transition (speed)", "Hands Elevated Ballistic Push-Up #2"]],
  "ffg-p1-b": [
    ["Alternate Lateral Jump", "Band Rotation (speed)", "Band Chest Press (speed)"],
    ["Dumbbell Overhead Press", "Ab Wheel Rollout"],
  ],
  "ffg-p1-c": [["Broad Jump", "Med Ball Pull Down", "Band Row (speed)"]],
  "ffg-p2-a": [["Repeated Counter Movement Jump", "Med Ball Pull Down", "Hands Elevated Ballistic Push-Up #1"]],
  "ffg-p2-b": [
    ["Band Resisted Lateral Jump", "Band Rotation (speed)", "Band Chest Press (speed)"],
    ["Single Arm Dumbbell Overhead Press", "Ab Wheel Rollout"],
  ],
  "ffg-p2-c": [["Broad Jump", "Med Ball Pull Down", "Band Row (speed)"]],
  "ffg-p3-a": [["Weighted Countermovement Jump", "Med Ball Pull Down", "Hands Elevated Ballistic Push-Up #3"]],
  "ffg-p3-b": [
    ["Lateral Jump with 1/4 Turn", "Band Rotation (speed)", "Band Chest Press (speed)"],
    ["Eccentric Overload Dumbbell Overhead Press", "Ab Wheel Rollout"],
  ],
  "ffg-p3-c": [["180 Degree Jump", "Med Ball Pull Down", "Band Row (speed)"]],
};

const SIDE = new Set([
  "Band Transition (speed)",
  "Alternate Lateral Jump",
  "Band Rotation (speed)",
  "Barbell Split Squat",
  "Downward Cable Rotation",
  "Dumbbell RFE Split Squat",
  "Single Arm Dumbbell Overhead Press",
  "Cable Transition",
  "Single Arm Dumbbell Row",
  "Dumbbell Side Bend",
  "Single Arm Cable Row",
  "Band Resisted Lateral Jump",
  "Lateral Jump with 1/4 Turn",
  "Dumbbell BFE Split Squat",
]);

function plans() {
  return model.PLANS.filter((plan) => plan.group === "ffg");
}

function byId(id) {
  const plan = model.planById(id);
  assert.ok(plan, id);
  return plan;
}

function isBodyweight(name) {
  if (name === "Weighted Countermovement Jump") return false;
  return /Jump|Ballistic|Band |Pull-Up|Ab Wheel|Dynamic Warm-Up/.test(name);
}

function bucket(ex) {
  if (ex.tracking === "check") return "check";
  if (ex.block && /Overhead Press|Ab Wheel/.test(ex.name)) return "accessory";
  if (ex.block) return "power";
  if (/Squat|Bench Press|Deadlift|Pull-Up/.test(ex.name)) return "main";
  return "accessory";
}

function targets(ex) {
  return (ex.sets || []).map((set) => set.target);
}

function workTargets(ex) {
  return (ex.sets || []).filter((set) => set.kind !== "warmup").map((set) => set.target);
}

/* Rough gym clock: 10 min optional warm-up, a few seconds per rep, the programmed
   rest between sets, and a short transition. Used to keep a session near 30 min. */
function estimateMinutes(plan, withWarmup) {
  let seconds = withWarmup ? 600 : 0;
  plan.exercises.forEach((ex) => {
    if (ex.tracking === "check") return;
    ex.sets.forEach((set) => {
      const reps = set.target;
      seconds += ex.tracking === "reps-side" ? 12 + reps * 4 : 12 + reps * 2;
    });
    if (ex.restSeconds && ex.sets.length > 1) seconds += ex.restSeconds * (ex.sets.length - 1);
    seconds += 12;
  });
  return seconds / 60;
}

test("Fit For Golf is nine workouts beside the kettlebell rotation", () => {
  assert.equal(model.STORAGE_KEY, "bellwork.v1");
  assert.equal(model.FIT_FOR_GOLF.name, "Fit For Golf — 30 Minute Gym");
  assert.match(model.FIT_FOR_GOLF.description, /30 minutes/);
  assert.deepEqual(
    model.PLANS.slice(0, 8).map((plan) => plan.id),
    ["day1", "day2", "day3", "full-body-30", "muscle-freak", "kb-warmup", "golf-range", "golf-mobility"]
  );
  assert.deepEqual(
    model.PLANS.filter((plan) => plan.group === "days").map((plan) => plan.id),
    ["day1", "day2", "day3"]
  );
  assert.deepEqual(
    plans().map((plan) => plan.id),
    ["ffg-p1-a", "ffg-p1-b", "ffg-p1-c", "ffg-p2-a", "ffg-p2-b", "ffg-p2-c", "ffg-p3-a", "ffg-p3-b", "ffg-p3-c"]
  );
  plans().forEach((plan) => {
    const weeks = plan.phase === 1 ? "1–4" : plan.phase === 2 ? "5–8" : "9–12";
    assert.equal(plan.weeks, weeks);
    assert.equal(plan.summary, "Weeks " + weeks + " · ~30 min");
    assert.equal(plan.name, "Phase " + plan.phase + " — Workout " + plan.workout);
    assert.equal(plan.exercises.length, plan.workout === "C" ? 9 : 8);
  });
});

test("all nine workouts match the program names, warm-ups, and supersets", () => {
  Object.entries(NAMES).forEach(([id, names]) => {
    const plan = byId(id);
    assert.deepEqual(
      plan.exercises.map((ex) => ex.name),
      names,
      id
    );
    const warmup = plan.exercises[0];
    assert.equal(warmup.name, "Dynamic Warm-Up " + plan.workout);
    assert.equal(warmup.tracking, "check");
    assert.equal(warmup.optional, true);
    assert.equal(warmup.step, "W");
    assert.equal(warmup.weighted, false);
    assert.equal(warmup.restSeconds, undefined);
    assert.match(warmup.note, /16 exercises & guided video/);
    assert.match(warmup.prescription, /optional/);

    const circuits = CIRCUITS[id];
    const grouped = [];
    plan.exercises.forEach((ex) => {
      if (!ex.block) return;
      const last = grouped[grouped.length - 1];
      if (last && last.block === ex.block) last.names.push(ex.name);
      else grouped.push({ block: ex.block, names: [ex.name], items: [ex.blockItem], label: ex.blockLabel });
      if (last && last.block === ex.block) last.items.push(ex.blockItem);
    });
    assert.equal(grouped.length, circuits.length, id);
    grouped.forEach((group, index) => {
      assert.deepEqual(group.names, circuits[index], id);
      assert.equal(group.label, "Superset · 2 sets as a circuit");
      assert.deepEqual(group.items, circuits[index].map((_, i) => "ABC"[i]));
      const members = plan.exercises.filter((ex) => ex.block === group.block);
      members.forEach((ex) => {
        assert.equal(ex.restSeconds, 30, ex.name);
        assert.equal(ex.sets.length, 2, ex.name);
        assert.deepEqual(
          ex.sets.map((set) => set.kind),
          ["work", "work"],
          ex.name
        );
      });
    });
  });
});

test("warm-up sets, work sets, rep targets, and rests stay inside the program", () => {
  plans().forEach((plan) => {
    const warmupNames = WARMUP_THEN_TWO[plan.id] || [];
    const threeNames = THREE_WORK[plan.id] || [];
    plan.exercises.forEach((ex) => {
      assert.ok(ex.prescription, ex.name);
      assert.ok(ex.prescription.length <= 40, ex.prescription);
      assert.ok(ex.name.length <= 80, ex.name);
      assert.ok((ex.note || "").length <= 120, ex.name);
      if (ex.tracking === "check") return;

      const kinds = ex.sets.map((set) => set.kind);
      const reps = targets(ex);
      assert.ok(reps.every((n) => Number.isInteger(n) && n > 0), ex.name + " " + reps.join(","));
      const kind = bucket(ex);
      if (kind === "power") {
        reps.forEach((n) => assert.ok(n >= 4 && n <= 6, ex.name + " power " + n));
      } else if (kind === "accessory") {
        reps.forEach((n) => assert.ok(n >= 8 && n <= 12, ex.name + " accessory " + n));
      } else {
        workTargets(ex).forEach((n) => assert.ok(n >= 5 && n <= 8, ex.name + " main " + n));
        ex.sets.filter((set) => set.kind === "warmup").forEach((set) => {
          assert.ok(set.target >= 4 && set.target <= 8, ex.name);
          assert.ok(set.target <= ex.target, ex.name);
        });
      }

      if (warmupNames.includes(ex.name)) {
        assert.deepEqual(kinds, ["warmup", "work", "work"], ex.name);
        assert.match(ex.prescription, /^1 warm-up, then 2 work sets/);
        assert.equal(ex.restSeconds, 75, ex.name);
      } else if (threeNames.includes(ex.name)) {
        assert.deepEqual(kinds, ["work", "work", "work"], ex.name);
        assert.match(ex.prescription, /^3 work sets/);
        assert.equal(ex.restSeconds, 60, ex.name);
      } else if (ex.block) {
        assert.match(ex.prescription, /^2 sets · /);
      } else {
        assert.deepEqual(kinds, ["work", "work"], ex.name);
        assert.match(ex.prescription, /^2 work sets/);
        assert.equal(ex.restSeconds, kind === "main" ? 75 : 45, ex.name);
      }

      assert.equal(ex.tracking, SIDE.has(ex.name) ? "reps-side" : "reps", ex.name);
      assert.equal(ex.weighted, !isBodyweight(ex.name), ex.name);
      if (SIDE.has(ex.name)) assert.match(ex.prescription, /\/side$/);
    });

    const minutes = estimateMinutes(plan, true);
    assert.ok(minutes >= 24 && minutes <= 32, plan.id + " " + minutes.toFixed(1));
    const skipped = estimateMinutes(plan, false);
    assert.ok(skipped >= 14 && skipped <= 22, plan.id + " skipped " + skipped.toFixed(1));
  });
});

test("compound reps progress from phase 1 to phase 3", () => {
  function work(id, name) {
    const ex = byId(id).exercises.find((item) => item.name === name);
    assert.ok(ex, id + " " + name);
    return ex.target;
  }
  assert.equal(work("ffg-p1-a", "Barbell Heels Elevated Full Squat"), 8);
  assert.equal(work("ffg-p2-a", "Paused Barbell Squat"), 6);
  assert.equal(work("ffg-p3-a", "Barbell Squat"), 5);
  assert.equal(work("ffg-p1-a", "Barbell Bench Press"), 8);
  assert.equal(work("ffg-p2-a", "Paused Barbell Bench Press"), 6);
  assert.equal(work("ffg-p3-a", "Barbell Bench Press"), 5);
  assert.equal(work("ffg-p1-c", "Hex Bar Deadlift"), 8);
  assert.equal(work("ffg-p2-c", "Hex Bar Deadlift"), 6);
  assert.equal(work("ffg-p3-c", "Hex Bar Deadlift"), 5);
  assert.equal(work("ffg-p1-c", "Incline Barbell Bench Press"), 8);
  assert.equal(work("ffg-p2-c", "Incline Barbell Bench Press"), 6);
  assert.equal(work("ffg-p3-c", "Incline Barbell Bench Press"), 5);
  assert.equal(work("ffg-p1-b", "Pull-Up - Underhand"), 8);
  assert.equal(work("ffg-p2-b", "Pull-Up - Underhand"), 6);
  assert.equal(work("ffg-p3-b", "Pull-Up - Overhand"), 5);
  assert.equal(work("ffg-p1-b", "Barbell Split Squat"), 8);
  assert.equal(work("ffg-p2-b", "Dumbbell RFE Split Squat"), 6);
  assert.equal(work("ffg-p3-b", "Dumbbell BFE Split Squat"), 5);

  const p1Squat = byId("ffg-p1-a").exercises.find((ex) => ex.name === "Barbell Heels Elevated Full Squat");
  assert.deepEqual(targets(p1Squat), [6, 8, 8]);
  const p2Split = byId("ffg-p2-b").exercises.find((ex) => ex.name === "Dumbbell RFE Split Squat");
  assert.deepEqual(targets(p2Split), [5, 6, 6]);
  ["ffg-p1-c", "ffg-p2-c", "ffg-p3-c"].forEach((id) => {
    const calf = byId(id).exercises.find((ex) => ex.name === "Calf Raise - Leg Press Machine");
    assert.deepEqual(targets(calf), [12, 12]);
  });
});

test("logged reps are seeded targets and stay editable", () => {
  const session = model.createSession(byId("ffg-p1-a"), {
    unit: "lb",
    id: "ffg-session",
    startedAt: "2026-12-12T15:00:00.000Z",
    lastWeights: { "Barbell Heels Elevated Full Squat": { weight: 185, unit: "lb" } },
  });
  const jump = session.exercises[1];
  assert.equal(jump.sets[0].reps, "5");
  assert.equal(jump.sets[1].reps, "5");
  assert.equal(jump.weighted, false);
  assert.equal(jump.block, "c1");
  jump.sets[0].reps = "4";

  const squat = session.exercises[4];
  assert.equal(squat.sets[0].kind, "warmup");
  assert.equal(squat.sets[0].reps, "6");
  assert.equal(squat.sets[0].weight, "");
  assert.equal(squat.sets[1].reps, "8");
  assert.equal(squat.sets[1].kind, undefined);
  assert.equal(squat.sets[1].weight, 185);
  assert.equal(squat.sets[2].weight, 185);
  squat.sets[1].reps = "7";
  squat.sets[1].weight = 195;
  squat.sets[1].done = true;
  session.exercises[0].skipped = true;

  const clean = model.sanitizeState({
    version: 1,
    settings: { unit: "lb", lastWeights: {} },
    history: [],
    active: session,
  });
  assert.equal(clean.version, 1);
  assert.equal(clean.active.planId, "ffg-p1-a");
  assert.equal(clean.active.exercises[1].sets[0].reps, "4");
  assert.equal(clean.active.exercises[4].sets[0].kind, "warmup");
  assert.equal(clean.active.exercises[4].sets[0].reps, "6");
  assert.equal(clean.active.exercises[4].sets[0].weight, "");
  assert.equal(clean.active.exercises[4].sets[1].reps, "7");
  assert.equal(clean.active.exercises[4].sets[1].weight, 195);
  assert.equal(clean.active.exercises[4].sets[1].done, true);
  assert.equal(clean.active.exercises[0].optional, true);
  assert.equal(clean.active.exercises[0].skipped, true);
  assert.equal(clean.active.exercises[1].blockLabel, "Superset · 2 sets as a circuit");
  assert.equal(clean.active.exercises[2].blockItem, "B");
  assert.equal(clean.active.exercises[4].restSeconds, 75);

  plans().forEach((plan) => {
    const logged = model.createSession(plan, { unit: "kg" });
    logged.exercises.forEach((ex, index) => {
      if (ex.tracking === "check") {
        assert.equal(ex.sets.length, 1);
        assert.equal(ex.sets[0].reps, "");
        return;
      }
      const template = plan.exercises[index];
      assert.equal(ex.sets.length, template.sets.length, ex.name);
      ex.sets.forEach((set, setIndex) => {
        assert.equal(set.reps, String(template.sets[setIndex].target), ex.name);
        assert.equal(set.done, false);
        if (template.sets[setIndex].kind === "warmup") assert.equal(set.kind, "warmup");
        else assert.equal(set.kind, undefined);
      });
    });
  });
});

test("a pre-Fit For Golf backup still loads and kettlebell sets are unchanged", () => {
  const day1 = model.createSession(model.planById("day1"), { unit: "lb", id: "day1-session" });
  assert.equal(day1.exercises[0].sets.length, 4);
  assert.equal(day1.exercises[0].sets[0].reps, "8");
  assert.equal(day1.exercises[0].sets[0].kind, undefined);
  assert.equal(day1.exercises[0].block, undefined);
  assert.equal(day1.exercises[0].optional, undefined);
  assert.equal(day1.restDefault, 75);
  assert.equal(model.planById("day3").rounds, 5);
  assert.equal(model.planById("day3").restDefault, 90);

  const clean = model.sanitizeState({
    version: 1,
    settings: { unit: "lb", lastWeights: { "Goblet squats": { weight: 35, unit: "lb" } } },
    history: [
      {
        id: "old",
        planId: "day1",
        name: "Day 1 — Legs + push",
        startedAt: "2026-01-01T00:00:00.000Z",
        completedAt: "2026-01-01T00:30:00.000Z",
        exercises: [
          {
            name: "Goblet squats",
            tracking: "reps",
            sets: [{ reps: "8", weight: 35, unit: "lb", done: true }],
          },
        ],
      },
    ],
    active: null,
  });
  assert.equal(clean.version, 1);
  assert.equal(clean.history.length, 1);
  assert.equal(clean.history[0].planId, "day1");
  assert.equal(clean.history[0].exercises[0].sets[0].reps, "8");
  assert.equal(clean.history[0].exercises[0].sets[0].kind, undefined);
  assert.equal(clean.history[0].exercises[0].block, undefined);
  assert.equal(model.nextStrengthPlanId(clean.history), "day2");
  assert.equal(model.nextStrengthPlanId([{ planId: "ffg-p3-a" }].concat(clean.history)), "day2");
});

test("the screen can group supersets and skip the warm-up", () => {
  const app = read("app.js");
  const css = read("styles.css");
  assert.match(app, /Fit For Golf/);
  assert.match(app, /data-action="ffg-phase"/);
  assert.match(app, /Skip warm-up/);
  assert.match(app, /data-action="skip-optional"/);
  assert.match(app, /Superset/);
  assert.match(app, /class="block"/);
  assert.match(app, /Optional/);
  assert.match(app, /data-action="finish"/);
  assert.doesNotMatch(app, /readonly/);
  assert.match(css, /\.block\s*\{/);
  assert.match(css, /\.ex\.optional/);
  assert.match(css, /\.set\.warmup/);
  assert.match(css, /\.phase-row/);
  assert.match(read("sw.js"), /bellwork-shell-v10/);
});
