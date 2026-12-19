import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown, ChevronUp, Target, Zap } from 'lucide-react';
import squatsImg from '../assets/squats.jpg';
import pushupsImg from '../assets/pushups.jpg';
import bicepCurlsImg from '../assets/bicep-curls.jpg';

export const EXERCISES = [
  {
    id: 'squats',
    name: 'Squats',
    description:
      'A lower-body exercise that strengthens the quadriceps, glutes, and hamstrings.',
    targetMuscles: ['Quadriceps', 'Glutes', 'Hamstrings', 'Core'],
    difficulty: 'Beginner – Intermediate',
    image: squatsImg,
    cameraTip: 'Stand facing slightly angled to the camera with your full body visible from shoulders to ankles.',
    instructions: [
      'Stand with feet shoulder-width apart and toes pointed slightly outward.',
      'Brace your core and keep your chest upright as you bend your hips and knees.',
      'Lower down until your thighs are at least parallel to the floor while keeping knees aligned.',
      'Drive through your heels to return smoothly to a full standing position.',
    ],
  },
  {
    id: 'push-ups',
    name: 'Push-ups',
    description:
      'An upper-body exercise that targets the chest, shoulders, and triceps.',
    targetMuscles: ['Chest', 'Shoulders', 'Triceps', 'Core'],
    difficulty: 'Intermediate',
    image: pushupsImg,
    cameraTip: 'Place your camera to the side so your shoulders, elbows, hips, and ankles form a clear profile.',
    instructions: [
      'Start in a high plank position with hands slightly wider than shoulder width.',
      'Keep your body in a straight line from head to heels without letting your hips sag.',
      'Bend your elbows to lower your chest toward the floor with controlled tempo.',
      'Push firmly through your palms to extend your arms back to the starting plank.',
    ],
  },
  {
    id: 'bicep-curls',
    name: 'Bicep Curls',
    description: 'An arm exercise that targets the biceps.',
    targetMuscles: ['Biceps', 'Forearms'],
    difficulty: 'Beginner',
    image: bicepCurlsImg,
    cameraTip: 'Face the camera or stand slightly angled so your shoulders, elbows, and wrists stay fully in frame.',
    instructions: [
      'Stand tall with arms fully extended at your sides holding dumbbells or resistance.',
      'Pin your elbows close to your torso and avoid swinging your shoulders forward.',
      'Curl the weight upward until your forearms reach a strong contraction.',
      'Lower slowly back to full arm extension while maintaining elbow stability.',
    ],
  },
];

export default function ExerciseCard({ exercise, showInstructions = true }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <article className="glass-card group overflow-hidden flex flex-col transition-all duration-300 hover:border-[#A3E635]/40">
      <div className="relative aspect-video overflow-hidden bg-[#141A17]">
        <img
          src={exercise.image}
          alt={exercise.name}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0F0D] via-transparent to-transparent" />
        <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full border border-[#A3E635]/30 bg-[#0B0F0D]/80 px-3 py-1 text-xs font-semibold text-[#A3E635] backdrop-blur-md">
          <Zap className="h-3 w-3" />
          {exercise.difficulty}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-6">
        <h3 className="text-xl font-bold text-white group-hover:text-[#A3E635] transition-colors">
          {exercise.name}
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-[#A1A1AA]">
          {exercise.description}
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {exercise.targetMuscles.map((muscle) => (
            <span
              key={muscle}
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#0B0F0D] px-2.5 py-1 text-xs font-medium text-[#D4D4D8]"
            >
              <Target className="h-3 w-3 text-[#A3E635]" />
              {muscle}
            </span>
          ))}
        </div>

        {showInstructions && (
          <div className="mt-4 border-t border-white/[0.08] pt-4">
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="flex w-full items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#A1A1AA] hover:text-white transition-colors"
            >
              <span>Form Instructions</span>
              {expanded ? (
                <ChevronUp className="h-4 w-4 text-[#A3E635]" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>
            {expanded && (
              <div className="mt-3 space-y-2.5">
                <ol className="space-y-1.5 text-xs leading-relaxed text-[#A1A1AA] list-decimal list-inside">
                  {exercise.instructions.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
                <p className="rounded-lg bg-[#A3E635]/10 border border-[#A3E635]/20 px-3 py-2 text-xs text-[#D9F99D]">
                  Camera tip: {exercise.cameraTip}
                </p>
              </div>
            )}
          </div>
        )}

        <div className="mt-auto pt-6">
          <Link to={`/workout/${exercise.id}`} className="btn-primary w-full">
            Start Workout
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </article>
  );
}
