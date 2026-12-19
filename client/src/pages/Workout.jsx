import { useEffect, useRef, useState, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  Camera,
  CameraOff,
  Play,
  Pause,
  Square,
  Volume2,
  VolumeX,
  ArrowLeft,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  RefreshCw,
  ShieldCheck,
  Eye,
  EyeOff,
} from 'lucide-react';
import {
  createPoseLandmarker,
  drawPoseSkeleton,
  drawAngleBadge,
  estimateFrameBrightness,
  evaluateCameraReadiness,
} from '../utils/poseDetection';
import { ExerciseAnalyzer, EXERCISE_CONFIG } from '../utils/exerciseAnalyzer';
import { voiceAssistant } from '../utils/voiceAssistant';
import { workoutAPI, getApiErrorMessage } from '../services/api';
import { EXERCISES } from '../components/ExerciseCard';
import PostureComparison from '../components/PostureComparison';

const formatTimer = (seconds) => {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

const generateSessionId = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `fv-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
};

const STATUS_STYLES = {
  good: {
    box: 'border-[#A3E635]/40 bg-[#A3E635]/10 text-[#ECFCCB]',
    badge: 'bg-[#A3E635] text-[#0B0F0D]',
    label: 'GOOD FORM',
    icon: CheckCircle2,
  },
  warning: {
    box: 'border-yellow-400/40 bg-yellow-400/10 text-yellow-100',
    badge: 'bg-yellow-400 text-[#0B0F0D]',
    label: 'ADJUST FORM',
    icon: AlertTriangle,
  },
  error: {
    box: 'border-red-500/40 bg-red-500/10 text-red-100',
    badge: 'bg-red-500 text-white',
    label: 'FORM ISSUE',
    icon: XCircle,
  },
  idle: {
    box: 'border-white/10 bg-[#0B0F0D] text-[#A1A1AA]',
    badge: 'bg-white/10 text-white',
    label: 'STANDBY',
    icon: Camera,
  },
};

export default function Workout() {
  const { exerciseType } = useParams();
  const navigate = useNavigate();

  const exerciseMeta = EXERCISES.find((ex) => ex.id === exerciseType);
  const exerciseConfig = EXERCISE_CONFIG[exerciseType];

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const brightnessCanvasRef = useRef(null);
  const lastBrightnessCheckRef = useRef(0);
  const brightnessRef = useRef(null);
  const streamRef = useRef(null);
  const landmarkerRef = useRef(null);
  const analyzerRef = useRef(null);
  const rafRef = useRef(null);
  const lastVideoTimeRef = useRef(-1);
  const lastUiUpdateRef = useRef(0);
  const workoutStatusRef = useRef('ready');
  const sessionIdRef = useRef(generateSessionId());
  const endingRef = useRef(false);

  const [initState, setInitState] = useState('loading');
  const [initError, setInitError] = useState('');
  const [cameraStatus, setCameraStatus] = useState('Initializing AI...');
  const [workoutStatus, setWorkoutStatus] = useState('ready');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [showComparison, setShowComparison] = useState(true);

  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [speechRate, setSpeechRate] = useState(1.02);
  const [repPulse, setRepPulse] = useState(false);

  const [readiness, setReadiness] = useState({
    ready: false,
    personVisible: false,
    jointsVisible: false,
    framingOk: false,
    lightingOk: true,
    lightingMessage: 'Checking lighting...',
    viewGuidance: exerciseConfig?.cameraRequirement || '',
    primaryMessage: 'Step into view so FitVision AI can verify your camera position.',
    checks: [
      { id: 'person', label: 'Person visible', ok: false },
      { id: 'joints', label: 'Required joints detected', ok: false },
      { id: 'framing', label: 'Body framed cleanly', ok: false },
      { id: 'lighting', label: 'Lighting check', ok: true },
    ],
  });

  const [metrics, setMetrics] = useState({
    totalReps: 0,
    correctReps: 0,
    incorrectReps: 0,
    accuracy: 0,
    formScore: 0,
    phase: 'Waiting',
    feedback: 'Align your body until Camera Ready turns green.',
    feedbackStatus: 'idle',
    bodyDetected: false,
    currentAngle: null,
    actualAngles: {},
    activeMistakes: [],
  });

  useEffect(() => {
    if (!exerciseConfig) {
      navigate('/exercises', { replace: true });
    }
  }, [exerciseConfig, navigate]);

  useEffect(() => {
    workoutStatusRef.current = workoutStatus;
  }, [workoutStatus]);

  useEffect(() => {
    voiceAssistant.setEnabled(voiceEnabled);
  }, [voiceEnabled]);

  useEffect(() => {
    voiceAssistant.setRate(speechRate);
  }, [speechRate]);

  const stopCameraAndLoop = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    voiceAssistant.stop();

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        track.onended = null;
        track.stop();
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startDetectionLoop = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (!brightnessCanvasRef.current && typeof document !== 'undefined') {
      brightnessCanvasRef.current = document.createElement('canvas');
    }

    const detectFrame = () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const landmarker = landmarkerRef.current;
      const analyzer = analyzerRef.current;

      if (
        video &&
        canvas &&
        landmarker &&
        video.readyState >= 2 &&
        video.videoWidth > 0 &&
        video.videoHeight > 0
      ) {
        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
        }

        if (video.currentTime !== lastVideoTimeRef.current) {
          lastVideoTimeRef.current = video.currentTime;
          const now = performance.now();
          const ctx = canvas.getContext('2d');

          // Estimate frame brightness at ~1 Hz to avoid CPU overhead
          if (now - lastBrightnessCheckRef.current > 1000) {
            lastBrightnessCheckRef.current = now;
            brightnessRef.current = estimateFrameBrightness(video, brightnessCanvasRef.current);
          }

          try {
            const results = landmarker.detectForVideo(video, now);
            const landmarks = results?.landmarks?.[0] || null;
            const throttleUi = now - lastUiUpdateRef.current > 90;

            if (workoutStatusRef.current === 'active' && analyzer) {
              const snapshot = analyzer.analyze(landmarks, now);

              drawPoseSkeleton(
                ctx,
                landmarks,
                canvas.width,
                canvas.height,
                snapshot.feedbackStatus,
                true,
                snapshot.bodyDetected
                  ? {
                      errorJoints: snapshot.errorJoints,
                      warningJoints: snapshot.warningJoints,
                    }
                  : null
              );

              if (
                snapshot.bodyDetected &&
                analyzer.angleLandmark &&
                snapshot.currentAngle !== null
              ) {
                drawAngleBadge(
                  ctx,
                  analyzer.angleLandmark,
                  snapshot.currentAngle,
                  canvas.width,
                  canvas.height,
                  snapshot.feedbackStatus,
                  true
                );
              }

              if (snapshot.repCompleted || throttleUi) {
                lastUiUpdateRef.current = now;
                setMetrics({
                  totalReps: snapshot.totalReps,
                  correctReps: snapshot.correctReps,
                  incorrectReps: snapshot.incorrectReps,
                  accuracy: snapshot.accuracy,
                  formScore: snapshot.formScore,
                  phase: snapshot.phase,
                  feedback: snapshot.feedback,
                  feedbackStatus: snapshot.feedbackStatus,
                  bodyDetected: snapshot.bodyDetected,
                  currentAngle: snapshot.currentAngle,
                  actualAngles: snapshot.actualAngles,
                  activeMistakes: snapshot.activeMistakes,
                });
              }

              if (snapshot.repCompleted) {
                setRepPulse(true);
                setTimeout(() => setRepPulse(false), 320);
                voiceAssistant.announceMilestone(snapshot.totalReps, snapshot.formScore);
              }

              if (snapshot.voiceEvent) {
                voiceAssistant.speak(snapshot.voiceEvent.text, {
                  priority: snapshot.voiceEvent.priority,
                  key: snapshot.voiceEvent.key,
                });
              }
            } else {
              // Ready or Paused: run smart camera readiness check & draw neutral/green preview
              const check = evaluateCameraReadiness(
                landmarks,
                exerciseType,
                brightnessRef.current
              );

              drawPoseSkeleton(
                ctx,
                landmarks,
                canvas.width,
                canvas.height,
                check.ready ? 'good' : landmarks ? 'warning' : 'idle',
                true
              );

              if (throttleUi) {
                lastUiUpdateRef.current = now;
                setReadiness(check);
                setMetrics((prev) => ({
                  ...prev,
                  bodyDetected: check.personVisible,
                }));
              }
            }
          } catch (err) {
            console.warn('Pose frame error:', err.message);
          }
        }
      }

      if (workoutStatusRef.current !== 'ended') {
        rafRef.current = requestAnimationFrame(detectFrame);
      }
    };

    rafRef.current = requestAnimationFrame(detectFrame);
  }, [exerciseType]);

  const initializeCameraAndAI = useCallback(async () => {
    if (!exerciseConfig) return;
    stopCameraAndLoop();
    setInitState('loading');
    setInitError('');
    setCameraStatus('Requesting camera access...');

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error(
          'Your browser does not support webcam access. Please use a modern browser like Chrome or Edge.'
        );
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      streamRef.current = stream;

      // Handle unexpected webcam disconnection gracefully
      stream.getVideoTracks().forEach((track) => {
        track.onended = () => {
          setInitState('error');
          setInitError('Your webcam was disconnected. Reconnect it and click Retry Camera.');
          setCameraStatus('Camera Disconnected');
          if (workoutStatusRef.current === 'active') {
            workoutStatusRef.current = 'paused';
            setWorkoutStatus('paused');
            voiceAssistant.stop();
          }
        };
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setCameraStatus('Loading MediaPipe AI model...');
      if (!landmarkerRef.current) {
        landmarkerRef.current = await createPoseLandmarker();
      }

      analyzerRef.current = new ExerciseAnalyzer(exerciseType);
      lastVideoTimeRef.current = -1;
      setInitState('ready');
      setCameraStatus('Checking Position...');
      startDetectionLoop();
    } catch (err) {
      stopCameraAndLoop();
      let friendly = err.message || 'Unable to start camera or AI model.';
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        friendly =
          'Camera permission was denied. Allow webcam access in your browser settings and retry.';
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        friendly = 'No webcam was detected on your device. Connect a camera and retry.';
      } else if (err.name === 'NotReadableError') {
        friendly =
          'Your webcam is already in use by another application. Close other camera apps and retry.';
      }
      setInitError(friendly);
      setInitState('error');
      setCameraStatus('Camera Error');
    }
  }, [exerciseConfig, exerciseType, startDetectionLoop, stopCameraAndLoop]);

  useEffect(() => {
    sessionIdRef.current = generateSessionId();
    endingRef.current = false;
    initializeCameraAndAI();

    return () => {
      workoutStatusRef.current = 'ended';
      stopCameraAndLoop();
      if (landmarkerRef.current) {
        try {
          landmarkerRef.current.close();
        } catch {
          // ignore close errors
        }
        landmarkerRef.current = null;
      }
    };
  }, [initializeCameraAndAI, stopCameraAndLoop]);

  useEffect(() => {
    if (workoutStatus !== 'active') return undefined;
    const interval = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [workoutStatus]);

  const handleStart = () => {
    if (initState !== 'ready' || !readiness.ready) return;
    analyzerRef.current?.reset();
    voiceAssistant.resetSession();
    sessionIdRef.current = generateSessionId();
    setElapsedSeconds(0);
    setSaveError('');
    setWorkoutStatus('active');
    setCameraStatus('Tracking Live');
    setMetrics({
      totalReps: 0,
      correctReps: 0,
      incorrectReps: 0,
      accuracy: 0,
      formScore: 0,
      phase: 'Starting',
      feedback: 'Camera ready! Begin your first repetition.',
      feedbackStatus: 'good',
      bodyDetected: true,
      currentAngle: null,
      actualAngles: {},
      activeMistakes: [],
    });
    voiceAssistant.speak(exerciseConfig.startCue, {
      priority: 2,
      key: 'session-start',
      force: true,
    });
  };

  const handlePause = () => {
    setWorkoutStatus('paused');
    setCameraStatus('Paused');
    voiceAssistant.stop();
  };

  const handleResume = () => {
    setWorkoutStatus('active');
    setCameraStatus('Tracking Live');
    voiceAssistant.speak('Resuming workout.', {
      priority: 2,
      key: 'session-resume',
      force: true,
    });
  };

  const persistWorkout = async (payload, snapshot) => {
    setSaving(true);
    setSaveError('');
    try {
      const { data } = await workoutAPI.create(payload);
      navigate(`/workout-summary/${data.workout._id}`, {
        replace: true,
        state: {
          workout: data.workout,
          justCompleted: true,
          newlyUnlocked: data.newlyUnlocked || [],
        },
      });
    } catch (err) {
      setSaveError(
        getApiErrorMessage(
          err,
          'Workout ended, but could not save to the database. Please retry saving.'
        )
      );
      setSaving(false);
      endingRef.current = false;
      if (snapshot) {
        setMetrics((prev) => ({ ...prev, ...snapshot }));
      }
    }
  };

  const buildPayload = (snapshot) => ({
    exerciseType,
    correctReps: snapshot.correctReps,
    incorrectReps: snapshot.incorrectReps,
    duration: elapsedSeconds,
    formScore: snapshot.formScore ?? snapshot.accuracy ?? 0,
    mistakes: snapshot.mistakes || [],
    repScores: snapshot.repScores || [],
    feedbackSummary:
      snapshot.feedbackSummary && snapshot.feedbackSummary.length > 0
        ? snapshot.feedbackSummary
        : snapshot.totalReps === 0
        ? [
            {
              message: 'No completed repetitions recorded in this session.',
              status: 'warning',
              count: 1,
            },
          ]
        : [],
    clientSessionId: sessionIdRef.current,
    completedAt: new Date().toISOString(),
  });

  const handleEndWorkout = async () => {
    if (endingRef.current) return;
    endingRef.current = true;

    const snapshot = analyzerRef.current?.getSnapshot() || metrics;
    workoutStatusRef.current = 'ended';
    setWorkoutStatus('ended');
    setCameraStatus('Workout Ended');
    voiceAssistant.announceCompletion(
      exerciseConfig.name,
      snapshot.totalReps,
      snapshot.formScore ?? snapshot.accuracy ?? 0
    );

    // Stop camera tracks immediately after announcing completion
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        track.onended = null;
        track.stop();
      });
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;

    await persistWorkout(buildPayload(snapshot), snapshot);
  };

  const handleRetrySave = async () => {
    if (saving) return;
    const snapshot = analyzerRef.current?.getSnapshot() || metrics;
    await persistWorkout(buildPayload(snapshot), snapshot);
  };

  const handleDiscardAndExit = () => {
    stopCameraAndLoop();
    navigate('/dashboard');
  };

  if (!exerciseConfig) return null;

  const statusUI = STATUS_STYLES[metrics.feedbackStatus] || STATUS_STYLES.idle;
  const StatusIcon = statusUI.icon;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Top Bar */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            to="/exercises"
            onClick={stopCameraAndLoop}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-[#141A17] text-[#A1A1AA] hover:border-[#A3E635]/40 hover:text-white transition-colors"
            aria-label="Back to exercises"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#A3E635]">
              FitVision AI v2.0 • Live Trainer
            </p>
            <h1 className="text-xl font-extrabold text-white sm:text-2xl">
              {exerciseConfig.name}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowComparison((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#141A17] px-3 py-1.5 text-xs font-semibold text-[#D4D4D8] hover:border-[#A3E635]/40 hover:text-white transition-colors"
          >
            {showComparison ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {showComparison ? 'Hide Pose Guide' : 'Show Pose Guide'}
          </button>

          <span
            className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
              workoutStatus === 'active'
                ? 'border-[#A3E635]/40 bg-[#A3E635]/10 text-[#A3E635]'
                : initState === 'error'
                ? 'border-red-500/40 bg-red-500/10 text-red-400'
                : readiness.ready && workoutStatus === 'ready'
                ? 'border-[#A3E635]/40 bg-[#A3E635]/10 text-[#A3E635]'
                : 'border-white/10 bg-[#141A17] text-[#A1A1AA]'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                workoutStatus === 'active'
                  ? 'bg-[#A3E635] animate-pulse'
                  : initState === 'error'
                  ? 'bg-red-500'
                  : readiness.ready && workoutStatus === 'ready'
                  ? 'bg-[#A3E635]'
                  : 'bg-[#A1A1AA]'
              }`}
            />
            {workoutStatus === 'ready' && initState === 'ready'
              ? readiness.ready
                ? 'Camera Ready'
                : 'Adjust Position'
              : cameraStatus}
          </span>
        </div>
      </div>

      {saveError && (
        <div
          role="alert"
          className="mb-5 flex flex-col gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200 sm:flex-row sm:items-center sm:justify-between"
        >
          <span>{saveError}</span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleRetrySave}
              disabled={saving}
              className="btn-primary !py-2 !px-4 text-xs"
            >
              {saving ? 'Saving...' : 'Retry Save'}
            </button>
            <button
              type="button"
              onClick={handleDiscardAndExit}
              className="btn-secondary !py-2 !px-4 text-xs"
            >
              Back to Dashboard
            </button>
          </div>
        </div>
      )}

      {/* Main Split Layout */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* LEFT: Live Video + Controls + Posture Comparison */}
        <div className="lg:col-span-8 flex flex-col gap-4">
          <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-white/10 bg-[#141A17]">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className="h-full w-full object-cover"
              style={{ transform: 'scaleX(-1)' }}
            />
            <canvas
              ref={canvasRef}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover"
            />

            {/* Loading */}
            {initState === 'loading' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0B0F0D]/90 px-6 text-center">
                <Loader2 className="h-10 w-10 animate-spin text-[#A3E635]" />
                <p className="mt-4 text-base font-bold text-white">{cameraStatus}</p>
                <p className="mt-1 max-w-sm text-xs text-[#A1A1AA]">
                  First-time MediaPipe setup loads the pose model into your browser locally.
                </p>
              </div>
            )}

            {/* Error */}
            {initState === 'error' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0B0F0D]/95 px-6 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-500/15 border border-red-500/30 text-red-400">
                  <CameraOff className="h-7 w-7" />
                </div>
                <h2 className="mt-4 text-lg font-bold text-white">Camera Unavailable</h2>
                <p className="mt-2 max-w-md text-sm text-[#A1A1AA]">{initError}</p>
                <button type="button" onClick={initializeCameraAndAI} className="btn-primary mt-5">
                  <RefreshCw className="h-4 w-4" />
                  Retry Camera
                </button>
              </div>
            )}

            {/* Ended / Saving */}
            {workoutStatus === 'ended' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0B0F0D]/92 px-6 text-center">
                {saving ? (
                  <>
                    <Loader2 className="h-10 w-10 animate-spin text-[#A3E635]" />
                    <p className="mt-4 text-base font-bold text-white">
                      Saving workout &amp; checking achievements...
                    </p>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-10 w-10 text-[#A3E635]" />
                    <p className="mt-3 text-base font-bold text-white">
                      Workout stopped and camera turned off
                    </p>
                  </>
                )}
              </div>
            )}

            {/* Top HUD */}
            {initState === 'ready' && workoutStatus !== 'ended' && (
              <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap gap-2">
                <span className="rounded-lg bg-[#0B0F0D]/80 border border-white/10 px-3 py-1 text-xs font-semibold text-white backdrop-blur-md">
                  Phase: <span className="text-[#A3E635]">{metrics.phase}</span>
                </span>
                {metrics.currentAngle !== null && (
                  <span className="rounded-lg bg-[#0B0F0D]/80 border border-white/10 px-3 py-1 text-xs font-semibold text-white backdrop-blur-md">
                    Angle: <span className="text-[#A3E635]">{Math.round(metrics.currentAngle)}°</span>
                  </span>
                )}
              </div>
            )}

            {/* Legend */}
            {initState === 'ready' && workoutStatus === 'active' && (
              <div className="pointer-events-none absolute top-3 right-3 hidden sm:flex items-center gap-3 rounded-lg bg-[#0B0F0D]/80 border border-white/10 px-3 py-1 text-[10px] font-semibold backdrop-blur-md">
                <span className="flex items-center gap-1 text-[#A3E635]">
                  <span className="h-2 w-2 rounded-full bg-[#A3E635]" /> Correct
                </span>
                <span className="flex items-center gap-1 text-yellow-300">
                  <span className="h-2 w-2 rounded-full bg-yellow-400" /> Adjust
                </span>
                <span className="flex items-center gap-1 text-red-300">
                  <span className="h-2 w-2 rounded-full bg-red-500" /> Mistake
                </span>
              </div>
            )}

            {/* Active No-Body Warning */}
            {initState === 'ready' && workoutStatus === 'active' && !metrics.bodyDetected && (
              <div className="pointer-events-none absolute inset-x-4 bottom-4 flex items-center justify-center">
                <div className="flex items-center gap-2 rounded-xl border border-red-500/50 bg-[#0B0F0D]/90 px-4 py-2.5 text-sm font-semibold text-red-300 backdrop-blur-md">
                  <XCircle className="h-4 w-4 shrink-0 text-red-400" />
                  Body not detected. Please position yourself in front of the camera.
                </div>
              </div>
            )}

            {/* Pre-workout Readiness Banner */}
            {initState === 'ready' && workoutStatus === 'ready' && (
              <div className="pointer-events-none absolute inset-x-4 bottom-4 flex items-center justify-center">
                <div
                  className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-semibold backdrop-blur-md ${
                    readiness.ready
                      ? 'border-[#A3E635]/50 bg-[#0B0F0D]/88 text-[#D9F99D]'
                      : 'border-yellow-400/40 bg-[#0B0F0D]/88 text-yellow-100'
                  }`}
                >
                  {readiness.ready ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#A3E635]" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 shrink-0 text-yellow-400" />
                  )}
                  {readiness.primaryMessage}
                </div>
              </div>
            )}

            {/* Paused */}
            {workoutStatus === 'paused' && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#0B0F0D]/50 backdrop-blur-[2px]">
                <span className="rounded-2xl border border-white/20 bg-[#0B0F0D]/90 px-6 py-3 text-lg font-extrabold tracking-wide text-white">
                  PAUSED
                </span>
              </div>
            )}
          </div>

          {/* Controls */}
          <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              {workoutStatus === 'ready' && (
                <button
                  type="button"
                  onClick={handleStart}
                  disabled={initState !== 'ready' || !readiness.ready}
                  className="btn-primary !px-6"
                  title={
                    !readiness.ready
                      ? 'Position yourself so required joints are visible to start'
                      : 'Start workout tracking'
                  }
                >
                  <Play className="h-4 w-4 fill-current" />
                  {readiness.ready ? 'Start Workout' : 'Waiting for Camera Ready'}
                </button>
              )}

              {workoutStatus === 'active' && (
                <button type="button" onClick={handlePause} className="btn-secondary !px-5">
                  <Pause className="h-4 w-4" />
                  Pause
                </button>
              )}

              {workoutStatus === 'paused' && (
                <button type="button" onClick={handleResume} className="btn-primary !px-5">
                  <Play className="h-4 w-4 fill-current" />
                  Resume
                </button>
              )}

              {(workoutStatus === 'active' || workoutStatus === 'paused') && (
                <button
                  type="button"
                  onClick={handleEndWorkout}
                  disabled={saving}
                  className="btn-danger !px-5"
                >
                  <Square className="h-4 w-4 fill-current" />
                  End Workout
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setVoiceEnabled((prev) => !prev)}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors ${
                voiceEnabled
                  ? 'border-[#A3E635]/40 bg-[#A3E635]/10 text-[#A3E635]'
                  : 'border-white/10 bg-[#0B0F0D] text-[#A1A1AA]'
              }`}
            >
              {voiceEnabled ? (
                <>
                  <Volume2 className="h-4 w-4" /> Voice On
                </>
              ) : (
                <>
                  <VolumeX className="h-4 w-4" /> Voice Off
                </>
              )}
            </button>
          </div>

          {/* Smart Camera Readiness Checklist (Pre-workout) */}
          {workoutStatus === 'ready' && initState === 'ready' && (
            <div className="glass-card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-sm font-bold text-white">
                  <ShieldCheck className="h-4 w-4 text-[#A3E635]" />
                  Smart Camera Readiness Check
                </h2>
                <span className="text-[11px] font-semibold text-[#A1A1AA]">
                  {readiness.lightingMessage}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {readiness.checks.map((c) => (
                  <div
                    key={c.id}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${
                      c.ok
                        ? 'border-[#A3E635]/35 bg-[#A3E635]/10 text-[#D9F99D]'
                        : 'border-white/10 bg-[#0B0F0D] text-[#A1A1AA]'
                    }`}
                  >
                    {c.ok ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#A3E635]" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-yellow-400" />
                    )}
                    <span className="truncate">{c.label}</span>
                  </div>
                ))}
              </div>
              <p className="text-xs text-[#71717A]">{readiness.viewGuidance}</p>
            </div>
          )}

          {/* Correct vs Incorrect Posture Comparison */}
          {showComparison && (
            <PostureComparison
              exerciseType={exerciseType}
              actualAngles={metrics.actualAngles}
              phase={metrics.phase}
              activeMistakes={metrics.activeMistakes}
              bodyDetected={metrics.bodyDetected}
            />
          )}

          {exerciseMeta?.cameraTip && (
            <p className="text-xs text-[#71717A] px-1">
              <strong className="text-[#A1A1AA]">Tip:</strong> {exerciseMeta.cameraTip}
            </p>
          )}
        </div>

        {/* RIGHT: Metrics Sidebar */}
        <aside className="lg:col-span-4 flex flex-col gap-4">
          {/* Rep Counter */}
          <div
            className={`glass-card p-6 text-center transition-transform duration-200 ${
              repPulse ? 'scale-[1.02] border-[#A3E635]/60' : ''
            }`}
          >
            <p className="text-xs font-bold uppercase tracking-widest text-[#A1A1AA]">
              Total Repetitions
            </p>
            <p className="mt-1 text-7xl font-black tracking-tighter text-[#A3E635] tabular-nums">
              {metrics.totalReps}
            </p>

            <div className="mt-5 grid grid-cols-2 gap-3 border-t border-white/[0.08] pt-4">
              <div className="rounded-xl bg-[#0B0F0D] border border-[#A3E635]/20 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  Correct
                </p>
                <p className="mt-1 text-2xl font-extrabold text-[#A3E635] tabular-nums">
                  {metrics.correctReps}
                </p>
              </div>
              <div className="rounded-xl bg-[#0B0F0D] border border-red-500/20 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  Incorrect
                </p>
                <p className="mt-1 text-2xl font-extrabold text-red-400 tabular-nums">
                  {metrics.incorrectReps}
                </p>
              </div>
            </div>
          </div>

          {/* Live Form Score Gauge */}
          <div className="glass-card p-5 space-y-2.5">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#A1A1AA]">
                Live Form Score
              </span>
              <span
                className={`text-2xl font-black tabular-nums ${
                  metrics.totalReps === 0
                    ? 'text-[#71717A]'
                    : metrics.formScore >= 80
                    ? 'text-[#A3E635]'
                    : metrics.formScore >= 55
                    ? 'text-yellow-400'
                    : 'text-red-400'
                }`}
              >
                {metrics.totalReps > 0 ? `${metrics.formScore}/100` : '—'}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#0B0F0D]">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  metrics.formScore >= 80
                    ? 'bg-[#A3E635]'
                    : metrics.formScore >= 55
                    ? 'bg-yellow-400'
                    : 'bg-red-500'
                }`}
                style={{ width: `${metrics.totalReps > 0 ? metrics.formScore : 0}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-[#71717A]">
              <span>Rep Accuracy: {metrics.accuracy}%</span>
              <span>Starts at 100 / rep</span>
            </div>
          </div>

          {/* Timer & Phase */}
          <div className="grid grid-cols-2 gap-3">
            <div className="glass-card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                Timer
              </p>
              <p className="mt-1.5 text-2xl font-extrabold text-white tabular-nums">
                {formatTimer(elapsedSeconds)}
              </p>
            </div>
            <div className="glass-card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                Phase
              </p>
              <p className="mt-1.5 text-lg font-bold text-[#A3E635] truncate">
                {metrics.phase}
              </p>
            </div>
          </div>

          {/* Live Feedback Card */}
          <div className={`rounded-2xl border p-5 transition-colors duration-200 ${statusUI.box}`}>
            <div className="flex items-center justify-between gap-2">
              <span className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold tracking-wider ${statusUI.badge}`}>
                {statusUI.label}
              </span>
              <StatusIcon className="h-5 w-5 shrink-0" />
            </div>
            <p className="mt-3 text-sm font-semibold leading-relaxed">
              {metrics.feedback}
            </p>
            {metrics.activeMistakes.length > 0 && (
              <ul className="mt-2.5 space-y-1 border-t border-white/10 pt-2.5 text-xs">
                {metrics.activeMistakes.map((m) => (
                  <li key={m} className="flex items-center gap-1.5 font-medium">
                    <span className="h-1.5 w-1.5 rounded-full bg-current" />
                    {m}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Voice Settings */}
          <div className="glass-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#A1A1AA]">
                Voice Coach Rate
              </span>
              <span className="text-xs font-bold text-[#A3E635] tabular-nums">
                {speechRate.toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              min="0.8"
              max="1.4"
              step="0.05"
              value={speechRate}
              disabled={!voiceEnabled}
              onChange={(e) => setSpeechRate(Number(e.target.value))}
              className="w-full accent-[#A3E635] disabled:opacity-40 cursor-pointer"
              aria-label="Voice speech rate"
            />
            <p className="text-[11px] text-[#71717A]">
              Announces mistakes, correct reps, milestones every 5 reps, and session completion.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
