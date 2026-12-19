import { PoseLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

export const LANDMARKS = {
  NOSE: 0,
  LEFT_SHOULDER: 11,
  RIGHT_SHOULDER: 12,
  LEFT_ELBOW: 13,
  RIGHT_ELBOW: 14,
  LEFT_WRIST: 15,
  RIGHT_WRIST: 16,
  LEFT_HIP: 23,
  RIGHT_HIP: 24,
  LEFT_KNEE: 25,
  RIGHT_KNEE: 26,
  LEFT_ANKLE: 27,
  RIGHT_ANKLE: 28,
};

export const POSE_CONNECTIONS = [
  [11, 12], // shoulders
  [11, 23], // left torso
  [12, 24], // right torso
  [23, 24], // hips
  [11, 13], // left upper arm
  [13, 15], // left forearm
  [12, 14], // right upper arm
  [14, 16], // right forearm
  [23, 25], // left thigh
  [25, 27], // left shin
  [24, 26], // right thigh
  [26, 28], // right shin
];

const KEY_JOINTS = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];

const WASM_CDN =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

export async function createPoseLandmarker() {
  const vision = await FilesetResolver.forVisionTasks(WASM_CDN);
  const baseOptions = { modelAssetPath: MODEL_URL };

  try {
    return await PoseLandmarker.createFromOptions(vision, {
      baseOptions: { ...baseOptions, delegate: 'GPU' },
      runningMode: 'VIDEO',
      numPoses: 1,
      minPoseDetectionConfidence: 0.5,
      minPosePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
  } catch (gpuError) {
    console.warn('GPU delegate unavailable, falling back to CPU:', gpuError.message);
    return PoseLandmarker.createFromOptions(vision, {
      baseOptions: { ...baseOptions, delegate: 'CPU' },
      runningMode: 'VIDEO',
      numPoses: 1,
      minPoseDetectionConfidence: 0.5,
      minPosePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
  }
}

export function calculateAngle(a, b, c) {
  if (!a || !b || !c) return null;
  const radians =
    Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x);
  let angle = Math.abs((radians * 180) / Math.PI);
  if (angle > 180) angle = 360 - angle;
  return angle;
}

export function smoothValue(buffer, value, windowSize = 5) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return buffer.length > 0
      ? buffer.reduce((sum, v) => sum + v, 0) / buffer.length
      : null;
  }
  buffer.push(value);
  while (buffer.length > windowSize) buffer.shift();
  return buffer.reduce((sum, v) => sum + v, 0) / buffer.length;
}

export function isLandmarkVisible(landmark, minVisibility = 0.55) {
  if (!landmark) return false;
  const vis = landmark.visibility ?? 1;
  return (
    vis >= minVisibility &&
    landmark.x >= -0.05 &&
    landmark.x <= 1.05 &&
    landmark.y >= -0.05 &&
    landmark.y <= 1.05
  );
}

export function checkBodyVisibility(landmarks, exerciseType) {
  if (!landmarks || landmarks.length < 29) {
    return {
      visible: false,
      side: null,
      viewHint: 'Position your body clearly in front of the camera.',
      message: 'Body not detected. Please position yourself in front of the camera.',
    };
  }

  const L = LANDMARKS;

  if (exerciseType === 'squats') {
    const leftOk =
      isLandmarkVisible(landmarks[L.LEFT_HIP], 0.5) &&
      isLandmarkVisible(landmarks[L.LEFT_KNEE], 0.5) &&
      isLandmarkVisible(landmarks[L.LEFT_ANKLE], 0.45);
    const rightOk =
      isLandmarkVisible(landmarks[L.RIGHT_HIP], 0.5) &&
      isLandmarkVisible(landmarks[L.RIGHT_KNEE], 0.5) &&
      isLandmarkVisible(landmarks[L.RIGHT_ANKLE], 0.45);

    if (leftOk && rightOk) {
      const ankleSep = Math.abs(landmarks[L.LEFT_ANKLE].x - landmarks[L.RIGHT_ANKLE].x);
      return {
        visible: true,
        side: 'both',
        cameraView: ankleSep > 0.1 ? 'front' : 'side',
        message: '',
      };
    }
    if (leftOk) return { visible: true, side: 'left', cameraView: 'side', message: '' };
    if (rightOk) return { visible: true, side: 'right', cameraView: 'side', message: '' };

    const kneesVisible =
      isLandmarkVisible(landmarks[L.LEFT_KNEE], 0.45) ||
      isLandmarkVisible(landmarks[L.RIGHT_KNEE], 0.45);
    return {
      visible: false,
      side: null,
      cameraView: null,
      message: kneesVisible
        ? 'Move slightly backward so your hips, knees, and ankles stay in frame.'
        : 'Your knees are not fully visible. Step back so your lower body is in frame.',
    };
  }

  if (exerciseType === 'push-ups') {
    const leftOk =
      isLandmarkVisible(landmarks[L.LEFT_SHOULDER], 0.5) &&
      isLandmarkVisible(landmarks[L.LEFT_ELBOW], 0.45) &&
      isLandmarkVisible(landmarks[L.LEFT_WRIST], 0.45) &&
      isLandmarkVisible(landmarks[L.LEFT_HIP], 0.45);
    const rightOk =
      isLandmarkVisible(landmarks[L.RIGHT_SHOULDER], 0.5) &&
      isLandmarkVisible(landmarks[L.RIGHT_ELBOW], 0.45) &&
      isLandmarkVisible(landmarks[L.RIGHT_WRIST], 0.45) &&
      isLandmarkVisible(landmarks[L.RIGHT_HIP], 0.45);

    if (leftOk && rightOk) {
      return { visible: true, side: 'both', cameraView: 'side', message: '' };
    }
    if (leftOk) return { visible: true, side: 'left', cameraView: 'side', message: '' };
    if (rightOk) return { visible: true, side: 'right', cameraView: 'side', message: '' };

    return {
      visible: false,
      side: null,
      cameraView: null,
      message: 'Position your full side profile inside the frame so shoulders, elbows, and hips are visible.',
    };
  }

  if (exerciseType === 'bicep-curls') {
    const leftOk =
      isLandmarkVisible(landmarks[L.LEFT_SHOULDER], 0.5) &&
      isLandmarkVisible(landmarks[L.LEFT_ELBOW], 0.5) &&
      isLandmarkVisible(landmarks[L.LEFT_WRIST], 0.45);
    const rightOk =
      isLandmarkVisible(landmarks[L.RIGHT_SHOULDER], 0.5) &&
      isLandmarkVisible(landmarks[L.RIGHT_ELBOW], 0.5) &&
      isLandmarkVisible(landmarks[L.RIGHT_WRIST], 0.45);

    if (leftOk && rightOk) {
      return { visible: true, side: 'both', cameraView: 'front', message: '' };
    }
    if (leftOk) return { visible: true, side: 'left', cameraView: 'side', message: '' };
    if (rightOk) return { visible: true, side: 'right', cameraView: 'side', message: '' };

    return {
      visible: false,
      side: null,
      cameraView: null,
      message: 'Position your upper body inside the frame with shoulders, elbows, and wrists visible.',
    };
  }

  return {
    visible: false,
    side: null,
    cameraView: null,
    message: 'Body not detected. Please position yourself in front of the camera.',
  };
}

/**
 * Estimates average frame brightness (0–255) using a tiny offscreen sample.
 * Returns null if sampling is unavailable.
 */
export function estimateFrameBrightness(videoEl, sampleCanvas) {
  if (!videoEl || videoEl.readyState < 2 || !videoEl.videoWidth) return null;
  try {
    const canvas = sampleCanvas || document.createElement('canvas');
    canvas.width = 40;
    canvas.height = 30;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(videoEl, 0, 0, 40, 30);
    const { data } = ctx.getImageData(0, 0, 40, 30);
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) {
      sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    }
    return Math.round(sum / (data.length / 4));
  } catch {
    return null;
  }
}

/**
 * Smart pre-workout camera readiness check.
 * Checks person visibility, target joints, framing distance, and estimated lighting.
 */
export function evaluateCameraReadiness(landmarks, exerciseType, brightness = null) {
  const personVisible = Boolean(landmarks && landmarks.length >= 29);
  const visibility = checkBodyVisibility(landmarks, exerciseType);

  let framingOk = false;
  let framingMessage = 'Stand inside the camera frame.';

  if (personVisible) {
    const visiblePts = KEY_JOINTS.map((i) => landmarks[i]).filter((p) =>
      isLandmarkVisible(p, 0.45)
    );
    if (visiblePts.length >= 3) {
      const xs = visiblePts.map((p) => p.x);
      const ys = visiblePts.map((p) => p.y);
      const minX = Math.min(...xs);
      const maxX = Math.max(...xs);
      const minY = Math.min(...ys);
      const maxY = Math.max(...ys);
      const heightRatio = maxY - minY;
      const clipped = minX < 0.02 || maxX > 0.98 || minY < 0.02 || maxY > 0.98;

      if (clipped || heightRatio > 0.92) {
        framingOk = false;
        framingMessage = 'Move slightly backward so your joints are not cut off.';
      } else if (heightRatio < 0.28) {
        framingOk = false;
        framingMessage = 'Move slightly closer so pose landmarks stay sharp.';
      } else {
        framingOk = true;
        framingMessage = 'Framing looks great.';
      }
    }
  }

  const lightingKnown = typeof brightness === 'number';
  const lightingOk = !lightingKnown || brightness >= 42;
  const lightingMessage = !lightingKnown
    ? 'Checking lighting...'
    : brightness < 42
    ? 'Lighting looks dim. Add light facing you for better tracking.'
    : brightness > 235
    ? 'Frame is very bright / overexposed. Reduce direct backlight.'
    : 'Lighting is sufficient.';

  const viewGuidance =
    exerciseType === 'squats'
      ? 'Use front view for knee alignment, or 45°/side view for back lean & depth.'
      : exerciseType === 'push-ups'
      ? 'Side profile camera view is required to evaluate hip alignment and depth.'
      : 'Front or slightly angled view keeps both elbows and wrists clearly tracked.';

  const ready = personVisible && visibility.visible && framingOk;

  let primaryMessage = 'Camera ready. You can start your workout.';
  if (!personVisible) {
    primaryMessage = 'Body not detected. Step into view of your webcam.';
  } else if (!visibility.visible) {
    primaryMessage = visibility.message;
  } else if (!framingOk) {
    primaryMessage = framingMessage;
  } else if (!lightingOk) {
    primaryMessage = 'Camera ready, but brighter lighting will improve accuracy.';
  }

  return {
    ready,
    personVisible,
    jointsVisible: visibility.visible,
    side: visibility.side,
    cameraView: visibility.cameraView,
    framingOk,
    lightingOk,
    lightingMessage,
    brightness,
    viewGuidance,
    primaryMessage,
    checks: [
      { id: 'person', label: 'Person visible', ok: personVisible },
      { id: 'joints', label: 'Required joints detected', ok: visibility.visible },
      { id: 'framing', label: 'Body framed cleanly', ok: framingOk },
      { id: 'lighting', label: 'Lighting check', ok: lightingOk },
    ],
  };
}

const STATUS_COLORS = {
  good: { line: '#A3E635', glow: 'rgba(163, 230, 53, 0.5)', node: '#ECFCCB' },
  warning: { line: '#FACC15', glow: 'rgba(250, 204, 21, 0.55)', node: '#FEF9C3' },
  error: { line: '#F87171', glow: 'rgba(248, 113, 113, 0.65)', node: '#FEE2E2' },
  idle: { line: '#94A3B8', glow: 'rgba(148, 163, 184, 0.3)', node: '#E2E8F0' },
};

/**
 * Draws the pose skeleton with per-joint and per-segment mistake highlighting.
 * Faulty regions render red, warnings render yellow, correct regions green,
 * and unreliable/standby poses render neutral slate.
 */
export function drawPoseSkeleton(
  ctx,
  landmarks,
  width,
  height,
  status = 'good',
  mirrored = true,
  highlights = null
) {
  ctx.clearRect(0, 0, width, height);
  if (!landmarks || landmarks.length === 0) return;

  const basePalette = STATUS_COLORS[status] || STATUS_COLORS.good;
  const errorSet = new Set(highlights?.errorJoints || []);
  const warningSet = new Set(highlights?.warningJoints || []);

  const toCanvas = (lm) => ({
    x: (mirrored ? 1 - lm.x : lm.x) * width,
    y: lm.y * height,
  });

  const getSegmentPalette = (a, b) => {
    if (errorSet.has(a) || errorSet.has(b)) return STATUS_COLORS.error;
    if (warningSet.has(a) || warningSet.has(b)) return STATUS_COLORS.warning;
    if (highlights && (errorSet.size > 0 || warningSet.size > 0)) {
      return STATUS_COLORS.good;
    }
    return basePalette;
  };

  const getJointPalette = (idx) => {
    if (errorSet.has(idx)) return STATUS_COLORS.error;
    if (warningSet.has(idx)) return STATUS_COLORS.warning;
    if (highlights && (errorSet.size > 0 || warningSet.size > 0)) {
      return STATUS_COLORS.good;
    }
    return basePalette;
  };

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  POSE_CONNECTIONS.forEach(([startIdx, endIdx]) => {
    const start = landmarks[startIdx];
    const end = landmarks[endIdx];
    if (!isLandmarkVisible(start, 0.4) || !isLandmarkVisible(end, 0.4)) return;

    const p1 = toCanvas(start);
    const p2 = toCanvas(end);
    const palette = getSegmentPalette(startIdx, endIdx);

    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.strokeStyle = palette.glow;
    ctx.lineWidth = errorSet.has(startIdx) || errorSet.has(endIdx) ? 10 : 7;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.strokeStyle = palette.line;
    ctx.lineWidth = 3;
    ctx.stroke();
  });

  KEY_JOINTS.forEach((idx) => {
    const lm = landmarks[idx];
    if (!isLandmarkVisible(lm, 0.4)) return;
    const p = toCanvas(lm);
    const palette = getJointPalette(idx);
    const isErr = errorSet.has(idx);

    ctx.beginPath();
    ctx.arc(p.x, p.y, isErr ? 10 : 7, 0, Math.PI * 2);
    ctx.fillStyle = palette.glow;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(p.x, p.y, isErr ? 5.5 : 4, 0, Math.PI * 2);
    ctx.fillStyle = palette.node;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(p.x, p.y, isErr ? 5.5 : 4, 0, Math.PI * 2);
    ctx.strokeStyle = palette.line;
    ctx.lineWidth = 2;
    ctx.stroke();
  });

  ctx.restore();
}

export function drawAngleBadge(ctx, landmark, angle, width, height, status = 'good', mirrored = true) {
  if (!landmark || angle === null || !isLandmarkVisible(landmark, 0.5)) return;
  const x = (mirrored ? 1 - landmark.x : landmark.x) * width + 14;
  const y = landmark.y * height - 10;
  const text = `${Math.round(angle)}°`;
  const palette = STATUS_COLORS[status] || STATUS_COLORS.good;

  ctx.save();
  ctx.font = '700 12px Inter, system-ui, sans-serif';
  const metrics = ctx.measureText(text);
  const padX = 6;
  const boxW = metrics.width + padX * 2;
  const boxH = 20;

  ctx.fillStyle = 'rgba(11, 15, 13, 0.85)';
  ctx.strokeStyle = palette.line;
  ctx.lineWidth = 1.5;

  ctx.beginPath();
  ctx.roundRect(x, y - boxH + 4, boxW, boxH, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(text, x + padX, y - 1);
  ctx.restore();
}
