import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  LayoutDashboard,
  History,
  RotateCcw,
  Dumbbell,
  Loader2,
  Clock,
  Repeat,
  Target,
  Calendar,
  Download,
  Award,
  TrendingUp,
  TrendingDown,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';
import { workoutAPI, getApiErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { downloadWorkoutReport } from '../utils/pdfReport';

const EXERCISE_LABELS = {
  squats: 'Squats',
  'push-ups': 'Push-ups',
  'bicep-curls': 'Bicep Curls',
};

const formatDuration = (seconds = 0) => {
  const s = Math.max(0, Math.round(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
};

export default function WorkoutSummary() {
  const { id } = useParams();
  const location = useLocation();
  const { user } = useAuth();
  const stateWorkout = location.state?.workout || null;
  const justCompleted = Boolean(location.state?.justCompleted);
  const newlyUnlocked = location.state?.newlyUnlocked || [];

  const [workout, setWorkout] = useState(stateWorkout);
  const [previousWorkout, setPreviousWorkout] = useState(null);
  const [loading, setLoading] = useState(!stateWorkout && Boolean(id));
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) {
      if (!stateWorkout) {
        setError('No workout session selected.');
      }
      setLoading(false);
      return;
    }

    let active = true;
    const fetchWorkout = async () => {
      if (!stateWorkout) setLoading(true);
      try {
        const { data } = await workoutAPI.getById(id);
        if (!active) return;
        setWorkout(data.workout);
        setPreviousWorkout(data.previousWorkout || null);
      } catch (err) {
        if (active && !stateWorkout) {
          setError(getApiErrorMessage(err, 'Could not load workout summary.'));
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchWorkout();
    return () => {
      active = false;
    };
  }, [id, stateWorkout]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-[#A3E635]" />
        <p className="text-sm text-[#A1A1AA]">Loading workout summary...</p>
      </div>
    );
  }

  if (error || !workout) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="glass-card p-8">
          <XCircle className="mx-auto h-10 w-10 text-red-400" />
          <h1 className="mt-4 text-xl font-bold text-white">Summary Unavailable</h1>
          <p className="mt-2 text-sm text-[#A1A1AA]">
            {error || 'We could not locate this workout session.'}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link to="/dashboard" className="btn-primary">
              Back to Dashboard
            </Link>
            <Link to="/history" className="btn-secondary">
              View History
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const label = EXERCISE_LABELS[workout.exerciseType] || workout.exerciseType;
  const accuracy =
    workout.totalReps > 0
      ? Math.round((workout.correctReps / workout.totalReps) * 100)
      : 0;
  const formScore = workout.formScore ?? accuracy;
  const feedbackItems = Array.isArray(workout.feedbackSummary) ? workout.feedbackSummary : [];
  const mistakes = Array.isArray(workout.mistakes) ? workout.mistakes : [];
  const repScores = Array.isArray(workout.repScores) ? workout.repScores : [];

  const handleDownloadPdf = () => {
    downloadWorkoutReport({
      workout,
      previousWorkout,
      userName: user?.name || 'Athlete',
    });
  };

  const accDelta = previousWorkout ? accuracy - (previousWorkout.formAccuracy ?? 0) : null;
  const scoreDelta = previousWorkout
    ? formScore - (previousWorkout.formScore ?? previousWorkout.formAccuracy ?? 0)
    : null;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Newly Unlocked Achievements */}
      {newlyUnlocked.length > 0 && (
        <div className="mb-6 rounded-2xl border border-[#A3E635]/40 bg-[#A3E635]/10 p-5">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#A3E635]">
            <Award className="h-4 w-4" />
            New Achievement{newlyUnlocked.length > 1 ? 's' : ''} Unlocked!
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            {newlyUnlocked.map((badge) => (
              <div
                key={badge.id}
                className="rounded-xl border border-[#A3E635]/40 bg-[#0B0F0D] px-4 py-2"
              >
                <p className="text-sm font-bold text-white">{badge.title}</p>
                <p className="text-xs text-[#A1A1AA]">{badge.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Header Banner */}
      <div className="glass-card p-6 sm:p-8 border-[#A3E635]/25 relative overflow-hidden">
        <div className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-[#A3E635]/10 blur-3xl" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A3E635]/30 bg-[#A3E635]/10 px-3 py-1 text-xs font-semibold text-[#A3E635]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {justCompleted ? 'Workout Saved' : 'Saved Session'}
            </span>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-white">
              {label} Summary
            </h1>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-[#A1A1AA]">
              <Calendar className="h-4 w-4" />
              {new Date(workout.completedAt).toLocaleString('en-US', {
                weekday: 'short',
                month: 'long',
                day: 'numeric',
                year: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
              })}
            </p>
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="btn-secondary mt-4 !py-2 !px-4 text-xs"
            >
              <Download className="h-4 w-4 text-[#A3E635]" />
              Download PDF Report
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-[#A3E635]/30 bg-[#0B0F0D] px-5 py-4 text-center">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#A1A1AA]">
                Form Score
              </p>
              <p className="mt-1 text-3xl font-black text-[#A3E635] tabular-nums">
                {formScore}
                <span className="text-base text-[#71717A]">/100</span>
              </p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-[#0B0F0D] px-5 py-4 text-center">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#A1A1AA]">
                Accuracy
              </p>
              <p className="mt-1 text-3xl font-black text-white tabular-nums">
                {accuracy}%
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="glass-card p-5">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
            <Repeat className="h-4 w-4 text-[#A3E635]" /> Total Reps
          </p>
          <p className="mt-2 text-3xl font-extrabold text-white tabular-nums">
            {workout.totalReps}
          </p>
        </div>
        <div className="glass-card p-5">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
            <CheckCircle2 className="h-4 w-4 text-[#A3E635]" /> Correct Reps
          </p>
          <p className="mt-2 text-3xl font-extrabold text-[#A3E635] tabular-nums">
            {workout.correctReps}
          </p>
        </div>
        <div className="glass-card p-5">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
            <XCircle className="h-4 w-4 text-red-400" /> Incorrect Reps
          </p>
          <p className="mt-2 text-3xl font-extrabold text-red-400 tabular-nums">
            {workout.incorrectReps}
          </p>
        </div>
        <div className="glass-card p-5">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
            <Clock className="h-4 w-4 text-[#A3E635]" /> Duration
          </p>
          <p className="mt-2 text-3xl font-extrabold text-white tabular-nums">
            {formatDuration(workout.duration)}
          </p>
        </div>
      </div>

      {/* Previous Workout Comparison */}
      {previousWorkout && (
        <div className="mt-6 glass-card p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#A3E635]">
              Compared With Previous {label}
            </p>
            <p className="text-sm text-[#A1A1AA] mt-0.5">
              Previous session ({new Date(previousWorkout.completedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}):{' '}
              {previousWorkout.totalReps} reps • {previousWorkout.formAccuracy}% accuracy
            </p>
          </div>
          <div className="flex flex-wrap gap-3 text-xs font-bold">
            <span
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 ${
                accDelta >= 0
                  ? 'bg-[#A3E635]/15 text-[#A3E635]'
                  : 'bg-red-500/15 text-red-300'
              }`}
            >
              {accDelta >= 0 ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
              Accuracy {accDelta >= 0 ? '+' : ''}
              {accDelta}%
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 ${
                scoreDelta >= 0
                  ? 'bg-[#A3E635]/15 text-[#A3E635]'
                  : 'bg-red-500/15 text-red-300'
              }`}
            >
              Score {scoreDelta >= 0 ? '+' : ''}
              {scoreDelta}
            </span>
          </div>
        </div>
      )}

      {/* Per-Rep Quality Score Chart */}
      {repScores.length > 0 && (
        <div className="mt-6 glass-card p-6">
          <h2 className="text-base font-bold text-white">Per-Rep Form Score Breakdown</h2>
          <p className="text-xs text-[#A1A1AA] mb-4">
            Quality score (0–100) assigned to each completed repetition
          </p>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={repScores}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis
                  dataKey="repNumber"
                  stroke="#71717A"
                  fontSize={11}
                  tickFormatter={(v) => `#${v}`}
                />
                <YAxis domain={[0, 100]} stroke="#71717A" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#141A17',
                    borderColor: 'rgba(255,255,255,0.15)',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                  formatter={(value) => [`${value}/100`, 'Rep Score']}
                  labelFormatter={(labelVal) => `Rep #${labelVal}`}
                />
                <Bar dataKey="score" radius={[6, 6, 0, 0]} maxBarSize={36}>
                  {repScores.map((r) => (
                    <Cell
                      key={r.repNumber}
                      fill={r.isCorrect ? '#A3E635' : r.score >= 55 ? '#FACC15' : '#F87171'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Mistakes & Feedback */}
      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <div className="glass-card p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold text-white">
            <AlertTriangle className="h-5 w-5 text-yellow-400" />
            Detected Mistakes
          </h2>
          {mistakes.length === 0 ? (
            <p className="mt-3 text-sm text-[#A1A1AA]">
              No recurring posture mistakes flagged in this session.
            </p>
          ) : (
            <ul className="mt-4 space-y-2">
              {mistakes.map((m) => (
                <li
                  key={m.code}
                  className="flex items-center justify-between rounded-xl border border-red-500/25 bg-red-500/10 px-4 py-2.5 text-sm text-red-200"
                >
                  <span className="font-medium">{m.label}</span>
                  <span className="rounded-lg bg-black/25 px-2.5 py-0.5 text-xs font-bold tabular-nums">
                    ×{m.count}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="glass-card p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold text-white">
            <Target className="h-5 w-5 text-[#A3E635]" />
            AI Feedback Summary
          </h2>
          {feedbackItems.length === 0 ? (
            <p className="mt-3 text-sm text-[#A1A1AA]">
              No feedback notes recorded for this session.
            </p>
          ) : (
            <ul className="mt-4 space-y-2">
              {feedbackItems.map((item, idx) => {
                const Icon =
                  item.status === 'error'
                    ? XCircle
                    : item.status === 'warning'
                    ? AlertTriangle
                    : CheckCircle2;
                const style =
                  item.status === 'error'
                    ? 'border-red-500/30 bg-red-500/10 text-red-200'
                    : item.status === 'warning'
                    ? 'border-yellow-400/30 bg-yellow-400/10 text-yellow-100'
                    : 'border-[#A3E635]/30 bg-[#A3E635]/10 text-[#ECFCCB]';
                return (
                  <li
                    key={`${item.message}-${idx}`}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-sm ${style}`}
                  >
                    <span className="flex items-center gap-2 font-medium">
                      <Icon className="h-4 w-4 shrink-0" />
                      {item.message}
                    </span>
                    <span className="rounded-lg bg-black/25 px-2.5 py-0.5 text-xs font-bold tabular-nums">
                      ×{item.count}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="mt-8 flex flex-wrap gap-3">
        <Link to="/dashboard" className="btn-primary">
          <LayoutDashboard className="h-4 w-4" />
          Back to Dashboard
        </Link>
        <button type="button" onClick={handleDownloadPdf} className="btn-secondary">
          <Download className="h-4 w-4" />
          Download PDF
        </button>
        <Link to="/history" className="btn-secondary">
          <History className="h-4 w-4" />
          View History
        </Link>
        <Link to={`/workout/${workout.exerciseType}`} className="btn-secondary">
          <RotateCcw className="h-4 w-4" />
          Repeat {label}
        </Link>
        <Link to="/exercises" className="btn-secondary">
          <Dumbbell className="h-4 w-4" />
          Exercises
        </Link>
      </div>
    </div>
  );
}
