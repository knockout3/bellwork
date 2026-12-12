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
  ];

  const TRACKING = { reps: 1, "reps-side": 1, "seconds-side": 1, minutes: 1, check: 1 };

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

  /* history is newest first. Warm-ups do not advance the strength rotation. */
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
    return ex.tracking === "reps" || ex.tracking === "reps-side" || ex.tracking === "seconds-side";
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
    return {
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
    return {
      id: typeof session.id === "string" && session.id ? session.id.slice(0, 40) : uid(),
      planId: typeof session.planId === "string" ? session.planId.slice(0, 40) : "custom",
      name: session.name.trim().slice(0, 80),
      startedAt: typeof session.startedAt === "string" ? session.startedAt : new Date().toISOString(),
      completedAt: typeof session.completedAt === "string" ? session.completedAt : null,
      notes: typeof session.notes === "string" ? session.notes.slice(0, 500) : "",
      restDefault: restDefault,
      exercises: exercises,
    };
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
