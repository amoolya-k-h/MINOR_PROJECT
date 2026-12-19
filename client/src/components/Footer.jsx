import { Link } from 'react-router-dom';
import { Activity } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Footer() {
  const { isAuthenticated } = useAuth();
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-white/[0.08] bg-[#0B0F0D]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <Link
              to={isAuthenticated ? '/dashboard' : '/'}
              className="inline-flex items-center gap-2.5"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#A3E635]/15 border border-[#A3E635]/30 text-[#A3E635]">
                <Activity className="h-5 w-5" />
              </div>
              <span className="text-lg font-extrabold tracking-tight text-white">
                FITVISION <span className="text-[#A3E635]">AI</span>
              </span>
            </Link>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-[#A1A1AA]">
              Your Personal AI Gym Trainer. Real-time MediaPipe pose detection,
              intelligent repetition counting, posture feedback, and voice coaching
              directly in your browser.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              Navigation
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm text-[#A1A1AA]">
              <li>
                <Link to="/" className="hover:text-[#A3E635] transition-colors">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/exercises" className="hover:text-[#A3E635] transition-colors">
                  Exercises
                </Link>
              </li>
              {isAuthenticated ? (
                <>
                  <li>
                    <Link to="/dashboard" className="hover:text-[#A3E635] transition-colors">
                      Dashboard
                    </Link>
                  </li>
                  <li>
                    <Link to="/history" className="hover:text-[#A3E635] transition-colors">
                      Workout History
                    </Link>
                  </li>
                </>
              ) : (
                <>
                  <li>
                    <Link to="/login" className="hover:text-[#A3E635] transition-colors">
                      Login
                    </Link>
                  </li>
                  <li>
                    <Link to="/register" className="hover:text-[#A3E635] transition-colors">
                      Get Started
                    </Link>
                  </li>
                </>
              )}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              Supported Exercises
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm text-[#A1A1AA]">
              <li>
                <Link
                  to="/workout/squats"
                  className="hover:text-[#A3E635] transition-colors"
                >
                  Squats
                </Link>
              </li>
              <li>
                <Link
                  to="/workout/push-ups"
                  className="hover:text-[#A3E635] transition-colors"
                >
                  Push-ups
                </Link>
              </li>
              <li>
                <Link
                  to="/workout/bicep-curls"
                  className="hover:text-[#A3E635] transition-colors"
                >
                  Bicep Curls
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-white/[0.08] pt-6 text-xs text-[#71717A] sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} FitVision AI. Built for AI &amp; Computer Vision Training.</p>
          <p>
            Form cues are for general fitness guidance only and do not constitute
            medical advice.
          </p>
        </div>
      </div>
    </footer>
  );
}
