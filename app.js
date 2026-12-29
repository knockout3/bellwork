/* Bellwork UI. Data and plans live in model.js. Workouts stay in localStorage. */
(function () {
  const M = window.BellworkModel;
  const main = document.getElementById("main");
  if (!M || !main) {
    if (main) main.textContent = "Bellwork failed to load.";
    return;
  }

  let state = M.emptyState();
  let persist = true;
  let recovery = false;
  let corruptSnapshot = null;
  let tab = "today";
  let ffgPhase = 1;
  let renderedTab = null;
  let expandedId = null;
  let chartExercise = "";
  let chartMetric = "weight";
  let openForm = null;
  let toastTimer = 0;
  let audioCtx = null;
  let announcedCue = null;

  const timer = {
    duration: 75,
    remaining: 75,
    running: false,
    endsAt: 0,
  };

  /* Separate from the header rest timer. Banked seconds survive pause. */
  const emom = {
    running: false,
    banked: 0,
    startedAt: 0,
    mark: "",
    armed: false,
  };

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function load() {
    let raw = null;
    try {
      raw = localStorage.getItem(M.STORAGE_KEY);
    } catch (err) {
      persist = false;
      recovery = false;
      return M.emptyState();
    }
    if (!raw) {
      recovery = false;
      return M.emptyState();
    }
    try {
      const clean = M.sanitizeState(JSON.parse(raw));
      if (!clean) throw new Error("bad");
      recovery = false;
      return clean;
    } catch (err) {
      corruptSnapshot = raw;
      try {
        localStorage.setItem(M.CORRUPT_STORAGE_KEY, raw);
      } catch (writeErr) {
        /* the in-memory copy still lets this session download the raw payload */
      }
      recovery = true;
      persist = false;
      return M.emptyState();
    }
  }

  function save() {
    if (!persist) return;
    try {
      localStorage.setItem(
        M.STORAGE_KEY,
        JSON.stringify({
          version: 1,
          settings: state.settings,
          history: state.history,
          active: state.active,
        })
      );
    } catch (err) {
      toast("Could not save on this device");
    }
  }

  function restSeconds() {
    if (state.active && state.active.restDefault) return state.active.restDefault;
    return M.defaultRest(M.nextStrengthPlanId(state.history));
  }

  function setDuration(seconds) {
    const next = Math.min(300, Math.max(15, Math.round(seconds)));
    timer.duration = next;
    timer.remaining = next;
    timer.running = false;
    updateTimerDom();
  }

  function primeAudio() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!audioCtx) audioCtx = new AC();
    resumeAudio();
  }

  /* iOS can park the context in "interrupted" as well as "suspended". */
  function resumeAudio() {
    if (!audioCtx || audioCtx.state === "running") return;
    audioCtx.resume().catch(() => {});
  }

  function chime() {
    try {
      if (navigator.vibrate) navigator.vibrate([180, 80, 180]);
    } catch (err) {
      /* vibration is optional */
    }
    try {
      primeAudio();
      if (!audioCtx) return;
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.18, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.48);
    } catch (err) {
      /* autoplay restrictions can block the tone */
    }
  }

  function tick() {
    if (timer.running) {
      const left = Math.max(0, Math.round((timer.endsAt - Date.now()) / 1000));
      if (left !== timer.remaining) {
        timer.remaining = left;
        updateTimerDom();
      }
      if (left <= 0) {
        timer.running = false;
        timer.remaining = 0;
        updateTimerDom();
        if (!activeEmomPlan()) {
          chime();
          toast("Rest complete");
        }
      }
    }
    syncEmom();
    tickSessionClock();
  }

  function updateTimerDom() {
    const readout = document.getElementById("timer-readout");
    const clock = document.getElementById("timer-clock");
    const text = M.formatClock(timer.remaining);
    if (readout) readout.textContent = text;
    if (clock) clock.textContent = text;
    const btn = document.querySelector(".timer-btn");
    if (btn) {
      btn.classList.toggle("running", timer.running);
      btn.classList.toggle("done", !timer.running && timer.remaining === 0);
    }
    const ring = document.getElementById("timer-ring");
    if (ring) {
      const p = timer.duration > 0 ? timer.remaining / timer.duration : 0;
      ring.style.setProperty("--p", String(Math.max(0, Math.min(1, p))));
    }
    const hint = document.getElementById("timer-hint");
    if (hint) {
      if (state.active) {
        const same = timer.duration === state.active.restDefault;
        hint.textContent =
          state.active.name +
          (same ? " · default " + state.active.restDefault + "s" : " · rest " + timer.duration + "s");
      } else {
        const next = M.planById(M.nextStrengthPlanId(state.history));
        hint.textContent = (next ? next.name : "Rest") + " · default " + restSeconds() + "s";
      }
    }
    const toggle = document.getElementById("timer-toggle");
    if (toggle) {
      if (timer.running) toggle.textContent = "Pause";
      else if (timer.remaining === 0) toggle.textContent = "Restart";
      else toggle.textContent = "Start";
    }
    document.querySelectorAll("[data-seconds]").forEach((button) => {
      button.classList.toggle("active", Number(button.dataset.seconds) === timer.duration);
    });
  }

  function toast(message) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = message;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 2400);
  }

  function openSheet(id) {
    document.querySelectorAll(".overlay").forEach((el) => {
      el.hidden = true;
    });
    const sheet = document.getElementById(id);
    sheet.hidden = false;
    document.body.classList.add("sheet-open");
    const focus = sheet.querySelector(".btn.primary, .btn");
    if (focus) focus.focus();
    updateTimerDom();
    syncUnits();
  }

  function closeSheets() {
    document.querySelectorAll(".overlay").forEach((el) => {
      el.hidden = true;
    });
    document.body.classList.remove("sheet-open");
  }

  function syncUnits() {
    document.querySelectorAll("[data-unit]").forEach((button) => {
      button.classList.toggle("active", button.dataset.unit === state.settings.unit);
    });
  }

  function weightValue(set) {
    if (!set || set.weight === "" || set.weight == null) return "";
    const n = M.convertWeight(set.weight, set.unit || state.settings.unit, state.settings.unit);
    return n == null ? "" : String(n);
  }

  function formatWhen(iso) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  }

  function todayLabel() {
    return new Date().toLocaleDateString(undefined, {
      weekday: "long",
      month: "long",
      day: "numeric",
    });
  }

  function emomElapsed() {
    return M.emomElapsedSeconds(emom, Date.now());
  }

  function emomSessionId() {
    if (!state.active || !activeEmomPlan()) return null;
    return state.active.id;
  }

  function setEmom(clock) {
    emom.running = !!clock.running;
    emom.banked = clock.banked || 0;
    emom.startedAt = clock.startedAt || 0;
    emom.mark = clock.mark || "";
    emom.armed = !!clock.armed;
  }

  function emomSnapshot() {
    return [emom.running, emom.banked, emom.startedAt, emom.mark, emom.armed].join("|");
  }

  function readStoredEmom() {
    try {
      const raw = localStorage.getItem(M.EMOM_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : null;
    } catch (err) {
      return null;
    }
  }

  function persistEmom() {
    try {
      const sessionId = emomSessionId();
      const meaningful = !!(sessionId && (emom.running || emom.banked > 0));
      if (meaningful) {
        localStorage.setItem(
          M.EMOM_STORAGE_KEY,
          JSON.stringify({
            sessionId: sessionId,
            running: emom.running,
            banked: emom.banked,
            startedAt: emom.startedAt,
            mark: emom.mark,
            armed: emom.armed,
          })
        );
        return;
      }
      const existing = readStoredEmom();
      if (existing && (!sessionId || existing.sessionId === sessionId)) {
        localStorage.removeItem(M.EMOM_STORAGE_KEY);
      }
    } catch (err) {
      /* the in-memory clock still runs for this page view */
    }
  }

  function restoreEmom() {
    setEmom(M.emomRestore(readStoredEmom(), emomSessionId()));
  }

  function clearEmom() {
    setEmom(M.emomReset());
    try {
      localStorage.removeItem(M.EMOM_STORAGE_KEY);
    } catch (err) {
      /* a later save still clears it when storage works */
    }
    syncWakeLock();
  }

  let wakeLock = null;
  let wakeWanted = false;
  let wakePending = false;

  function syncWakeLock() {
    const dailyRunning = !!(state.active && state.active.clock && state.active.clock.running);
    wakeWanted = !!((emom.running || dailyRunning) && document.visibilityState !== "hidden");
    if (!wakeWanted) {
      const lock = wakeLock;
      wakeLock = null;
      if (lock) lock.release().catch(() => {});
      return;
    }
    if (!navigator.wakeLock || wakeLock || wakePending) return;
    wakePending = true;
    navigator.wakeLock.request("screen").then((lock) => {
        wakePending = false;
        if (!wakeWanted) {
          lock.release().catch(() => {});
          return;
        }
        wakeLock = lock;
        lock.addEventListener("release", () => {
          if (wakeLock === lock) wakeLock = null;
          if (wakeWanted) syncWakeLock();
        });
      })
      .catch(() => {
        wakePending = false;
      });
  }

  function activeEmomPlan() {
    if (!state.active) return null;
    const plan = M.planById(state.active.planId);
    if (!plan || !plan.emom) return null;
    return plan;
  }

  function syncEmom() {
    const plan = activeEmomPlan();
    if (!plan) return;
    const before = emomSnapshot();
    const pos = M.emomPosition(emomElapsed(), plan);
    const result = M.emomSync(emom, pos);
    setEmom(result.clock);
    if (result.chime) chime();
    if (result.notice) toast(result.notice.text);
    if (emomSnapshot() !== before) {
      persistEmom();
      syncWakeLock();
    }
    updateEmomDom();
  }

  function syncHeaderTimer() {
    const emomOn = !!activeEmomPlan();
    const btn = document.querySelector(".timer-btn");
    if (btn) btn.hidden = emomOn;
    if (emomOn && timer.running) {
      timer.remaining = Math.max(0, Math.round((timer.endsAt - Date.now()) / 1000));
      timer.running = false;
      updateTimerDom();
    }
  }

  function updateEmomDom() {
    const plan = activeEmomPlan();
    const clock = document.getElementById("emom-clock");
    if (!plan || !clock) return;
    const pos = M.emomPosition(emomElapsed(), plan);
    clock.textContent = pos.done ? "0:00" : M.formatClock(pos.remaining);
    const round = document.getElementById("emom-round");
    if (round) {
      round.textContent = pos.done ? "Complete" : "Round " + pos.round + " of " + pos.rounds;
    }
    const station = document.getElementById("emom-station");
    if (station) station.textContent = pos.name;
    const detail = document.getElementById("emom-detail");
    if (detail) {
      detail.textContent = pos.done
        ? "30 minutes"
        : "Minute " + pos.minute + " · " + M.formatClock(pos.total - pos.elapsed) + " left";
    }
    document.querySelectorAll("[data-emom-minute]").forEach((row) => {
      const minute = Number(row.dataset.emomMinute);
      row.classList.toggle("now", !pos.done && minute === pos.minute);
      row.classList.toggle("done", pos.done || minute < pos.minute);
    });
    document.querySelectorAll(".ex[data-minute]").forEach((card) => {
      card.classList.toggle("is-current", !pos.done && Number(card.dataset.minute) === pos.minute);
    });
    const toggle = document.getElementById("emom-toggle");
    if (toggle) {
      if (emom.running) toggle.textContent = "Pause";
      else if (pos.done) toggle.textContent = "Restart";
      else if (pos.elapsed > 0) toggle.textContent = "Resume";
      else toggle.textContent = "Start";
    }
  }

  function circuitList(plan) {
    const stations = M.circuitStations(plan);
    if (!stations) return `<ul class="list">${plan.exercises.map(exerciseLine).join("")}</ul>`;
    return `<ul class="list">${stations
      .map((station) => `<li><span>${station.minute} · ${esc(station.name)}</span><span>${esc(station.detail)}</span></li>`)
      .join("")}</ul>`;
  }

  function planCircuitList(plan) {
    const stations = M.circuitStations(plan);
    if (!stations) return planExerciseList(plan);
    return `<ul class="plan-list">${stations
      .map((station) => {
        if (station.name === "Rest") {
          return `<li class="plan-ex"><div class="plan-ex-row"><span class="plan-ex-name">${station.minute} · Rest</span><span class="plan-rx">${esc(station.detail)}</span></div></li>`;
        }
        const index = plan.exercises.findIndex((ex) => ex.name === station.name);
        const ex = index >= 0 ? plan.exercises[index] : { name: station.name, prescription: station.detail };
        return planExerciseRow(plan, ex, index >= 0 ? index : station.minute);
      })
      .join("")}</ul>`;
  }

  function emomMarkup(plan) {
    const stations = M.circuitStations(plan) || [];
    const rows = stations
      .map(
        (station) =>
          `<li data-emom-minute="${station.minute}"><span>${station.minute} · ${esc(station.name)}</span><span>${esc(station.detail)}</span></li>`
      )
      .join("");
    return `<div class="emom-sticky" role="region" aria-label="EMOM clock">
      <div id="emom-clock" class="emom-clock">1:00</div>
      <div class="emom-copy">
        <p class="kicker" id="emom-round">Round 1 of ${plan.rounds}</p>
        <strong id="emom-station">${esc(stations[0] ? stations[0].name : "")}</strong>
        <span id="emom-detail" class="emom-sub">Minute 1 · 30:00 left</span>
      </div>
      <button type="button" class="btn primary" id="emom-toggle" data-action="emom-toggle">Start</button>
    </div>
    <article class="card emom-card">
      <ul class="emom-stations">${rows}</ul>
      <p class="fine">${esc(plan.cue || "")}</p>
      <button type="button" class="btn block ghost" data-action="emom-reset">Reset clock</button>
    </article>`;
  }

  function loggedCount(session) {
    let done = 0;
    session.exercises.forEach((ex) => {
      ex.sets.forEach((set) => {
        if (set.done) done += 1;
      });
    });
    return done;
  }

  function setsLabel(count) {
    return count + (count === 1 ? " set" : " sets");
  }

  function exerciseTitle(ex) {
    if (ex.blockItem) return ex.blockItem + ". " + ex.name;
    if (ex.step) return ex.step + ". " + ex.name;
    return ex.name;
  }

  function exerciseLine(ex) {
    const rx = ex.prescription ? `<span>${esc(ex.prescription)}</span>` : "<span></span>";
    return `<li><span>${esc(exerciseTitle(ex))}</span>${rx}</li>`;
  }

  function formKey(scope, id) {
    return scope + ":" + id;
  }

  function formToggle(key, name) {
    const guide = M.guideFor(name);
    if (!guide) return "";
    const open = openForm === key;
    return `<button type="button" class="form-btn" data-action="toggle-form" data-form="${esc(key)}" aria-expanded="${open ? "true" : "false"}" aria-label="Form notes for ${esc(name)}">Form</button>`;
  }

  function formPanel(key, name) {
    if (openForm !== key) return "";
    const guide = M.guideFor(name);
    if (!guide) return "";
    const cues = guide.cues.map((cue) => `<li>${esc(cue)}</li>`).join("");
    return `<div class="form-panel">
      <ul class="form-cues">${cues}</ul>
      <a class="form-demo" href="${esc(guide.demoUrl)}" target="_blank" rel="noopener noreferrer">Watch form demo</a>
    </div>`;
  }

  function planExerciseRow(plan, ex, index) {
    const key = formKey("plan", plan.id + "-" + index);
    const rx = ex.prescription ? `<span class="plan-rx">${esc(ex.prescription)}</span>` : `<span class="plan-rx"></span>`;
    return `<li class="plan-ex">
      <div class="plan-ex-row">
        <span class="plan-ex-name">${esc(exerciseTitle(ex))}</span>
        ${rx}
        ${formToggle(key, ex.name)}
      </div>
      ${formPanel(key, ex.name)}
    </li>`;
  }

  function planExerciseList(plan) {
    return `<ul class="plan-list">${plan.exercises.map((ex, index) => planExerciseRow(plan, ex, index)).join("")}</ul>`;
  }

  function exerciseGroups(exercises) {
    const groups = [];
    exercises.forEach((ex, index) => {
      const key = ex.block || "";
      const prev = groups[groups.length - 1];
      if (key && prev && prev.block === key) prev.items.push({ ex: ex, index: index });
      else groups.push({ block: key, label: ex.blockLabel || "", items: [{ ex: ex, index: index }] });
    });
    return groups;
  }

  function blockStep(group) {
    const step = group.items[0] && group.items[0].ex.step ? String(group.items[0].ex.step) : "";
    const match = step.match(/^\d+/);
    return match ? match[0] : "";
  }

  function renderPlanBody(plan) {
    const groups = exerciseGroups(plan.exercises);
    let html = "";
    let pending = [];
    function flush() {
      if (!pending.length) return;
      html += `<ul class="plan-list">${pending.map((item) => planExerciseRow(plan, item.ex, item.index)).join("")}</ul>`;
      pending = [];
    }
    groups.forEach((group) => {
      if (!group.block) {
        group.items.forEach((item) => pending.push(item));
        return;
      }
      flush();
      const rest = group.items[0].ex.restSeconds;
      const step = blockStep(group);
      html += `<section class="block"><p class="block-label">${esc(step)} · ${esc(group.label)}${rest ? " · rest " + rest + "s" : ""}</p><ul class="plan-list">${group.items.map((item) => planExerciseRow(plan, item.ex, item.index)).join("")}</ul></section>`;
    });
    flush();
    return html;
  }

  function setMark(ex, set, setIndex) {
    if (set && set.kind === "warmup") return "WU";
    let n = 0;
    for (let i = 0; i <= setIndex; i++) {
      if (!ex.sets[i] || ex.sets[i].kind === "warmup") continue;
      n += 1;
    }
    return String(n);
  }

  function phaseWeeks(phase) {
    if (phase === 1) return "1–4";
    if (phase === 2) return "5–8";
    return "9–12";
  }

  function renderFfgLauncher() {
    const info = M.FIT_FOR_GOLF;
    let html = `<p class="kicker">12 weeks · 3 phases</p>`;
    html += `<h2>${esc(info.name)}</h2>`;
    html += `<p class="meta">${esc(info.description)}</p>`;
    html += `<div class="phase-row" role="group" aria-label="Fit For Golf phase">`;
    [1, 2, 3].forEach((n) => {
      const on = n === ffgPhase;
      html += `<button type="button" data-action="ffg-phase" data-phase="${n}" class="${on ? "active" : ""}" aria-pressed="${on ? "true" : "false"}">Phase ${n}<span>Weeks ${phaseWeeks(n)}</span></button>`;
    });
    html += `</div>`;
    html += `<p class="meta">Workout A, B, and C once each week · ~30 min with the warm-up</p>`;
    html += `<div class="stack">`;
    M.PLANS.filter((plan) => plan.group === "ffg" && plan.phase === ffgPhase).forEach((plan) => {
      html += `<button type="button" class="btn block" data-action="start-plan" data-plan="${esc(plan.id)}"><strong>Start Workout ${esc(plan.workout)}</strong><br><span class="muted">${esc(String(plan.exercises.length))} exercises · rests ${esc(plan.restLabel)}</span></button>`;
    });
    html += `</div>`;
    html += `<p class="fine">${esc(info.cadence)} Finishing one leaves the Day 1–3 kettlebell rotation where it is. Reps are editable targets. The dynamic warm-up is optional.</p>`;
    return html;
  }

  function pickerButton(plan) {
    return `<button type="button" class="btn block" data-action="start-plan" data-plan="${esc(plan.id)}">
          <strong>${esc(plan.name)}</strong><br><span class="muted">${esc(plan.summary)}</span>
        </button>`;
  }

  function planCard(plan) {
    const body = plan.emom ? planCircuitList(plan) : renderPlanBody(plan);
    const cue = plan.cue ? `<p class="fine">${esc(plan.cue)}</p>` : "";
    return `<article class="card">
          <h2>${esc(plan.name)}</h2>
          <p class="meta">${esc(plan.summary)}</p>
          ${body}
          ${cue}
          <button type="button" class="btn block" data-action="start-plan" data-plan="${esc(plan.id)}" style="margin-top:12px">Log this workout</button>
        </article>`;
  }

  function minuteFor(plan, ex) {
    if (!plan || !Array.isArray(plan.exercises)) return 0;
    const planned = plan.exercises.find((item) => item.name === ex.name);
    return planned && planned.minute ? planned.minute : 0;
  }

  function renderLoggedExercise(ex, exIndex, minute) {
    const minuteAttr = minute ? ` data-minute="${minute}"` : "";
    const formId = formKey("workout", String(exIndex));
    let html = `<article class="card ex${ex.optional ? " optional" : ""}"${minuteAttr} data-ex-index="${exIndex}" id="ex-${exIndex}">`;
    html += `<div class="ex-head"><h3>${esc(exerciseTitle(ex))}</h3>`;
    if (ex.optional) html += `<span class="badge">Optional</span>`;
    else if (ex.prescription) html += `<span class="rx">${esc(ex.prescription)}</span>`;
    html += formToggle(formId, ex.name);
    html += `</div>`;
    if (ex.optional) {
      const lead = ex.note ? ex.note + ". " : "";
      html += `<p class="note">${esc(lead)}10 min. Check it off, or skip into the first block.</p>`;
    } else if (ex.note) html += `<p class="note">${esc(ex.note)}</p>`;
    html += formPanel(formId, ex.name);
    if (!ex.block && ex.restSeconds) html += `<p class="note">Rest ${esc(String(ex.restSeconds))}s</p>`;
    if (ex.tracking === "check") {
      const set = ex.sets[0];
      let status = "Not yet";
      if (set.done) status = "Done";
      else if (ex.optional && ex.skipped) status = "Skipped";
      html += `<div class="check-row">
          <button type="button" class="check" data-action="toggle-set" data-ex="${exIndex}" data-set="0" aria-pressed="${set.done ? "true" : "false"}" aria-label="Mark ${esc(ex.name)} done">✓</button>
          <span>${esc(status)}</span>
        </div>`;
      if (ex.optional && !set.done) {
        html += `<button type="button" class="linkish" data-action="skip-optional" data-ex="${exIndex}">Skip warm-up</button>`;
      }
    } else {
      const hasWarmup = ex.sets.some((set) => set.kind === "warmup");
      const labelFor = M.trackingLabel(ex.tracking);
      ex.sets.forEach((set, setIndex) => {
        const mark = setMark(ex, set, setIndex);
        const label = set.kind === "warmup" ? (ex.tracking === "reps-side" ? "WU/side" : "warm-up") : labelFor;
        const aria = set.kind === "warmup"
          ? "Mark warm-up set done"
          : (hasWarmup ? "Mark work set " + mark + " done" : "Mark round " + mark + " done");
        const weight = ex.weighted
          ? `<label class="field"><span>${esc(state.settings.unit)}</span>
              <input type="text" inputmode="decimal" data-field="weight" data-ex="${exIndex}" data-set="${setIndex}" value="${esc(weightValue(set))}" placeholder="—" />
            </label>`
          : "";
        html += `<div class="set${ex.weighted ? "" : " no-weight"}${set.kind === "warmup" ? " warmup" : ""}">
            <button type="button" class="check" data-action="toggle-set" data-ex="${exIndex}" data-set="${setIndex}" aria-pressed="${set.done ? "true" : "false"}" aria-label="${esc(aria)}">✓</button>
            <div class="set-index">${esc(mark)}</div>
            <label class="field"><span>${esc(label)}</span>
              <input type="text" inputmode="decimal" data-field="reps" data-ex="${exIndex}" data-set="${setIndex}" value="${esc(set.reps)}" />
            </label>
            ${weight}
          </div>`;
      });
      html += `<button type="button" class="linkish" data-action="add-set" data-ex="${exIndex}">Add set</button>`;
      if (ex.sets.length > 1) {
        html += ` <button type="button" class="linkish" data-action="remove-set" data-ex="${exIndex}">Remove last</button>`;
      }
    }
    html += `</article>`;
    return html;
  }

  function planPreview(plan, limit) {
    const shown = plan.exercises.slice(0, limit);
    const extra = plan.exercises.length - shown.length;
    let html = `<ul class="list">${shown.map(exerciseLine).join("")}</ul>`;
    if (extra > 0) html += `<p class="fine">+ ${extra} more</p>`;
    return html;
  }

  function cueKey(snap) {
    if (!snap) return "";
    if (snap.done) return "done";
    if (snap.mode === "flow") return "flow";
    return "m" + snap.minute;
  }

  function setText(el, text) {
    if (el && el.textContent !== text) el.textContent = text;
  }

  function clockToggleLabel(clock, snap) {
    if (clock.running && !snap.done) return "Pause";
    if (snap.done || !(snap.remainingMs > 0)) return "Restart";
    if (snap.remainingMs < clock.totalMs) return "Resume";
    return "Start";
  }

  function settleSessionClock() {
    const session = state.active;
    const clock = session && session.clock;
    if (!clock) {
      announcedCue = null;
      syncWakeLock();
      return;
    }
    const snap = M.clockSnapshot(clock, Date.now(), session.exercises.length);
    if (clock.running && snap.done) {
      clock.running = false;
      clock.endsAt = null;
      clock.remainingMs = 0;
      save();
    }
    announcedCue = cueKey(snap);
    syncWakeLock();
  }

  function paintClock(snap) {
    const session = state.active;
    if (!session || !snap) return;
    const flow = snap.mode === "flow";
    const kicker = snap.done ? "Complete" : flow ? "5-min flow" : "Minute " + snap.minute + " of 5";
    const title = snap.done
      ? "5 minutes"
      : flow
        ? "Mobility flow"
        : session.exercises[snap.exerciseIndex]
          ? session.exercises[snap.exerciseIndex].name
          : "";
    setText(document.getElementById("clock-kicker"), kicker);
    setText(document.getElementById("clock-title"), title);
    setText(document.getElementById("clock-readout"), M.clockReadout(snap));
    setText(document.getElementById("clock-toggle"), session.clock ? clockToggleLabel(session.clock, snap) : "Start");
    document.querySelectorAll("[data-minute]").forEach((el) => {
      const on = !snap.done && Number(el.dataset.minute) === snap.minute;
      el.classList.toggle("on", on);
      if (on) el.setAttribute("aria-current", "step");
      else el.removeAttribute("aria-current");
    });
    document.querySelectorAll("[data-ex-index]").forEach((el) => {
      const on = !flow && !snap.done && Number(el.dataset.exIndex) === snap.exerciseIndex;
      el.classList.toggle("ex-now", on);
    });
  }

  function clockShell(session) {
    const flow = session.clock && session.clock.mode === "flow";
    let strip = "";
    if (!flow) {
      strip = `<ol class="minute-strip">`;
      for (let minute = 1; minute <= 5; minute++) {
        const ex = session.exercises[(minute - 1) % 2];
        strip += `<li data-minute="${minute}"><span class="min-num">${minute}</span><span>${esc(ex ? ex.name : "")}</span></li>`;
      }
      strip += `</ol>`;
    }
    const label = flow ? "5-minute mobility flow" : "5-minute EMOM";
    return `<article class="card clock-card" id="session-clock" data-mode="${flow ? "flow" : "emom"}" role="timer" aria-label="${label}">
      <p class="kicker" id="clock-kicker" aria-live="polite"></p>
      <h2 id="clock-title"></h2>
      <div class="session-readout" id="clock-readout">0:00</div>
      ${strip}
      <div class="btn-row clock-actions">
        <button type="button" class="btn primary" id="clock-toggle" data-action="clock-toggle">Start</button>
        <button type="button" class="btn" id="clock-reset" data-action="clock-reset">Reset</button>
      </div>
    </article>`;
  }

  function toggleSessionClock() {
    const session = state.active;
    const clock = session && session.clock;
    if (!clock) return;
    primeAudio();
    const now = Date.now();
    if (clock.running) {
      clock.remainingMs = Math.max(0, Math.round(clock.endsAt - now));
      clock.running = false;
      clock.endsAt = null;
    } else {
      if (!(clock.remainingMs > 0)) clock.remainingMs = clock.totalMs;
      clock.running = true;
      clock.endsAt = now + clock.remainingMs;
    }
    syncWakeLock();
    const snap = M.clockSnapshot(clock, now, session.exercises.length);
    announcedCue = cueKey(snap);
    save();
    paintClock(snap);
  }

  function resetSessionClock() {
    const session = state.active;
    const clock = session && session.clock;
    if (!clock) return;
    clock.running = false;
    clock.endsAt = null;
    clock.remainingMs = clock.totalMs;
    syncWakeLock();
    const snap = M.clockSnapshot(clock, Date.now(), session.exercises.length);
    announcedCue = cueKey(snap);
    save();
    paintClock(snap);
  }

  function tickSessionClock() {
    const session = state.active;
    const clock = session && session.clock;
    if (!clock) return;
    const now = Date.now();
    const snap = M.clockSnapshot(clock, now, session.exercises.length);
    const wasRunning = clock.running;
    if (wasRunning && snap.done) {
      clock.running = false;
      clock.endsAt = null;
      clock.remainingMs = 0;
      syncWakeLock();
      save();
    }
    const key = cueKey(snap);
    if (wasRunning && announcedCue && announcedCue !== key) {
      chime();
      if (key === "done") toast("5 minutes complete");
      else if (snap.mode === "emom") {
        const ex = session.exercises[snap.exerciseIndex];
        toast(ex ? "Minute " + snap.minute + " · " + ex.name : "Next minute");
      }
    }
    announcedCue = key;
    paintClock(snap);
  }

  function dailyCard() {
    const plan = M.dailyPlanForDate(new Date());
    if (!plan) return "";
    const here = state.active && state.active.planId === plan.id;
    const action = here ? "tab" : "start-plan";
    const extra = here ? ' data-tab="workout"' : ` data-plan="${esc(plan.id)}"`;
    const label = here ? "Resume 5-min" : plan.format === "flow" ? "Start 5-min flow" : "Start 5-min EMOM";
    return `<article class="card daily-card">
      <p class="kicker">5-Min Daily DB</p>
      <h2>${esc(plan.name)}</h2>
      <p class="meta">${esc(plan.summary)}</p>
      <ul class="list">${plan.exercises.map(exerciseLine).join("")}</ul>
      <button type="button" class="btn block" data-action="${action}"${extra} style="margin-top:12px">${esc(label)}</button>
    </article>`;
  }

  function renderToday() {
    const next = M.planById(M.nextStrengthPlanId(state.history));
    const last = state.history[0];
    let html = "";
    html += `<p class="kicker">${esc(todayLabel())}</p>`;
    html += `<h1>Today</h1>`;
    if (state.active) {
      const activePlan = M.planById(state.active.planId);
      let pace = "rest " + state.active.restDefault + "s";
      if (state.active.clock) pace = state.active.clock.mode === "flow" ? "5-min flow" : "5-min EMOM";
      else if (activePlan && activePlan.emom) pace = "EMOM";
      html += `<article class="card hero">
        <p class="kicker">In progress</p>
        <h2>${esc(state.active.name)}</h2>
        <p class="meta">${esc(setsLabel(loggedCount(state.active)))} checked · ${esc(pace)}</p>
        <button type="button" class="btn primary block" data-action="tab" data-tab="workout">Resume workout</button>
      </article>`;
    }
    html += `<article class="card${state.active ? "" : " hero"}">
      <p class="kicker">Up next</p>
      <h2>${esc(next.name)}</h2>
      <p class="meta">${esc(next.summary)}</p>
      ${planPreview(next, 4)}
      <button type="button" class="btn primary block" data-action="start-plan" data-plan="${esc(next.id)}">Start ${esc(next.name)}</button>
    </article>`;
    html += dailyCard();
    const standalone = M.PLANS.filter((plan) => plan.group === "standalone");
    if (standalone.length) {
      html += `<p class="section-label">Any day</p>`;
      standalone.forEach((plan) => {
        html += `<article class="card">
          <h2>${esc(plan.name)}</h2>
          <p class="meta">${esc(plan.summary)}</p>
          ${circuitList(plan)}
          <button type="button" class="btn block" data-action="start-plan" data-plan="${esc(plan.id)}" style="margin-top:12px">Start ${esc(plan.name)}</button>
        </article>`;
      });
    }
    html += `<p class="section-label">Warm-ups</p><div class="stack">`;
    ["kb-warmup", "golf-range", "golf-mobility"].forEach((id) => {
      const plan = M.planById(id);
      html += `<button type="button" class="btn block" data-action="start-plan" data-plan="${esc(plan.id)}">${esc(plan.name)}</button>`;
    });
    html += `</div>`;
    html += `<p class="section-label">Fit For Golf</p>`;
    html += `<article class="card">${renderFfgLauncher()}</article>`;
    if (last) {
      html += `<article class="card">
        <p class="kicker">Last workout</p>
        <h2>${esc(last.name)}</h2>
        <p class="meta">${esc(formatWhen(last.completedAt || last.startedAt))} · ${esc(setsLabel(loggedCount(last)))}</p>
        <button type="button" class="btn block" data-action="tab" data-tab="progress">Open progress</button>
      </article>`;
    }
    main.innerHTML = html;
  }

  function renderWorkout() {
    if (!state.active) {
      let html = `<h1>Workout</h1><p class="lede">Pick a plan. Sets, reps, and weight stay on this device.</p>`;
      html += `<p class="section-label">Training days</p><div class="stack">`;
      M.PLANS.filter((plan) => plan.group === "days").forEach((plan) => {
        html += pickerButton(plan);
      });
      html += `</div><p class="section-label">5-Min Daily DB</p><div class="stack">`;
      M.PLANS.filter((plan) => plan.group === "daily").forEach((plan) => {
        html += pickerButton(plan);
      });
      html += `</div><p class="section-label">Any day</p><div class="stack">`;
      M.PLANS.filter((plan) => plan.group === "standalone").forEach((plan) => {
        html += pickerButton(plan);
      });
      html += `</div><p class="section-label">Warm-ups</p><div class="stack">`;
      M.PLANS.filter((plan) => plan.group === "warmup" || plan.group === "golf").forEach((plan) => {
        html += pickerButton(plan);
      });
      html += `</div><p class="section-label">Fit For Golf</p>`;
      html += `<article class="card">${renderFfgLauncher()}</article>`;
      main.innerHTML = html;
      return;
    }

    const session = state.active;
    const plan = M.planById(session.planId);
    const snap = session.clock ? M.clockSnapshot(session.clock, Date.now(), session.exercises.length) : null;
    let html = `<p class="kicker">Logging</p><h1>${esc(session.name)}</h1>`;
    if (plan && plan.emom) {
      html += emomMarkup(plan);
      html += `<p class="meta">Check a round after those reps. The minute clock above is the timer for this workout.</p>`;
    } else if (snap) {
      html += clockShell(session);
      const clockNote = snap.mode === "flow" ? "One 5:00 flow" : "60s each minute, alternating";
      html += `<p class="meta">${esc(clockNote)} · <button type="button" class="linkish" data-action="open-timer">Open rest timer</button></p>`;
    } else {
      html += `<p class="meta">Rest default ${esc(String(session.restDefault))}s · <button type="button" class="linkish" data-action="open-timer">Open rest timer</button></p>`;
      if (plan && plan.cue) html += `<p class="fine">${esc(plan.cue)}</p>`;
    }
    exerciseGroups(session.exercises).forEach((group) => {
      if (group.block) {
        const rest = group.items[0].ex.restSeconds;
        const step = blockStep(group);
        html += `<section class="block" id="block-${esc(group.block)}">`;
        html += `<p class="block-label">${esc(step)} · ${esc(group.label)}${rest ? " · rest " + rest + "s" : ""}</p>`;
        group.items.forEach((item) => {
          html += renderLoggedExercise(item.ex, item.index, minuteFor(plan, item.ex));
        });
        html += `</section>`;
      } else {
        group.items.forEach((item) => {
          html += renderLoggedExercise(item.ex, item.index, minuteFor(plan, item.ex));
        });
      }
    });
    html += `<div class="workout-foot">
      <label class="field"><span>Notes</span>
        <textarea data-field="notes" maxlength="500" placeholder="How it felt">${esc(session.notes)}</textarea>
      </label>
      <div class="btn-row">
        <button type="button" class="btn primary" data-action="finish">Finish</button>
        <button type="button" class="btn danger" data-action="discard">Discard</button>
      </div>
    </div>`;
    main.innerHTML = html;
    if (snap) paintClock(snap);
  }

  function formatChartDay(iso) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }

  function formatWeekStart(key) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key || "");
    if (!match) return "";
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }

  function weekWord(count) {
    return count === 1 ? "week" : "weeks";
  }

  function renderWeekBars(recent) {
    const max = Math.max(1, ...recent.map((week) => week.count));
    return `<div class="week-bars" role="img" aria-label="Workouts per week for the last ${recent.length} weeks">${recent
      .map((week) => {
        const height = Math.round((week.count / max) * 100);
        return `<div class="week-bar">
          <span class="week-count">${esc(String(week.count))}</span>
          <span class="week-track"><span class="week-fill" style="height:${height}%"></span></span>
          <span class="week-label">${esc(formatWeekStart(week.start))}</span>
        </div>`;
      })
      .join("")}</div>`;
  }

  function renderProgressChart(series) {
    const usable = (series.points || []).filter((point) => point.value != null && Number.isFinite(point.value));
    if (!series.points || !series.points.length) {
      return `<p class="empty">Log this exercise to see progress over time.</p>`;
    }
    if (!usable.length) {
      return `<p class="empty">No weight logged for this exercise. Switch to Total Volume to see reps over time.</p>`;
    }
    const width = 320;
    const height = 168;
    const pad = { l: 42, r: 12, t: 16, b: 30 };
    const innerW = width - pad.l - pad.r;
    const innerH = height - pad.t - pad.b;
    const values = usable.map((point) => point.value);
    const maxV = Math.max.apply(null, values);
    const span = maxV > 0 ? maxV : 1;
    function xAt(index) {
      if (usable.length === 1) return pad.l + innerW / 2;
      return pad.l + (innerW * index) / (usable.length - 1);
    }
    function yAt(value) {
      return pad.t + innerH - (value / span) * innerH;
    }
    const coords = usable.map((point, index) => [xAt(index), yAt(point.value)]);
    const line =
      coords.length > 1
        ? `<polyline class="chart-line" fill="none" points="${coords.map((pair) => pair[0].toFixed(1) + "," + pair[1].toFixed(1)).join(" ")}" />`
        : "";
    const dots = coords
      .map(
        (pair, index) =>
          `<circle class="chart-dot" cx="${pair[0].toFixed(1)}" cy="${pair[1].toFixed(1)}" r="4"><title>${esc(formatChartDay(usable[index].at))} · ${esc(String(usable[index].value))}</title></circle>`
      )
      .join("");
    const yTicks = [maxV, maxV / 2, 0]
      .map((tick) => {
        const y = yAt(tick);
        const label = String(M.roundWeight(tick));
        return `<text class="chart-axis" x="${pad.l - 6}" y="${(y + 3).toFixed(1)}" text-anchor="end">${esc(label)}</text>
          <line class="chart-grid" x1="${pad.l}" y1="${y.toFixed(1)}" x2="${width - pad.r}" y2="${y.toFixed(1)}" />`;
      })
      .join("");
    const first = usable[0];
    const last = usable[usable.length - 1];
    const xLabels =
      usable.length === 1
        ? `<text class="chart-axis" x="${xAt(0).toFixed(1)}" y="${height - 8}" text-anchor="middle">${esc(formatChartDay(first.at))}</text>`
        : `<text class="chart-axis" x="${pad.l}" y="${height - 8}" text-anchor="start">${esc(formatChartDay(first.at))}</text>
           <text class="chart-axis" x="${width - pad.r}" y="${height - 8}" text-anchor="end">${esc(formatChartDay(last.at))}</text>`;
    const unitNote =
      series.metric === "weight"
        ? "Max weight (" + series.unit + ")"
        : series.points.some((point) => point.maxWeight != null)
          ? "Total volume (" + series.unit + " × reps)"
          : "Total volume (reps)";
    const singleNote = usable.length === 1 ? `<p class="fine">One session logged. Add another to draw a trend line.</p>` : "";
    return `<svg class="progress-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(series.exercise)} ${esc(unitNote)}">
        ${yTicks}
        ${line}
        ${dots}
        ${xLabels}
      </svg>
      <p class="fine">${esc(unitNote)}</p>
      ${singleNote}`;
  }

  function renderProgressSummary() {
    const weeks = M.weeklyConsistency(state.history, new Date(), 8);
    const names = M.chartExerciseNames(state.history);
    if (!chartExercise || names.indexOf(chartExercise) === -1) chartExercise = names[0] || "";
    const series = chartExercise
      ? M.chartSeries(state.history, chartExercise, { metric: chartMetric, unit: state.settings.unit })
      : { exercise: "", metric: chartMetric, unit: state.settings.unit, points: [], empty: true, single: false };
    let html = `<article class="card streak-card">
      <p class="kicker">Weekly consistency</p>
      <div class="streak-stats">
        <div><strong>${esc(String(weeks.current))}</strong><span>Current streak · ${esc(weekWord(weeks.current))}</span></div>
        <div><strong>${esc(String(weeks.best))}</strong><span>Best streak · ${esc(weekWord(weeks.best))}</span></div>
      </div>
      ${renderWeekBars(weeks.recent)}
      <p class="fine">A week counts when you finish at least one workout. Weeks start on Monday.</p>
    </article>`;
    html += `<article class="card chart-card">
      <p class="kicker">Exercise progress</p>`;
    if (!names.length) {
      html += `<p class="empty">Finish a workout with logged sets to chart weight or volume.</p>`;
    } else {
      html += `<label class="field chart-select"><span>Exercise</span>
        <select data-action="chart-exercise" aria-label="Exercise for progress chart">
          ${names
            .map((name) => `<option value="${esc(name)}"${name === chartExercise ? " selected" : ""}>${esc(name)}</option>`)
            .join("")}
        </select>
      </label>
      <div class="segment chart-metric" role="group" aria-label="Chart metric">
        <button type="button" data-action="chart-metric" data-metric="weight" class="${chartMetric === "weight" ? "active" : ""}" aria-pressed="${chartMetric === "weight" ? "true" : "false"}">Max Weight</button>
        <button type="button" data-action="chart-metric" data-metric="volume" class="${chartMetric === "volume" ? "active" : ""}" aria-pressed="${chartMetric === "volume" ? "true" : "false"}">Total Volume</button>
      </div>
      ${renderProgressChart(series)}`;
    }
    html += `</article>`;
    return html;
  }

  function renderProgress() {
    let html = `<h1>Progress</h1><p class="lede">Streaks, exercise charts, and finished workouts.</p>`;
    html += renderProgressSummary();
    if (!state.history.length) {
      html += `<p class="empty">Nothing logged yet. Finish a workout and it will show up here.</p>`;
      main.innerHTML = html;
      return;
    }
    html += `<p class="section-label">History</p>`;
    state.history.forEach((session) => {
      const open = expandedId === session.id;
      html += `<article class="card history-item">
        <button type="button" class="history-main" data-action="toggle-history" data-id="${esc(session.id)}" aria-expanded="${open ? "true" : "false"}">
          <strong>${esc(session.name)}</strong>
          <span class="muted">${esc(formatWhen(session.completedAt || session.startedAt))} · ${esc(setsLabel(loggedCount(session)))}</span>
        </button>`;
      if (open) {
        html += `<div class="history-detail">`;
        let lastBlock = "";
        session.exercises.forEach((ex) => {
          if (ex.block && ex.block !== lastBlock) {
            html += `<p class="block-label">${esc(ex.blockLabel || "Superset")}</p>`;
          }
          lastBlock = ex.block || "";
          html += `<h3 style="margin-top:10px">${esc(exerciseTitle(ex))}</h3>`;
          ex.sets.forEach((set, index) => {
            let detail = "—";
            if (ex.tracking === "check") {
              if (set.done) detail = "Done";
              else if (ex.skipped) detail = "Skipped";
              else if (ex.optional) detail = "Optional";
              else detail = "Skipped";
            }
            else {
              const bits = [];
              if (set.reps !== "") bits.push(set.reps + " " + M.trackingLabel(ex.tracking));
              if (ex.weighted && set.weight !== "" && set.weight != null) {
                const shown = weightValue(set);
                bits.push(shown + " " + state.settings.unit);
              }
              detail = bits.join(" · ") || "—";
            }
            const mark = ex.tracking === "check" ? "" : setMark(ex, set, index);
            const warm = set.kind === "warmup" ? " warmup" : "";
            html += `<div class="mini-set${set.done ? " done" : ""}${warm}"><span>${esc(mark)}</span><span>${esc(detail)}${set.done ? "" : " · open"}</span></div>`;
          });
        });
        if (session.notes) html += `<p class="note">${esc(session.notes)}</p>`;
        html += `<button type="button" class="btn danger block" data-action="delete-history" data-id="${esc(session.id)}">Delete</button>`;
        html += `</div>`;
      }
      html += `</article>`;
    });
    main.innerHTML = html;
  }

  function renderPlans() {
    const groups = [
      ["days", "Training days"],
      ["daily", "5-Min Daily Dumbbell"],
      ["standalone", "Any day"],
      ["warmup", "Kettlebell warm-up"],
      ["golf", "Golf warm-ups"],
    ];
    let html = `<h1>Plans</h1><p class="lede">Read-only. Logging a plan does not change it.</p>`;
    groups.forEach(([group, title]) => {
      const plans = M.PLANS.filter((plan) => plan.group === group);
      if (!plans.length) return;
      html += `<p class="section-label">${esc(title)}</p>`;
      plans.forEach((plan) => {
        html += planCard(plan);
      });
    });
    const info = M.FIT_FOR_GOLF;
    html += `<p class="section-label">Fit For Golf — 30 Minute Gym</p>`;
    html += `<article class="card">
      <h2>${esc(info.name)}</h2>
      <p class="meta">${esc(info.description)}</p>
      <p class="fine">${esc(info.cadence)} About 30 minutes with the optional 10-minute warm-up. Reps are editable targets. These workouts do not change the Day 1–3 rotation.</p>
    </article>`;
    [1, 2, 3].forEach((phase) => {
      const sample = M.PLANS.find((plan) => plan.group === "ffg" && plan.phase === phase);
      html += `<p class="section-label">Phase ${phase} · Weeks ${esc(sample.weeks)}</p>`;
      M.PLANS.filter((plan) => plan.group === "ffg" && plan.phase === phase).forEach((plan) => {
        html += planCard(plan);
      });
    });
    main.innerHTML = html;
  }

  function banner() {
    if (recovery) {
      return `<div class="banner" role="status">
        <p>Saved data in this browser could not be read. A copy was kept aside, and saving is paused so it is not overwritten.</p>
        <div class="btn-row">
          <button type="button" class="btn" data-action="download-corrupt">Download raw data</button>
          <button type="button" class="btn primary" data-action="start-fresh">Start fresh</button>
        </div>
      </div>`;
    }
    if (!persist) return `<p class="banner">Saving is unavailable on this device.</p>`;
    return "";
  }

  function writeTabHash(next, mode) {
    const hash = M.tabHash(next);
    if (location.hash === hash) return;
    if (mode === "push") history.pushState({ tab: next }, "", hash);
    else history.replaceState({ tab: next }, "", hash);
  }

  function setTab(next, mode) {
    tab = M.parseTab(next);
    writeTabHash(tab, mode || "push");
    render();
  }

  function syncTabFromLocation() {
    const next = M.parseTab(location.hash);
    if (next === tab && location.hash === M.tabHash(next)) return;
    tab = next;
    if (location.hash !== M.tabHash(tab)) writeTabHash(tab, "replace");
    render();
  }

  function render() {
    if (tab === "today") renderToday();
    else if (tab === "workout") renderWorkout();
    else if (tab === "progress") renderProgress();
    else renderPlans();
    if (!persist) main.insertAdjacentHTML("afterbegin", banner());
    document.querySelectorAll(".tabs [data-tab]").forEach((button) => {
      const on = button.dataset.tab === tab;
      button.classList.toggle("active", on);
      if (on) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
    const dot = document.getElementById("workout-dot");
    if (dot) dot.hidden = !state.active;
    document.body.classList.toggle("in-workout", !!(state.active && tab === "workout"));
    if (renderedTab !== tab) {
      renderedTab = tab;
      main.scrollTop = 0;
      window.scrollTo(0, 0);
    }
    syncHeaderTimer();
    updateEmomDom();
    updateBackupReminder();
    updateCorruptButton();
  }

  function rememberWeight(ex, set) {
    if (!ex.weighted || set.weight === "" || set.weight == null) return;
    state.settings.lastWeights[ex.name] = { weight: set.weight, unit: set.unit || state.settings.unit };
  }

  function onField(input) {
    if (!state.active) return;
    if (input.dataset.field === "notes") {
      state.active.notes = input.value.slice(0, 500);
      save();
      return;
    }
    const ex = state.active.exercises[Number(input.dataset.ex)];
    const set = ex && ex.sets[Number(input.dataset.set)];
    if (!ex || !set) return;
    if (input.dataset.field === "reps") {
      set.reps = input.value;
    } else if (input.dataset.field === "weight") {
      const raw = input.value.trim();
      if (raw === "") {
        set.weight = "";
        set.unit = state.settings.unit;
      } else {
        const n = Number(raw);
        if (!Number.isFinite(n) || n < 0) return;
        set.weight = M.roundWeight(n);
        set.unit = state.settings.unit;
        rememberWeight(ex, set);
      }
    }
    save();
  }

  function startPlan(id) {
    const plan = M.planById(id);
    if (!plan) return;
    if (state.active && !window.confirm("Replace the workout in progress? It will not be saved.")) return;
    announcedCue = null;
    state.active = null;
    clearEmom();
    state.active = M.createSession(plan, {
      unit: state.settings.unit,
      lastWeights: state.settings.lastWeights,
    });
    if (!timer.running && plan.format !== "emom" && plan.format !== "flow") setDuration(plan.restDefault);
    save();
    closeSheets();
    setTab("workout", tab === "workout" ? "replace" : "push");
  }

  function finish() {
    if (!state.active) return;
    const session = state.active;
    announcedCue = null;
    delete session.clock;
    session.completedAt = new Date().toISOString();
    session.exercises.forEach((ex) => {
      ex.sets.forEach((set) => rememberWeight(ex, set));
    });
    state.history.unshift(session);
    state.active = null;
    clearEmom();
    expandedId = session.id;
    save();
    setTab("progress", "push");
    toast("Workout saved");
  }

  function discard() {
    if (!state.active) return;
    if (!window.confirm("Discard this workout? It will not be saved.")) return;
    announcedCue = null;
    state.active = null;
    clearEmom();
    save();
    render();
  }

  function exportPayload() {
    return JSON.stringify(
      { version: 1, settings: state.settings, history: state.history, active: state.active },
      null,
      2
    );
  }

  function deliverFile(filename, contents, mime) {
    const file = typeof File === "function" ? new File([contents], filename, { type: mime }) : null;
    if (file && typeof navigator.share === "function") {
      const data = { files: [file], title: filename };
      let canShare = true;
      try {
        if (typeof navigator.canShare === "function") canShare = navigator.canShare(data);
      } catch (err) {
        canShare = false;
      }
      if (canShare) {
        return navigator.share(data).then(
          () => "shared",
          (err) => {
            if (err && err.name === "AbortError") return "aborted";
            return downloadFile(filename, contents, mime);
          }
        );
      }
    }
    downloadFile(filename, contents, mime);
    return Promise.resolve("downloaded");
  }

  function downloadFile(filename, contents, mime) {
    const blob = new Blob([contents], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function rememberExport() {
    try {
      localStorage.setItem(M.EXPORT_STORAGE_KEY, String(Date.now()));
    } catch (err) {
      /* the file still downloaded; the reminder can show again */
    }
    updateBackupReminder();
  }

  function exportJson() {
    const filename = "bellwork-" + new Date().toISOString().slice(0, 10) + ".json";
    deliverFile(filename, exportPayload(), "application/json").then((result) => {
      if (result !== "aborted") rememberExport();
    });
  }

  function corruptRaw() {
    if (corruptSnapshot) return corruptSnapshot;
    try {
      return localStorage.getItem(M.CORRUPT_STORAGE_KEY);
    } catch (err) {
      return null;
    }
  }

  function downloadCorrupt() {
    const raw = corruptRaw();
    if (!raw) {
      toast("No unreadable data saved");
      return;
    }
    deliverFile("bellwork-raw.txt", raw, "text/plain");
  }

  function startFresh() {
    if (!recovery && !corruptRaw()) return;
    if (!window.confirm("Start fresh? New workouts will save again. The unreadable copy stays on this device so you can still download it.")) return;
    recovery = false;
    persist = true;
    state = M.emptyState();
    expandedId = null;
    clearEmom();
    save();
    setDuration(restSeconds());
    closeSheets();
    render();
    toast("Started fresh");
  }

  function updateBackupReminder() {
    const el = document.getElementById("backup-reminder");
    if (!el) return;
    let exportedAt = null;
    try {
      exportedAt = localStorage.getItem(M.EXPORT_STORAGE_KEY);
    } catch (err) {
      exportedAt = null;
    }
    const hasWorkouts = !!(state.active || (state.history && state.history.length));
    const text = M.backupReminder(exportedAt, Date.now(), hasWorkouts);
    el.hidden = !text;
    el.textContent = text;
  }

  function updateCorruptButton() {
    const button = document.getElementById("download-corrupt");
    if (!button) return;
    button.hidden = !corruptRaw();
  }

  function requestDurableStorage() {
    try {
      if (navigator.storage && typeof navigator.storage.persist === "function") {
        navigator.storage.persist().catch(() => {});
      }
    } catch (err) {
      /* persistence is a hint, not required to log a workout */
    }
  }

  function onForeground() {
    resumeAudio();
    syncEmom();
    syncWakeLock();
  }

  function importJson(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const clean = M.sanitizeState(JSON.parse(String(reader.result)));
        if (!clean) throw new Error("That file is not a Bellwork backup.");
        if (!window.confirm("Replace workouts on this device with the imported file?")) return;
        state = clean;
        recovery = false;
        persist = true;
        expandedId = null;
        clearEmom();
        if (!timer.running) setDuration(restSeconds());
        save();
        closeSheets();
        render();
        toast("Import complete");
      } catch (err) {
        toast(err && err.message ? err.message : "Could not import that file");
      }
    };
    reader.readAsText(file);
  }

  function onClick(event) {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const action = button.dataset.action;
    if (action === "tab") {
      const next = M.parseTab(button.dataset.tab);
      setTab(next, next === tab ? "replace" : "push");
      return;
    }
    if (action === "open-timer") {
      openSheet("timer-sheet");
      return;
    }
    if (action === "close-timer" || action === "close-settings") {
      closeSheets();
      return;
    }
    if (action === "open-settings") {
      openSheet("settings-sheet");
      return;
    }
    if (action === "start-plan") {
      startPlan(button.dataset.plan);
      return;
    }
    if (action === "ffg-phase") {
      const phase = Number(button.dataset.phase);
      if (phase === 1 || phase === 2 || phase === 3) ffgPhase = phase;
      render();
      return;
    }
    if (action === "skip-optional") {
      const ex = state.active && state.active.exercises[Number(button.dataset.ex)];
      if (!ex || !ex.optional) return;
      ex.skipped = true;
      if (ex.sets[0]) ex.sets[0].done = false;
      save();
      render();
      const next = main.querySelector(".block, .ex:not(.optional)");
      if (next && next.scrollIntoView) next.scrollIntoView({ block: "start" });
      return;
    }
    if (action === "emom-toggle") {
      const plan = activeEmomPlan();
      if (!plan) return;
      primeAudio();
      const now = Date.now();
      const pos = M.emomPosition(M.emomElapsedSeconds(emom, now), plan);
      const next = emom.running ? M.emomPause(emom, now) : pos.done ? M.emomRestart(emom, now) : M.emomStart(emom, now, false);
      setEmom(next);
      syncEmom();
      persistEmom();
      syncWakeLock();
      return;
    }
    if (action === "emom-reset") {
      const elapsed = emomElapsed();
      if ((emom.running || elapsed > 0) && !window.confirm("Reset the EMOM clock? The 30-minute count goes back to the start.")) return;
      clearEmom();
      updateEmomDom();
      return;
    }
    if (action === "download-corrupt") {
      downloadCorrupt();
      return;
    }
    if (action === "start-fresh") {
      startFresh();
      return;
    }
    if (action === "reload-app") {
      window.location.reload();
      return;
    }
    if (action === "finish") {
      finish();
      return;
    }
    if (action === "discard") {
      discard();
      return;
    }
    if (action === "toggle-set") {
      const ex = state.active && state.active.exercises[Number(button.dataset.ex)];
      const set = ex && ex.sets[Number(button.dataset.set)];
      if (!set) return;
      set.done = !set.done;
      if (set.done) {
        if (ex.skipped) delete ex.skipped;
        rememberWeight(ex, set);
        if (!timer.running && ex.restSeconds) setDuration(ex.restSeconds);
      }
      save();
      render();
      return;
    }
    if (action === "add-set") {
      const ex = state.active && state.active.exercises[Number(button.dataset.ex)];
      if (!ex) return;
      const last = ex.sets[ex.sets.length - 1];
      ex.sets.push(M.cloneSet(last, state.settings.unit));
      save();
      render();
      return;
    }
    if (action === "remove-set") {
      const ex = state.active && state.active.exercises[Number(button.dataset.ex)];
      if (!ex || ex.sets.length < 2) return;
      ex.sets.pop();
      save();
      render();
      return;
    }
    if (action === "toggle-history") {
      expandedId = expandedId === button.dataset.id ? null : button.dataset.id;
      render();
      return;
    }
    if (action === "toggle-form") {
      const key = button.dataset.form || "";
      openForm = openForm === key ? null : key;
      render();
      return;
    }
    if (action === "chart-metric") {
      chartMetric = button.dataset.metric === "volume" ? "volume" : "weight";
      render();
      return;
    }
    if (action === "delete-history") {
      const session = state.history.find((item) => item.id === button.dataset.id);
      if (!session) return;
      if (!window.confirm("Delete this workout?")) return;
      state.history = state.history.filter((item) => item.id !== session.id);
      if (expandedId === session.id) expandedId = null;
      save();
      render();
      return;
    }
    if (action === "clock-toggle") {
      toggleSessionClock();
      return;
    }
    if (action === "clock-reset") {
      resetSessionClock();
      return;
    }
    if (action === "timer-toggle" || action === "timer-preset" || action === "timer-adjust" || action === "timer-reset") {
      if (activeEmomPlan()) return;
    }
    if (action === "timer-toggle") {
      primeAudio();
      if (timer.running) {
        timer.remaining = Math.max(0, Math.round((timer.endsAt - Date.now()) / 1000));
        timer.running = false;
      } else {
        if (timer.remaining <= 0) timer.remaining = timer.duration;
        timer.running = true;
        timer.endsAt = Date.now() + timer.remaining * 1000;
      }
      updateTimerDom();
      return;
    }
    if (action === "timer-preset") {
      setDuration(Number(button.dataset.seconds));
      return;
    }
    if (action === "timer-adjust") {
      const base = timer.running ? timer.remaining : timer.duration;
      setDuration(base + Number(button.dataset.delta));
      return;
    }
    if (action === "timer-reset") {
      timer.remaining = timer.duration;
      timer.running = false;
      updateTimerDom();
      return;
    }
    if (action === "unit") {
      const unit = button.dataset.unit === "kg" ? "kg" : "lb";
      if (state.settings.unit !== unit) {
        state.settings.unit = unit;
        save();
        render();
      }
      syncUnits();
      return;
    }
    if (action === "export") {
      exportJson();
      return;
    }
    if (action === "import") {
      document.getElementById("import-file").click();
    }
  }

  document.body.addEventListener("click", onClick);
  document.body.addEventListener("input", (event) => {
    const input = event.target;
    if (input && input.dataset && input.dataset.field) onField(input);
  });
  document.body.addEventListener("change", (event) => {
    const el = event.target;
    if (el && el.dataset && el.dataset.action === "chart-exercise") {
      chartExercise = el.value;
      render();
    }
  });
  document.getElementById("import-file").addEventListener("change", (event) => {
    const file = event.target.files && event.target.files[0];
    event.target.value = "";
    if (file) importJson(file);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeSheets();
  });
  document.addEventListener("pointerdown", () => {
    primeAudio();
    requestDurableStorage();
  });
  document.addEventListener("focusin", (event) => {
    const el = event.target;
    if (!el || !el.matches || !el.matches("input, textarea")) return;
    revealField(el);
    setTimeout(() => revealField(el), 350);
  });
  window.addEventListener("storage", (event) => {
    if (event.key === M.EMOM_STORAGE_KEY) {
      let saved = null;
      if (event.newValue) {
        try {
          saved = JSON.parse(event.newValue);
        } catch (err) {
          return;
        }
      }
      const activeSessionId = emomSessionId();
      const plan = M.emomOnStorage({
        key: event.key,
        saved: saved,
        activeSessionId: activeSessionId,
        nextSessionId: activeSessionId,
      });
      if (plan.ignore) return;
      setEmom(plan.clock || M.emomReset());
      syncWakeLock();
      updateEmomDom();
      return;
    }
    if (event.key !== M.STORAGE_KEY && event.key != null) return;
    const prevId = state.active ? state.active.id : null;
    state = load();
    settleSessionClock();
    const nextId = state.active ? state.active.id : null;
    const plan = M.emomOnStorage({
      key: event.key,
      activeSessionId: prevId,
      nextSessionId: nextId,
    });
    if (!plan.keepClock) {
      restoreEmom();
      syncWakeLock();
    }
    render();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      persistEmom();
      syncWakeLock();
      return;
    }
    onForeground();
  });
  window.addEventListener("pageshow", onForeground);
  window.addEventListener("pagehide", persistEmom);

  tab = M.parseTab(location.hash);
  writeTabHash(tab, "replace");
  window.addEventListener("hashchange", syncTabFromLocation);
  window.addEventListener("popstate", syncTabFromLocation);
  state = load();
  settleSessionClock();
  restoreEmom();
  setDuration(restSeconds());
  render();
  syncEmom();
  syncWakeLock();
  requestDurableStorage();
  setInterval(tick, 250);

  if ("serviceWorker" in navigator) {
    let sawController = !!navigator.serviceWorker.controller;
    let reloading = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!sawController) {
        sawController = true;
        return;
      }
      if (state.active) {
        const banner = document.getElementById("update-banner");
        if (banner) banner.hidden = false;
        return;
      }
      if (reloading) return;
      reloading = true;
      window.location.reload();
    });
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }

  /* Scroll the focused field above the fixed tab bar. The shell itself is not
     resized from the visual viewport; iOS standalone reports a short, stale
     height there and that left a dead band under the tabs. */
  function revealField(el) {
    if (!el || el.tagName !== "INPUT" && el.tagName !== "TEXTAREA") return;
    if (!main.contains(el)) return;
    const tab = document.querySelector(".tabs");
    const header = document.querySelector(".header");
    const rect = el.getBoundingClientRect();
    const limitBottom = (tab ? tab.getBoundingClientRect().top : window.innerHeight) - 12;
    const limitTop = (header ? header.getBoundingClientRect().bottom : 0) + 12;
    let delta = 0;
    if (rect.bottom > limitBottom) delta = rect.bottom - limitBottom;
    else if (rect.top < limitTop) delta = rect.top - limitTop;
    if (delta) window.scrollBy(0, delta);
  }

  window.addEventListener("resize", () => revealField(document.activeElement));
})();
