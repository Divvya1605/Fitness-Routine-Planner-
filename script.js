 // =============================================
// script.js — FitWeek Frontend Logic
// Uses localStorage for persistence +
// REST API for exercise library sync
// =============================================

/* ── Constants ────────────────────────────── */
const DAYS = ['Sunday','Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const API   = ''; // same origin — empty base

/* ── State ────────────────────────────────── */
let state = {
  schedule:  {},    // { "Monday": { exercises: [{ ...ex, instanceId, done }], completed: false } }
  exercises: [],    // all available exercises (loaded from API)
  selectedDay: null,
  selectedExercise: [],
};

/* ── Boot ─────────────────────────────────── */
document.addEventListener('DOMContentLoaded', async () => {
  loadFromStorage();
  await fetchExercises();
  renderDaysGrid();
  renderExerciseGrid();
  renderDayChips();
  updateProgress();
  updateStats();
  bindEvents();
  highlightToday();
});

/* ── localStorage ─────────────────────────── */
function loadFromStorage() {
  try {
    const raw = localStorage.getItem('fitweek_schedule');
    if (raw) state.schedule = JSON.parse(raw);
  } catch (e) { state.schedule = {}; }
}
function saveToStorage() {
  localStorage.setItem('fitweek_schedule', JSON.stringify(state.schedule));
}

/* ── API Helpers ──────────────────────────── */
async function fetchExercises() {
  try {
    const res = await fetch(`${API}/api/exercises`);
    const data = await res.json();
    if (data.success) state.exercises = data.exercises;
  } catch {
    // Fallback: embed default exercises if server is unreachable
    state.exercises = [
      { id:'pushups',    name:'Push-ups',      category:'Strength',    icon:'💪' },
      { id:'squats',     name:'Squats',         category:'Strength',    icon:'🏋️' },
      { id:'running',    name:'Running',        category:'Cardio',      icon:'🏃' },
      { id:'yoga',       name:'Yoga',           category:'Flexibility', icon:'🧘' },
      { id:'plank',      name:'Plank',          category:'Core',        icon:'🔥' },
      { id:'cycling',    name:'Cycling',        category:'Cardio',      icon:'🚴' },
      { id:'pullups',    name:'Pull-ups',       category:'Strength',    icon:'🏆' },
      { id:'jumping',    name:'Jumping Jacks',  category:'Cardio',      icon:'⭐' },
      { id:'lunges',     name:'Lunges',         category:'Strength',    icon:'🦵' },
      { id:'swimming',   name:'Swimming',       category:'Cardio',      icon:'🏊' },
      { id:'stretching', name:'Stretching',     category:'Flexibility', icon:'🌿' },
      { id:'hiit',       name:'HIIT',           category:'Cardio',      icon:'⚡' },
      { id:'deadlift',   name:'Deadlifts',      category:'Strength',    icon:'🏋️' },
      { id:'meditation', name:'Meditation',     category:'Mindfulness', icon:'🧠' },
      { id:'burpees',    name:'Burpees',        category:'Cardio',      icon:'💥' },
    ];
  }
}

async function saveCustomExercise(name, category, icon) {
  try {
    const res = await fetch(`${API}/api/exercises`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, category, icon })
    });
    const data = await res.json();
    if (data.success) {
      state.exercises.push(data.exercise);
      return data.exercise;
    }
  } catch {
    // Fallback: add locally
    const ex = { id: `custom_${Date.now()}`, name, category: category || 'Custom', icon: icon || '✨' };
    state.exercises.push(ex);
    return ex;
  }
}

/* ── Render: Days Grid ────────────────────── */
function renderDaysGrid() {
  const grid = document.getElementById('daysGrid');
  grid.innerHTML = '';

  const today = new Date().toLocaleDateString('en-US', { weekday: 'long' });

  DAYS.forEach(day => {
    const dayData   = state.schedule[day] || { exercises: [], completed: false };
    const isToday   = day === today;
    const isDone    = dayData.completed;
    const exercises = dayData.exercises || [];
    const isRest = dayData.rest;

    // Build exercise preview pills (max 3 shown)
    const visibleEx  = exercises.slice(0, 3);
    const extraCount = exercises.length - visibleEx.length;

    const pillsHTML = visibleEx.map(ex =>
      `<span class="ex-pill ${ex.done ? 'done-pill' : ''}">
         ${ex.icon} ${ex.name}
       </span>`
    ).join('');
    const moreHTML = extraCount > 0 ? `<span class="ex-pill-more">+${extraCount} more</span>` : '';
    const emptyHTML = exercises.length === 0
      ? `<p class="day-empty-hint">No workouts yet</p>` : '';

    // Badge
    let badgeHTML = '';
    if (isRest) badgeHTML = `<span class="day-badge badge-rest">Rest</span>`;
    else if (isToday) badgeHTML = `<span class="day-badge badge-today">Today</span>`;
    else if (isDone) badgeHTML = `<span class="day-badge badge-done">✓ Done</span>`;

    // Card
    const card = document.createElement('div');
    card.className = `day-card ${isDone ? 'is-completed' : ''} ${isToday ? 'is-today' : ''}`;
    card.dataset.day = day;
    card.innerHTML = `
      <div class="day-card-header">
        <div>
          <div class="day-name">${day}</div>
          <div class="day-date">${getDayDate(day)}</div>
        </div>
        ${badgeHTML}
      </div>

      <div class="day-exercises">
        ${emptyHTML}
        ${pillsHTML}
        ${moreHTML}
      </div>

      <div class="day-card-footer">
        <button class="day-complete-toggle ${isDone ? 'is-done' : ''}"
          data-day="${day}" aria-label="Toggle completion">
          <i class="bi ${isDone ? 'bi-check-circle-fill' : 'bi-circle'}"></i>
          ${isDone ? 'Completed' : 'Mark done'}
        </button>
        <button class="day-add-btn" data-day="${day}" aria-label="Add exercise to ${day}">
          <i class="bi bi-plus-lg"></i>
        </button>
         <button class="day-rest-btn" data-day="${day}">🛌</button>
      </div>
    `;

    // Click card body → day detail modal
    card.addEventListener('click', e => {
      if (!e.target.closest('.day-card-footer')) openDayDetail(day);
    });

    // Toggle complete button
    card.querySelector('.day-complete-toggle').addEventListener('click', e => {
      e.stopPropagation();
      toggleDayComplete(day);
    });

    // Add exercise button → opens modal with this day pre-selected
    card.querySelector('.day-add-btn').addEventListener('click', e => {
      e.stopPropagation();
      openAddExerciseModal(day);
    });
     card.querySelector('.day-rest-btn').addEventListener('click', e => {
     e.stopPropagation(); // prevents card click
     toggleRestDay(day);
     });
    grid.appendChild(card);
  });
}

/* ── Render: Exercise Grid (modal) ───────── */
function renderExerciseGrid(filterCat = 'All') {
  const grid = document.getElementById('exerciseGrid');
  grid.innerHTML = '';

  const list = filterCat === 'All'
    ? state.exercises
    : state.exercises.filter(e => e.category === filterCat);

  if (list.length === 0) {
    grid.innerHTML = `<p class="text-center" style="color:var(--text-muted);font-size:.85rem;grid-column:1/-1;padding:16px">No exercises in this category</p>`;
    return;
  }

  list.forEach(ex => {
    const item = document.createElement('div');
    item.className = 'exercise-item';
    item.dataset.id = ex.id;
    item.innerHTML = `
      <div class="exercise-item-icon">${ex.icon}</div>
      <div class="exercise-item-name">${ex.name}</div>
    `;
    item.addEventListener('click', () => selectExercise(ex, item));
    grid.appendChild(item);
  });
}

/* ── Render: Day Chips (modal) ───────────── */
function renderDayChips() {
  const wrap = document.getElementById('dayChips');
  wrap.innerHTML = '';
  DAYS.forEach(day => {
    const chip = document.createElement('button');
    chip.className = 'day-chip';
    chip.textContent = day.slice(0, 3);
    chip.dataset.day = day;
    chip.addEventListener('click', () => {
      document.querySelectorAll('.day-chip').forEach(c => c.classList.remove('selected'));
      chip.classList.add('selected');
      state.selectedDay = day;
    });
    wrap.appendChild(chip);
  });
}

/* ── Render: Day Detail Modal ────────────── */
function openDayDetail(day) {
  state.selectedDay = day;
  const dayData   = state.schedule[day] || { exercises: [], completed: false };
  const exercises = dayData.exercises || [];

  document.getElementById('dayDetailModalLabel').textContent = day;
  document.getElementById('dayDetailEyebrow').textContent =
    `${getDayDate(day)} ✦ ${exercises.length} exercise${exercises.length !== 1 ? 's' : ''}`;

  const list  = document.getElementById('dayDetailList');
  const empty = document.getElementById('dayDetailEmpty');
  const completeBtn = document.getElementById('dayDetailCompleteBtn');

  list.innerHTML = '';

  if (exercises.length === 0) {
    list.style.display = 'none';
    empty.style.display = 'block';
  } else {
    list.style.display = 'flex';
    empty.style.display = 'none';

    exercises.forEach(ex => {
      const row = document.createElement('div');
      row.className = `detail-exercise-row ${ex.done ? 'is-done-row' : ''}`;
      row.dataset.instanceId = ex.instanceId;
      row.innerHTML = `
        <span class="detail-ex-icon">${ex.icon}</span>
        <span class="detail-ex-name ${ex.done ? 'done-text' : ''}">${ex.name}</span>
        <span class="detail-ex-cat">${ex.category}</span>
        <div class="detail-ex-actions">
          <button class="detail-check-btn ${ex.done ? 'checked' : ''}"
            title="Mark done" aria-label="Toggle done">
            <i class="bi ${ex.done ? 'bi-check-lg' : 'bi-check'}"></i>
          </button>
          <button class="detail-del-btn" title="Remove exercise" aria-label="Delete">
            <i class="bi bi-trash3"></i>
          </button>
        </div>
      `;

      // Toggle individual exercise done
      row.querySelector('.detail-check-btn').addEventListener('click', () => {
        ex.done = !ex.done;
        saveToStorage();
        openDayDetail(day); // re-render
        renderDaysGrid();
        updateProgress();
      });

      // Delete exercise
      row.querySelector('.detail-del-btn').addEventListener('click', () => {
        deleteExercise(day, ex.instanceId);
        openDayDetail(day); // re-render
      });

      list.appendChild(row);
    });
  }

  // Update complete button label
  completeBtn.innerHTML = dayData.completed
    ? `<i class="bi bi-x-circle"></i> Unmark Complete`
    : `<i class="bi bi-check2-circle"></i> Mark Day Complete`;

  completeBtn.onclick = () => {
    toggleDayComplete(day);
    openDayDetail(day);
  };

  // Show modal
  const modal = bootstrap.Modal.getOrCreateInstance(document.getElementById('dayDetailModal'));
  modal.show();
}

/* ── State Mutations ─────────────────────── */
function toggleDayComplete(day) {
  if (!state.schedule[day]) {
   state.schedule[day] = { exercises: [], completed: false, rest: false };}

  const dayData = state.schedule[day];

  // 🚫 BLOCK invalid completion
  if (!dayData.rest && dayData.exercises.length === 0) {
    showToast('Add exercise or mark rest day first!');
    return;
  }

  dayData.completed = !dayData.completed;

  saveToStorage();
  renderDaysGrid();
  updateProgress();
  updateStats();

  showToast(dayData.completed
    ? `${day} marked complete! 🎉`
    : `${day} unmarked`);
}

function addExerciseToDay(day, exercise) {
  if (!state.schedule[day]) {
    state.schedule[day] = { exercises: [], completed: false, rest: false };
  }

  // 🚫 prevent adding if rest day
  if (state.schedule[day].rest) {
    showToast('Remove rest day first!');
    return;
  }

  state.schedule[day].exercises.push({
    id: exercise.id,
    name: exercise.name,
    category: exercise.category,
    icon: exercise.icon,
    instanceId: `${exercise.id}_${Date.now()}`,
    done: false
  });

  saveToStorage();
  renderDaysGrid();
  updateStats();
}
function deleteExercise(day, instanceId) {
  if (!state.schedule[day]) return;
  state.schedule[day].exercises = state.schedule[day].exercises
    .filter(e => e.instanceId !== instanceId);
  saveToStorage();
  renderDaysGrid();
  updateProgress();
  updateStats();
}

function resetWeek() {
  state.schedule = {};
  saveToStorage();

  // ✅ RESET STREAK ALSO
  localStorage.removeItem('fitweek_streak');
  localStorage.removeItem('fitweek_last_date');

  renderDaysGrid();
  updateProgress();
  updateStats();

  showToast('Week reset! Fresh start 💪');
}

function updateStats() {
  // Total exercises across all days
  const totalEx = DAYS.reduce((acc, d) =>
    acc + (state.schedule[d]?.exercises?.length || 0), 0);

  // Completed days
  const doneDays = DAYS.filter(d => state.schedule[d]?.completed).length;

  // Simple streak: count consecutive completed days from the start of the week
  let streak = 0;
  for (const d of DAYS) {
    if (state.schedule[d]?.completed) streak++;
    else break;
  }

  const remaining = 7 - doneDays;

  document.getElementById('statExercises').textContent = totalEx;
  document.getElementById('statDays').textContent = doneDays;
  document.getElementById('statStreak').textContent = streak;
  document.getElementById('statRemaining').textContent = remaining;
}
/* ── Progress ────────────────────────────── */
function updateProgress() {
  const completedDays = DAYS.filter(d => state.schedule[d]?.completed).length;
  const pct = Math.round((completedDays / 7) * 100);

  // Bar
  document.getElementById('progressBar').style.width = `${pct}%`;
  document.getElementById('progressBubble').textContent = `${pct}%`;
  document.getElementById('progressFraction').textContent = `${completedDays} / 7 days`;
  document.getElementById('ringPct').textContent = `${pct}%`;

  // Ring (circumference = 2π×32 ≈ 201)
  const offset = 201 - (201 * pct / 100);
  document.getElementById('ringFill').style.strokeDashoffset = offset;

  // Sub-text
  const subEl = document.getElementById('progressSub');
  if (pct === 0)        subEl.textContent = "No days completed yet — let's get moving! 🚀";
  else if (pct < 30)    subEl.textContent = "Great start! Keep the momentum going 🔥";
  else if (pct < 60)    subEl.textContent = "You're halfway there — don't stop now! ⚡";
  else if (pct < 100)   subEl.textContent = "Almost there! The finish line is close 🏆";
  else                  subEl.textContent = "Perfect week! You absolutely crushed it! 🎉";
}



/* ── Open Add Exercise Modal ─────────────── */
function openAddExerciseModal(preselectedDay = null) {
  state.selectedExercise = [];
  state.selectedDay = preselectedDay;

  // Deselect all exercise items
  document.querySelectorAll('.exercise-item').forEach(i => i.classList.remove('selected'));

  // Pre-select day chip
  document.querySelectorAll('.day-chip').forEach(c => {
    c.classList.toggle('selected', c.dataset.day === preselectedDay);
  });
  if (preselectedDay) state.selectedDay = preselectedDay;

  // Reset category to All
  document.querySelectorAll('.cat-tab').forEach(t => {
    t.classList.toggle('active', t.dataset.cat === 'All');
  });
  renderExerciseGrid('All');

  const modal = bootstrap.Modal.getOrCreateInstance(document.getElementById('addExerciseModal'));
  modal.show();
}

function selectExercise(ex, el) {
  el.classList.toggle('selected');

  const exists = state.selectedExercise.find(e => e.id === ex.id);

  if (exists) {
    state.selectedExercise = state.selectedExercise.filter(e => e.id !== ex.id);
  } else {
    state.selectedExercise.push(ex);
  }
}

/* ── Utility Helpers ─────────────────────── */
function getDayDate(dayName) {
  // Returns the date string for this week's given day
  const now = new Date();
  const todayIdx = now.getDay(); // 0=Sun...6=Sat
  const dayIdx   = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].indexOf(dayName);
  const diff = dayIdx - todayIdx;
  const target = new Date(now);
  target.setDate(now.getDate() + diff);
  return target.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function highlightToday() {
  // Already handled in renderDaysGrid
}

function showToast(msg) {
  document.getElementById('toastBody').textContent = msg;
  const toastEl = document.getElementById('appToast');
  const toast = bootstrap.Toast.getOrCreateInstance(toastEl, { delay: 2500 });
  toast.show();
}

/* ── Event Bindings ──────────────────────── */
function bindEvents() {

  // Dark mode toggle
  const themeToggle = document.getElementById('themeToggle');
  const themeIcon   = document.getElementById('themeIcon');
  const savedTheme  = localStorage.getItem('fitweek_theme') || 'light';
  applyTheme(savedTheme);
  themeToggle.addEventListener('click', () => {
    const current = document.documentElement.dataset.theme;
    const next = current === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    localStorage.setItem('fitweek_theme', next);
  });

  // Reset week
  document.getElementById('resetWeekBtn').addEventListener('click', () => {
    if (confirm('Reset the entire week? This will clear all exercises and progress.')) {
      resetWeek();
    }
  });

  // Confirm add exercise (in modal)
  document.getElementById('confirmAddExBtn').onclick = () => {

  if (!state.selectedDay || !state.selectedExercise.length) {
    showToast('Select day & exercise!');
    return;
  }

  state.selectedExercise.forEach(ex =>
    addExerciseToDay(state.selectedDay, ex)
  );

  showToast(`${state.selectedExercise.length} added! 💪`);

  state.selectedExercise = [];

  bootstrap.Modal.getInstance(document.getElementById('addExerciseModal'))?.hide();
};

  // Category tabs (exercise filter)
  document.getElementById('categoryTabs').addEventListener('click', e => {
    const btn = e.target.closest('.cat-tab');
    if (!btn) return;
    document.querySelectorAll('.cat-tab').forEach(t => t.classList.remove('active'));
    btn.classList.add('active');
    renderExerciseGrid(btn.dataset.cat);
  });

  // Day chips (in modal)
  document.getElementById('dayChips').addEventListener('click', e => {
    const chip = e.target.closest('.day-chip');
    if (!chip) return;
    document.querySelectorAll('.day-chip').forEach(c => c.classList.remove('selected'));
    chip.classList.add('selected');
    state.selectedDay = chip.dataset.day;
  });

  // Save custom exercise
  document.getElementById('saveCustomExBtn').addEventListener('click', async () => {
    const name     = document.getElementById('customExName').value.trim();
    const category = document.getElementById('customExCategory').value.trim();
    const icon     = document.getElementById('customExIcon').value.trim();

    if (!name) { showToast('Enter a name for your exercise!'); return; }

    const ex = await saveCustomExercise(name, category, icon || '✨');
    if (ex) {
      // Re-render grid (all view)
      document.querySelectorAll('.cat-tab').forEach(t => {
        t.classList.toggle('active', t.dataset.cat === 'All');
      });
      renderExerciseGrid('All');
      document.getElementById('customExName').value = '';
      document.getElementById('customExCategory').value = '';
      document.getElementById('customExIcon').value = '';
      showToast(`Custom exercise "${ex.name}" created! ✨`);
    }
  });

  // Header Add Exercise button → open modal with no pre-selected day
  document.querySelectorAll('[data-bs-target="#addExerciseModal"]').forEach(btn => {
    btn.addEventListener('click', () => openAddExerciseModal(null));
  });

  // Day detail: "Add Exercise" button closes detail modal, opens add modal
  document.getElementById('dayDetailAddBtn')?.addEventListener('click', () => {
    bootstrap.Modal.getInstance(document.getElementById('dayDetailModal'))?.hide();
    setTimeout(() => openAddExerciseModal(state.selectedDay), 300);
  });
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const icon = document.getElementById('themeIcon');
  if (icon) {
    icon.className = theme === 'dark' ? 'bi bi-sun-fill' : 'bi bi-moon-stars-fill';
  }
}
function toggleRestDay(day) {
  const restDays = Object.values(state.schedule).filter(d => d.rest).length;

  if (!state.schedule[day]) {
    state.schedule[day] = { exercises: [], completed: false, rest: false };
  }

  if (!state.schedule[day].rest && restDays >= 2) {
    showToast('Max 2 rest days allowed!');
    return;
  }

  state.schedule[day].rest = !state.schedule[day].rest;

  // If rest → clear exercises & completion
  if (state.schedule[day].rest) {
    state.schedule[day].exercises = [];
    state.schedule[day].completed = false;
  }

  saveToStorage();
  renderDaysGrid();
  updateProgress();
  updateStats();

  showToast(state.schedule[day].rest ? `${day} set as Rest Day 🛌` : `${day} removed from Rest`);
 }
