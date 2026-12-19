# FITVISION AI – Version 2.0 (AI-Powered Personal Gym Trainer)

FitVision AI is a full-stack MERN application combining real-time **MediaPipe Pose Landmarker** computer vision, biomechanics-based **Form Scoring & Mistake Detection**, an **Intelligent Web Speech API Voice Coach**, persistent MongoDB analytics, gamification, workout calendars, downloadable **PDF reports**, and an opt-in **Friends Leaderboard**.

---

## What's New in Version 2.0

- **Advanced AI Form Correction & Joint Highlighting**
  - Detects specific mistakes per exercise and highlights faulty joints/segments directly on the live skeleton (**green** = correct, **yellow** = adjust, **red** = mistake, **slate** = standby/unreliable).
  - **Squats:** Insufficient depth, knees collapsing inward (front view), excessive forward leaning, incomplete reps.
  - **Push-ups:** Sagging hips, raised hips (piking), incomplete depth, body alignment issues, incomplete reps.
  - **Bicep Curls:** Excessive elbow movement, body swinging, incomplete curl, incorrect arm positioning, rushed lowering.
- **Live Form Score System (0–100)**
  - Each completed repetition starts at **100 points** with weighted deductions per mistake:
    - Major safety/alignment fault (`knee_valgus`, `sagging_hips`, `body_swinging`): **−30**
    - Elbow stability (`excessive_elbow_movement`): **−28**
    - Depth/position faults (`insufficient_depth`, `pushup_depth`, `incomplete_curl`, `incorrect_arm_position`): **−26**
    - Moderate alignment faults (`excessive_forward_lean`, `raised_hips`, `body_alignment`): **−24**
    - Control fault (`fast_lowering`): **−15**
  - A repetition counts as **correct** when its score is **≥ 75** with no major error.
  - Session Form Score is the rounded mean of per-rep scores (safely `0` for zero reps) and is recomputed server-side.
- **Correct vs Incorrect Posture Comparison** – Toggleable side-by-side reference pose SVG vs live measured joint angles with delta callouts and camera-view guidance.
- **Smart Camera Readiness Check** – Validates webcam permission, person visibility, required target joints, bounding-box framing distance, and estimated brightness before allowing the workout to start. Handles webcam disconnection gracefully.
- **Intelligent AI Voice Coach** – Context-aware English SpeechSynthesis coaching with priority queues, anti-spam cooldowns, rep milestone announcements (every 5/10 reps), and workout completion announcement.
- **AI Progress Analysis & Adaptive Recommendations** – Real MongoDB-backed comparisons against previous sessions, weekly/monthly consistency trends, frequent posture mistakes, recovery-day checks, and gradual rep-target suggestions.
- **Goals, Streaks & Achievement Badges** – Configurable daily rep and weekly workout goals, server-verified streaks, personal best records, and 8 duplicate-free achievement badges (`First Workout`, `Getting Consistent`, `Dedicated Athlete`, `3-Day Streak`, `5-Day Streak`, `100 Correct Repetitions`, `Perfect Form Session`, `Consistency Champion`).
- **Workout Calendar** – Interactive monthly calendar highlighting active days, workout counts, exercise types, streaks, and per-day session drill-downs.
- **Downloadable PDF Workout Reports** – Branded client-side PDF generation via `jsPDF` including KPIs, previous-session comparison, detected mistakes, and AI summary.
- **Opt-In Friends Leaderboard** – Privacy-first rankings weighted fairly by **50% weekly consistency + 50% form accuracy** (never exposes emails or private data; opt-in & share-stats toggles controlled by the user).

---

## Tech Stack

- **Frontend:** React 18, Vite 6, JavaScript, Tailwind CSS 3, React Router DOM 6, Axios, Lucide React, Recharts, `@mediapipe/tasks-vision`, `jspdf`, Web Speech API.
- **Backend:** Node.js (CommonJS `require()`), Express.js, MongoDB Atlas / Mongoose, JWT (HTTP-only cookies), `bcryptjs`, `cookie-parser`, `cors`, `dotenv`.

---

## API Endpoints

| Method | Route | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Server & MongoDB status |
| `POST` | `/api/auth/register` | Public | Create account & issue cookie |
| `POST` | `/api/auth/login` | Public | Login (`rememberMe` supported) |
| `POST` | `/api/auth/logout` | Public | Clear session cookie |
| `GET` | `/api/auth/me` | Protected | Current user session |
| `GET` | `/api/users/profile` | Protected | Profile, lifetime stats & personal bests |
| `PUT` | `/api/users/profile` | Protected | Update name, goals, privacy prefs, password |
| `POST` | `/api/workouts` | Protected | Save workout (server recomputes score, streak & badges) |
| `GET` | `/api/workouts` | Protected | Filter/sort workouts (`exerciseType`, `sort`, `month`) |
| `GET` | `/api/workouts/:id` | Protected | Workout + previous session of same exercise |
| `DELETE` | `/api/workouts/:id` | Protected | Delete workout & re-sync streaks |
| `GET` | `/api/dashboard/stats` | Protected | KPIs, goals progress, streaks, badges, breakdown |
| `GET` | `/api/dashboard/analytics` | Protected | 7d/30d activity, reps, accuracy, frequent mistakes |
| `GET` | `/api/dashboard/insights` | Protected | Progress comparisons & adaptive recommendations |
| `GET` | `/api/dashboard/calendar` | Protected | Monthly calendar map (`?month=YYYY-MM`) |
| `GET` | `/api/dashboard/leaderboard` | Protected | Privacy-safe opt-in weekly rankings & challenge |

---

## Running Locally

```bash
# Backend
cd server
npm install
# Configure server/.env (see server/.env.example)
npm run dev

# Frontend (new terminal)
cd client
npm install
npm run dev
```

Open `http://localhost:5173`. Production build: `cd client && npm run build`.

---

## Notes & Limitations

- Real-time 2D pose accuracy depends on lighting, framing, and camera angle (side view is required for reliable push-up hip alignment; front view is needed for squat knee-cave detection).
- Reference poses, form scores, and recommendations are general fitness guidance only and do not constitute medical advice.
- Physical webcam tracking, audible SpeechSynthesis playback, and live MongoDB Atlas persistence must be verified on your own camera and configured `server/.env`.
