import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  History as HistoryIcon,
  Filter,
  ArrowUpDown,
  Eye,
  Trash2,
  Loader2,
  Dumbbell,
  AlertTriangle,
  ArrowRight,
  X,
  Download,
} from 'lucide-react';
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

export default function History() {
  const { user } = useAuth();
  const [workouts, setWorkouts] = useState([]);
  const [exerciseFilter, setExerciseFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloadingId, setDownloadingId] = useState(null);

  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadWorkouts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await workoutAPI.list({
        exerciseType: exerciseFilter,
        sort: sortBy,
      });
      setWorkouts(data.workouts || []);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load workout history.'));
    } finally {
      setLoading(false);
    }
  }, [exerciseFilter, sortBy]);

  useEffect(() => {
    loadWorkouts();
  }, [loadWorkouts]);

  const handleDownloadPdf = async (workout) => {
    setDownloadingId(workout._id);
    try {
      const { data } = await workoutAPI.getById(workout._id);
      downloadWorkoutReport({
        workout: data.workout,
        previousWorkout: data.previousWorkout,
        userName: user?.name || 'Athlete',
      });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not generate PDF report.'));
    } finally {
      setDownloadingId(null);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    setError('');
    try {
      await workoutAPI.remove(pendingDelete._id);
      setWorkouts((prev) => prev.filter((w) => w._id !== pendingDelete._id));
      setPendingDelete(null);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to delete workout session.'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#A3E635]">
            Session Archive
          </p>
          <h1 className="mt-1 flex items-center gap-2.5 text-3xl font-extrabold tracking-tight text-white">
            <HistoryIcon className="h-7 w-7 text-[#A3E635]" />
            Workout History
          </h1>
          <p className="mt-1 text-sm text-[#A1A1AA]">
            Review, filter, download PDF reports, or remove saved AI sessions
          </p>
        </div>

        <Link to="/exercises" className="btn-primary self-start sm:self-auto">
          New Workout
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {/* Filters */}
      <div className="mt-8 glass-card p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-[#A3E635]" />
            <select
              id="exercise-filter"
              aria-label="Filter by exercise"
              value={exerciseFilter}
              onChange={(e) => setExerciseFilter(e.target.value)}
              className="rounded-xl border border-white/10 bg-[#0B0F0D] px-3.5 py-2 text-sm text-white focus:border-[#A3E635] focus:outline-none"
            >
              <option value="all">All Exercises</option>
              <option value="squats">Squats</option>
              <option value="push-ups">Push-ups</option>
              <option value="bicep-curls">Bicep Curls</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <ArrowUpDown className="h-4 w-4 text-[#A3E635]" />
            <select
              id="sort-select"
              aria-label="Sort workouts"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="rounded-xl border border-white/10 bg-[#0B0F0D] px-3.5 py-2 text-sm text-white focus:border-[#A3E635] focus:outline-none"
            >
              <option value="newest">Date: Newest First</option>
              <option value="oldest">Date: Oldest First</option>
              <option value="score">Form Score: High to Low</option>
              <option value="accuracy">Form Accuracy: High to Low</option>
              <option value="reps">Total Reps: High to Low</option>
              <option value="duration">Duration: Longest First</option>
            </select>
          </div>
        </div>

        <p className="text-xs font-medium text-[#A1A1AA]">
          Showing <span className="font-bold text-white">{workouts.length}</span>{' '}
          {workouts.length === 1 ? 'session' : 'sessions'}
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300"
        >
          {error}
        </div>
      )}

      {/* Table / Cards */}
      <div className="mt-6 glass-card overflow-hidden">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-[#A3E635]" />
            <p className="text-sm text-[#A1A1AA]">Loading sessions...</p>
          </div>
        ) : workouts.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#A3E635]/10 text-[#A3E635]">
              <Dumbbell className="h-7 w-7" />
            </div>
            <h2 className="mt-4 text-lg font-bold text-white">No workouts found</h2>
            <p className="mt-1.5 max-w-sm text-sm text-[#A1A1AA]">
              {exerciseFilter !== 'all'
                ? 'No sessions match the selected exercise filter.'
                : 'Complete your first AI-guided workout to start building your history.'}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              {exerciseFilter !== 'all' && (
                <button type="button" onClick={() => setExerciseFilter('all')} className="btn-secondary">
                  Clear Filter
                </button>
              )}
              <Link to="/exercises" className="btn-primary">
                Start a Workout
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/[0.08] bg-[#0B0F0D]/60 text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  <tr>
                    <th className="px-6 py-4">Date</th>
                    <th className="px-6 py-4">Exercise</th>
                    <th className="px-6 py-4">Reps (Ok/Tot)</th>
                    <th className="px-6 py-4">Duration</th>
                    <th className="px-6 py-4">Form Score</th>
                    <th className="px-6 py-4">Accuracy</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {workouts.map((w) => (
                    <tr key={w._id} className="transition-colors hover:bg-white/[0.02]">
                      <td className="px-6 py-4 text-[#D4D4D8] whitespace-nowrap">
                        {new Date(w.completedAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                        <span className="block text-xs text-[#71717A]">
                          {new Date(w.completedAt).toLocaleTimeString('en-US', {
                            hour: 'numeric',
                            minute: '2-digit',
                          })}
                        </span>
                      </td>
                      <td className="px-6 py-4 font-bold text-white whitespace-nowrap">
                        {EXERCISE_LABELS[w.exerciseType] || w.exerciseType}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap tabular-nums">
                        <span className="font-bold text-[#A3E635]">{w.correctReps}</span>
                        <span className="text-[#71717A]"> / {w.totalReps}</span>
                      </td>
                      <td className="px-6 py-4 text-[#D4D4D8] whitespace-nowrap tabular-nums">
                        {formatDuration(w.duration)}
                      </td>
                      <td className="px-6 py-4 font-extrabold text-white whitespace-nowrap tabular-nums">
                        {w.formScore ?? w.formAccuracy}/100
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${
                            w.formAccuracy >= 80
                              ? 'bg-[#A3E635]/15 text-[#A3E635]'
                              : w.formAccuracy >= 50
                              ? 'bg-yellow-400/15 text-yellow-300'
                              : 'bg-red-500/15 text-red-300'
                          }`}
                        >
                          {w.formAccuracy}%
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <Link
                            to={`/workout-summary/${w._id}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#0B0F0D] px-2.5 py-1.5 text-xs font-semibold text-white hover:border-[#A3E635]/40 hover:text-[#A3E635] transition-colors"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDownloadPdf(w)}
                            disabled={downloadingId === w._id}
                            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#0B0F0D] px-2.5 py-1.5 text-xs font-semibold text-[#A3E635] hover:border-[#A3E635]/40 disabled:opacity-50 transition-colors"
                            title="Download PDF report"
                          >
                            {downloadingId === w._id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Download className="h-3.5 w-3.5" />
                            )}
                            PDF
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDelete(w)}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-500/25 bg-red-500/10 px-2.5 py-1.5 text-xs font-semibold text-red-400 hover:bg-red-500/20 transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-white/[0.06] md:hidden">
              {workouts.map((w) => (
                <div key={w._id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-base font-bold text-white">
                        {EXERCISE_LABELS[w.exerciseType] || w.exerciseType}
                      </p>
                      <p className="text-xs text-[#A1A1AA]">
                        {new Date(w.completedAt).toLocaleString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                    <span className="rounded-full bg-[#A3E635]/15 px-2.5 py-0.5 text-xs font-bold text-[#A3E635]">
                      {w.formScore ?? w.formAccuracy}/100
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div className="rounded-lg bg-[#0B0F0D] p-2">
                      <p className="text-[#71717A]">Reps</p>
                      <p className="font-bold text-white">
                        {w.correctReps}/{w.totalReps}
                      </p>
                    </div>
                    <div className="rounded-lg bg-[#0B0F0D] p-2">
                      <p className="text-[#71717A]">Accuracy</p>
                      <p className="font-bold text-[#A3E635]">{w.formAccuracy}%</p>
                    </div>
                    <div className="rounded-lg bg-[#0B0F0D] p-2">
                      <p className="text-[#71717A]">Duration</p>
                      <p className="font-bold text-white">{formatDuration(w.duration)}</p>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Link
                      to={`/workout-summary/${w._id}`}
                      className="btn-secondary flex-1 !py-2 text-xs"
                    >
                      <Eye className="h-3.5 w-3.5" /> View
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDownloadPdf(w)}
                      disabled={downloadingId === w._id}
                      className="btn-secondary !py-2 !px-3 text-xs"
                    >
                      <Download className="h-3.5 w-3.5 text-[#A3E635]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingDelete(w)}
                      className="btn-danger flex-1 !py-2 text-xs"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {pendingDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
        >
          <div className="glass-card w-full max-w-md p-6 border-red-500/30">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-500/15 text-red-400">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <h2 id="delete-modal-title" className="text-lg font-bold text-white">
                  Delete Workout?
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                disabled={deleting}
                className="text-[#A1A1AA] hover:text-white"
                aria-label="Close confirmation dialog"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="mt-3 text-sm text-[#A1A1AA]">
              Are you sure you want to permanently delete this{' '}
              <span className="font-semibold text-white">
                {EXERCISE_LABELS[pendingDelete.exerciseType] || pendingDelete.exerciseType}
              </span>{' '}
              session ({pendingDelete.totalReps} reps)? This action cannot be undone.
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                disabled={deleting}
                className="btn-secondary !py-2 !px-4"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={deleting}
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-50 transition-colors"
              >
                {deleting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Deleting...
                  </>
                ) : (
                  <>
                    <Trash2 className="h-4 w-4" /> Delete Session
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
