/* =========================================================
   PULSE FIT — Frontend logic
   Talks to the local Flask API (see backend/app.py) for all
   data storage — activities, goals, BMI and suggestions all
   persist server-side in backend/data/data.json.
   ========================================================= */

const API = ""; // same-origin: Flask serves the frontend too

const RING_CIRCUMFERENCE = 2 * Math.PI * 52; // r=52, matches SVG circles

let stepsChart = null;
let caloriesChart = null;

// ---------------------------------------------------------------------------
// Navigation
// ---------------------------------------------------------------------------

function initNav() {
  // Wire up EVERY element with a data-view attribute — this includes the
  // sidebar nav, the mobile bottom nav, AND inline shortcut buttons like
  // "+ Add new" on the Recent Activity card. Using a broad [data-view]
  // selector (instead of only .nav-btn/.mnav-btn) is what makes those
  // shortcut buttons actually work.
  const navButtons = document.querySelectorAll("[data-view]");
  navButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const view = btn.dataset.view;
      showView(view);
    });
  });
}

function showView(view) {
  document.querySelectorAll(".view").forEach((v) => v.classList.remove("is-active"));
  document.getElementById(`view-${view}`).classList.add("is-active");

  document.querySelectorAll(".nav-btn, .mnav-btn").forEach((b) => {
    b.classList.toggle("is-active", b.dataset.view === view);
  });

  // Refresh data relevant to the view being opened
  if (view === "dashboard") loadDashboard();
  if (view === "log") loadFullActivityList();
  if (view === "goals") loadGoalsForm();
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function apiGet(path) {
  const res = await fetch(API + path);
  if (!res.ok) throw new Error(`GET ${path} failed`);
  return res.json();
}

async function apiPost(path, body) {
  const res = await fetch(API + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`POST ${path} failed`);
  return res.json();
}

async function apiPut(path, body) {
  const res = await fetch(API + path, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`PUT ${path} failed`);
  return res.json();
}

async function apiDelete(path) {
  const res = await fetch(API + path, { method: "DELETE" });
  if (!res.ok) throw new Error(`DELETE ${path} failed`);
  return res.json();
}

function fmtNumber(n) {
  return Math.round(n).toLocaleString();
}

function setRing(circleEl, ratio) {
  const clamped = Math.max(0, Math.min(1, ratio));
  const offset = RING_CIRCUMFERENCE * (1 - clamped);
  circleEl.style.strokeDasharray = RING_CIRCUMFERENCE;
  circleEl.style.strokeDashoffset = offset;
}

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------

async function loadDashboard() {
  const today = new Date();
  document.getElementById("today-date").textContent = today.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  let summary;
  try {
    summary = await apiGet("/api/summary");
  } catch (err) {
    console.error("Could not load dashboard summary:", err);
    showApiError();
    return;
  }
  const { daily, weekly, weekly_by_day, goals } = summary;

  // Rings
  document.getElementById("val-steps").textContent = fmtNumber(daily.steps);
  document.getElementById("val-calories").textContent = fmtNumber(daily.calories);
  document.getElementById("val-duration").textContent = fmtNumber(daily.duration);

  document.getElementById("goal-steps-text").textContent = `of ${fmtNumber(goals.steps)}`;
  document.getElementById("goal-calories-text").textContent = `of ${fmtNumber(goals.calories)} kcal`;
  document.getElementById("goal-duration-text").textContent = `of ${fmtNumber(goals.duration)} min`;

  setRing(document.getElementById("ring-steps"), daily.steps / (goals.steps || 1));
  setRing(document.getElementById("ring-calories"), daily.calories / (goals.calories || 1));
  setRing(document.getElementById("ring-duration"), daily.duration / (goals.duration || 1));

  // Weekly strip
  document.getElementById("week-steps").textContent = fmtNumber(weekly.steps);
  document.getElementById("week-calories").textContent = fmtNumber(weekly.calories);
  document.getElementById("week-duration").textContent = fmtNumber(weekly.duration);
  document.getElementById("week-workouts").textContent = weekly.workouts;

  renderWeeklyCharts(weekly_by_day);

  try {
    const activities = await apiGet("/api/activities");
    renderActivityList(activities, "recent-activity-list", 5);
  } catch (err) {
    console.error("Could not load activities:", err);
  }
}

// Shown when the backend can't be reached at all (e.g. the Flask server
// isn't running, or the page was opened directly from disk instead of
// via http://127.0.0.1:5000).
function showApiError() {
  const banner = `<li class="empty-state">Couldn't reach the server. Make sure you started it with
    <code>python app.py</code> and are viewing the app at http://127.0.0.1:5000.</li>`;
  const recent = document.getElementById("recent-activity-list");
  if (recent) recent.innerHTML = banner;
}

function renderWeeklyCharts(weeklyByDay) {
  if (typeof Chart === "undefined") {
    console.error("Chart.js did not load — check your internet connection (charts are loaded from a CDN).");
    return;
  }
  const days = Object.keys(weeklyByDay).sort();
  const labels = days.map((d) =>
    new Date(d + "T00:00:00").toLocaleDateString(undefined, { weekday: "short" })
  );
  const steps = days.map((d) => weeklyByDay[d].steps);
  const calories = days.map((d) => weeklyByDay[d].calories);

  const ctxSteps = document.getElementById("chart-steps");
  const ctxCalories = document.getElementById("chart-calories");

  if (stepsChart) stepsChart.destroy();
  if (caloriesChart) caloriesChart.destroy();

  stepsChart = new Chart(ctxSteps, {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          label: "Steps",
          data: steps,
          backgroundColor: "#C35CAD",
          borderRadius: 8,
          maxBarThickness: 34,
        },
      ],
    },
    options: chartOptions(),
  });

  caloriesChart = new Chart(ctxCalories, {
    type: "line",
    data: {
      labels,
      datasets: [
        {
          label: "Calories",
          data: calories,
          borderColor: "#DB6380",
          backgroundColor: "rgba(219, 99, 128, 0.15)",
          tension: 0.35,
          fill: true,
          pointBackgroundColor: "#DB6380",
          pointRadius: 4,
        },
      ],
    },
    options: chartOptions(),
  });
}

function chartOptions() {
  return {
    responsive: true,
    plugins: { legend: { display: false } },
    scales: {
      x: { grid: { display: false } },
      y: { beginAtZero: true, grid: { color: "#F3DCEB" } },
    },
  };
}

function renderActivityList(activities, elementId, limit) {
  const list = document.getElementById(elementId);
  const sorted = [...activities].sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  const items = limit ? sorted.slice(0, limit) : sorted;

  if (items.length === 0) {
    list.innerHTML = `<li class="empty-state">No activity logged yet. Add your first workout!</li>`;
    return;
  }

  list.innerHTML = items
    .map(
      (a) => `
      <li>
        <div class="activity-main">
          <span class="activity-type">${escapeHtml(a.type)}</span>
          <span class="activity-date">${a.date}</span>
        </div>
        <div class="activity-metrics">
          <span><b>${fmtNumber(a.duration)}</b> min</span>
          <span><b>${fmtNumber(a.calories)}</b> kcal</span>
          <span><b>${fmtNumber(a.steps)}</b> steps</span>
        </div>
        <button class="activity-delete" data-id="${a.id}" title="Delete entry">✕</button>
      </li>`
    )
    .join("");

  list.querySelectorAll(".activity-delete").forEach((btn) => {
    btn.addEventListener("click", async () => {
      await apiDelete(`/api/activities/${btn.dataset.id}`);
      loadDashboard();
      loadFullActivityList();
    });
  });
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

// ---------------------------------------------------------------------------
// Log Activity
// ---------------------------------------------------------------------------

async function loadFullActivityList() {
  const activities = await apiGet("/api/activities");
  renderActivityList(activities, "full-activity-list", null);
}

function initActivityForm() {
  const form = document.getElementById("activity-form");
  const dateInput = document.getElementById("input-date");
  dateInput.value = new Date().toISOString().slice(0, 10);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const payload = {
      type: document.getElementById("input-type").value,
      duration: document.getElementById("input-duration").value,
      calories: document.getElementById("input-calories").value,
      steps: document.getElementById("input-steps").value,
      date: dateInput.value,
    };

    await apiPost("/api/activities", payload);

    const msg = document.getElementById("log-msg");
    msg.textContent = "Activity logged! Check your dashboard for updated progress.";
    form.reset();
    dateInput.value = new Date().toISOString().slice(0, 10);
    setTimeout(() => (msg.textContent = ""), 3500);

    loadFullActivityList();
  });
}

// ---------------------------------------------------------------------------
// BMI Calculator
// ---------------------------------------------------------------------------

function initBmiForm() {
  const form = document.getElementById("bmi-form");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const height_cm = document.getElementById("input-height").value;
    const weight_kg = document.getElementById("input-weight").value;

    const result = await apiPost("/api/bmi", { height_cm, weight_kg });
    renderBmiResult(result);
  });
}

function renderBmiResult(result) {
  const box = document.getElementById("bmi-result");
  box.hidden = false;

  document.getElementById("bmi-value").textContent = result.bmi;
  document.getElementById("bmi-category").textContent = result.category;
  document.getElementById("bmi-explanation").textContent = result.explanation;
  document.getElementById("bmi-water").textContent = result.water_liters;

  document.getElementById("bmi-exercise-tips").innerHTML = result.exercise
    .map((t) => `<li>${escapeHtml(t)}</li>`)
    .join("");
  document.getElementById("bmi-food-tips").innerHTML = result.food
    .map((t) => `<li>${escapeHtml(t)}</li>`)
    .join("");

  // Position marker on the 15–40 BMI scale
  const minBmi = 15;
  const maxBmi = 40;
  const pct = Math.max(0, Math.min(1, (result.bmi - minBmi) / (maxBmi - minBmi)));
  document.getElementById("bmi-marker").style.left = `calc(${pct * 100}% - 2px)`;

  box.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

// ---------------------------------------------------------------------------
// Food & Exercise suggestions
// ---------------------------------------------------------------------------

async function loadFoodSuggestions() {
  const data = await apiGet("/api/suggestions/food");
  const grid = document.getElementById("food-suggestion-grid");
  const meta = {
    breakfast: { label: "Breakfast", color: "#FDCDBD" },
    lunch: { label: "Lunch", color: "#ED9DBA" },
    dinner: { label: "Dinner", color: "#C35CAD" },
    snacks: { label: "Snacks", color: "#A99CC8" },
  };

  grid.innerHTML = Object.keys(data)
    .map((key) => {
      const items = data[key]
        .map(
          (item) =>
            `<li class="suggestion-item"><span>${escapeHtml(item.name)}</span><span class="tag">${item.calories} kcal</span></li>`
        )
        .join("");
      return `
        <div class="suggestion-card">
          <h3><span class="suggestion-swatch" style="background:${meta[key].color}"></span>${meta[key].label}</h3>
          <ul>${items}</ul>
        </div>`;
    })
    .join("");
}

async function loadExerciseSuggestions() {
  const data = await apiGet("/api/suggestions/exercise");
  const grid = document.getElementById("exercise-suggestion-grid");
  const meta = {
    beginner: { label: "Beginner", color: "#DF9DE2" },
    intermediate: { label: "Intermediate", color: "#DB6380" },
    advanced: { label: "Advanced", color: "#7D2C6F" },
  };

  grid.innerHTML = Object.keys(data)
    .map((key) => {
      const items = data[key]
        .map(
          (item) =>
            `<li class="suggestion-item"><span>${escapeHtml(item.name)}</span><span class="tag">${item.duration} min</span></li>`
        )
        .join("");
      return `
        <div class="suggestion-card">
          <h3><span class="suggestion-swatch" style="background:${meta[key].color}"></span>${meta[key].label}</h3>
          <ul>${items}</ul>
        </div>`;
    })
    .join("");
}

// ---------------------------------------------------------------------------
// Goals
// ---------------------------------------------------------------------------

async function loadGoalsForm() {
  const goals = await apiGet("/api/goals");
  document.getElementById("goal-steps").value = goals.steps;
  document.getElementById("goal-calories").value = goals.calories;
  document.getElementById("goal-duration").value = goals.duration;
}

function initGoalsForm() {
  const form = document.getElementById("goals-form");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
      steps: document.getElementById("goal-steps").value,
      calories: document.getElementById("goal-calories").value,
      duration: document.getElementById("goal-duration").value,
    };
    await apiPut("/api/goals", payload);
    const msg = document.getElementById("goals-msg");
    msg.textContent = "Goals updated!";
    setTimeout(() => (msg.textContent = ""), 2500);
  });
}

// ---------------------------------------------------------------------------
// Init
// ---------------------------------------------------------------------------

document.addEventListener("DOMContentLoaded", () => {
  initNav();
  initActivityForm();
  initBmiForm();
  initGoalsForm();

  loadDashboard();
  loadFoodSuggestions();
  loadExerciseSuggestions();
});
