import { AlertCircle, CheckCircle2, Info } from 'lucide-react';
import { EXERCISE_CONFIG } from '../utils/exerciseAnalyzer';

function IdealPoseSVG({ exerciseType }) {
  if (exerciseType === 'squats') {
    // Side-view ideal deep squat (~90 deg knee angle, neutral torso)
    return (
      <svg viewBox="0 0 180 180" className="h-44 w-full">
        <line x1="20" y1="158" x2="160" y2="158" stroke="rgba(255,255,255,0.12)" strokeWidth="2" />
        {/* Shin */}
        <line x1="108" y1="154" x2="122" y2="106" stroke="#A3E635" strokeWidth="5" strokeLinecap="round" />
        {/* Thigh (near horizontal) */}
        <line x1="122" y1="106" x2="72" y2="112" stroke="#A3E635" strokeWidth="5" strokeLinecap="round" />
        {/* Neutral torso */}
        <line x1="72" y1="112" x2="96" y2="56" stroke="#A3E635" strokeWidth="5" strokeLinecap="round" />
        {/* Arm extended forward for balance */}
        <line x1="96" y1="56" x2="136" y2="66" stroke="#A3E635" strokeWidth="4" strokeLinecap="round" />
        {/* Head */}
        <circle cx="101" cy="40" r="10" fill="#141A17" stroke="#A3E635" strokeWidth="3" />
        {/* Joints */}
        {[[108, 154], [122, 106], [72, 112], [96, 56]].map(([cx, cy]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="5" fill="#ECFCCB" stroke="#A3E635" strokeWidth="2" />
        ))}
        {/* Angle arc label */}
        <path d="M 106 108 A 16 16 0 0 1 118 122" fill="none" stroke="#FACC15" strokeWidth="2" />
        <text x="128" y="102" fill="#A3E635" fontSize="11" fontWeight="700">~90°</text>
        <text x="44" y="100" fill="#D4D4D8" fontSize="10" fontWeight="600">Neutral back</text>
      </svg>
    );
  }

  if (exerciseType === 'push-ups') {
    // Side-view ideal push-up bottom (~90 deg elbow, straight line shoulder-hip-ankle)
    return (
      <svg viewBox="0 0 180 180" className="h-44 w-full">
        <line x1="16" y1="142" x2="164" y2="142" stroke="rgba(255,255,255,0.12)" strokeWidth="2" />
        {/* Dashed ideal straight line */}
        <line x1="40" y1="100" x2="152" y2="136" stroke="rgba(163,230,53,0.35)" strokeWidth="2" strokeDasharray="4 4" />
        {/* Body line */}
        <line x1="40" y1="100" x2="96" y2="118" stroke="#A3E635" strokeWidth="5" strokeLinecap="round" />
        <line x1="96" y1="118" x2="152" y2="136" stroke="#A3E635" strokeWidth="5" strokeLinecap="round" />
        {/* Arm (~90 deg elbow bend) */}
        <line x1="40" y1="100" x2="62" y2="116" stroke="#A3E635" strokeWidth="4.5" strokeLinecap="round" />
        <line x1="62" y1="116" x2="48" y2="140" stroke="#A3E635" strokeWidth="4.5" strokeLinecap="round" />
        {/* Head */}
        <circle cx="28" cy="94" r="9" fill="#141A17" stroke="#A3E635" strokeWidth="3" />
        {[[40, 100], [62, 116], [48, 140], [96, 118], [152, 136]].map(([cx, cy]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="4.5" fill="#ECFCCB" stroke="#A3E635" strokeWidth="2" />
        ))}
        <text x="68" y="106" fill="#A3E635" fontSize="11" fontWeight="700">~90°</text>
        <text x="84" y="84" fill="#D4D4D8" fontSize="10" fontWeight="600">Straight ~172°</text>
      </svg>
    );
  }

  // Bicep curls ideal contracted peak (~45 deg elbow angle, pinned elbow)
  return (
    <svg viewBox="0 0 180 180" className="h-44 w-full">
      <line x1="20" y1="162" x2="160" y2="162" stroke="rgba(255,255,255,0.12)" strokeWidth="2" />
      {/* Torso */}
      <line x1="86" y1="56" x2="86" y2="118" stroke="#A3E635" strokeWidth="5" strokeLinecap="round" />
      {/* Legs */}
      <line x1="86" y1="118" x2="86" y2="158" stroke="#A3E635" strokeWidth="4" strokeLinecap="round" />
      {/* Upper arm pinned vertical */}
      <line x1="86" y1="56" x2="90" y2="104" stroke="#A3E635" strokeWidth="5" strokeLinecap="round" />
      {/* Forearm curled up */}
      <line x1="90" y1="104" x2="116" y2="66" stroke="#A3E635" strokeWidth="5" strokeLinecap="round" />
      {/* Dumbbell indicator */}
      <circle cx="119" cy="62" r="5" fill="#FACC15" />
      {/* Head */}
      <circle cx="86" cy="39" r="10" fill="#141A17" stroke="#A3E635" strokeWidth="3" />
      {[[86, 56], [90, 104], [116, 66], [86, 118]].map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="4.5" fill="#ECFCCB" stroke="#A3E635" strokeWidth="2" />
      ))}
      <text x="106" y="110" fill="#A3E635" fontSize="11" fontWeight="700">~45° peak</text>
      <text x="20" y="96" fill="#D4D4D8" fontSize="10" fontWeight="600">Pinned elbow</text>
    </svg>
  );
}

function buildComparisons(exerciseType, actualAngles, phase) {
  const cfg = EXERCISE_CONFIG[exerciseType];
  if (!cfg) return [];

  if (exerciseType === 'squats') {
    const isBottom = phase === 'Bottom' || phase === 'Descending';
    const targetKnee = isBottom ? cfg.idealAngles.kneeBottom : cfg.idealAngles.kneeTop;
    const kneeVal = actualAngles?.knee ?? null;
    const backVal = actualAngles?.back ?? null;
    return [
      {
        label: 'Knee Angle',
        ideal: isBottom ? '≤ 105° (bottom)' : '≥ 158° (standing)',
        actual: kneeVal !== null ? `${kneeVal}°` : '—',
        ok:
          kneeVal === null
            ? null
            : isBottom
            ? kneeVal <= 108
            : kneeVal >= 155,
        delta: kneeVal !== null ? `${Math.round(kneeVal - targetKnee)}° vs ref` : 'Not visible',
      },
      {
        label: 'Back / Torso Angle',
        ideal: '≥ 55° neutral',
        actual: backVal !== null ? `${backVal}°` : '—',
        ok: backVal === null ? null : backVal >= 55,
        delta: backVal !== null ? (backVal >= 55 ? 'Neutral spine' : 'Leaning forward') : 'Use side/45° view',
      },
    ];
  }

  if (exerciseType === 'push-ups') {
    const isBottom = phase === 'Bottom' || phase === 'Lowering';
    const elbowVal = actualAngles?.elbow ?? null;
    const alignVal = actualAngles?.alignment ?? null;
    return [
      {
        label: 'Elbow Angle',
        ideal: isBottom ? '≤ 98° (bottom)' : '≥ 155° (plank)',
        actual: elbowVal !== null ? `${elbowVal}°` : '—',
        ok:
          elbowVal === null
            ? null
            : isBottom
            ? elbowVal <= 102
            : elbowVal >= 152,
        delta: elbowVal !== null ? (isBottom && elbowVal > 102 ? 'Go slightly lower' : 'On target') : 'Not visible',
      },
      {
        label: 'Body Alignment',
        ideal: '≥ 158° straight',
        actual: alignVal !== null ? `${alignVal}°` : '—',
        ok: alignVal === null ? null : alignVal >= 158,
        delta: alignVal !== null ? (alignVal >= 158 ? 'Straight line' : 'Adjust hips') : 'Show side profile',
      },
    ];
  }

  const isCurl = phase === 'Contracted' || phase === 'Curling';
  const elbowVal = actualAngles?.elbow ?? null;
  return [
    {
      label: 'Active Elbow Angle',
      ideal: isCurl ? '≤ 58° (contracted)' : '≥ 148° (extended)',
      actual: elbowVal !== null ? `${elbowVal}°` : '—',
      ok:
        elbowVal === null
          ? null
          : isCurl
          ? elbowVal <= 62
          : elbowVal >= 145,
      delta: elbowVal !== null ? (isCurl && elbowVal > 62 ? 'Curl higher' : 'Good range') : 'Not visible',
    },
    {
      label: 'Left / Right Balance',
      ideal: 'Full ROM both sides',
      actual:
        actualAngles?.leftElbow != null && actualAngles?.rightElbow != null
          ? `${actualAngles.leftElbow}° / ${actualAngles.rightElbow}°`
          : actualAngles?.leftElbow != null
          ? `L: ${actualAngles.leftElbow}°`
          : actualAngles?.rightElbow != null
          ? `R: ${actualAngles.rightElbow}°`
          : '—',
      ok: null,
      delta: 'Independent arm tracking',
    },
  ];
}

export default function PostureComparison({
  exerciseType,
  actualAngles,
  phase,
  activeMistakes = [],
  bodyDetected = false,
}) {
  const cfg = EXERCISE_CONFIG[exerciseType];
  if (!cfg) return null;

  const comparisons = buildComparisons(exerciseType, actualAngles, phase);

  return (
    <div className="glass-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-white">
            Ideal Reference vs Live Posture
          </h3>
          <p className="text-xs text-[#A1A1AA]">{cfg.referenceTip}</p>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
            !bodyDetected
              ? 'bg-white/10 text-[#A1A1AA]'
              : activeMistakes.length > 0
              ? 'bg-red-500/20 text-red-300'
              : 'bg-[#A3E635]/15 text-[#A3E635]'
          }`}
        >
          {!bodyDetected
            ? 'Waiting for Pose'
            : activeMistakes.length > 0
            ? `${activeMistakes.length} Correction${activeMistakes.length > 1 ? 's' : ''}`
            : 'Aligned'}
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 items-center">
        {/* Ideal reference diagram */}
        <div className="rounded-xl border border-[#A3E635]/20 bg-[#0B0F0D] p-3">
          <p className="text-center text-[10px] font-bold uppercase tracking-widest text-[#A3E635]">
            Ideal Reference Pose
          </p>
          <IdealPoseSVG exerciseType={exerciseType} />
        </div>

        {/* Measurable Angle Comparisons */}
        <div className="space-y-2.5">
          {comparisons.map((row) => (
            <div
              key={row.label}
              className={`rounded-xl border p-3 ${
                row.ok === true
                  ? 'border-[#A3E635]/30 bg-[#A3E635]/5'
                  : row.ok === false
                  ? 'border-red-500/30 bg-red-500/5'
                  : 'border-white/10 bg-[#0B0F0D]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white">{row.label}</span>
                {row.ok === true ? (
                  <CheckCircle2 className="h-4 w-4 text-[#A3E635]" />
                ) : row.ok === false ? (
                  <AlertCircle className="h-4 w-4 text-red-400" />
                ) : (
                  <Info className="h-4 w-4 text-[#A1A1AA]" />
                )}
              </div>
              <div className="mt-1.5 flex items-baseline justify-between gap-2 text-xs">
                <span className="text-[#A1A1AA]">Ref: {row.ideal}</span>
                <span className="font-extrabold text-white tabular-nums">
                  You: {row.actual}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-[#71717A]">{row.delta}</p>
            </div>
          ))}

          {activeMistakes.length > 0 && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
              <strong className="text-red-300">Focus on:</strong> {activeMistakes.join(' • ')}
            </div>
          )}
        </div>
      </div>

      <p className="text-[10px] text-[#71717A]">
        Reference poses and angles are general fitness guidance, not universal medical standards. {cfg.cameraRequirement}
      </p>
    </div>
  );
}
