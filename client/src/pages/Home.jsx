import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Cpu,
  BarChart3,
  Volume2,
  ShieldCheck,
  Repeat,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import ExerciseCard, { EXERCISES } from '../components/ExerciseCard';
import heroImg from '../assets/hero-trainer.jpg';

const FEATURES = [
  {
    icon: Camera,
    title: 'Real-Time AI Pose Detection',
    description:
      'Browser-based MediaPipe Pose Landmarker tracks your key body joints live over your webcam feed with minimal latency.',
  },
  {
    icon: Repeat,
    title: 'Intelligent Repetition Counting',
    description:
      'Angle-smoothed state machines verify full movement cycles and reject partial or shaky motions so every counted rep is earned.',
  },
  {
    icon: CheckCircle2,
    title: 'Live Posture Correction',
    description:
      'Instant color-coded green, yellow, and red visual cues call out depth, knee alignment, hip sag, and elbow stability.',
  },
  {
    icon: Volume2,
    title: 'English Voice Assistance',
    description:
      'Smart SpeechSynthesis coaching delivers prioritized spoken corrections and rep feedback without spamming or overlapping.',
  },
  {
    icon: BarChart3,
    title: 'Workout Progress Analytics',
    description:
      'Every completed session is saved securely to MongoDB with weekly activity, volume trends, and form accuracy charts.',
  },
  {
    icon: ShieldCheck,
    title: 'Privacy-First Processing',
    description:
      'Video frames are processed locally inside your browser. Your webcam stream is never recorded or uploaded to any server.',
  },
];

const STEPS = [
  {
    number: '01',
    title: 'Select an exercise',
    description: 'Choose Squats, Push-ups, or Bicep Curls from your training library.',
  },
  {
    number: '02',
    title: 'Allow camera access',
    description: 'Grant webcam permission so the skeleton tracker can calibrate your frame.',
  },
  {
    number: '03',
    title: 'Let AI track your movements',
    description: 'Follow the live joint skeleton and phase indicators as you complete each rep.',
  },
  {
    number: '04',
    title: 'Receive real-time feedback',
    description: 'Get instant visual and voice corrections, then review your saved analytics.',
  },
];

export default function Home() {
  const { isAuthenticated } = useAuth();
  const location = useLocation();

  useEffect(() => {
    if (location.hash) {
      const targetId = location.hash.replace('#', '');
      const el = document.getElementById(targetId);
      if (el) {
        setTimeout(() => {
          el.scrollIntoView({ behavior: 'smooth' });
        }, 80);
      }
    }
  }, [location]);

  return (
    <div className="bg-[#0B0F0D] text-white">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-white/[0.06]">
        <div className="absolute inset-0">
          <img
            src={heroImg}
            alt="Athlete tracked with AI pose overlay"
            className="h-full w-full object-cover object-center opacity-35"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B0F0D] via-[#0B0F0D]/85 to-[#0B0F0D]/55" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B0F0D] via-transparent to-[#0B0F0D]/40" />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 py-24 sm:px-6 sm:py-32 lg:px-8">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#A3E635]/30 bg-[#A3E635]/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-[#A3E635]">
              <Sparkles className="h-3.5 w-3.5" />
              Powered by Computer Vision &amp; MediaPipe
            </span>

            <h1 className="mt-6 text-4xl font-black tracking-tight text-white sm:text-5xl lg:text-6xl leading-[1.08]">
              Train Smarter.{' '}
              <span className="text-[#A3E635]">Move Better.</span>{' '}
              Get Stronger.
            </h1>

            <p className="mt-5 text-base sm:text-lg leading-relaxed text-[#A1A1AA] max-w-xl">
              Your personal AI gym trainer that tracks every rep, analyzes your
              form, and guides you through every movement in real time.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                to={isAuthenticated ? '/dashboard' : '/login'}
                className="btn-primary !px-7 !py-3.5 text-base"
              >
                Start Training
                <ArrowRight className="h-5 w-5" />
              </Link>
              <Link
                to="/exercises"
                className="btn-secondary !px-7 !py-3.5 text-base"
              >
                Explore Exercises
              </Link>
            </div>

            <div className="mt-10 grid grid-cols-3 gap-4 border-t border-white/10 pt-6 max-w-lg">
              <div>
                <p className="text-xl font-extrabold text-[#A3E635]">3</p>
                <p className="text-xs text-[#A1A1AA]">Core AI Exercises</p>
              </div>
              <div>
                <p className="text-xl font-extrabold text-white">Real-Time</p>
                <p className="text-xs text-[#A1A1AA]">Browser Pose Tracking</p>
              </div>
              <div>
                <p className="text-xl font-extrabold text-white">Voice</p>
                <p className="text-xs text-[#A1A1AA]">Live English Coaching</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 sm:py-24 scroll-mt-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-widest text-[#A3E635]">
              Core Capabilities
            </p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Precision AI coaching built for everyday training
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#A1A1AA]">
              Combining live joint-angle geometry, biomechanical phase detection,
              and persistent performance analytics in one seamless web app.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <div
                  key={feature.title}
                  className="glass-card p-6 transition-all duration-200 hover:border-[#A3E635]/35"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#A3E635]/10 border border-[#A3E635]/20 text-[#A3E635]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-lg font-bold text-white">
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#A1A1AA]">
                    {feature.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works & About */}
      <section
        id="about"
        className="border-y border-white/[0.06] bg-[#141A17]/40 py-20 sm:py-24 scroll-mt-16"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-widest text-[#A3E635]">
                How It Works
              </p>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                From webcam frame to actionable form feedback
              </h2>
            </div>
            <div className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#0B0F0D] px-4 py-2.5 text-xs text-[#A1A1AA]">
              <Cpu className="h-4 w-4 text-[#A3E635]" />
              Zero video uploads — processed locally with MediaPipe
            </div>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step) => (
              <div key={step.number} className="glass-card p-6 relative">
                <span className="text-3xl font-black text-[#A3E635]/25">
                  {step.number}
                </span>
                <h3 className="mt-3 text-base font-bold text-white">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#A1A1AA]">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Exercise Preview */}
      <section id="exercises" className="py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#A3E635]">
                Exercise Library
              </p>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                Three foundational movements, mastered
              </h2>
            </div>
            <Link
              to="/exercises"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#A3E635] hover:text-[#b6f04d] transition-colors"
            >
              View detailed form guides
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {EXERCISES.map((exercise) => (
              <ExerciseCard
                key={exercise.id}
                exercise={exercise}
                showInstructions={false}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="pb-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="glass-card relative overflow-hidden p-8 sm:p-12 border-[#A3E635]/25">
            <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-[#A3E635]/10 blur-3xl" />
            <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-xl">
                <h2 className="text-2xl font-extrabold text-white sm:text-3xl">
                  Ready to turn your webcam into an AI personal trainer?
                </h2>
                <p className="mt-2 text-sm text-[#A1A1AA] sm:text-base">
                  Create your free FitVision AI account to save sessions, monitor
                  form accuracy trends, and track every repetition over time.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  to={isAuthenticated ? '/exercises' : '/register'}
                  className="btn-primary !px-6 !py-3.5"
                >
                  {isAuthenticated ? 'Choose Exercise' : 'Create Free Account'}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
