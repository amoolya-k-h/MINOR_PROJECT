import { jsPDF } from 'jspdf';

const EXERCISE_LABELS = {
  squats: 'Squats',
  'push-ups': 'Push-ups',
  'bicep-curls': 'Bicep Curls',
};

const formatDuration = (seconds = 0) => {
  const s = Math.max(0, Math.round(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
};

/**
 * Generates and downloads a professionally formatted FitVision AI PDF report
 * from real MongoDB workout records and optional previous-session comparison.
 */
export function downloadWorkoutReport({ workout, previousWorkout = null, userName = 'Athlete' }) {
  if (!workout) return;

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 44;
  const contentWidth = pageWidth - margin * 2;
  const exerciseLabel = EXERCISE_LABELS[workout.exerciseType] || workout.exerciseType;
  const formScore = workout.formScore ?? workout.formAccuracy ?? 0;

  // Header Banner
  doc.setFillColor(11, 15, 13);
  doc.rect(0, 0, pageWidth, 108, 'F');
  doc.setFillColor(163, 230, 53);
  doc.rect(0, 104, pageWidth, 4, 'F');

  doc.setTextColor(163, 230, 53);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('FITVISION AI  |  PERSONAL AI GYM TRAINER', margin, 38);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(22);
  doc.text(`${exerciseLabel} Workout Report`, margin, 68);

  doc.setTextColor(161, 161, 170);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const dateStr = new Date(workout.completedAt).toLocaleString('en-US', {
    weekday: 'short',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
  doc.text(`Athlete: ${userName}   •   Date: ${dateStr}`, margin, 89);

  let y = 136;

  // Summary KPI Boxes
  const kpis = [
    { label: 'TOTAL REPS', value: String(workout.totalReps ?? 0) },
    { label: 'CORRECT REPS', value: String(workout.correctReps ?? 0) },
    { label: 'INCORRECT REPS', value: String(workout.incorrectReps ?? 0) },
    { label: 'DURATION', value: formatDuration(workout.duration) },
    { label: 'FORM ACCURACY', value: `${workout.formAccuracy ?? 0}%` },
    { label: 'FORM SCORE', value: `${formScore}/100` },
  ];

  const boxGap = 10;
  const cols = 3;
  const boxW = (contentWidth - boxGap * (cols - 1)) / cols;
  const boxH = 58;

  kpis.forEach((kpi, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = margin + col * (boxW + boxGap);
    const by = y + row * (boxH + boxGap);

    doc.setFillColor(244, 246, 245);
    doc.roundedRect(x, by, boxW, boxH, 6, 6, 'F');
    doc.setDrawColor(212, 220, 215);
    doc.roundedRect(x, by, boxW, boxH, 6, 6, 'S');

    doc.setTextColor(82, 92, 86);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(kpi.label, x + 12, by + 20);

    doc.setTextColor(15, 23, 19);
    doc.setFontSize(17);
    doc.text(kpi.value, x + 12, by + 44);
  });

  y += boxH * 2 + boxGap + 30;

  // Previous Session Comparison
  doc.setTextColor(15, 23, 19);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('Comparison With Previous Session', margin, y);
  y += 14;

  doc.setDrawColor(220, 226, 222);
  doc.line(margin, y, pageWidth - margin, y);
  y += 18;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  if (previousWorkout) {
    const prevDate = new Date(previousWorkout.completedAt).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    const accDiff = (workout.formAccuracy ?? 0) - (previousWorkout.formAccuracy ?? 0);
    const repDiff = (workout.totalReps ?? 0) - (previousWorkout.totalReps ?? 0);
    const scoreDiff = formScore - (previousWorkout.formScore ?? previousWorkout.formAccuracy ?? 0);

    doc.setTextColor(55, 65, 60);
    doc.text(`Previous ${exerciseLabel} session (${prevDate}): ${previousWorkout.totalReps} reps, ${previousWorkout.formAccuracy}% accuracy, ${previousWorkout.formScore ?? previousWorkout.formAccuracy ?? 0}/100 form score.`, margin, y);
    y += 18;
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(accDiff >= 0 ? 77 : 185, accDiff >= 0 ? 124 : 28, accDiff >= 0 ? 15 : 28);
    doc.text(
      `Change: Reps ${repDiff >= 0 ? '+' : ''}${repDiff}   |   Accuracy ${accDiff >= 0 ? '+' : ''}${accDiff}%   |   Form Score ${scoreDiff >= 0 ? '+' : ''}${scoreDiff}`,
      margin,
      y
    );
  } else {
    doc.setTextColor(100, 110, 105);
    doc.text(`No earlier ${exerciseLabel} session available for comparison yet.`, margin, y);
  }

  y += 32;

  // Detected Mistakes
  doc.setTextColor(15, 23, 19);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('Detected Posture Mistakes', margin, y);
  y += 14;
  doc.setDrawColor(220, 226, 222);
  doc.line(margin, y, pageWidth - margin, y);
  y += 18;

  const mistakes = Array.isArray(workout.mistakes) ? workout.mistakes : [];
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  if (mistakes.length === 0) {
    doc.setTextColor(55, 65, 60);
    doc.text('No recurring posture mistakes were flagged in this session.', margin, y);
    y += 18;
  } else {
    mistakes.slice(0, 8).forEach((m) => {
      doc.setTextColor(153, 27, 27);
      doc.text(`•  ${m.label} — detected ${m.count} time${m.count > 1 ? 's' : ''}`, margin + 4, y);
      y += 16;
    });
  }

  y += 16;

  // Performance Feedback Summary
  doc.setTextColor(15, 23, 19);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('AI Performance Summary', margin, y);
  y += 14;
  doc.setDrawColor(220, 226, 222);
  doc.line(margin, y, pageWidth - margin, y);
  y += 18;

  const feedback = Array.isArray(workout.feedbackSummary) ? workout.feedbackSummary : [];
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  if (feedback.length === 0) {
    doc.setTextColor(100, 110, 105);
    doc.text(
      workout.totalReps > 0
        ? `You completed ${workout.totalReps} repetitions with ${workout.formAccuracy}% form accuracy.`
        : 'No completed repetitions were recorded in this session.',
      margin,
      y
    );
  } else {
    feedback.slice(0, 8).forEach((item) => {
      if (y > 760) return;
      doc.setTextColor(55, 65, 60);
      doc.text(`•  ${item.message} (×${item.count})`, margin + 4, y);
      y += 15;
    });
  }

  // Footer
  doc.setDrawColor(220, 226, 222);
  doc.line(margin, 780, pageWidth - margin, 780);
  doc.setTextColor(120, 128, 124);
  doc.setFontSize(8.5);
  doc.text(
    'Generated by FitVision AI. Form scores and posture guidance are estimates for general fitness use, not medical advice.',
    margin,
    798
  );

  const safeDate = new Date(workout.completedAt).toISOString().slice(0, 10);
  doc.save(`FitVision_${workout.exerciseType}_${safeDate}.pdf`);
}
