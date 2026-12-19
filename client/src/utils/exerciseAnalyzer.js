import {
  LANDMARKS,
  calculateAngle,
  smoothValue,
  isLandmarkVisible,
  checkBodyVisibility,
} from './poseDetection';

/**
 * Form Score Rubric (0–100):
 * Each completed repetition begins at 100 points.
 * Weighted penalties are deducted per reliable mistake observed during that rep:
 *   - Major alignment / safety fault (e.g., knee valgus, sagging hips, body swinging): -30
 *   - Moderate form / control fault (e.g., raised hips, excessive forward lean, elbow drift): -22
 *   - Depth / range-of-motion fault (e.g., insufficient depth, incomplete curl): -18
 *   - Incomplete repetition (aborted movement returning early): -35 (logged as incorrect rep attempt)
 *
 * A rep is classified as "correct" when its quality score >= 75 and no major fault occurred.
 * Session Form Score = rounded mean of completed rep scores (0 when no reps recorded).
 */
const MISTAKE_META = {
  // Squats
  insufficient_depth: { label: 'Insufficient squat depth', penalty: 26, severity: 'warning', cue: 'Try to go a little deeper.' },
  knee_valgus: { label: 'Knees collapsing inward', penalty: 30, severity: 'error', cue: 'Keep your knees aligned with your toes.' },
  excessive_forward_lean: { label: 'Excessive forward leaning', penalty: 24, severity: 'warning', cue: 'Keep your back straight and chest up.' },
  incomplete_rep: { label: 'Incomplete repetition', penalty: 35, severity: 'warning', cue: 'Complete the full range of motion.' },
  // Push-ups
  sagging_hips: { label: 'Sagging hips', penalty: 30, severity: 'error', cue: 'Avoid dropping your hips. Keep your core tight.' },
  raised_hips: { label: 'Raised hips (piking)', penalty: 24, severity: 'warning', cue: 'Keep your hips aligned with your body.' },
  pushup_depth: { label: 'Incomplete push-up depth', penalty: 26, severity: 'warning', cue: 'Lower your chest a little further.' },
  body_alignment: { label: 'Incorrect body alignment', penalty: 24, severity: 'warning', cue: 'Keep your body straight from head to heels.' },
  // Bicep curls
  excessive_elbow_movement: { label: 'Excessive elbow movement', penalty: 28, severity: 'error', cue: 'Keep your elbows pinned to your sides.' },
  body_swinging: { label: 'Body swinging', penalty: 30, severity: 'error', cue: 'Avoid swinging your body.' },
  incomplete_curl: { label: 'Incomplete curl movement', penalty: 26, severity: 'warning', cue: 'Curl all the way up for full contraction.' },
  incorrect_arm_position: { label: 'Incorrect arm positioning', penalty: 26, severity: 'warning', cue: 'Extend your arm fully on the way down.' },
  fast_lowering: { label: 'Rushed lowering phase', penalty: 15, severity: 'warning', cue: 'Control the weight on the way down.' },
};

export const EXERCISE_CONFIG = {
  squats: {
    id: 'squats',
    name: 'Squats',
    startCue: 'Start your squat.',
    goodRepCue: 'Excellent! That is a correct repetition.',
    cameraRequirement: 'Front view detects knee alignment; 45°/side view best detects depth and forward lean.',
    idealAngles: {
      kneeBottom: 90,
      kneeTop: 170,
      backAngle: 80,
    },
    referenceTip: 'Aim for thighs near parallel (~90° knee bend) with a neutral spine and knees tracking over toes.',
  },
  'push-ups': {
    id: 'push-ups',
    name: 'Push-ups',
    startCue: 'Lower yourself slowly.',
    goodRepCue: 'Excellent! That is a correct repetition.',
    cameraRequirement: 'Side profile view is required to reliably measure hip alignment and elbow depth.',
    idealAngles: {
      elbowBottom: 90,
      elbowTop: 170,
      bodyAlignment: 172,
    },
    referenceTip: 'Maintain a straight shoulder–hip–ankle line (~170°+) and bend elbows to ~90° at the bottom.',
  },
  'bicep-curls': {
    id: 'bicep-curls',
    name: 'Bicep Curls',
    startCue: 'Keep your elbows stable and curl upward.',
    goodRepCue: 'Excellent! That is a correct repetition.',
    cameraRequirement: 'Front or slightly angled view keeps both shoulders, elbows, and wrists visible.',
    idealAngles: {
      elbowContracted: 45,
      elbowExtended: 168,
      torsoStable: 175,
    },
    referenceTip: 'Fully extend arms (~165°+), curl smoothly to ~45°–55°, and keep elbows close to your ribs.',
  },
};

const averageAngles = (values) => {
  const valid = values.filter((v) => v !== null && !Number.isNaN(v));
  if (valid.length === 0) return null;
  return valid.reduce((a, b) => a + b, 0) / valid.length;
};

const scoreFromIssues = (issueSet) => {
  let score = 100;
  issueSet.forEach((code) => {
    const meta = MISTAKE_META[code];
    if (meta) score -= meta.penalty;
  });
  return Math.max(0, Math.min(100, Math.round(score)));
};

export class ExerciseAnalyzer {
  constructor(exerciseType) {
    this.exerciseType = exerciseType;
    this.reset();
  }

  reset() {
    this.totalReps = 0;
    this.correctReps = 0;
    this.incorrectReps = 0;
    this.repScores = [];
    this.mistakeCounts = new Map();
    this.feedbackCounts = new Map();
    this.activeMistakes = [];
    this.errorJoints = [];
    this.warningJoints = [];
    this.actualAngles = {};
    this.cameraView = null;

    this.phase = 'Waiting';
    this.feedback = 'Position yourself in front of the camera to begin.';
    this.feedbackStatus = 'idle'; // 'good' | 'warning' | 'error' | 'idle'
    this.bodyDetected = false;
    this.currentAngle = null;
    this.angleLandmark = null;

    this.angleBuffer = [];
    this.leftAngleBuffer = [];
    this.rightAngleBuffer = [];
    this.alignmentBuffer = [];
    this.torsoBuffer = [];

    this.squatState = {
      stage: 'standing',
      repStartTime: 0,
      minKneeAngle: 180,
      issues: new Set(),
      lastRepTime: 0,
      lastStandingCueTime: 0,
    };

    this.pushupState = {
      stage: 'plank',
      repStartTime: 0,
      minElbowAngle: 180,
      issues: new Set(),
      lastRepTime: 0,
      topHoldStart: 0,
    };

    this.curlState = {
      left: {
        stage: 'extended',
        repStartTime: 0,
        bottomStartTime: 0,
        minAngle: 180,
        baselineElbowOffset: null,
        baselineShoulderX: null,
        issues: new Set(),
      },
      right: {
        stage: 'extended',
        repStartTime: 0,
        bottomStartTime: 0,
        minAngle: 180,
        baselineElbowOffset: null,
        baselineShoulderX: null,
        issues: new Set(),
      },
      lastRepTime: 0,
      lastCountedArm: null,
      lastArmCountTime: 0,
    };
  }

  recordMistake(code) {
    const meta = MISTAKE_META[code];
    if (!meta) return;
    const existing = this.mistakeCounts.get(code);
    if (existing) {
      existing.count += 1;
    } else {
      this.mistakeCounts.set(code, { code, label: meta.label, count: 1 });
    }
    this.recordFeedback(meta.cue, meta.severity);
  }

  recordFeedback(message, status = 'good') {
    if (!message) return;
    const key = `${status}:${message}`;
    const current = this.feedbackCounts.get(key);
    if (current) {
      current.count += 1;
    } else {
      this.feedbackCounts.set(key, { message, status, count: 1 });
    }
  }

  getFormScore() {
    if (this.repScores.length === 0) return 0;
    const sum = this.repScores.reduce((acc, r) => acc + r.score, 0);
    return Math.round(sum / this.repScores.length);
  }

  getMistakes() {
    return Array.from(this.mistakeCounts.values()).sort((a, b) => b.count - a.count);
  }

  getFeedbackSummary() {
    return Array.from(this.feedbackCounts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
  }

  getSnapshot() {
    const accuracy =
      this.totalReps > 0
        ? Math.round((this.correctReps / this.totalReps) * 100)
        : 0;
    return {
      totalReps: this.totalReps,
      correctReps: this.correctReps,
      incorrectReps: this.incorrectReps,
      accuracy,
      formScore: this.getFormScore(),
      phase: this.phase,
      feedback: this.feedback,
      feedbackStatus: this.feedbackStatus,
      bodyDetected: this.bodyDetected,
      cameraView: this.cameraView,
      currentAngle: this.currentAngle,
      actualAngles: { ...this.actualAngles },
      activeMistakes: [...this.activeMistakes],
      errorJoints: [...this.errorJoints],
      warningJoints: [...this.warningJoints],
      repScores: this.repScores.slice(-60),
      mistakes: this.getMistakes(),
      feedbackSummary: this.getFeedbackSummary(),
    };
  }

  analyze(landmarks, timestamp = performance.now()) {
    const visibility = checkBodyVisibility(landmarks, this.exerciseType);
    this.cameraView = visibility.cameraView || null;

    if (!visibility.visible) {
      this.bodyDetected = false;
      this.phase = 'No Body';
      this.feedback = visibility.message;
      this.feedbackStatus = 'idle';
      this.currentAngle = null;
      this.angleLandmark = null;
      this.activeMistakes = [];
      this.errorJoints = [];
      this.warningJoints = [];
      return {
        ...this.getSnapshot(),
        voiceEvent: null,
        repCompleted: false,
      };
    }

    this.bodyDetected = true;
    this.errorJoints = [];
    this.warningJoints = [];
    this.activeMistakes = [];

    if (this.exerciseType === 'squats') {
      return this.analyzeSquat(landmarks, visibility.side, timestamp);
    }
    if (this.exerciseType === 'push-ups') {
      return this.analyzePushup(landmarks, visibility.side, timestamp);
    }
    if (this.exerciseType === 'bicep-curls') {
      return this.analyzeBicepCurl(landmarks, visibility.side, timestamp);
    }

    return { ...this.getSnapshot(), voiceEvent: null, repCompleted: false };
  }

  finalizeRep(issueSet, extra = {}) {
    this.totalReps += 1;
    const score = scoreFromIssues(issueSet);
    const hasMajorError = Array.from(issueSet).some(
      (code) => MISTAKE_META[code]?.severity === 'error'
    );
    const isCorrect = score >= 75 && !hasMajorError;

    if (isCorrect) {
      this.correctReps += 1;
    } else {
      this.incorrectReps += 1;
    }

    issueSet.forEach((code) => this.recordMistake(code));

    this.repScores.push({
      repNumber: this.totalReps,
      score,
      isCorrect,
      mistakes: Array.from(issueSet),
      ...extra,
    });

    return { score, isCorrect };
  }

  analyzeSquat(landmarks, side, now) {
    const L = LANDMARKS;
    const state = this.squatState;
    const MIN_REP_MS = 700;
    const COOLDOWN_MS = 280;

    const leftKneeAngle =
      side === 'left' || side === 'both'
        ? calculateAngle(landmarks[L.LEFT_HIP], landmarks[L.LEFT_KNEE], landmarks[L.LEFT_ANKLE])
        : null;
    const rightKneeAngle =
      side === 'right' || side === 'both'
        ? calculateAngle(landmarks[L.RIGHT_HIP], landmarks[L.RIGHT_KNEE], landmarks[L.RIGHT_ANKLE])
        : null;
    const kneeAngle = smoothValue(
      this.angleBuffer,
      averageAngles([leftKneeAngle, rightKneeAngle]),
      5
    );

    this.currentAngle = kneeAngle;
    this.angleLandmark = side === 'right' ? landmarks[L.RIGHT_KNEE] : landmarks[L.LEFT_KNEE];

    if (kneeAngle === null) {
      return { ...this.getSnapshot(), voiceEvent: null, repCompleted: false };
    }

    const leftBack =
      isLandmarkVisible(landmarks[L.LEFT_SHOULDER], 0.45) &&
      isLandmarkVisible(landmarks[L.LEFT_HIP], 0.5) &&
      isLandmarkVisible(landmarks[L.LEFT_KNEE], 0.5)
        ? calculateAngle(landmarks[L.LEFT_SHOULDER], landmarks[L.LEFT_HIP], landmarks[L.LEFT_KNEE])
        : null;
    const rightBack =
      isLandmarkVisible(landmarks[L.RIGHT_SHOULDER], 0.45) &&
      isLandmarkVisible(landmarks[L.RIGHT_HIP], 0.5) &&
      isLandmarkVisible(landmarks[L.RIGHT_KNEE], 0.5)
        ? calculateAngle(landmarks[L.RIGHT_SHOULDER], landmarks[L.RIGHT_HIP], landmarks[L.RIGHT_KNEE])
        : null;
    const backAngle = smoothValue(
      this.alignmentBuffer,
      averageAngles([leftBack, rightBack]),
      6
    );

    this.actualAngles = {
      knee: Math.round(kneeAngle),
      back: backAngle !== null ? Math.round(backAngle) : null,
    };

    let kneeValgus = false;
    if (side === 'both') {
      const ankleDist = Math.abs(landmarks[L.LEFT_ANKLE].x - landmarks[L.RIGHT_ANKLE].x);
      const kneeDist = Math.abs(landmarks[L.LEFT_KNEE].x - landmarks[L.RIGHT_KNEE].x);
      if (ankleDist > 0.11 && kneeDist < ankleDist * 0.72 && kneeAngle < 140) {
        kneeValgus = true;
      }
    }

    const forwardLean = backAngle !== null && backAngle < 55 && kneeAngle < 135;

    if (kneeValgus) {
      this.errorJoints.push(L.LEFT_KNEE, L.RIGHT_KNEE);
      this.activeMistakes.push(MISTAKE_META.knee_valgus.label);
    }
    if (forwardLean) {
      this.warningJoints.push(L.LEFT_SHOULDER, L.RIGHT_SHOULDER, L.LEFT_HIP, L.RIGHT_HIP);
      this.activeMistakes.push(MISTAKE_META.excessive_forward_lean.label);
    }

    let voiceEvent = null;
    let repCompleted = false;

    if (state.stage === 'standing') {
      this.phase = 'Standing';
      if (kneeAngle < 150 && now - state.lastRepTime > COOLDOWN_MS) {
        state.stage = 'descending';
        state.repStartTime = now;
        state.minKneeAngle = kneeAngle;
        state.issues = new Set();
        this.phase = 'Descending';
        this.feedback = 'Lower your hips with control.';
        this.feedbackStatus = 'good';
      } else if (now - state.lastStandingCueTime > 9500) {
        state.lastStandingCueTime = now;
        this.feedback = 'Ready. Start your squat.';
        this.feedbackStatus = 'good';
        voiceEvent = { text: 'Start your squat.', priority: 1, key: 'squat-start' };
      }
    } else if (state.stage === 'descending') {
      this.phase = 'Descending';
      state.minKneeAngle = Math.min(state.minKneeAngle, kneeAngle);

      if (kneeValgus) {
        state.issues.add('knee_valgus');
        this.feedback = MISTAKE_META.knee_valgus.cue;
        this.feedbackStatus = 'error';
        voiceEvent = { text: MISTAKE_META.knee_valgus.cue, priority: 3, key: 'squat-valgus' };
      } else if (forwardLean) {
        state.issues.add('excessive_forward_lean');
        this.feedback = MISTAKE_META.excessive_forward_lean.cue;
        this.feedbackStatus = 'warning';
        voiceEvent = { text: 'Keep your back straight.', priority: 3, key: 'squat-back' };
      }

      if (kneeAngle <= 105) {
        state.stage = 'bottom';
        this.phase = 'Bottom';
        if (!kneeValgus && !forwardLean) {
          this.feedback = 'Good depth! Drive back up.';
          this.feedbackStatus = 'good';
        }
      } else if (kneeAngle > state.minKneeAngle + 15) {
        state.stage = 'ascending';
        this.phase = 'Ascending';
        if (state.minKneeAngle > 105 && state.minKneeAngle <= 138) {
          state.issues.add('insufficient_depth');
          this.warningJoints.push(L.LEFT_KNEE, L.RIGHT_KNEE);
          this.activeMistakes.push(MISTAKE_META.insufficient_depth.label);
          this.feedback = MISTAKE_META.insufficient_depth.cue;
          this.feedbackStatus = 'warning';
          voiceEvent = { text: 'Try to go a little deeper.', priority: 3, key: 'squat-depth' };
        }
      }
    } else if (state.stage === 'bottom') {
      this.phase = 'Bottom';
      state.minKneeAngle = Math.min(state.minKneeAngle, kneeAngle);
      if (kneeValgus) {
        state.issues.add('knee_valgus');
        this.feedback = MISTAKE_META.knee_valgus.cue;
        this.feedbackStatus = 'error';
        voiceEvent = { text: MISTAKE_META.knee_valgus.cue, priority: 3, key: 'squat-valgus' };
      } else if (forwardLean) {
        state.issues.add('excessive_forward_lean');
        this.feedback = MISTAKE_META.excessive_forward_lean.cue;
        this.feedbackStatus = 'warning';
        voiceEvent = { text: 'Keep your back straight.', priority: 3, key: 'squat-back' };
      } else {
        this.feedback = 'Good depth!';
        this.feedbackStatus = 'good';
      }

      if (kneeAngle > state.minKneeAngle + 16) {
        state.stage = 'ascending';
        this.phase = 'Ascending';
      }
    } else if (state.stage === 'ascending') {
      this.phase = 'Ascending';
      if (kneeValgus) {
        state.issues.add('knee_valgus');
        this.feedback = MISTAKE_META.knee_valgus.cue;
        this.feedbackStatus = 'error';
      } else if (forwardLean) {
        state.issues.add('excessive_forward_lean');
        this.feedback = MISTAKE_META.excessive_forward_lean.cue;
        this.feedbackStatus = 'warning';
      }

      if (kneeAngle <= 105) {
        state.stage = 'bottom';
        state.minKneeAngle = Math.min(state.minKneeAngle, kneeAngle);
      } else if (kneeAngle >= 158) {
        const repDuration = now - state.repStartTime;
        const validCycle = repDuration >= MIN_REP_MS && state.minKneeAngle <= 135;

        if (validCycle) {
          if (state.minKneeAngle > 105) {
            state.issues.add('insufficient_depth');
          }
          const { isCorrect } = this.finalizeRep(state.issues, {
            minAngle: Math.round(state.minKneeAngle),
          });
          repCompleted = true;
          state.lastRepTime = now;

          if (isCorrect) {
            this.feedback = 'Great squat!';
            this.feedbackStatus = 'good';
            this.recordFeedback('Great squat!', 'good');
            voiceEvent = {
              text: "Excellent! That's a correct repetition.",
              priority: 2,
              key: 'squat-good',
            };
          } else {
            const firstIssue = Array.from(state.issues)[0];
            const meta = MISTAKE_META[firstIssue];
            this.feedback = meta?.cue || 'Adjust your squat form.';
            this.feedbackStatus = meta?.severity || 'warning';
            voiceEvent = { text: this.feedback, priority: 3, key: `squat-${firstIssue}` };
          }
        } else if (repDuration >= 450 && state.minKneeAngle > 135 && state.minKneeAngle <= 146) {
          // Clearly dipped slightly and returned without completing a squat
          this.recordFeedback(MISTAKE_META.incomplete_rep.cue, 'warning');
          this.feedback = 'Incomplete repetition — squat deeper next rep.';
          this.feedbackStatus = 'warning';
        }

        state.stage = 'standing';
        state.minKneeAngle = 180;
        state.issues = new Set();
        this.phase = 'Standing';
      }
    }

    return { ...this.getSnapshot(), voiceEvent, repCompleted };
  }

  analyzePushup(landmarks, side, now) {
    const L = LANDMARKS;
    const state = this.pushupState;
    const MIN_REP_MS = 650;
    const COOLDOWN_MS = 260;

    const leftElbow =
      side === 'left' || side === 'both'
        ? calculateAngle(landmarks[L.LEFT_SHOULDER], landmarks[L.LEFT_ELBOW], landmarks[L.LEFT_WRIST])
        : null;
    const rightElbow =
      side === 'right' || side === 'both'
        ? calculateAngle(landmarks[L.RIGHT_SHOULDER], landmarks[L.RIGHT_ELBOW], landmarks[L.RIGHT_WRIST])
        : null;

    const elbowAngle = smoothValue(
      this.angleBuffer,
      averageAngles([leftElbow, rightElbow]),
      5
    );

    this.currentAngle = elbowAngle;
    this.angleLandmark = side === 'right' ? landmarks[L.RIGHT_ELBOW] : landmarks[L.LEFT_ELBOW];

    if (elbowAngle === null) {
      return { ...this.getSnapshot(), voiceEvent: null, repCompleted: false };
    }

    const getBodyAlignment = (sIdx, hIdx, kIdx, aIdx) => {
      const s = landmarks[sIdx];
      const h = landmarks[hIdx];
      const a = landmarks[aIdx];
      const k = landmarks[kIdx];
      if (!isLandmarkVisible(s, 0.45) || !isLandmarkVisible(h, 0.45)) return null;
      const lower = isLandmarkVisible(a, 0.4) ? a : isLandmarkVisible(k, 0.4) ? k : null;
      if (!lower) return null;
      const angle = calculateAngle(s, h, lower);
      const lineYAtHip = s.y + ((h.x - s.x) / (lower.x - s.x || 0.0001)) * (lower.y - s.y);
      const hipSagging = h.y > lineYAtHip + 0.045;
      const hipRaised = h.y < lineYAtHip - 0.06;
      return { angle, hipSagging, hipRaised };
    };

    const leftAlign = getBodyAlignment(L.LEFT_SHOULDER, L.LEFT_HIP, L.LEFT_KNEE, L.LEFT_ANKLE);
    const rightAlign = getBodyAlignment(L.RIGHT_SHOULDER, L.RIGHT_HIP, L.RIGHT_KNEE, L.RIGHT_ANKLE);
    const chosenAlign =
      leftAlign && rightAlign
        ? {
            angle: (leftAlign.angle + rightAlign.angle) / 2,
            hipSagging: leftAlign.hipSagging || rightAlign.hipSagging,
            hipRaised: leftAlign.hipRaised || rightAlign.hipRaised,
          }
        : leftAlign || rightAlign;

    const alignmentAngle = chosenAlign
      ? smoothValue(this.alignmentBuffer, chosenAlign.angle, 6)
      : null;

    this.actualAngles = {
      elbow: Math.round(elbowAngle),
      alignment: alignmentAngle !== null ? Math.round(alignmentAngle) : null,
    };

    const hipsDropping = Boolean(chosenAlign?.hipSagging) && alignmentAngle !== null && alignmentAngle < 158;
    const hipsRaised = !hipsDropping && Boolean(chosenAlign?.hipRaised) && alignmentAngle !== null && alignmentAngle < 158;
    const bodyNotStraight = !hipsDropping && !hipsRaised && alignmentAngle !== null && alignmentAngle < 152;

    if (hipsDropping) {
      this.errorJoints.push(L.LEFT_HIP, L.RIGHT_HIP);
      this.activeMistakes.push(MISTAKE_META.sagging_hips.label);
    } else if (hipsRaised) {
      this.warningJoints.push(L.LEFT_HIP, L.RIGHT_HIP);
      this.activeMistakes.push(MISTAKE_META.raised_hips.label);
    } else if (bodyNotStraight) {
      this.warningJoints.push(L.LEFT_HIP, L.RIGHT_HIP, L.LEFT_SHOULDER, L.RIGHT_SHOULDER);
      this.activeMistakes.push(MISTAKE_META.body_alignment.label);
    }

    let voiceEvent = null;
    let repCompleted = false;

    if (state.stage === 'plank') {
      this.phase = 'Starting Plank';
      if (hipsDropping) {
        this.feedback = MISTAKE_META.sagging_hips.cue;
        this.feedbackStatus = 'error';
        voiceEvent = { text: 'Keep your hips aligned.', priority: 3, key: 'pushup-sag' };
      } else if (hipsRaised) {
        this.feedback = MISTAKE_META.raised_hips.cue;
        this.feedbackStatus = 'warning';
        voiceEvent = { text: 'Lower your hips into a straight line.', priority: 3, key: 'pushup-pike' };
      } else if (bodyNotStraight) {
        this.feedback = MISTAKE_META.body_alignment.cue;
        this.feedbackStatus = 'warning';
        voiceEvent = { text: 'Keep your body straight.', priority: 3, key: 'pushup-align' };
      } else if (elbowAngle >= 158) {
        this.feedback = 'Plank looks solid. Lower slowly.';
        this.feedbackStatus = 'good';
      }

      if (elbowAngle < 145 && now - state.lastRepTime > COOLDOWN_MS) {
        state.stage = 'lowering';
        state.repStartTime = now;
        state.minElbowAngle = elbowAngle;
        state.issues = new Set();
        if (hipsDropping) state.issues.add('sagging_hips');
        else if (hipsRaised) state.issues.add('raised_hips');
        else if (bodyNotStraight) state.issues.add('body_alignment');
        state.topHoldStart = 0;
        this.phase = 'Lowering';
        if (!hipsDropping && !hipsRaised && !bodyNotStraight) {
          this.feedback = 'Lower your chest with control.';
          this.feedbackStatus = 'good';
          voiceEvent = { text: 'Lower yourself slowly.', priority: 1, key: 'pushup-lower' };
        }
      }
    } else if (state.stage === 'lowering') {
      this.phase = 'Lowering';
      state.minElbowAngle = Math.min(state.minElbowAngle, elbowAngle);

      if (hipsDropping) {
        state.issues.add('sagging_hips');
        this.feedback = MISTAKE_META.sagging_hips.cue;
        this.feedbackStatus = 'error';
        voiceEvent = { text: 'Keep your hips aligned.', priority: 3, key: 'pushup-sag' };
      } else if (hipsRaised) {
        state.issues.add('raised_hips');
        this.feedback = MISTAKE_META.raised_hips.cue;
        this.feedbackStatus = 'warning';
        voiceEvent = { text: 'Keep your hips aligned.', priority: 3, key: 'pushup-pike' };
      } else if (bodyNotStraight) {
        state.issues.add('body_alignment');
        this.feedback = MISTAKE_META.body_alignment.cue;
        this.feedbackStatus = 'warning';
        voiceEvent = { text: 'Keep your body straight.', priority: 3, key: 'pushup-align' };
      }

      if (elbowAngle <= 98) {
        state.stage = 'bottom';
        this.phase = 'Bottom';
        if (!hipsDropping && !hipsRaised && !bodyNotStraight) {
          this.feedback = 'Great depth! Push back up.';
          this.feedbackStatus = 'good';
          voiceEvent = { text: 'Push back up.', priority: 1, key: 'pushup-push' };
        }
      } else if (elbowAngle > state.minElbowAngle + 15) {
        state.stage = 'pushing';
        this.phase = 'Pushing Up';
        if (state.minElbowAngle > 98 && state.minElbowAngle <= 128) {
          state.issues.add('pushup_depth');
          this.warningJoints.push(L.LEFT_ELBOW, L.RIGHT_ELBOW);
          this.activeMistakes.push(MISTAKE_META.pushup_depth.label);
          this.feedback = MISTAKE_META.pushup_depth.cue;
          this.feedbackStatus = 'warning';
        }
      }
    } else if (state.stage === 'bottom') {
      this.phase = 'Bottom';
      state.minElbowAngle = Math.min(state.minElbowAngle, elbowAngle);

      if (hipsDropping) {
        state.issues.add('sagging_hips');
        this.feedback = MISTAKE_META.sagging_hips.cue;
        this.feedbackStatus = 'error';
      } else if (hipsRaised) {
        state.issues.add('raised_hips');
        this.feedback = MISTAKE_META.raised_hips.cue;
        this.feedbackStatus = 'warning';
      } else if (bodyNotStraight) {
        state.issues.add('body_alignment');
        this.feedback = MISTAKE_META.body_alignment.cue;
        this.feedbackStatus = 'warning';
      }

      if (elbowAngle > state.minElbowAngle + 15) {
        state.stage = 'pushing';
        this.phase = 'Pushing Up';
        voiceEvent = { text: 'Push back up.', priority: 1, key: 'pushup-push' };
      }
    } else if (state.stage === 'pushing') {
      this.phase = 'Pushing Up';
      if (hipsDropping) {
        state.issues.add('sagging_hips');
        this.feedback = MISTAKE_META.sagging_hips.cue;
        this.feedbackStatus = 'error';
      } else if (hipsRaised) {
        state.issues.add('raised_hips');
        this.feedback = MISTAKE_META.raised_hips.cue;
        this.feedbackStatus = 'warning';
      } else if (bodyNotStraight) {
        state.issues.add('body_alignment');
        this.feedback = MISTAKE_META.body_alignment.cue;
        this.feedbackStatus = 'warning';
      }

      if (elbowAngle <= 98) {
        state.stage = 'bottom';
        state.minElbowAngle = Math.min(state.minElbowAngle, elbowAngle);
      } else if (elbowAngle >= 138 && elbowAngle < 155) {
        if (!state.topHoldStart) state.topHoldStart = now;
        if (now - state.topHoldStart > 900) {
          this.feedback = 'Extend your arms fully.';
          this.feedbackStatus = 'warning';
        }
      } else if (elbowAngle >= 155) {
        const repDuration = now - state.repStartTime;
        const validCycle = repDuration >= MIN_REP_MS && state.minElbowAngle <= 125;

        if (validCycle) {
          if (state.minElbowAngle > 98) {
            state.issues.add('pushup_depth');
          }
          const { isCorrect } = this.finalizeRep(state.issues, {
            minAngle: Math.round(state.minElbowAngle),
          });
          repCompleted = true;
          state.lastRepTime = now;

          if (isCorrect) {
            this.feedback = 'Excellent push-up!';
            this.feedbackStatus = 'good';
            this.recordFeedback('Excellent push-up!', 'good');
            voiceEvent = {
              text: "Excellent! That's a correct repetition.",
              priority: 2,
              key: 'pushup-good',
            };
          } else {
            const firstIssue = Array.from(state.issues)[0];
            const meta = MISTAKE_META[firstIssue];
            this.feedback = meta?.cue || 'Adjust your push-up alignment.';
            this.feedbackStatus = meta?.severity || 'warning';
            voiceEvent = { text: this.feedback, priority: 3, key: `pushup-${firstIssue}` };
          }
        } else if (repDuration >= 400 && state.minElbowAngle > 125 && state.minElbowAngle <= 142) {
          this.recordFeedback(MISTAKE_META.incomplete_rep.cue, 'warning');
          this.feedback = 'Incomplete repetition — lower your chest further.';
          this.feedbackStatus = 'warning';
        }

        state.stage = 'plank';
        state.minElbowAngle = 180;
        state.issues = new Set();
        state.topHoldStart = 0;
        this.phase = 'Starting Plank';
      }
    }

    return { ...this.getSnapshot(), voiceEvent, repCompleted };
  }

  analyzeBicepCurl(landmarks, side, now) {
    const L = LANDMARKS;
    const state = this.curlState;
    const MIN_REP_MS = 600;
    const COOLDOWN_MS = 250;

    const processArm = (armName, sIdx, eIdx, wIdx, hIdx, buffer) => {
      const s = landmarks[sIdx];
      const e = landmarks[eIdx];
      const w = landmarks[wIdx];
      const h = landmarks[hIdx];

      if (!isLandmarkVisible(s, 0.5) || !isLandmarkVisible(e, 0.5) || !isLandmarkVisible(w, 0.45)) {
        return { active: false, angle: null, landmark: null, voiceEvent: null, completed: null };
      }

      const rawAngle = calculateAngle(s, e, w);
      const angle = smoothValue(buffer, rawAngle, 4);
      const armState = state[armName];

      const torsoLen = isLandmarkVisible(h, 0.4)
        ? Math.max(Math.hypot(h.x - s.x, h.y - s.y), 0.12)
        : 0.25;
      const elbowOffset = Math.abs(e.x - s.x) / torsoLen;

      if (armState.baselineElbowOffset === null && angle > 145) {
        armState.baselineElbowOffset = elbowOffset;
      }
      if (armState.baselineShoulderX === null && angle > 145) {
        armState.baselineShoulderX = s.x;
      }

      const elbowDrift =
        armState.baselineElbowOffset !== null
          ? elbowOffset - armState.baselineElbowOffset
          : elbowOffset;
      const shoulderSwing =
        armState.baselineShoulderX !== null
          ? Math.abs(s.x - armState.baselineShoulderX) / torsoLen
          : 0;

      const bodySwinging = shoulderSwing > 0.24;
      const excessiveElbow = !bodySwinging && elbowDrift > 0.36;
      const minorElbow = !bodySwinging && elbowDrift > 0.24 && elbowDrift <= 0.36;

      let voiceEvent = null;
      let completed = null;

      if (armState.stage === 'extended') {
        if (angle < 138) {
          armState.stage = 'curling';
          armState.repStartTime = now;
          armState.minAngle = angle;
          armState.issues = new Set();
        }
      } else if (armState.stage === 'curling') {
        armState.minAngle = Math.min(armState.minAngle, angle);
        if (bodySwinging) {
          armState.issues.add('body_swinging');
          voiceEvent = { text: 'Avoid swinging your body.', priority: 3, key: 'curl-body' };
        } else if (excessiveElbow) {
          armState.issues.add('excessive_elbow_movement');
          voiceEvent = { text: 'Keep your elbows pinned to your sides.', priority: 3, key: 'curl-elbow' };
        } else if (minorElbow) {
          armState.issues.add('incorrect_arm_position');
        }

        if (angle <= 58) {
          armState.stage = 'contracted';
          armState.bottomStartTime = now;
        } else if (angle > armState.minAngle + 15) {
          armState.stage = 'lowering';
          if (armState.minAngle > 58 && armState.minAngle <= 95) {
            armState.issues.add('incomplete_curl');
          }
        }
      } else if (armState.stage === 'contracted') {
        armState.minAngle = Math.min(armState.minAngle, angle);
        if (bodySwinging) armState.issues.add('body_swinging');
        else if (excessiveElbow) armState.issues.add('excessive_elbow_movement');

        if (angle > armState.minAngle + 15) {
          armState.stage = 'lowering';
          armState.bottomStartTime = now;
        }
      } else if (armState.stage === 'lowering') {
        if (bodySwinging) armState.issues.add('body_swinging');
        else if (excessiveElbow) armState.issues.add('excessive_elbow_movement');

        if (angle <= 58) {
          armState.stage = 'contracted';
          armState.minAngle = Math.min(armState.minAngle, angle);
        } else if (angle >= 148) {
          const repDuration = now - armState.repStartTime;
          const lowerDuration = armState.bottomStartTime
            ? now - armState.bottomStartTime
            : repDuration / 2;

          if (repDuration >= MIN_REP_MS && armState.minAngle <= 88) {
            if (lowerDuration < 220) {
              armState.issues.add('fast_lowering');
            }
            if (armState.minAngle > 58) {
              armState.issues.add('incomplete_curl');
            }
            completed = {
              arm: armName,
              issues: new Set(armState.issues),
              minAngle: armState.minAngle,
            };
          }

          armState.stage = 'extended';
          armState.minAngle = 180;
          armState.issues = new Set();
          armState.bottomStartTime = 0;
        }
      }

      return {
        active: true,
        angle,
        landmark: e,
        elbowIdx: eIdx,
        shoulderIdx: sIdx,
        stage: armState.stage,
        bodySwinging,
        excessiveElbow,
        minorElbow,
        voiceEvent,
        completed,
      };
    };

    const left =
      side === 'left' || side === 'both'
        ? processArm('left', L.LEFT_SHOULDER, L.LEFT_ELBOW, L.LEFT_WRIST, L.LEFT_HIP, this.leftAngleBuffer)
        : { active: false, completed: null, voiceEvent: null };
    const right =
      side === 'right' || side === 'both'
        ? processArm('right', L.RIGHT_SHOULDER, L.RIGHT_ELBOW, L.RIGHT_WRIST, L.RIGHT_HIP, this.rightAngleBuffer)
        : { active: false, completed: null, voiceEvent: null };

    let display = left.active ? left : right;
    if (left.active && right.active) {
      display = left.angle <= right.angle ? left : right;
    }

    this.currentAngle = display?.angle ?? null;
    this.angleLandmark = display?.landmark ?? null;
    this.actualAngles = {
      leftElbow: left.active ? Math.round(left.angle) : null,
      rightElbow: right.active ? Math.round(right.angle) : null,
      elbow: display?.angle != null ? Math.round(display.angle) : null,
    };

    const stageLabels = {
      extended: 'Extended',
      curling: 'Curling',
      contracted: 'Contracted',
      lowering: 'Lowering',
    };
    if (display?.stage) {
      this.phase = stageLabels[display.stage] || 'Extended';
    }

    if (left.bodySwinging || right.bodySwinging) {
      this.errorJoints.push(L.LEFT_SHOULDER, L.RIGHT_SHOULDER, L.LEFT_HIP, L.RIGHT_HIP);
      this.activeMistakes.push(MISTAKE_META.body_swinging.label);
    }
    if (left.excessiveElbow) {
      this.errorJoints.push(L.LEFT_ELBOW);
      this.activeMistakes.push(MISTAKE_META.excessive_elbow_movement.label);
    } else if (left.minorElbow) {
      this.warningJoints.push(L.LEFT_ELBOW);
      this.activeMistakes.push(MISTAKE_META.incorrect_arm_position.label);
    }
    if (right.excessiveElbow) {
      this.errorJoints.push(L.RIGHT_ELBOW);
      if (!this.activeMistakes.includes(MISTAKE_META.excessive_elbow_movement.label)) {
        this.activeMistakes.push(MISTAKE_META.excessive_elbow_movement.label);
      }
    } else if (right.minorElbow) {
      this.warningJoints.push(L.RIGHT_ELBOW);
      if (!this.activeMistakes.includes(MISTAKE_META.incorrect_arm_position.label)) {
        this.activeMistakes.push(MISTAKE_META.incorrect_arm_position.label);
      }
    }

    let voiceEvent = left.voiceEvent || right.voiceEvent || null;
    let repCompleted = false;

    if (display?.active) {
      if (display.bodySwinging) {
        this.feedback = MISTAKE_META.body_swinging.cue;
        this.feedbackStatus = 'error';
      } else if (display.excessiveElbow) {
        this.feedback = MISTAKE_META.excessive_elbow_movement.cue;
        this.feedbackStatus = 'error';
      } else if (display.minorElbow) {
        this.feedback = MISTAKE_META.incorrect_arm_position.cue;
        this.feedbackStatus = 'warning';
      } else if (display.stage === 'contracted') {
        this.feedback = 'Good contraction! Lower slowly.';
        this.feedbackStatus = 'good';
        if (!voiceEvent) {
          voiceEvent = { text: 'Lower slowly.', priority: 1, key: 'curl-lower' };
        }
      } else if (display.stage === 'curling') {
        this.feedback = 'Curl upward with steady elbows.';
        this.feedbackStatus = 'good';
      } else if (display.stage === 'lowering') {
        this.feedback = 'Control the movement down.';
        this.feedbackStatus = 'good';
      }
    }

    const completions = [left.completed, right.completed].filter(Boolean);
    if (completions.length > 0 && now - state.lastRepTime > COOLDOWN_MS) {
      const onlySecondArmOfSameBilateral =
        completions.length === 1 &&
        state.lastCountedArm &&
        state.lastCountedArm !== completions[0].arm &&
        now - state.lastArmCountTime < 450;

      if (!onlySecondArmOfSameBilateral) {
        const mergedIssues = new Set();
        let bestMinAngle = 180;
        completions.forEach((c) => {
          c.issues.forEach((i) => mergedIssues.add(i));
          bestMinAngle = Math.min(bestMinAngle, c.minAngle);
        });

        const { isCorrect } = this.finalizeRep(mergedIssues, {
          minAngle: Math.round(bestMinAngle),
        });
        repCompleted = true;
        state.lastRepTime = now;
        state.lastCountedArm = completions.length === 2 ? 'both' : completions[0].arm;
        state.lastArmCountTime = now;

        if (isCorrect) {
          this.feedback = 'Excellent curl!';
          this.feedbackStatus = 'good';
          this.recordFeedback('Excellent curl!', 'good');
          voiceEvent = {
            text: "Excellent! That's a correct repetition.",
            priority: 2,
            key: 'curl-good',
          };
        } else {
          const firstIssue = Array.from(mergedIssues)[0];
          const meta = MISTAKE_META[firstIssue];
          this.feedback = meta?.cue || 'Keep your elbows stable.';
          this.feedbackStatus = meta?.severity || 'warning';
          voiceEvent = { text: this.feedback, priority: 3, key: `curl-${firstIssue}` };
        }
      } else {
        state.lastCountedArm = 'both';
        state.lastArmCountTime = now;
      }
    }

    return { ...this.getSnapshot(), voiceEvent, repCompleted };
  }
}
