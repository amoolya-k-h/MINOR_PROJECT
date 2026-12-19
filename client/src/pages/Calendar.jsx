import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Flame,
  Loader2,
  Dumbbell,
  Eye,
  Clock,
  Repeat,
} from 'lucide-react';
import { dashboardAPI, getApiErrorMessage } from '../services/api';

const EXERCISE_LABELS = {
  squats: 'Squats',
  'push-ups': 'Push-ups',
  'bicep-curls': 'Bicep Curls',
};

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const formatMonthKey = (year, month) =>
  `${year}-${String(month).padStart(2, '0')}`;

const formatDuration = (seconds = 0) => {
  const s = Math.max(0, Math.round(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
};

export default function Calendar() {
  const now = new Date();
  const [cursor, setCursor] = useState({ year: now.getFullYear(), month: now.getMonth() + 1 });
  const [calendarData, setCalendarData] = useState(null);
  const [selectedDateKey, setSelectedDateKey] = useState(
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadCalendar = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const monthKey = formatMonthKey(cursor.year, cursor.month);
      const { data } = await dashboardAPI.getCalendar(monthKey);
      setCalendarData(data);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load workout calendar.'));
    } finally {
      setLoading(false);
    }
  }, [cursor]);

  useEffect(() => {
    loadCalendar();
  }, [loadCalendar]);

  const changeMonth = (delta) => {
    setCursor((prev) => {
      let m = prev.month + delta;
      let y = prev.year;
      if (m < 1) {
        m = 12;
        y -= 1;
      } else if (m > 12) {
        m = 1;
        y += 1;
      }
      return { year: y, month: m };
    });
  };

  const monthTitle = new Date(cursor.year, cursor.month - 1, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const firstDayOffset = new Date(cursor.year, cursor.month - 1, 1).getDay();
  const daysInMonth = new Date(cursor.year, cursor.month, 0).getDate();
  const cells = [];
  for (let i = 0; i < firstDayOffset; i += 1) cells.push(null);
  for (let d = 1; d <= daysInMonth; d += 1) cells.push(d);

  const daysMap = calendarData?.days || {};
  const selectedDayData = daysMap[selectedDateKey] || null;
  const streak = calendarData?.streak || { current: 0, longest: 0 };
  const monthly = calendarData?.monthlySummary || {
    workouts: 0,
    activeDays: 0,
    totalReps: 0,
    totalDuration: 0,
    avgAccuracy: 0,
  };
  const weekly = calendarData?.weeklySummary || {
    workouts: 0,
    totalReps: 0,
    totalDuration: 0,
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#A3E635]">
            Training Consistency
          </p>
          <h1 className="mt-1 flex items-center gap-2.5 text-3xl font-extrabold tracking-tight text-white">
            <CalendarDays className="h-7 w-7 text-[#A3E635]" />
            Workout Calendar
          </h1>
          <p className="mt-1 text-sm text-[#A1A1AA]">
            Select any highlighted day to inspect its completed workouts and form scores.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 rounded-xl border border-[#A3E635]/30 bg-[#A3E635]/10 px-4 py-2 text-sm font-bold text-[#A3E635]">
            <Flame className="h-4 w-4" />
            {streak.current}-Day Streak
          </div>
          <Link to="/exercises" className="btn-primary !py-2.5">
            Start Workout
          </Link>
        </div>
      </div>

      {/* Weekly & Monthly Summary Cards */}
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="glass-card p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
            Last 7 Days
          </p>
          <p className="mt-2 text-2xl font-extrabold text-white">
            {weekly.workouts} sessions
          </p>
          <p className="mt-1 text-xs text-[#71717A]">{weekly.totalReps} reps total</p>
        </div>
        <div className="glass-card p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
            This Month
          </p>
          <p className="mt-2 text-2xl font-extrabold text-[#A3E635]">
            {monthly.activeDays} active days
          </p>
          <p className="mt-1 text-xs text-[#71717A]">{monthly.workouts} completed workouts</p>
        </div>
        <div className="glass-card p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
            Monthly Reps / Accuracy
          </p>
          <p className="mt-2 text-2xl font-extrabold text-white">
            {monthly.totalReps} reps
          </p>
          <p className="mt-1 text-xs text-[#71717A]">{monthly.avgAccuracy}% avg form accuracy</p>
        </div>
        <div className="glass-card p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
            Longest Streak
          </p>
          <p className="mt-2 text-2xl font-extrabold text-white">
            {streak.longest} days
          </p>
          <p className="mt-1 text-xs text-[#71717A]">
            {formatDuration(monthly.totalDuration)} trained this month
          </p>
        </div>
      </div>

      {error && (
        <div className="mt-6 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-12">
        {/* Calendar Grid */}
        <div className="lg:col-span-8 glass-card p-5 sm:p-6">
          <div className="flex items-center justify-between mb-5">
            <button
              type="button"
              onClick={() => changeMonth(-1)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#0B0F0D] text-white hover:border-[#A3E635]/40"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <h2 className="text-lg font-extrabold text-white">{monthTitle}</h2>
            <button
              type="button"
              onClick={() => changeMonth(1)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#0B0F0D] text-white hover:border-[#A3E635]/40"
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-2 text-center text-[11px] font-bold uppercase tracking-wider text-[#71717A] mb-2">
            {WEEKDAYS.map((day) => (
              <div key={day}>{day}</div>
            ))}
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="h-7 w-7 animate-spin text-[#A3E635]" />
            </div>
          ) : (
            <div className="grid grid-cols-7 gap-2">
              {cells.map((day, idx) => {
                if (!day) {
                  return <div key={`empty-${idx}`} className="h-20 sm:h-24 rounded-xl bg-transparent" />;
                }
                const key = `${cursor.year}-${String(cursor.month).padStart(2, '0')}-${String(
                  day
                ).padStart(2, '0')}`;
                const info = daysMap[key];
                const isSelected = key === selectedDateKey;
                const isToday =
                  cursor.year === now.getFullYear() &&
                  cursor.month === now.getMonth() + 1 &&
                  day === now.getDate();

                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedDateKey(key)}
                    className={`relative flex h-20 sm:h-24 flex-col justify-between rounded-xl border p-2 text-left transition-all ${
                      isSelected
                        ? 'border-[#A3E635] bg-[#A3E635]/15 shadow-[0_0_20px_rgba(163,230,53,0.12)]'
                        : info
                        ? 'border-[#A3E635]/35 bg-[#141A17] hover:border-[#A3E635]'
                        : 'border-white/[0.06] bg-[#0B0F0D]/60 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span
                        className={`text-xs font-bold ${
                          isToday
                            ? 'rounded-md bg-[#A3E635] px-1.5 py-0.5 text-[#0B0F0D]'
                            : info
                            ? 'text-white'
                            : 'text-[#71717A]'
                        }`}
                      >
                        {day}
                      </span>
                      {info && (
                        <span className="rounded-full bg-[#A3E635]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#A3E635]">
                          {info.count}
                        </span>
                      )}
                    </div>

                    {info && (
                      <div className="hidden sm:flex flex-wrap gap-1">
                        {info.exercises.map((ex) => (
                          <span
                            key={ex}
                            className="truncate rounded bg-[#0B0F0D] px-1.5 py-0.5 text-[9px] font-semibold text-[#D9F99D]"
                          >
                            {ex === 'bicep-curls' ? 'Curls' : EXERCISE_LABELS[ex]}
                          </span>
                        ))}
                      </div>
                    )}
                    {info && (
                      <div className="flex sm:hidden h-1.5 w-1.5 rounded-full bg-[#A3E635]" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Selected Date Details */}
        <aside className="lg:col-span-4 glass-card p-5 sm:p-6 flex flex-col">
          <p className="text-xs font-bold uppercase tracking-wider text-[#A3E635]">
            Selected Day
          </p>
          <h3 className="mt-1 text-lg font-extrabold text-white">
            {new Date(`${selectedDateKey}T00:00:00`).toLocaleDateString('en-US', {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            })}
          </h3>

          {!selectedDayData ? (
            <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
              <Dumbbell className="h-8 w-8 text-[#3F4F46]" />
              <p className="mt-3 text-sm font-semibold text-white">No workouts logged</p>
              <p className="mt-1 text-xs text-[#A1A1AA]">
                Choose another highlighted date or start a workout today.
              </p>
              <Link to="/exercises" className="btn-secondary mt-4 !py-2 !px-4 text-xs">
                Start Training
              </Link>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl bg-[#0B0F0D] border border-white/10 p-3">
                  <p className="text-[#71717A] flex items-center gap-1">
                    <Repeat className="h-3.5 w-3.5 text-[#A3E635]" /> Reps
                  </p>
                  <p className="mt-1 text-lg font-extrabold text-white">
                    {selectedDayData.totalReps}
                  </p>
                </div>
                <div className="rounded-xl bg-[#0B0F0D] border border-white/10 p-3">
                  <p className="text-[#71717A] flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-[#A3E635]" /> Duration
                  </p>
                  <p className="mt-1 text-lg font-extrabold text-white">
                    {formatDuration(selectedDayData.totalDuration)}
                  </p>
                </div>
              </div>

              <div className="space-y-2.5 pt-2">
                {selectedDayData.workouts.map((w) => (
                  <div
                    key={w._id}
                    className="rounded-xl border border-white/10 bg-[#0B0F0D] p-3.5 flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="text-sm font-bold text-white">
                        {EXERCISE_LABELS[w.exerciseType] || w.exerciseType}
                      </p>
                      <p className="text-xs text-[#A1A1AA]">
                        {w.correctReps}/{w.totalReps} reps • {w.formAccuracy}% acc • Score {w.formScore}/100
                      </p>
                    </div>
                    <Link
                      to={`/workout-summary/${w._id}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-[#A1A1AA] hover:border-[#A3E635]/40 hover:text-[#A3E635]"
                      aria-label="View workout details"
                    >
                      <Eye className="h-4 w-4" />
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
