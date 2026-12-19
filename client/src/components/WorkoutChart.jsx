import { useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  AreaChart,
  Area,
  LineChart,
  Line,
  Legend,
} from 'recharts';
import { Link } from 'react-router-dom';
import { BarChart3, ArrowRight } from 'lucide-react';

const CustomTooltip = ({ active, payload, label, suffix = '' }) => {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-xl border border-white/15 bg-[#141A17] px-3.5 py-2.5 shadow-xl">
      <p className="mb-1.5 text-xs font-semibold text-white">{label}</p>
      {payload.map((entry) => (
        <p key={entry.dataKey} className="text-xs flex items-center justify-between gap-4">
          <span className="text-[#A1A1AA]">{entry.name}:</span>
          <span className="font-bold" style={{ color: entry.color || '#A3E635' }}>
            {entry.value}
            {suffix}
          </span>
        </p>
      ))}
    </div>
  );
};

export default function WorkoutChart({ analytics }) {
  const [activityRange, setActivityRange] = useState('weekly'); // 'weekly' | 'monthly'

  if (!analytics || !analytics.hasData) {
    return (
      <div className="glass-card flex flex-col items-center justify-center p-10 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#A3E635]/10 border border-[#A3E635]/20 text-[#A3E635]">
          <BarChart3 className="h-7 w-7" />
        </div>
        <h3 className="mt-4 text-lg font-bold text-white">No analytics data yet</h3>
        <p className="mt-1.5 max-w-sm text-sm text-[#A1A1AA]">
          Complete your first AI-guided workout to unlock weekly/monthly activity,
          rep progress, and form accuracy trends.
        </p>
        <Link to="/exercises" className="btn-primary mt-5">
          Start Your First Workout
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  const activityData =
    activityRange === 'weekly'
      ? analytics.weeklyActivity
      : analytics.monthlyActivity || analytics.weeklyActivity;
  const xKey = activityRange === 'weekly' ? 'day' : 'label';

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Weekly / Monthly Workout Activity */}
      <div className="glass-card p-6">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-white">
              {activityRange === 'weekly' ? 'Weekly' : 'Monthly'} Workout Activity
            </h3>
            <p className="text-xs text-[#A1A1AA]">
              Total repetitions over the last {activityRange === 'weekly' ? '7' : '30'} days
            </p>
          </div>
          <div className="flex rounded-lg border border-white/10 bg-[#0B0F0D] p-0.5 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setActivityRange('weekly')}
              className={`rounded-md px-2.5 py-1 transition-colors ${
                activityRange === 'weekly'
                  ? 'bg-[#A3E635] text-[#0B0F0D]'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              7d
            </button>
            <button
              type="button"
              onClick={() => setActivityRange('monthly')}
              className={`rounded-md px-2.5 py-1 transition-colors ${
                activityRange === 'monthly'
                  ? 'bg-[#A3E635] text-[#0B0F0D]'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              30d
            </button>
          </div>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={activityData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis
                dataKey={xKey}
                stroke="#71717A"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                interval={activityRange === 'monthly' ? 4 : 0}
              />
              <YAxis
                stroke="#71717A"
                fontSize={12}
                tickLine={false}
                axisLine={false}
                allowDecimals={false}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(163,230,53,0.06)' }} />
              <Bar dataKey="reps" name="Reps" fill="#A3E635" radius={[6, 6, 0, 0]} maxBarSize={38} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Exercise-wise Performance */}
      <div className="glass-card p-6">
        <div className="mb-4">
          <h3 className="text-base font-bold text-white">Exercise-wise Performance</h3>
          <p className="text-xs text-[#A1A1AA]">
            Total vs correct repetitions across each exercise
          </p>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={analytics.exercisePerformance}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="exercise" stroke="#71717A" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke="#71717A" fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
              <Legend wrapperStyle={{ fontSize: '12px', color: '#A1A1AA' }} />
              <Bar dataKey="totalReps" name="Total Reps" fill="#3F4F46" radius={[6, 6, 0, 0]} maxBarSize={32} />
              <Bar dataKey="correctReps" name="Correct Reps" fill="#A3E635" radius={[6, 6, 0, 0]} maxBarSize={32} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Total Repetitions Over Time */}
      <div className="glass-card p-6">
        <div className="mb-4">
          <h3 className="text-base font-bold text-white">Repetitions Over Time</h3>
          <p className="text-xs text-[#A1A1AA]">Volume progression across your recent sessions</p>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={analytics.repsOverTime}>
              <defs>
                <linearGradient id="repsGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#A3E635" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#A3E635" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="label" stroke="#71717A" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke="#71717A" fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip content={<CustomTooltip />} />
              <Area
                type="monotone"
                dataKey="totalReps"
                name="Total Reps"
                stroke="#A3E635"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#repsGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Form Accuracy & Form Score Trends */}
      <div className="glass-card p-6">
        <div className="mb-4">
          <h3 className="text-base font-bold text-white">Form Accuracy &amp; Score Trend</h3>
          <p className="text-xs text-[#A1A1AA]">
            Rep accuracy (%) and live quality score (/100) across recent sessions
          </p>
        </div>
        <div className="h-64 w-full">
          {analytics.accuracyTrend.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={analytics.accuracyTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="label" stroke="#71717A" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis domain={[0, 100]} stroke="#71717A" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ fontSize: '12px', color: '#A1A1AA' }} />
                <Line
                  type="monotone"
                  dataKey="accuracy"
                  name="Accuracy %"
                  stroke="#A3E635"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#A3E635', strokeWidth: 0 }}
                />
                <Line
                  type="monotone"
                  dataKey="formScore"
                  name="Form Score"
                  stroke="#60A5FA"
                  strokeWidth={2}
                  strokeDasharray="4 3"
                  dot={{ r: 3, fill: '#60A5FA', strokeWidth: 0 }}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-[#71717A]">
              Complete at least one repetition to plot accuracy trends.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
