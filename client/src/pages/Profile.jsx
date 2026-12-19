import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  User,
  Mail,
  Calendar,
  Edit3,
  Save,
  X,
  LogOut,
  Loader2,
  Eye,
  EyeOff,
  Dumbbell,
  Repeat,
  Clock,
  Target,
  CheckCircle2,
  Flame,
  Award,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { userAPI, getApiErrorMessage } from '../services/api';
import StatCard from '../components/StatCard';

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

export default function Profile() {
  const { user, updateUser, logout } = useAuth();
  const navigate = useNavigate();

  const [profile, setProfile] = useState(user);
  const [stats, setStats] = useState({
    totalWorkouts: 0,
    totalReps: 0,
    totalDuration: 0,
    averageFormAccuracy: 0,
    averageFormScore: 0,
  });
  const [personalBests, setPersonalBests] = useState({
    overallBestReps: 0,
    overallBestAccuracy: 0,
    overallBestScore: 0,
    byExercise: [],
  });
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [form, setForm] = useState({
    name: user?.name || '',
    displayName: user?.displayName || '',
    dailyReps: user?.goals?.dailyReps ?? 30,
    weeklyWorkouts: user?.goals?.weeklyWorkouts ?? 4,
    leaderboardOptIn: Boolean(user?.leaderboardOptIn),
    shareStats: Boolean(user?.shareStats),
    currentPassword: '',
    newPassword: '',
    confirmNewPassword: '',
  });
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);

  const syncForm = (u) => {
    setForm({
      name: u?.name || '',
      displayName: u?.displayName || '',
      dailyReps: u?.goals?.dailyReps ?? 30,
      weeklyWorkouts: u?.goals?.weeklyWorkouts ?? 4,
      leaderboardOptIn: Boolean(u?.leaderboardOptIn),
      shareStats: Boolean(u?.shareStats),
      currentPassword: '',
      newPassword: '',
      confirmNewPassword: '',
    });
  };

  useEffect(() => {
    let active = true;
    const loadProfile = async () => {
      try {
        const { data } = await userAPI.getProfile();
        if (!active) return;
        setProfile(data.user);
        setStats(data.stats);
        if (data.personalBests) setPersonalBests(data.personalBests);
        syncForm(data.user);
        updateUser(data.user);
      } catch (err) {
        if (active) setError(getApiErrorMessage(err, 'Failed to load profile.'));
      } finally {
        if (active) setLoading(false);
      }
    };
    loadProfile();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleEditStart = () => {
    setError('');
    setSuccess('');
    syncForm(profile);
    setEditing(true);
  };

  const handleCancel = () => {
    setEditing(false);
    setError('');
    syncForm(profile);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const trimmedName = form.name.trim();
    if (trimmedName.length < 2 || trimmedName.length > 80) {
      setError('Full name must be between 2 and 80 characters.');
      return;
    }

    const dailyReps = Number(form.dailyReps);
    const weeklyWorkouts = Number(form.weeklyWorkouts);
    if (!Number.isFinite(dailyReps) || dailyReps < 5 || dailyReps > 1000) {
      setError('Daily rep goal must be between 5 and 1000.');
      return;
    }
    if (!Number.isFinite(weeklyWorkouts) || weeklyWorkouts < 1 || weeklyWorkouts > 21) {
      setError('Weekly workout goal must be between 1 and 21.');
      return;
    }

    const changingPassword = Boolean(
      form.currentPassword || form.newPassword || form.confirmNewPassword
    );
    if (changingPassword) {
      if (!form.currentPassword) {
        setError('Please enter your current password to change it.');
        return;
      }
      if (form.newPassword.length < 6) {
        setError('New password must be at least 6 characters long.');
        return;
      }
      if (form.newPassword !== form.confirmNewPassword) {
        setError('New passwords do not match.');
        return;
      }
    }

    setSaving(true);
    try {
      const payload = {
        name: trimmedName,
        displayName: form.displayName.trim(),
        goals: { dailyReps, weeklyWorkouts },
        leaderboardOptIn: form.leaderboardOptIn,
        shareStats: form.leaderboardOptIn ? form.shareStats : false,
      };
      if (changingPassword) {
        payload.currentPassword = form.currentPassword;
        payload.newPassword = form.newPassword;
        payload.confirmNewPassword = form.confirmNewPassword;
      }

      const { data } = await userAPI.updateProfile(payload);
      setProfile(data.user);
      updateUser(data.user);
      syncForm(data.user);
      setEditing(false);
      setSuccess(data.message || 'Profile updated successfully.');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to update profile.'));
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-[#A3E635]" />
        <p className="text-sm text-[#A1A1AA]">Loading profile...</p>
      </div>
    );
  }

  const joinedDate = profile?.createdAt
    ? new Date(profile.createdAt).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : '—';

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-white">Your Profile</h1>
          <p className="mt-1 text-sm text-[#A1A1AA]">
            Manage account details, fitness goals, leaderboard privacy, and personal bests
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {!editing && (
            <button type="button" onClick={handleEditStart} className="btn-secondary">
              <Edit3 className="h-4 w-4" /> Edit Profile &amp; Goals
            </button>
          )}
          <button type="button" onClick={handleLogout} className="btn-danger">
            <LogOut className="h-4 w-4" /> Logout
          </button>
        </div>
      </div>

      {/* Lifetime Stats */}
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={Dumbbell} label="Total Workouts" value={stats.totalWorkouts} />
        <StatCard icon={Repeat} label="Total Reps" value={stats.totalReps} />
        <StatCard icon={Clock} label="Total Time" value={formatDuration(stats.totalDuration)} />
        <StatCard
          icon={Target}
          label="Avg Form Score"
          value={stats.totalReps > 0 ? `${stats.averageFormScore}/100` : '0/100'}
          subtext={`Accuracy: ${stats.averageFormAccuracy}%`}
          accent
        />
      </div>

      {/* Personal Bests & Streak */}
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="glass-card p-5">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#A3E635]">
            <Flame className="h-4 w-4" /> Streaks &amp; Goals
          </p>
          <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl bg-[#0B0F0D] border border-white/10 p-3">
              <p className="text-xs text-[#71717A]">Current Streak</p>
              <p className="mt-1 text-xl font-extrabold text-white">
                {profile?.streak?.current || 0} days
              </p>
            </div>
            <div className="rounded-xl bg-[#0B0F0D] border border-white/10 p-3">
              <p className="text-xs text-[#71717A]">Longest Streak</p>
              <p className="mt-1 text-xl font-extrabold text-[#A3E635]">
                {profile?.streak?.longest || 0} days
              </p>
            </div>
            <div className="rounded-xl bg-[#0B0F0D] border border-white/10 p-3">
              <p className="text-xs text-[#71717A]">Daily Rep Goal</p>
              <p className="mt-1 text-lg font-bold text-white">
                {profile?.goals?.dailyReps ?? 30} reps
              </p>
            </div>
            <div className="rounded-xl bg-[#0B0F0D] border border-white/10 p-3">
              <p className="text-xs text-[#71717A]">Weekly Goal</p>
              <p className="mt-1 text-lg font-bold text-white">
                {profile?.goals?.weeklyWorkouts ?? 4} workouts
              </p>
            </div>
          </div>
        </div>

        <div className="glass-card p-5">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#A3E635]">
            <Award className="h-4 w-4" /> Personal Best Records
          </p>
          {personalBests.byExercise.length === 0 ? (
            <p className="mt-4 text-sm text-[#A1A1AA]">
              Complete a workout to set your first personal best record.
            </p>
          ) : (
            <div className="mt-3 space-y-2.5">
              {personalBests.byExercise.map((pb) => (
                <div
                  key={pb.exerciseType}
                  className="flex items-center justify-between rounded-xl bg-[#0B0F0D] border border-white/10 px-3.5 py-2.5 text-sm"
                >
                  <span className="font-bold text-white">
                    {EXERCISE_LABELS[pb.exerciseType] || pb.exerciseType}
                  </span>
                  <span className="text-xs text-[#A1A1AA]">
                    Best: <strong className="text-white">{pb.bestReps} reps</strong> •{' '}
                    <strong className="text-[#A3E635]">{pb.bestScore}/100</strong>
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Account Card */}
      <div className="mt-6 glass-card p-6 sm:p-8">
        {error && (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300"
          >
            {error}
          </div>
        )}
        {success && (
          <div className="mb-5 flex items-center gap-2 rounded-xl border border-[#A3E635]/30 bg-[#A3E635]/10 px-4 py-3 text-sm text-[#D9F99D]">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#A3E635]" />
            {success}
          </div>
        )}

        <div className="flex items-center gap-4 pb-6 border-b border-white/[0.08]">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#A3E635]/15 border border-[#A3E635]/30 text-2xl font-black text-[#A3E635]">
            {profile?.name?.charAt(0)?.toUpperCase() || 'U'}
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">{profile?.name}</h2>
            <p className="text-sm text-[#A1A1AA]">{profile?.email}</p>
          </div>
        </div>

        {!editing ? (
          <div className="mt-6 space-y-5">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-white/[0.08] bg-[#0B0F0D] p-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  <User className="h-4 w-4 text-[#A3E635]" /> Full Name
                </div>
                <p className="mt-2 text-sm font-semibold text-white">{profile?.name}</p>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-[#0B0F0D] p-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  <Mail className="h-4 w-4 text-[#A3E635]" /> Email
                </div>
                <p className="mt-2 text-sm font-semibold text-white break-all">{profile?.email}</p>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-[#0B0F0D] p-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  <Calendar className="h-4 w-4 text-[#A3E635]" /> Member Since
                </div>
                <p className="mt-2 text-sm font-semibold text-white">{joinedDate}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-white/[0.08] bg-[#0B0F0D] p-4 text-xs text-[#A1A1AA]">
              <ShieldCheck className="h-4 w-4 text-[#A3E635]" />
              <span>
                Leaderboard participation:{' '}
                <strong className="text-white">
                  {profile?.leaderboardOptIn ? 'Opted In' : 'Private'}
                </strong>
                {profile?.leaderboardOptIn && (
                  <>
                    {' '}• Rep sharing:{' '}
                    <strong className="text-white">
                      {profile?.shareStats ? 'Enabled' : 'Hidden'}
                    </strong>
                  </>
                )}
              </span>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSave} className="mt-6 space-y-6" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="profile-name" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  Full Name
                </label>
                <input
                  id="profile-name"
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  className="input-field"
                  required
                />
              </div>
              <div>
                <label htmlFor="display-name" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  Public Display Name (Leaderboard)
                </label>
                <input
                  id="display-name"
                  type="text"
                  value={form.displayName}
                  onChange={(e) => setForm((p) => ({ ...p, displayName: e.target.value }))}
                  placeholder="Defaults to first name"
                  className="input-field"
                />
              </div>
            </div>

            {/* Goals */}
            <div className="border-t border-white/[0.08] pt-6">
              <h3 className="text-sm font-bold text-white">Fitness Goals</h3>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="daily-reps" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                    Daily Rep Goal (5–1000)
                  </label>
                  <input
                    id="daily-reps"
                    type="number"
                    min="5"
                    max="1000"
                    value={form.dailyReps}
                    onChange={(e) => setForm((p) => ({ ...p, dailyReps: e.target.value }))}
                    className="input-field"
                  />
                </div>
                <div>
                  <label htmlFor="weekly-workouts" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                    Weekly Workout Goal (1–21)
                  </label>
                  <input
                    id="weekly-workouts"
                    type="number"
                    min="1"
                    max="21"
                    value={form.weeklyWorkouts}
                    onChange={(e) => setForm((p) => ({ ...p, weeklyWorkouts: e.target.value }))}
                    className="input-field"
                  />
                </div>
              </div>
            </div>

            {/* Privacy */}
            <div className="border-t border-white/[0.08] pt-6 space-y-3">
              <h3 className="text-sm font-bold text-white">Leaderboard Privacy</h3>
              <div className="flex flex-wrap gap-4">
                <label className="inline-flex items-center gap-2 text-sm text-[#D4D4D8] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.leaderboardOptIn}
                    onChange={(e) => setForm((p) => ({ ...p, leaderboardOptIn: e.target.checked }))}
                    className="h-4 w-4 accent-[#A3E635]"
                  />
                  Appear on Friends Leaderboard
                </label>
                <label className="inline-flex items-center gap-2 text-sm text-[#D4D4D8] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.shareStats}
                    disabled={!form.leaderboardOptIn}
                    onChange={(e) => setForm((p) => ({ ...p, shareStats: e.target.checked }))}
                    className="h-4 w-4 accent-[#A3E635]"
                  />
                  Share weekly correct rep counts
                </label>
              </div>
            </div>

            {/* Password */}
            <div className="border-t border-white/[0.08] pt-6">
              <h3 className="text-sm font-bold text-white">Change Password (Optional)</h3>
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <div className="relative">
                  <input
                    type={showCurrentPw ? 'text' : 'password'}
                    value={form.currentPassword}
                    onChange={(e) => setForm((p) => ({ ...p, currentPassword: e.target.value }))}
                    placeholder="Current password"
                    className="input-field pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPw((p) => !p)}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-[#A1A1AA] hover:text-white"
                    aria-label="Toggle current password visibility"
                  >
                    {showCurrentPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showNewPw ? 'text' : 'password'}
                    value={form.newPassword}
                    onChange={(e) => setForm((p) => ({ ...p, newPassword: e.target.value }))}
                    placeholder="New password (6+ chars)"
                    className="input-field pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPw((p) => !p)}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-[#A1A1AA] hover:text-white"
                    aria-label="Toggle new password visibility"
                  >
                    {showNewPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <input
                  type={showNewPw ? 'text' : 'password'}
                  value={form.confirmNewPassword}
                  onChange={(e) => setForm((p) => ({ ...p, confirmNewPassword: e.target.value }))}
                  placeholder="Confirm new password"
                  className="input-field"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <button type="submit" disabled={saving} className="btn-primary">
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Saving...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" /> Save Changes
                  </>
                )}
              </button>
              <button type="button" onClick={handleCancel} disabled={saving} className="btn-secondary">
                <X className="h-4 w-4" /> Cancel
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
