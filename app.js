/* Bellwork UI. Data and plans live in model.js. Workouts stay in localStorage. */
(function () {
  const M = window.BellworkModel;
  const main = document.getElementById("main");
  if (!M || !main) {
    if (main) main.textContent = "Bellwork failed to load.";
    return;
  }

  const TABS = ["today", "workout", "progress", "plans"];
  let state = M.emptyState();
  let persist = true;
  let tab = "today";
  let ffgPhase = 1;
  let renderedTab = null;
  let expandedId = null;
  let toastTimer = 0;
  let audioCtx = null;

  const timer = {
    duration: 75,
    remaining: 75,
    running: false,
    endsAt: 0,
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
      return M.emptyState();
    }
    if (!raw) return M.emptyState();
    try {
      const clean = M.sanitizeState(JSON.parse(raw));
      if (!clean) throw new Error("bad");
      return clean;
    } catch (err) {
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
    if (audioCtx.state === "suspended") audioCtx.resume();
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
    if (!timer.running) return;
    const left = Math.max(0, Math.round((timer.endsAt - Date.now()) / 1000));
    if (left !== timer.remaining) {
      timer.remaining = left;
      updateTimerDom();
    }
    if (left <= 0) {
      timer.running = false;
      timer.remaining = 0;
      updateTimerDom();
      chime();
      toast("Rest complete");
    }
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
      html += `<ul class="list">${pending.map(exerciseLine).join("")}</ul>`;
      pending = [];
    }
    groups.forEach((group) => {
      if (!group.block) {
        group.items.forEach((item) => pending.push(item.ex));
        return;
      }
      flush();
      const rest = group.items[0].ex.restSeconds;
      const step = blockStep(group);
      html += `<section class="block"><p class="block-label">${esc(step)} · ${esc(group.label)}${rest ? " · rest " + rest + "s" : ""}</p><ul class="list">${group.items.map((item) => exerciseLine(item.ex)).join("")}</ul></section>`;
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
    return `<article class="card">
          <h2>${esc(plan.name)}</h2>
          <p class="meta">${esc(plan.summary)}</p>
          ${renderPlanBody(plan)}
          <button type="button" class="btn block" data-action="start-plan" data-plan="${esc(plan.id)}" style="margin-top:12px">Log this workout</button>
        </article>`;
  }

  function renderLoggedExercise(ex, exIndex) {
    let html = `<article class="card ex${ex.optional ? " optional" : ""}" id="ex-${exIndex}">`;
    html += `<div class="ex-head"><h3>${esc(exerciseTitle(ex))}</h3>`;
    if (ex.optional) html += `<span class="badge">Optional</span>`;
    else if (ex.prescription) html += `<span class="rx">${esc(ex.prescription)}</span>`;
    html += `</div>`;
    if (ex.optional) {
      const lead = ex.note ? ex.note + ". " : "";
      html += `<p class="note">${esc(lead)}10 min. Check it off, or skip into the first block.</p>`;
    } else if (ex.note) html += `<p class="note">${esc(ex.note)}</p>`;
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

  function renderToday() {
    const next = M.planById(M.nextStrengthPlanId(state.history));
    const last = state.history[0];
    let html = "";
    html += `<p class="kicker">${esc(todayLabel())}</p>`;
    html += `<h1>Today</h1>`;
    if (state.active) {
      html += `<article class="card hero">
        <p class="kicker">In progress</p>
        <h2>${esc(state.active.name)}</h2>
        <p class="meta">${esc(setsLabel(loggedCount(state.active)))} checked · rest ${esc(String(state.active.restDefault))}s</p>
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
    let html = `<p class="kicker">Logging</p><h1>${esc(session.name)}</h1>`;
    html += `<p class="meta">Rest default ${esc(String(session.restDefault))}s · <button type="button" class="linkish" data-action="open-timer">Open rest timer</button></p>`;
    exerciseGroups(session.exercises).forEach((group) => {
      if (group.block) {
        const rest = group.items[0].ex.restSeconds;
        const step = blockStep(group);
        html += `<section class="block" id="block-${esc(group.block)}">`;
        html += `<p class="block-label">${esc(step)} · ${esc(group.label)}${rest ? " · rest " + rest + "s" : ""}</p>`;
        group.items.forEach((item) => {
          html += renderLoggedExercise(item.ex, item.index);
        });
        html += `</section>`;
      } else {
        group.items.forEach((item) => {
          html += renderLoggedExercise(item.ex, item.index);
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
  }

  function renderProgress() {
    let html = `<h1>Progress</h1><p class="lede">Finished workouts, newest first.</p>`;
    if (!state.history.length) {
      html += `<p class="empty">Nothing logged yet. Finish a workout and it will show up here.</p>`;
      main.innerHTML = html;
      return;
    }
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
      ["warmup", "Kettlebell warm-up"],
      ["golf", "Golf warm-ups"],
    ];
    let html = `<h1>Plans</h1><p class="lede">Read-only. Logging a plan does not change it.</p>`;
    groups.forEach(([group, title]) => {
      html += `<p class="section-label">${esc(title)}</p>`;
      M.PLANS.filter((plan) => plan.group === group).forEach((plan) => {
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
    return `<p class="banner">Saved data in this browser could not be read. Saving is paused so it is not overwritten. Import a backup to continue.</p>`;
  }

  function render() {
    if (tab === "today") renderToday();
    else if (tab === "workout") renderWorkout();
    else if (tab === "progress") renderProgress();
    else renderPlans();
    if (!persist) main.insertAdjacentHTML("afterbegin", banner());
    document.querySelectorAll("[data-tab]").forEach((button) => {
      const on = button.dataset.tab === tab;
      button.classList.toggle("active", on);
      if (on) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
    const dot = document.getElementById("workout-dot");
    if (dot) dot.hidden = !state.active;
    if (location.hash !== "#" + tab) history.replaceState(null, "", "#" + tab);
    if (renderedTab !== tab) {
      renderedTab = tab;
      main.scrollTop = 0;
      window.scrollTo(0, 0);
    }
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
    state.active = M.createSession(plan, {
      unit: state.settings.unit,
      lastWeights: state.settings.lastWeights,
    });
    if (!timer.running) setDuration(plan.restDefault);
    save();
    tab = "workout";
    closeSheets();
    render();
  }

  function finish() {
    if (!state.active) return;
    const session = state.active;
    session.completedAt = new Date().toISOString();
    session.exercises.forEach((ex) => {
      ex.sets.forEach((set) => rememberWeight(ex, set));
    });
    state.history.unshift(session);
    state.active = null;
    expandedId = session.id;
    save();
    tab = "progress";
    render();
    toast("Workout saved");
  }

  function discard() {
    if (!state.active) return;
    if (!window.confirm("Discard this workout? It will not be saved.")) return;
    state.active = null;
    save();
    render();
  }

  function exportJson() {
    const blob = new Blob(
      [JSON.stringify({ version: 1, settings: state.settings, history: state.history, active: state.active }, null, 2)],
      { type: "application/json" }
    );
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "bellwork-" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function importJson(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const clean = M.sanitizeState(JSON.parse(String(reader.result)));
        if (!clean) throw new Error("That file is not a Bellwork backup.");
        if (!window.confirm("Replace workouts on this device with the imported file?")) return;
        state = clean;
        persist = true;
        expandedId = null;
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
      tab = TABS.includes(button.dataset.tab) ? button.dataset.tab : "today";
      render();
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
  document.getElementById("import-file").addEventListener("change", (event) => {
    const file = event.target.files && event.target.files[0];
    event.target.value = "";
    if (file) importJson(file);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeSheets();
  });
  document.addEventListener("pointerdown", primeAudio);
  document.addEventListener("focusin", (event) => {
    const el = event.target;
    if (!el || !el.matches || !el.matches("input, textarea")) return;
    revealField(el);
    setTimeout(() => revealField(el), 350);
  });
  window.addEventListener("storage", (event) => {
    if (event.key !== M.STORAGE_KEY) return;
    state = load();
    render();
  });

  const initial = location.hash.replace("#", "");
  if (TABS.includes(initial)) tab = initial;
  state = load();
  setDuration(restSeconds());
  render();
  setInterval(tick, 250);

  if ("serviceWorker" in navigator) {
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
