// =============================================
// server.js — Fitness Planner Backend
// Express server with in-memory storage
// =============================================

const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// ── Middleware ───────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ── In-Memory Store ──────────────────────────
// Stores workout data per session (resets on server restart)
// Frontend localStorage is the primary persistence mechanism
let workoutStore = {
  schedule: {},       // { "Monday": { exercises: [], completed: false } }
  customExercises: [] // user-added exercises
};

// ── Predefined Exercise Library ──────────────
const DEFAULT_EXERCISES = [
  { id: 'pushups',    name: 'Push-ups',       category: 'Strength', icon: '💪' },
  { id: 'squats',     name: 'Squats',         category: 'Strength', icon: '🏋️' },
  { id: 'running',    name: 'Running',        category: 'Cardio',   icon: '🏃' },
  { id: 'yoga',       name: 'Yoga',           category: 'Flexibility', icon: '🧘' },
  { id: 'plank',      name: 'Plank',          category: 'Core',     icon: '🔥' },
  { id: 'cycling',    name: 'Cycling',        category: 'Cardio',   icon: '🚴' },
  { id: 'pullups',    name: 'Pull-ups',       category: 'Strength', icon: '🏆' },
  { id: 'jumping',    name: 'Jumping Jacks',  category: 'Cardio',   icon: '⭐' },
  { id: 'lunges',     name: 'Lunges',         category: 'Strength', icon: '🦵' },
  { id: 'swimming',   name: 'Swimming',       category: 'Cardio',   icon: '🏊' },
  { id: 'stretching', name: 'Stretching',     category: 'Flexibility', icon: '🌿' },
  { id: 'hiit',       name: 'HIIT',           category: 'Cardio',   icon: '⚡' },
  { id: 'deadlift',   name: 'Deadlifts',      category: 'Strength', icon: '🏋️' },
  { id: 'meditation', name: 'Meditation',     category: 'Mindfulness', icon: '🧠' },
  { id: 'burpees',    name: 'Burpees',        category: 'Cardio',   icon: '💥' },
];

// ── Routes ───────────────────────────────────

// GET /api/exercises — Return all exercises (default + custom)
app.get('/api/exercises', (req, res) => {
  const allExercises = [...DEFAULT_EXERCISES, ...workoutStore.customExercises];
  res.json({ success: true, exercises: allExercises });
});

// POST /api/exercises — Add a custom exercise
app.post('/api/exercises', (req, res) => {
  const { name, category, icon } = req.body;

  if (!name || name.trim() === '') {
    return res.status(400).json({ success: false, message: 'Exercise name is required' });
  }

  const custom = {
    id: `custom_${Date.now()}`,
    name: name.trim(),
    category: category || 'Custom',
    icon: icon || '✨'
  };

  workoutStore.customExercises.push(custom);
  res.status(201).json({ success: true, exercise: custom });
});

// GET /api/schedule — Return the weekly schedule
app.get('/api/schedule', (req, res) => {
  res.json({ success: true, schedule: workoutStore.schedule });
});

// PUT /api/schedule — Replace full schedule (sync from client)
app.put('/api/schedule', (req, res) => {
  const { schedule } = req.body;
  if (!schedule || typeof schedule !== 'object') {
    return res.status(400).json({ success: false, message: 'Invalid schedule data' });
  }
  workoutStore.schedule = schedule;
  res.json({ success: true, schedule: workoutStore.schedule });
});

// POST /api/schedule/:day/exercises — Add exercise to a specific day
app.post('/api/schedule/:day/exercises', (req, res) => {
  const { day } = req.params;
  const { exercise } = req.body;

  if (!workoutStore.schedule[day]) {
    workoutStore.schedule[day] = { exercises: [], completed: false };
  }

  workoutStore.schedule[day].exercises.push({
    ...exercise,
    instanceId: `${exercise.id}_${Date.now()}`,
    done: false
  });

  res.json({ success: true, day: workoutStore.schedule[day] });
});

// DELETE /api/schedule/:day/exercises/:instanceId — Remove an exercise
app.delete('/api/schedule/:day/exercises/:instanceId', (req, res) => {
  const { day, instanceId } = req.params;

  if (!workoutStore.schedule[day]) {
    return res.status(404).json({ success: false, message: 'Day not found' });
  }

  workoutStore.schedule[day].exercises = workoutStore.schedule[day].exercises
    .filter(ex => ex.instanceId !== instanceId);

  res.json({ success: true });
});

// PATCH /api/schedule/:day/complete — Toggle day completion
app.patch('/api/schedule/:day/complete', (req, res) => {
  const { day } = req.params;
  const { completed } = req.body;

  if (!workoutStore.schedule[day]) {
    workoutStore.schedule[day] = { exercises: [], completed: false };
  }

  workoutStore.schedule[day].completed = completed;
  res.json({ success: true, day: workoutStore.schedule[day] });
});

// POST /api/reset — Reset the entire week
app.post('/api/reset', (req, res) => {
  workoutStore.schedule = {};
  res.json({ success: true, message: 'Week reset successfully' });
});

// ── Catch-all: serve index.html ──────────────
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ── Start Server ─────────────────────────────
app.listen(PORT, () => {
  console.log(`\n✨ Fitness Planner running at http://localhost:${PORT}`);
  console.log(`   Press Ctrl+C to stop\n`);
});