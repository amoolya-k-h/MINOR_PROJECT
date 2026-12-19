import { Dumbbell, Camera, Volume2, ShieldCheck } from 'lucide-react';
import ExerciseCard, { EXERCISES } from '../components/ExerciseCard';

export default function Exercises() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <span className="inline-flex items-center gap-2 rounded-full border border-[#A3E635]/30 bg-[#A3E635]/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-[#A3E635]">
          <Dumbbell className="h-3.5 w-3.5" />
          Exercise Selection
        </span>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
          Choose Your AI-Guided Workout
        </h1>
        <p className="mt-2.5 text-sm sm:text-base text-[#A1A1AA]">
          Select one of our three computer-vision-calibrated exercises to launch
          live pose tracking, automatic rep counting, and real-time voice coaching.
        </p>
      </div>

      {/* Exercise Cards */}
      <div className="mt-10 grid gap-6 md:grid-cols-3">
        {EXERCISES.map((exercise) => (
          <ExerciseCard
            key={exercise.id}
            exercise={exercise}
            showInstructions={true}
          />
        ))}
      </div>

      {/* Camera Setup Tips */}
      <div className="mt-12 grid gap-4 sm:grid-cols-3">
        <div className="glass-card p-5 flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#A3E635]/10 text-[#A3E635]">
            <Camera className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white">Good Lighting &amp; Space</h2>
            <p className="mt-1 text-xs leading-relaxed text-[#A1A1AA]">
              Position your camera 6–8 ft away in a well-lit area so your target
              joints remain clearly visible throughout the entire rep.
            </p>
          </div>
        </div>

        <div className="glass-card p-5 flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#A3E635]/10 text-[#A3E635]">
            <Volume2 className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white">Voice Coaching Ready</h2>
            <p className="mt-1 text-xs leading-relaxed text-[#A1A1AA]">
              Turn on device audio for prioritized English voice cues. You can
              toggle voice on/off or adjust speech rate during any workout.
            </p>
          </div>
        </div>

        <div className="glass-card p-5 flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#A3E635]/10 text-[#A3E635]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white">Local AI Privacy</h2>
            <p className="mt-1 text-xs leading-relaxed text-[#A1A1AA]">
              All webcam pose tracking executes locally in your browser. Only
              completed workout metrics are saved to your account.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
