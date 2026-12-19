import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Dumbbell,
  Repeat,
  Clock,
  Target,
  ArrowRight,
  Loader2,
  Play,
  Calendar,
  AlertCircle,
  Flame,
  Award,
  Sparkles,
  AlertTriangle,
  Trophy,
  CalendarDays,
  Lock,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { dashboardAPI, getApiErrorMessage } from '../services/api';
import StatCard from '../components/StatCard';
import WorkoutChart from '../components/WorkoutChart';

const EXERCISE_LABELS = {
  squats: 'Squats',
  'push-ups': 'Push-ups',
  'bicep-curls': 'Bicep Curls',
};

const formatDuration = (seconds = 0) => {
  const s = Math.max(0, Math.round(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
};

export default function Dashboard() {
  const { user } = useAuth();
  const [statsData, setStatsData] = useState(null);
  const [analyticsData, setAnalyticsData] = useState(null);
  const [insightsData, setInsightsData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [statsRes, analyticsRes, insightsRes] = await Promise.all([
        dashboardAPI.getStats(),
        dashboardAPI.getAnalytics(),
        dashboardAPI.getInsights(),
      ]);
      setStatsData(statsRes.data);
      setAnalyticsData(analyticsRes.data);
      setInsightsData(insightsRes.data);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load dashboard statistics.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading) {
    return (
      <div className="flex min-h-[65vh] flex-col items-center justify-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-[#A3E635]" />
        <p className="text-sm text-[#A1A1AA]">Loading your training dashboard...</p>
      </div>
    );
  }

  const stats = statsData?.stats || {
    totalWorkouts: 0,
    totalReps: 0,
    totalDuration: 0,
    averageFormAccuracy: 0,
    averageFormScore: 0,
  };
  const streak = statsData?.streak || { current: 0, longest: 0 };
  const goalProgress = statsData?.goalProgress || {
    todayReps: 0,
    dailyRepsTarget: 30,
    weekWorkouts: 0,
    weeklyWorkoutsTarget: 4,
  };
  const achievements = statsData?.achievements || [];
  const recentWorkouts = statsData?.recentWorkouts || [];
  const hasWorkouts = stats.totalWorkouts > 0;
  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  const dailyPct = Math.min(
    100,
    Math.round((goalProgress.todayReps / (goalProgress.dailyRepsTarget || 1)) * 100)
  );
  const weeklyPct = Math.min(
    100,
    Math.round((goalProgress.weekWorkouts / (goalProgress.weeklyWorkoutsTarget || 1)) * 100)
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#A3E635]">
            Training Overview • v2.0
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-white">
            Welcome back, {user?.name?.split(' ')[0] || 'Athlete'}
          </h1>
          <p className="mt-1 text-sm text-[#A1A1AA]">
            {hasWorkouts
              ? 'Live insights, goals, streaks, and form scores calculated from your real sessions.'
              : 'Ready to begin? Start your first AI-guided workout below.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5 self-start sm:self-auto">
          <Link to="/calendar" className="btn-secondary !py-2.5 !px-4 text-xs">
            <CalendarDays className="h-4 w-4 text-[#A3E635]" />
            Calendar
          </Link>
          <Link to="/leaderboard" className="btn-secondary !py-2.5 !px-4 text-xs">
            <Trophy className="h-4 w-4 text-[#A3E635]" />
            Leaderboard
          </Link>
          <Link to="/exercises" className="btn-primary !px-5 !py-2.5">
            <Play className="h-4 w-4 fill-current" />
            Quick Start
          </Link>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-6 flex flex-col gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300 sm:flex-row sm:items-center sm:justify-between"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </span>
          <button
            type="button"
            onClick={loadDashboard}
            className="rounded-lg border border-red-500/40 px-3 py-1 text-xs font-semibold text-red-200 hover:bg-red-500/20"
          >
            Retry
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={Dumbbell}
          label="Total Workouts"
          value={stats.totalWorkouts}
          subtext={`${streak.current}-day streak • Best: ${streak.longest}d`}
        />
        <StatCard
          icon={Repeat}
          label="Total Repetitions"
          value={stats.totalReps}
          subtext={`${stats.totalCorrectReps || 0} proper-form reps`}
        />
        <StatCard
          icon={Clock}
          label="Total Workout Time"
          value={formatDuration(stats.totalDuration)}
          subtext="Active tracked training"
        />
        <StatCard
          icon={Target}
          label="Avg Form Score"
          value={stats.totalReps > 0 ? `${stats.averageFormScore}/100` : '0/100'}
          subtext={`Accuracy: ${stats.averageFormAccuracy}%`}
          accent
        />
      </div>

      {/* Goals & Streak Progress */}
      <section className="mt-8 grid gap-4 md:grid-cols-3">
        <div className="glass-card p-5 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#A1A1AA]">
            <span>Daily Rep Goal</span>
            <span className="text-[#A3E635] tabular-nums">
              {goalProgress.todayReps}/{goalProgress.dailyRepsTarget}
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#0B0F0D]">
            <div
              className="h-full rounded-full bg-[#A3E635] transition-all duration-300"
              style={{ width: `${dailyPct}%` }}
            />
          </div>
          <p className="text-xs text-[#71717A]">{dailyPct}% completed today</p>
        </div>

        <div className="glass-card p-5 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#A1A1AA]">
            <span>Weekly Workout Goal</span>
            <span className="text-[#A3E635] tabular-nums">
              {goalProgress.weekWorkouts}/{goalProgress.weeklyWorkoutsTarget}
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#0B0F0D]">
            <div
              className="h-full rounded-full bg-[#A3E635] transition-all duration-300"
              style={{ width: `${weeklyPct}%` }}
            />
          </div>
          <p className="text-xs text-[#71717A]">Last 7 days target progress</p>
        </div>

        <div className="glass-card p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#A1A1AA]">
              Workout Streak
            </p>
            <p className="mt-1.5 text-3xl font-black text-[#A3E635] tabular-nums">
              {streak.current} day{streak.current === 1 ? '' : 's'}
            </p>
            <p className="mt-0.5 text-xs text-[#71717A]">
              Longest: {streak.longest}d • Badges: {unlockedCount}/{achievements.length}
            </p>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#A3E635]/15 text-[#A3E635]">
            <Flame className="h-6 w-6" />
          </div>
        </div>
      </section>

      {/* AI Progress Insights & Adaptive Recommendations */}
      <section className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="glass-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-bold text-white">
              <Sparkles className="h-5 w-5 text-[#A3E635]" />
              Progress Analysis
            </h2>
            <span className="text-[11px] font-medium text-[#71717A]">From real sessions</span>
          </div>

          {!insightsData?.insights?.length ? (
            <p className="text-sm text-[#A1A1AA]">
              Log at least 2 sessions per exercise to see accuracy deltas, consistency
              trends, and recurring posture mistake observations.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {insightsData.insights.map((ins, idx) => (
                <li
                  key={idx}
                  className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm ${
                    ins.type === 'positive'
                      ? 'border-[#A3E635]/30 bg-[#A3E635]/5 text-[#ECFCCB]'
                      : ins.type === 'warning'
                      ? 'border-yellow-400/30 bg-yellow-400/5 text-yellow-100'
                      : 'border-white/10 bg-[#0B0F0D] text-[#D4D4D8]'
                  }`}
                >
                  {ins.type === 'warning' ? (
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-yellow-400" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-[#A3E635]" />
                  )}
                  <span>{ins.message}</span>
                </li>
              ))}
            </ul>
          )}

          {analyticsData?.frequentMistakes?.length > 0 && (
            <div className="border-t border-white/[0.08] pt-4">
              <p className="text-xs font-bold uppercase tracking-wider text-[#A1A1AA] mb-2.5">
                Most Frequent Posture Mistakes
              </p>
              <div className="flex flex-wrap gap-2">
                {analyticsData.frequentMistakes.slice(0, 4).map((m) => (
                  <span
                    key={`${m.code}-${m.exercise}`}
                    className="rounded-lg border border-red-500/25 bg-red-500/10 px-2.5 py-1 text-xs font-semibold text-red-300"
                  >
                    {m.label} ×{m.count}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="glass-card p-6 space-y-4">
          <h2 className="flex items-center gap-2 text-lg font-bold text-white">
            <Target className="h-5 w-5 text-[#A3E635]" />
            Adaptive Next-Workout Recommendations
          </h2>

          <div className="space-y-3">
            {(insightsData?.recommendations || []).map((rec, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-white/10 bg-[#0B0F0D] p-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-sm font-bold text-white">{rec.title}</p>
                  <p className="mt-0.5 text-xs text-[#A1A1AA]">{rec.detail}</p>
                </div>
                {rec.exerciseType && (
                  <Link
                    to={`/workout/${rec.exerciseType}`}
                    className="btn-secondary !py-1.5 !px-3 text-xs self-start sm:self-center shrink-0"
                  >
                    Start
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>
            ))}
          </div>
          <p className="text-[11px] text-[#71717A]">
            Recommendations adapt from your saved history for general fitness guidance — not medical advice.
          </p>
        </div>
      </section>

      {/* Achievement Badges */}
      {achievements.length > 0 && (
        <section className="mt-8 glass-card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="flex items-center gap-2 text-lg font-bold text-white">
              <Award className="h-5 w-5 text-[#A3E635]" />
              Achievement Badges
            </h2>
            <span className="text-xs font-semibold text-[#A3E635]">
              {unlockedCount} / {achievements.length} unlocked
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {achievements.map((badge) => (
              <div
                key={badge.id}
                className={`rounded-xl border p-4 transition-colors ${
                  badge.unlocked
                    ? 'border-[#A3E635]/40 bg-[#A3E635]/10'
                    : 'border-white/[0.06] bg-[#0B0F0D]/60 opacity-60'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-white">{badge.title}</span>
                  {badge.unlocked ? (
                    <Award className="h-4 w-4 text-[#A3E635]" />
                  ) : (
                    <Lock className="h-3.5 w-3.5 text-[#71717A]" />
                  )}
                </div>
                <p className="mt-1 text-xs text-[#A1A1AA]">{badge.description}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Charts */}
      <section className="mt-8">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold text-white">Performance Analytics</h2>
          {hasWorkouts && (
            <Link to="/history" className="text-xs font-semibold text-[#A3E635] hover:text-[#b6f04d]">
              View full history →
            </Link>
          )}
        </div>
        <WorkoutChart analytics={analyticsData} />
      </section>

      {/* Recent Sessions */}
      <section className="mt-8 glass-card p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-white/[0.08]">
          <div>
            <h2 className="text-lg font-bold text-white">Recent Workout Sessions</h2>
            <p className="text-xs text-[#A1A1AA]">
              Click any session to inspect form score, mistakes, and download a PDF report
            </p>
          </div>
          {recentWorkouts.length > 0 && (
            <Link
              to="/history"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#A3E635] hover:text-[#b6f04d]"
            >
              See all sessions
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>

        {recentWorkouts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#A3E635]/10 text-[#A3E635]">
              <Dumbbell className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-base font-bold text-white">Your workout log is empty</h3>
            <p className="mt-1 max-w-sm text-sm text-[#A1A1AA]">
              Pick Squats, Push-ups, or Bicep Curls and let FitVision AI track your first session live.
            </p>
            <Link to="/exercises" className="btn-primary mt-5">
              Start Your First Workout
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-white/[0.06]">
            {recentWorkouts.map((workout) => (
              <Link
                key={workout._id}
                to={`/workout-summary/${workout._id}`}
                className="flex flex-col gap-3 py-4 transition-colors hover:bg-white/[0.02] px-2 -mx-2 rounded-xl sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-3.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#A3E635]/10 border border-[#A3E635]/20 text-[#A3E635]">
                    <Dumbbell className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white">
                      {EXERCISE_LABELS[workout.exerciseType] || workout.exerciseType}
                    </p>
                    <p className="flex items-center gap-1.5 text-xs text-[#A1A1AA]">
                      <Calendar className="h-3 w-3" />
                      {new Date(workout.completedAt).toLocaleString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-3 sm:flex sm:items-center sm:gap-6 text-xs">
                  <div>
                    <p className="text-[#71717A]">Reps</p>
                    <p className="font-bold text-white">
                      {workout.correctReps}/{workout.totalReps}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#71717A]">Duration</p>
                    <p className="font-bold text-white">{formatDuration(workout.duration)}</p>
                  </div>
                  <div>
                    <p className="text-[#71717A]">Score</p>
                    <p className="font-bold text-[#A3E635]">
                      {workout.formScore ?? workout.formAccuracy}/100
                    </p>
                  </div>
                  <div>
                    <p className="text-[#71717A]">Accuracy</p>
                    <p
                      className={`font-bold ${
                        workout.formAccuracy >= 80
                          ? 'text-[#A3E635]'
                          : workout.formAccuracy >= 50
                          ? 'text-yellow-400'
                          : 'text-red-400'
                      }`}
                    >
                      {workout.formAccuracy}%
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
