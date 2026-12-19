import { useEffect, useState, useCallback } from 'react';
import {
  Trophy,
  ShieldCheck,
  Loader2,
  Flame,
  Award,
  CheckCircle2,
  Users,
} from 'lucide-react';
import { dashboardAPI, userAPI, getApiErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function Leaderboard() {
  const { user, updateUser } = useAuth();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('consistency'); // 'consistency' | 'correctReps'
  const [loading, setLoading] = useState(true);
  const [savingPref, setSavingPref] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadLeaderboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await dashboardAPI.getLeaderboard();
      setData(res.data);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load leaderboard.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLeaderboard();
  }, [loadLeaderboard]);

  const updatePrivacy = async (patch) => {
    setSavingPref(true);
    setMessage('');
    setError('');
    try {
      const res = await userAPI.updateProfile(patch);
      updateUser(res.data.user);
      setMessage('Privacy preference updated.');
      await loadLeaderboard();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not update leaderboard preference.'));
    } finally {
      setSavingPref(false);
    }
  };

  const rankings =
    tab === 'consistency'
      ? data?.rankings?.consistency || []
      : data?.rankings?.correctReps || [];

  const optedIn = Boolean(data?.currentUserOptedIn ?? user?.leaderboardOptIn);
  const shareStats = Boolean(data?.currentUserShareStats ?? user?.shareStats);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#A3E635]">
            Community &amp; Challenges
          </p>
          <h1 className="mt-1 flex items-center gap-2.5 text-3xl font-extrabold tracking-tight text-white">
            <Trophy className="h-7 w-7 text-[#A3E635]" />
            Friends Leaderboard
          </h1>
          <p className="mt-1 text-sm text-[#A1A1AA]">
            Opt-in rankings focused fairly on weekly consistency and form accuracy.
          </p>
        </div>
      </div>

      {/* Weekly Challenge Banner */}
      <div className="mt-8 glass-card p-6 border-[#A3E635]/25 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#A3E635]/15 text-[#A3E635]">
            <Award className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#A3E635]">
              Weekly Challenge
            </p>
            <h2 className="text-lg font-extrabold text-white">
              {data?.weeklyChallenge?.title || 'Consistency & Form Challenge'}
            </h2>
            <p className="text-sm text-[#A1A1AA]">
              {data?.weeklyChallenge?.target || 'Train 4+ days this week with ≥80% form accuracy'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-xl bg-[#0B0F0D] border border-white/10 px-4 py-2 text-xs font-semibold text-[#D4D4D8] self-start sm:self-auto">
          <Users className="h-4 w-4 text-[#A3E635]" />
          {data?.weeklyChallenge?.participants ?? 0} participant
          {(data?.weeklyChallenge?.participants ?? 0) === 1 ? '' : 's'}
        </div>
      </div>

      {/* Opt-in Privacy Controls */}
      <div className="mt-6 glass-card p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <ShieldCheck className="h-5 w-5 text-[#A3E635] mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-bold text-white">Privacy-First Participation</p>
            <p className="text-xs text-[#A1A1AA]">
              Emails and private data are never exposed. Only opted-in display names and
              server-verified metrics appear here.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 shrink-0">
          <label className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#0B0F0D] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer select-none">
            <input
              type="checkbox"
              checked={optedIn}
              disabled={savingPref}
              onChange={(e) => updatePrivacy({ leaderboardOptIn: e.target.checked })}
              className="h-4 w-4 accent-[#A3E635]"
            />
            Join Leaderboard
          </label>
          <label className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#0B0F0D] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer select-none">
            <input
              type="checkbox"
              checked={shareStats}
              disabled={savingPref || !optedIn}
              onChange={(e) => updatePrivacy({ shareStats: e.target.checked })}
              className="h-4 w-4 accent-[#A3E635]"
            />
            Share Rep Counts
          </label>
        </div>
      </div>

      {message && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#A3E635]/30 bg-[#A3E635]/10 px-4 py-2.5 text-xs text-[#D9F99D]">
          <CheckCircle2 className="h-4 w-4 text-[#A3E635]" />
          {message}
        </div>
      )}
      {error && (
        <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {/* Tabs */}
      <div className="mt-6 flex gap-2">
        <button
          type="button"
          onClick={() => setTab('consistency')}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
            tab === 'consistency'
              ? 'bg-[#A3E635] text-[#0B0F0D]'
              : 'border border-white/10 bg-[#141A17] text-[#A1A1AA] hover:text-white'
          }`}
        >
          Consistency &amp; Form Score
        </button>
        <button
          type="button"
          onClick={() => setTab('correctReps')}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
            tab === 'correctReps'
              ? 'bg-[#A3E635] text-[#0B0F0D]'
              : 'border border-white/10 bg-[#141A17] text-[#A1A1AA] hover:text-white'
          }`}
        >
          Correct Repetitions
        </button>
      </div>

      {/* Rankings Table */}
      <div className="mt-4 glass-card overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-[#A3E635]" />
          </div>
        ) : rankings.length === 0 ? (
          <div className="p-12 text-center">
            <Trophy className="mx-auto h-10 w-10 text-[#3F4F46]" />
            <h3 className="mt-3 text-base font-bold text-white">No opted-in athletes yet</h3>
            <p className="mt-1 text-sm text-[#A1A1AA]">
              {tab === 'correctReps'
                ? 'Enable "Join Leaderboard" and "Share Rep Counts" to appear in the correct repetitions ranking.'
                : 'Turn on "Join Leaderboard" above to participate in the weekly challenge.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/[0.08] bg-[#0B0F0D]/60 text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                <tr>
                  <th className="px-6 py-4">Rank</th>
                  <th className="px-6 py-4">Athlete</th>
                  <th className="px-6 py-4">Active Days (7d)</th>
                  <th className="px-6 py-4">Form Accuracy</th>
                  <th className="px-6 py-4">Streak</th>
                  <th className="px-6 py-4 text-right">
                    {tab === 'consistency' ? 'Fair Score' : 'Correct Reps'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {rankings.map((entry, idx) => (
                  <tr
                    key={entry.userId}
                    className={
                      entry.isCurrentUser
                        ? 'bg-[#A3E635]/[0.06]'
                        : 'hover:bg-white/[0.02]'
                    }
                  >
                    <td className="px-6 py-4 font-black text-[#A3E635]">
                      #{idx + 1}
                    </td>
                    <td className="px-6 py-4 font-bold text-white">
                      {entry.displayName}
                      {entry.isCurrentUser && (
                        <span className="ml-2 rounded-full bg-[#A3E635]/20 px-2 py-0.5 text-[10px] font-bold text-[#A3E635]">
                          You
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-[#D4D4D8] tabular-nums">
                      {entry.activeDays}/7 days
                    </td>
                    <td className="px-6 py-4 font-semibold text-[#A3E635] tabular-nums">
                      {entry.formAccuracy}%
                    </td>
                    <td className="px-6 py-4 text-[#D4D4D8]">
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Flame className="h-3.5 w-3.5 text-[#A3E635]" />
                        {entry.streak}d
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right font-extrabold text-white tabular-nums">
                      {tab === 'consistency'
                        ? `${entry.fairScore}/100`
                        : entry.correctReps}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="mt-4 text-xs text-[#71717A]">
        Fair Score weights weekly training consistency (active days / 7) at 50% and verified form
        accuracy at 50%, rewarding sustainable, quality movement over raw repetition volume.
      </p>
    </div>
  );
}
