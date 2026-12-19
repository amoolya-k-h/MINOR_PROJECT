const mongoose = require('mongoose');
const Workout = require('../models/Workout');
const User = require('../models/User');

const ALLOWED_EXERCISES = ['squats', 'push-ups', 'bicep-curls'];

const formatDateKey = (date) => {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
};

const ACHIEVEMENT_DEFS = [
  {
    id: 'first_workout',
    title: 'First Workout',
    description: 'Completed your very first AI-guided session.',
    check: (ctx) => ctx.totalWorkouts >= 1,
  },
  {
    id: 'five_workouts',
    title: 'Getting Consistent',
    description: 'Completed 5 tracked workout sessions.',
    check: (ctx) => ctx.totalWorkouts >= 5,
  },
  {
    id: 'ten_workouts',
    title: 'Dedicated Athlete',
    description: 'Completed 10 tracked workout sessions.',
    check: (ctx) => ctx.totalWorkouts >= 10,
  },
  {
    id: 'streak_3',
    title: '3-Day Streak',
    description: 'Worked out 3 consecutive days.',
    check: (ctx) => ctx.longestStreak >= 3,
  },
  {
    id: 'streak_5',
    title: '5-Day Streak',
    description: 'Worked out 5 consecutive days.',
    check: (ctx) => ctx.longestStreak >= 5,
  },
  {
    id: 'correct_100',
    title: '100 Correct Repetitions',
    description: 'Reached 100 cumulative proper-form repetitions.',
    check: (ctx) => ctx.totalCorrectReps >= 100,
  },
  {
    id: 'perfect_form',
    title: 'Perfect Form Session',
    description: 'Achieved 100% form accuracy with at least 5 repetitions.',
    check: (ctx) => ctx.hasPerfectFormSession,
  },
  {
    id: 'consistency_champion',
    title: 'Consistency Champion',
    description: '4+ workouts in the past 7 days with ≥80% form accuracy.',
    check: (ctx) => ctx.last7Workouts >= 4 && ctx.last7Accuracy >= 80,
  },
];

function computeStreaks(workouts) {
  if (workouts.length === 0) {
    return { current: 0, longest: 0, lastWorkoutDate: null };
  }

  const dayKeys = Array.from(new Set(workouts.map((w) => formatDateKey(w.completedAt)))).sort();
  let longest = 1;
  let running = 1;

  const toUtcDay = (key) => {
    const [y, m, d] = key.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };

  for (let i = 1; i < dayKeys.length; i += 1) {
    const diffDays = Math.round((toUtcDay(dayKeys[i]) - toUtcDay(dayKeys[i - 1])) / 86400000);
    if (diffDays === 1) {
      running += 1;
      longest = Math.max(longest, running);
    } else if (diffDays > 1) {
      running = 1;
    }
  }

  const todayKey = formatDateKey(new Date());
  const lastKey = dayKeys[dayKeys.length - 1];
  const gapFromToday = Math.round((toUtcDay(todayKey) - toUtcDay(lastKey)) / 86400000);

  let current = 0;
  if (gapFromToday === 0 || gapFromToday === 1) {
    current = 1;
    for (let i = dayKeys.length - 1; i > 0; i -= 1) {
      const diffDays = Math.round((toUtcDay(dayKeys[i]) - toUtcDay(dayKeys[i - 1])) / 86400000);
      if (diffDays === 1) current += 1;
      else break;
    }
  }

  return { current, longest, lastWorkoutDate: lastKey };
}

/**
 * Recomputes user streak & achievement unlocks strictly server-side from MongoDB.
 */
async function syncUserProgress(userId) {
  const workouts = await Workout.find({ userId }).sort({ completedAt: 1 }).lean();
  const user = await User.findById(userId);
  if (!user) return { streak: { current: 0, longest: 0 }, achievements: [], newlyUnlocked: [] };

  const streak = computeStreaks(workouts);
  const totalWorkouts = workouts.length;
  const totalCorrectReps = workouts.reduce((sum, w) => sum + (w.correctReps || 0), 0);
  const hasPerfectFormSession = workouts.some(
    (w) => (w.totalReps || 0) >= 5 && w.formAccuracy === 100
  );

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
  sevenDaysAgo.setHours(0, 0, 0, 0);
  const last7 = workouts.filter((w) => new Date(w.completedAt) >= sevenDaysAgo);
  const last7Reps = last7.reduce((sum, w) => sum + (w.totalReps || 0), 0);
  const last7Correct = last7.reduce((sum, w) => sum + (w.correctReps || 0), 0);
  const last7Accuracy = last7Reps > 0 ? Math.round((last7Correct / last7Reps) * 100) : 0;

  const ctx = {
    totalWorkouts,
    totalCorrectReps,
    longestStreak: streak.longest,
    hasPerfectFormSession,
    last7Workouts: last7.length,
    last7Accuracy,
  };

  const existingIds = new Set((user.achievements || []).map((a) => a.id));
  const newlyUnlocked = [];

  ACHIEVEMENT_DEFS.forEach((def) => {
    if (!existingIds.has(def.id) && def.check(ctx)) {
      const unlocked = {
        id: def.id,
        title: def.title,
        description: def.description,
        unlockedAt: new Date(),
      };
      user.achievements.push(unlocked);
      newlyUnlocked.push(unlocked);
    }
  });

  user.streak = streak;
  await user.save();

  return {
    streak: user.streak,
    achievements: user.achievements,
    newlyUnlocked,
  };
}

const sanitizeFeedbackSummary = (items) => {
  if (!Array.isArray(items)) return [];
  return items
    .filter((item) => item && typeof item.message === 'string' && item.message.trim())
    .slice(0, 20)
    .map((item) => ({
      message: item.message.trim().slice(0, 200),
      status: ['good', 'warning', 'error'].includes(item.status) ? item.status : 'good',
      count:
        Number.isFinite(Number(item.count)) && Number(item.count) >= 1
          ? Math.floor(Number(item.count))
          : 1,
    }));
};

const sanitizeMistakes = (items) => {
  if (!Array.isArray(items)) return [];
  return items
    .filter((item) => item && typeof item.code === 'string' && typeof item.label === 'string')
    .slice(0, 20)
    .map((item) => ({
      code: item.code.trim().slice(0, 60),
      label: item.label.trim().slice(0, 120),
      count:
        Number.isFinite(Number(item.count)) && Number(item.count) >= 1
          ? Math.floor(Number(item.count))
          : 1,
    }));
};

const sanitizeRepScores = (items) => {
  if (!Array.isArray(items)) return [];
  return items
    .filter((r) => r && Number.isFinite(Number(r.score)))
    .slice(0, 200)
    .map((r, idx) => {
      const clampedScore = Math.max(0, Math.min(100, Math.round(Number(r.score))));
      return {
        repNumber:
          Number.isFinite(Number(r.repNumber)) && Number(r.repNumber) >= 1
            ? Math.floor(Number(r.repNumber))
            : idx + 1,
        score: clampedScore,
        isCorrect: Boolean(r.isCorrect),
        minAngle:
          r.minAngle !== undefined && Number.isFinite(Number(r.minAngle))
            ? Math.max(0, Math.min(180, Math.round(Number(r.minAngle))))
            : undefined,
        mistakes: Array.isArray(r.mistakes)
          ? r.mistakes.filter((m) => typeof m === 'string').slice(0, 8).map((m) => m.slice(0, 60))
          : [],
      };
    });
};

const createWorkout = async (req, res, next) => {
  try {
    const {
      exerciseType,
      correctReps,
      incorrectReps,
      duration,
      feedbackSummary,
      mistakes,
      repScores,
      clientSessionId,
      completedAt,
    } = req.body;

    if (!ALLOWED_EXERCISES.includes(exerciseType)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid exercise type. Must be squats, push-ups, or bicep-curls.',
      });
    }

    const safeCorrect = Number(correctReps);
    const safeIncorrect = Number(incorrectReps);
    const safeDuration = Number(duration);

    if (!Number.isFinite(safeCorrect) || safeCorrect < 0 || !Number.isInteger(safeCorrect)) {
      return res.status(400).json({
        success: false,
        message: 'correctReps must be a non-negative integer.',
      });
    }
    if (
      !Number.isFinite(safeIncorrect) ||
      safeIncorrect < 0 ||
      !Number.isInteger(safeIncorrect)
    ) {
      return res.status(400).json({
        success: false,
        message: 'incorrectReps must be a non-negative integer.',
      });
    }
    if (!Number.isFinite(safeDuration) || safeDuration < 0) {
      return res.status(400).json({
        success: false,
        message: 'duration must be a non-negative number of seconds.',
      });
    }

    const normalizedSessionId =
      typeof clientSessionId === 'string' && clientSessionId.trim()
        ? clientSessionId.trim().slice(0, 120)
        : undefined;

    if (normalizedSessionId) {
      const existing = await Workout.findOne({
        userId: req.user._id,
        clientSessionId: normalizedSessionId,
      });
      if (existing) {
        return res.status(200).json({
          success: true,
          message: 'Workout session already saved.',
          duplicate: true,
          workout: existing,
          newlyUnlocked: [],
        });
      }
    }

    const totalReps = safeCorrect + safeIncorrect;
    const formAccuracy =
      totalReps > 0 ? Math.round((safeCorrect / totalReps) * 100) : 0;

    const cleanRepScores = sanitizeRepScores(repScores);
    // Recompute formScore server-side from validated repScores, bounded safely
    let formScore = formAccuracy;
    if (cleanRepScores.length > 0 && totalReps > 0) {
      const avg =
        cleanRepScores.reduce((sum, r) => sum + r.score, 0) / cleanRepScores.length;
      formScore = Math.max(0, Math.min(100, Math.round(avg)));
    }

    const workoutData = {
      userId: req.user._id,
      exerciseType,
      totalReps,
      correctReps: safeCorrect,
      incorrectReps: safeIncorrect,
      duration: Math.round(safeDuration),
      formAccuracy,
      formScore,
      mistakes: sanitizeMistakes(mistakes),
      repScores: cleanRepScores,
      feedbackSummary: sanitizeFeedbackSummary(feedbackSummary),
      completedAt: completedAt ? new Date(completedAt) : new Date(),
    };

    if (normalizedSessionId) {
      workoutData.clientSessionId = normalizedSessionId;
    }

    const workout = await Workout.create(workoutData);
    const progress = await syncUserProgress(req.user._id);

    return res.status(201).json({
      success: true,
      message: 'Workout saved successfully.',
      workout,
      streak: progress.streak,
      newlyUnlocked: progress.newlyUnlocked,
    });
  } catch (err) {
    if (err.code === 11000 && req.body.clientSessionId) {
      const existing = await Workout.findOne({
        userId: req.user._id,
        clientSessionId: String(req.body.clientSessionId).trim(),
      });
      if (existing) {
        return res.status(200).json({
          success: true,
          message: 'Workout session already saved.',
          duplicate: true,
          workout: existing,
          newlyUnlocked: [],
        });
      }
    }
    return next(err);
  }
};

const getWorkouts = async (req, res, next) => {
  try {
    const filter = { userId: req.user._id };

    if (req.query.exerciseType && req.query.exerciseType !== 'all') {
      if (!ALLOWED_EXERCISES.includes(req.query.exerciseType)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid exercise filter.',
        });
      }
      filter.exerciseType = req.query.exerciseType;
    }

    if (req.query.month && /^\d{4}-\d{2}$/.test(req.query.month)) {
      const [y, m] = req.query.month.split('-').map(Number);
      filter.completedAt = {
        $gte: new Date(y, m - 1, 1, 0, 0, 0, 0),
        $lt: new Date(y, m, 1, 0, 0, 0, 0),
      };
    }

    const sortMap = {
      newest: { completedAt: -1 },
      oldest: { completedAt: 1 },
      accuracy: { formAccuracy: -1, completedAt: -1 },
      score: { formScore: -1, completedAt: -1 },
      reps: { totalReps: -1, completedAt: -1 },
      duration: { duration: -1, completedAt: -1 },
    };

    const sortOption = sortMap[req.query.sort] || sortMap.newest;
    const workouts = await Workout.find(filter).sort(sortOption).lean();

    return res.status(200).json({
      success: true,
      total: workouts.length,
      workouts,
    });
  } catch (err) {
    return next(err);
  }
};

const getWorkoutById = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid workout ID.',
      });
    }

    const workout = await Workout.findById(req.params.id).lean();
    if (!workout) {
      return res.status(404).json({
        success: false,
        message: 'Workout not found.',
      });
    }

    if (workout.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to view this workout.',
      });
    }

    const previousWorkout = await Workout.findOne({
      userId: req.user._id,
      exerciseType: workout.exerciseType,
      completedAt: { $lt: workout.completedAt },
      _id: { $ne: workout._id },
    })
      .sort({ completedAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      workout,
      previousWorkout: previousWorkout || null,
    });
  } catch (err) {
    return next(err);
  }
};

const deleteWorkout = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid workout ID.',
      });
    }

    const workout = await Workout.findById(req.params.id);
    if (!workout) {
      return res.status(404).json({
        success: false,
        message: 'Workout not found.',
      });
    }

    if (workout.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to delete this workout.',
      });
    }

    await workout.deleteOne();
    await syncUserProgress(req.user._id);

    return res.status(200).json({
      success: true,
      message: 'Workout deleted successfully.',
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  createWorkout,
  getWorkouts,
  getWorkoutById,
  deleteWorkout,
  ACHIEVEMENT_DEFS,
  computeStreaks,
};
