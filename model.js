/* Bellwork data: plans, storage shape, and pure helpers. No DOM. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.BellworkModel = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const STORAGE_KEY = "bellwork.v1";
  const LB_PER_KG = 2.2046226218;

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
  ];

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

  /* history is newest first. Warm-ups, golf, and the 5-minute daily dumbbell do not advance the strength rotation. */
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

  function blankSet(ex, unit, seeded) {
    const weightUnit = seeded && (seeded.unit === "kg" || seeded.unit === "lb") ? seeded.unit : unit;
    let weight = "";
    if (seeded && seeded.weight !== "" && seeded.weight != null && showsWeight(ex)) {
      const n = Number(seeded.weight);
      if (Number.isFinite(n)) weight = roundWeight(n);
    }
    if (ex.tracking === "check") {
      return { reps: "", weight: "", unit: weightUnit, done: false };
    }
    return {
      reps: ex.target != null ? String(ex.target) : "",
      weight: weight,
      unit: weightUnit,
      done: false,
    };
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
      exercises: plan.exercises.map((ex) => {
        const tracking = ex.tracking;
        const count = tracking === "check" ? 1 : rounds;
        const sets = [];
        for (let i = 0; i < count; i++) sets.push(blankSet(ex, unit, lastWeights[ex.name]));
        return {
          name: ex.name,
          prescription: ex.prescription || "",
          tracking: tracking,
          note: ex.note || "",
          weighted: showsWeight(ex),
          sets: sets,
        };
      }),
    };
    const clock = blankClock(plan);
    if (clock) session.clock = clock;
    return session;
  }

  function cloneSet(set, unit) {
    return {
      reps: set && set.reps != null ? String(set.reps) : "",
      weight: set && set.weight != null ? set.weight : "",
      unit: set && (set.unit === "kg" || set.unit === "lb") ? set.unit : unit,
      done: false,
    };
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
    return { reps: reps, weight: weight, unit: u, done: Boolean(set.done) };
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
          return {
            name: ex.name.trim().slice(0, 80),
            prescription: typeof ex.prescription === "string" ? ex.prescription.slice(0, 40) : "",
            tracking: tracking,
            note: typeof ex.note === "string" ? ex.note.slice(0, 120) : "",
            weighted: ex.weighted !== false && tracking !== "check" && tracking !== "minutes",
            sets: sets,
          };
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

  function sanitizeState(data) {
    if (!data || typeof data !== "object" || Array.isArray(data)) return null;
    if (data.version !== 1) return null;
    const unit = data.settings && data.settings.unit === "kg" ? "kg" : "lb";
    const history = Array.isArray(data.history)
      ? data.history.slice(0, 500).map((session) => sanitizeSession(session, unit)).filter(Boolean)
      : [];
    const active = data.active ? sanitizeSession(data.active, unit) : null;
    return {
      version: 1,
      settings: {
        unit: unit,
        lastWeights: sanitizeWeights(data.settings && data.settings.lastWeights),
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

  return {
    STORAGE_KEY: STORAGE_KEY,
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
    emptyState: emptyState,
    trackingLabel: trackingLabel,
    formatClock: formatClock,
    showsWeight: showsWeight,
  };
});
