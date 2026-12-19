const Workout = require('../models/Workout');
const User = require('../models/User');
const { ACHIEVEMENT_DEFS, computeStreaks } = require('./workoutController');

const EXERCISE_LABELS = {
  squats: 'Squats',
  'push-ups': 'Push-ups',
  'bicep-curls': 'Bicep Curls',
};

const EXERCISE_ORDER = ['squats', 'push-ups', 'bicep-curls'];

const formatDayKey = (date) => {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
};

const getStats = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const allWorkouts = await Workout.find({ userId }).sort({ completedAt: -1 }).lean();

    const totalWorkouts = allWorkouts.length;
    const totalReps = allWorkouts.reduce((s, w) => s + (w.totalReps || 0), 0);
    const totalCorrectReps = allWorkouts.reduce((s, w) => s + (w.correctReps || 0), 0);
    const totalIncorrectReps = allWorkouts.reduce((s, w) => s + (w.incorrectReps || 0), 0);
    const totalDuration = allWorkouts.reduce((s, w) => s + (w.duration || 0), 0);
    const averageFormAccuracy =
      totalReps > 0 ? Math.round((totalCorrectReps / totalReps) * 100) : 0;

    const scoredWorkouts = allWorkouts.filter((w) => (w.totalReps || 0) > 0);
    const averageFormScore =
      scoredWorkouts.length > 0
        ? Math.round(
            scoredWorkouts.reduce((s, w) => s + (w.formScore ?? w.formAccuracy ?? 0), 0) /
              scoredWorkouts.length
          )
        : 0;

    const exerciseBreakdown = EXERCISE_ORDER.map((type) => {
      const list = allWorkouts.filter((w) => w.exerciseType === type);
      const reps = list.reduce((s, w) => s + (w.totalReps || 0), 0);
      const correct = list.reduce((s, w) => s + (w.correctReps || 0), 0);
      return {
        exerciseType: type,
        label: EXERCISE_LABELS[type],
        workouts: list.length,
        totalReps: reps,
        correctReps: correct,
        incorrectReps: list.reduce((s, w) => s + (w.incorrectReps || 0), 0),
        totalDuration: list.reduce((s, w) => s + (w.duration || 0), 0),
        averageAccuracy: reps > 0 ? Math.round((correct / reps) * 100) : 0,
      };
    });

    // Today & weekly goal progress
    const todayKey = formatDayKey(new Date());
    const todayReps = allWorkouts
      .filter((w) => formatDayKey(w.completedAt) === todayKey)
      .reduce((s, w) => s + (w.totalReps || 0), 0);

    const weekStart = new Date();
    weekStart.setDate(weekStart.getDate() - 6);
    weekStart.setHours(0, 0, 0, 0);
    const weekWorkouts = allWorkouts.filter((w) => new Date(w.completedAt) >= weekStart).length;

    const streak = computeStreaks(allWorkouts);
    const goals = req.user.goals || { dailyReps: 30, weeklyWorkouts: 4 };
    const unlockedIds = new Set((req.user.achievements || []).map((a) => a.id));
    const unlockedMap = new Map((req.user.achievements || []).map((a) => [a.id, a]));

    const achievements = ACHIEVEMENT_DEFS.map((def) => ({
      id: def.id,
      title: def.title,
      description: def.description,
      unlocked: unlockedIds.has(def.id),
      unlockedAt: unlockedMap.get(def.id)?.unlockedAt || null,
    }));

    return res.status(200).json({
      success: true,
      stats: {
        totalWorkouts,
        totalReps,
        totalCorrectReps,
        totalIncorrectReps,
        totalDuration,
        averageFormAccuracy,
        averageFormScore,
      },
      streak,
      goals,
      goalProgress: {
        todayReps,
        dailyRepsTarget: goals.dailyReps,
        weekWorkouts,
        weeklyWorkoutsTarget: goals.weeklyWorkouts,
      },
      achievements,
      exerciseBreakdown,
      recentWorkouts: allWorkouts.slice(0, 5),
    });
  } catch (err) {
    return next(err);
  }
};

const getAnalytics = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const allWorkouts = await Workout.find({ userId }).sort({ completedAt: 1 }).lean();

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const weeklyMap = new Map();
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = formatDayKey(d);
      weeklyMap.set(key, {
        dateKey: key,
        day: d.toLocaleDateString('en-US', { weekday: 'short' }),
        date: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        workouts: 0,
        reps: 0,
        correctReps: 0,
        durationSeconds: 0,
      });
    }

    const monthlyMap = new Map();
    for (let i = 29; i >= 0; i -= 1) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = formatDayKey(d);
      monthlyMap.set(key, {
        dateKey: key,
        label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        workouts: 0,
        reps: 0,
      });
    }

    const exerciseMap = new Map(
      EXERCISE_ORDER.map((type) => [
        type,
        {
          exerciseType: type,
          exercise: EXERCISE_LABELS[type],
          workouts: 0,
          totalReps: 0,
          correctReps: 0,
          incorrectReps: 0,
          totalDuration: 0,
        },
      ])
    );

    const mistakeAgg = new Map();

    allWorkouts.forEach((workout) => {
      const key = formatDayKey(workout.completedAt);
      const dayBucket = weeklyMap.get(key);
      if (dayBucket) {
        dayBucket.workouts += 1;
        dayBucket.reps += workout.totalReps;
        dayBucket.correctReps += workout.correctReps;
        dayBucket.durationSeconds += workout.duration;
      }

      const mBucket = monthlyMap.get(key);
      if (mBucket) {
        mBucket.workouts += 1;
        mBucket.reps += workout.totalReps;
      }

      const exBucket = exerciseMap.get(workout.exerciseType);
      if (exBucket) {
        exBucket.workouts += 1;
        exBucket.totalReps += workout.totalReps;
        exBucket.correctReps += workout.correctReps;
        exBucket.incorrectReps += workout.incorrectReps;
        exBucket.totalDuration += workout.duration;
      }

      (workout.mistakes || []).forEach((m) => {
        const cur = mistakeAgg.get(m.code);
        if (cur) {
          cur.count += m.count || 1;
        } else {
          mistakeAgg.set(m.code, {
            code: m.code,
            label: m.label,
            count: m.count || 1,
            exercise: EXERCISE_LABELS[workout.exerciseType] || workout.exerciseType,
          });
        }
      });
    });

    const weeklyActivity = Array.from(weeklyMap.values()).map((d) => ({
      day: d.day,
      date: d.date,
      workouts: d.workouts,
      reps: d.reps,
      minutes: Math.round((d.durationSeconds / 60) * 10) / 10,
      accuracy: d.reps > 0 ? Math.round((d.correctReps / d.reps) * 100) : 0,
    }));

    const monthlyActivity = Array.from(monthlyMap.values());

    const exercisePerformance = Array.from(exerciseMap.values()).map((e) => ({
      exerciseType: e.exerciseType,
      exercise: e.exercise,
      workouts: e.workouts,
      totalReps: e.totalReps,
      correctReps: e.correctReps,
      incorrectReps: e.incorrectReps,
      totalDuration: e.totalDuration,
      accuracy: e.totalReps > 0 ? Math.round((e.correctReps / e.totalReps) * 100) : 0,
    }));

    const recentSlice = allWorkouts.slice(-15);
    const repsOverTime = recentSlice.map((w, idx) => ({
      label: new Date(w.completedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      session: idx + 1,
      exercise: EXERCISE_LABELS[w.exerciseType] || w.exerciseType,
      totalReps: w.totalReps,
      correctReps: w.correctReps,
    }));

    const accuracyTrend = recentSlice
      .filter((w) => w.totalReps > 0)
      .map((w, idx) => ({
        label: new Date(w.completedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        session: idx + 1,
        exercise: EXERCISE_LABELS[w.exerciseType] || w.exerciseType,
        accuracy: w.formAccuracy,
        formScore: w.formScore ?? w.formAccuracy,
      }));

    const frequentMistakes = Array.from(mistakeAgg.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    return res.status(200).json({
      success: true,
      hasData: allWorkouts.length > 0,
      weeklyActivity,
      monthlyActivity,
      exercisePerformance,
      repsOverTime,
      accuracyTrend,
      frequentMistakes,
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * Rule-based Progress Analysis & Adaptive Recommendations computed purely from real MongoDB data.
 */
const getInsights = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const workouts = await Workout.find({ userId }).sort({ completedAt: -1 }).lean();

    if (workouts.length === 0) {
      return res.status(200).json({
        success: true,
        hasData: false,
        insights: [],
        recommendations: [
          {
            type: 'start',
            title: 'Start Your Baseline Session',
            detail: 'Complete 8–10 squats or bicep curls so FitVision AI can measure your starting form accuracy.',
            exerciseType: 'squats',
            targetReps: 10,
          },
        ],
        exerciseComparisons: [],
        frequentMistakes: [],
      });
    }

    const insights = [];
    const recommendations = [];
    const exerciseComparisons = [];

    const now = new Date();
    const weekAgo = new Date(now);
    weekAgo.setDate(now.getDate() - 7);
    const twoWeeksAgo = new Date(now);
    twoWeeksAgo.setDate(now.getDate() - 14);

    const thisWeek = workouts.filter((w) => new Date(w.completedAt) >= weekAgo);
    const lastWeek = workouts.filter(
      (w) => new Date(w.completedAt) >= twoWeeksAgo && new Date(w.completedAt) < weekAgo
    );

    if (thisWeek.length > 0 && lastWeek.length > 0) {
      const diff = thisWeek.length - lastWeek.length;
      insights.push({
        type: diff >= 0 ? 'positive' : 'neutral',
        message:
          diff > 0
            ? `You completed ${diff} more workout${diff > 1 ? 's' : ''} this week (${thisWeek.length}) than last week (${lastWeek.length}).`
            : diff === 0
            ? `Your weekly workout consistency held steady at ${thisWeek.length} session${thisWeek.length > 1 ? 's' : ''}.`
            : `You completed ${thisWeek.length} workout${thisWeek.length > 1 ? 's' : ''} this week compared with ${lastWeek.length} last week.`,
      });
    } else if (thisWeek.length > 0) {
      insights.push({
        type: 'positive',
        message: `You have logged ${thisWeek.length} workout${thisWeek.length > 1 ? 's' : ''} in the past 7 days.`,
      });
    }

    // Per-exercise comparison (latest vs previous)
    let lowestAccExercise = null;
    const mistakeMap = new Map();

    EXERCISE_ORDER.forEach((type) => {
      const list = workouts.filter((w) => w.exerciseType === type);
      if (list.length === 0) return;
      const latest = list[0];
      const prev = list[1] || null;
      const accDelta = prev ? latest.formAccuracy - prev.formAccuracy : null;
      const repDelta = prev ? latest.totalReps - prev.totalReps : null;

      exerciseComparisons.push({
        exerciseType: type,
        label: EXERCISE_LABELS[type],
        sessions: list.length,
        latestAccuracy: latest.formAccuracy,
        latestScore: latest.formScore ?? latest.formAccuracy,
        latestReps: latest.totalReps,
        accuracyDelta: accDelta,
        repDelta,
      });

      if (accDelta !== null && accDelta !== 0) {
        insights.push({
          type: accDelta > 0 ? 'positive' : 'warning',
          message:
            accDelta > 0
              ? `Your ${EXERCISE_LABELS[type].toLowerCase()} form accuracy improved by +${accDelta}% compared with your previous session.`
              : `Your ${EXERCISE_LABELS[type].toLowerCase()} form accuracy dipped by ${accDelta}% vs your previous session. Slow down and prioritize full range.`,
        });
      }

      if (
        !lowestAccExercise ||
        latest.formAccuracy < lowestAccExercise.latestAccuracy
      ) {
        lowestAccExercise = {
          exerciseType: type,
          label: EXERCISE_LABELS[type],
          latestAccuracy: latest.formAccuracy,
          latestReps: latest.totalReps,
        };
      }

      list.forEach((w) => {
        (w.mistakes || []).forEach((m) => {
          const key = `${type}:${m.code}`;
          const cur = mistakeMap.get(key);
          if (cur) cur.count += m.count || 1;
          else
            mistakeMap.set(key, {
              code: m.code,
              label: m.label,
              exerciseType: type,
              exercise: EXERCISE_LABELS[type],
              count: m.count || 1,
            });
        });
      });
    });

    const frequentMistakes = Array.from(mistakeMap.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    if (frequentMistakes.length > 0) {
      const top = frequentMistakes[0];
      insights.push({
        type: 'warning',
        message: `Your most frequent detected mistake is "${top.label}" during ${top.exercise.toLowerCase()} (${top.count}× logged).`,
      });
    }

    // Recovery recommendation if 4+ consecutive days trained
    const streak = computeStreaks(workouts);
    if (streak.current >= 4) {
      recommendations.push({
        type: 'recovery',
        title: 'Consider a Light Recovery Day',
        detail: `You are on a ${streak.current}-day workout streak. Active rest or light stretching helps muscles recover sustainably.`,
        exerciseType: null,
        targetReps: null,
      });
    }

    // Recommend focusing on lowest accuracy exercise
    if (lowestAccExercise && lowestAccExercise.latestAccuracy < 85) {
      const target = Math.max(6, Math.min(20, lowestAccExercise.latestReps || 8));
      recommendations.push({
        type: 'focus',
        title: `Focus on ${lowestAccExercise.label} Form`,
        detail: `Latest accuracy was ${lowestAccExercise.latestAccuracy}%. Aim for ${target} slow, controlled reps focused on clean form.`,
        exerciseType: lowestAccExercise.exerciseType,
        targetReps: target,
      });
    }

    // Gradual progression recommendation on latest exercise
    const latestOverall = workouts[0];
    if (latestOverall && latestOverall.formAccuracy >= 80 && latestOverall.totalReps > 0) {
      const nextTarget = Math.min(100, latestOverall.totalReps + 2);
      recommendations.push({
        type: 'progress',
        title: `Gradual Progression: ${EXERCISE_LABELS[latestOverall.exerciseType]}`,
        detail: `You hit ${latestOverall.formAccuracy}% accuracy on ${latestOverall.totalReps} reps. Try aiming for ${nextTarget} controlled reps next session.`,
        exerciseType: latestOverall.exerciseType,
        targetReps: nextTarget,
      });
    }

    // Suggest untried exercise
    const triedTypes = new Set(workouts.map((w) => w.exerciseType));
    const untried = EXERCISE_ORDER.find((t) => !triedTypes.has(t));
    if (untried) {
      recommendations.push({
        type: 'variety',
        title: `Try ${EXERCISE_LABELS[untried]}`,
        detail: `You haven't tracked ${EXERCISE_LABELS[untried].toLowerCase()} yet. Adding it builds a more balanced routine.`,
        exerciseType: untried,
        targetReps: 8,
      });
    }

    return res.status(200).json({
      success: true,
      hasData: true,
      insights,
      recommendations: recommendations.slice(0, 3),
      exerciseComparisons,
      frequentMistakes,
      streak,
    });
  } catch (err) {
    return next(err);
  }
};

const getCalendar = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const now = new Date();
    let year = now.getFullYear();
    let month = now.getMonth() + 1; // 1–12

    if (req.query.month && /^\d{4}-\d{2}$/.test(req.query.month)) {
      const [y, m] = req.query.month.split('-').map(Number);
      if (m >= 1 && m <= 12) {
        year = y;
        month = m;
      }
    }

    const monthStart = new Date(year, month - 1, 1, 0, 0, 0, 0);
    const monthEnd = new Date(year, month, 1, 0, 0, 0, 0);

    const [monthWorkouts, allWorkouts] = await Promise.all([
      Workout.find({
        userId,
        completedAt: { $gte: monthStart, $lt: monthEnd },
      })
        .sort({ completedAt: -1 })
        .lean(),
      Workout.find({ userId }).sort({ completedAt: 1 }).select('completedAt totalReps correctReps duration').lean(),
    ]);

    const daysMap = {};
    monthWorkouts.forEach((w) => {
      const key = formatDayKey(w.completedAt);
      if (!daysMap[key]) {
        daysMap[key] = {
          dateKey: key,
          count: 0,
          totalReps: 0,
          correctReps: 0,
          totalDuration: 0,
          exercises: [],
          workouts: [],
        };
      }
      const bucket = daysMap[key];
      bucket.count += 1;
      bucket.totalReps += w.totalReps || 0;
      bucket.correctReps += w.correctReps || 0;
      bucket.totalDuration += w.duration || 0;
      if (!bucket.exercises.includes(w.exerciseType)) {
        bucket.exercises.push(w.exerciseType);
      }
      bucket.workouts.push({
        _id: w._id,
        exerciseType: w.exerciseType,
        totalReps: w.totalReps,
        correctReps: w.correctReps,
        duration: w.duration,
        formAccuracy: w.formAccuracy,
        formScore: w.formScore ?? w.formAccuracy,
        completedAt: w.completedAt,
      });
    });

    const weekStart = new Date();
    weekStart.setDate(weekStart.getDate() - 6);
    weekStart.setHours(0, 0, 0, 0);
    const weekSlice = allWorkouts.filter((w) => new Date(w.completedAt) >= weekStart);

    const monthlyTotalReps = monthWorkouts.reduce((s, w) => s + (w.totalReps || 0), 0);
    const monthlyCorrectReps = monthWorkouts.reduce((s, w) => s + (w.correctReps || 0), 0);

    return res.status(200).json({
      success: true,
      month: `${year}-${String(month).padStart(2, '0')}`,
      year,
      monthNumber: month,
      days: daysMap,
      streak: computeStreaks(allWorkouts),
      monthlySummary: {
        workouts: monthWorkouts.length,
        activeDays: Object.keys(daysMap).length,
        totalReps: monthlyTotalReps,
        totalDuration: monthWorkouts.reduce((s, w) => s + (w.duration || 0), 0),
        avgAccuracy:
          monthlyTotalReps > 0
            ? Math.round((monthlyCorrectReps / monthlyTotalReps) * 100)
            : 0,
      },
      weeklySummary: {
        workouts: weekSlice.length,
        totalReps: weekSlice.reduce((s, w) => s + (w.totalReps || 0), 0),
        totalDuration: weekSlice.reduce((s, w) => s + (w.duration || 0), 0),
      },
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * Privacy-safe Opt-in Friends Leaderboard.
 * Shows only users who explicitly enabled leaderboardOptIn.
 * Never exposes emails, passwords, or private fields.
 * Primary ranking uses fair composite Consistency + Form Score (not raw rep spam).
 */
const getLeaderboard = async (req, res, next) => {
  try {
    const optedInUsers = await User.find({ leaderboardOptIn: true })
      .select('name displayName streak shareStats')
      .lean();

    const weekStart = new Date();
    weekStart.setDate(weekStart.getDate() - 6);
    weekStart.setHours(0, 0, 0, 0);

    const entries = await Promise.all(
      optedInUsers.map(async (u) => {
        const weeklyWorkouts = await Workout.find({
          userId: u._id,
          completedAt: { $gte: weekStart },
        })
          .select('totalReps correctReps formAccuracy formScore completedAt')
          .lean();

        const activeDays = new Set(
          weeklyWorkouts.map((w) => formatDayKey(w.completedAt))
        ).size;
        const totalReps = weeklyWorkouts.reduce((s, w) => s + (w.totalReps || 0), 0);
        const correctReps = weeklyWorkouts.reduce((s, w) => s + (w.correctReps || 0), 0);
        const formAccuracy =
          totalReps > 0 ? Math.round((correctReps / totalReps) * 100) : 0;

        // Fair composite score: 50% consistency (active days out of 7) + 50% form accuracy
        const consistencyPct = Math.round((Math.min(activeDays, 7) / 7) * 100);
        const fairScore =
          weeklyWorkouts.length > 0
            ? Math.round(consistencyPct * 0.5 + formAccuracy * 0.5)
            : 0;

        const safeName =
          u.displayName?.trim() || (u.name ? u.name.trim().split(' ')[0] : 'Athlete');

        return {
          userId: u._id.toString(),
          isCurrentUser: u._id.toString() === req.user._id.toString(),
          displayName: safeName,
          activeDays,
          weeklyWorkouts: weeklyWorkouts.length,
          correctReps: u.shareStats ? correctReps : null,
          formAccuracy,
          streak: u.streak?.current || 0,
          fairScore,
        };
      })
    );

    const byFairScore = [...entries].sort(
      (a, b) => b.fairScore - a.fairScore || b.formAccuracy - a.formAccuracy || b.activeDays - a.activeDays
    );

    const byCorrectReps = [...entries]
      .filter((e) => e.correctReps !== null)
      .sort((a, b) => b.correctReps - a.correctReps || b.formAccuracy - a.formAccuracy);

    return res.status(200).json({
      success: true,
      currentUserOptedIn: Boolean(req.user.leaderboardOptIn),
      currentUserShareStats: Boolean(req.user.shareStats),
      weeklyChallenge: {
        title: 'Consistency & Form Challenge',
        target: 'Train 4+ days this week with ≥80% form accuracy',
        participants: entries.length,
      },
      rankings: {
        consistency: byFairScore,
        correctReps: byCorrectReps,
      },
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getStats,
  getAnalytics,
  getInsights,
  getCalendar,
  getLeaderboard,
};
