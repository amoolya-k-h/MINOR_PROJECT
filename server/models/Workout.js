const mongoose = require('mongoose');

const feedbackItemSchema = new mongoose.Schema(
  {
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    status: {
      type: String,
      enum: ['good', 'warning', 'error'],
      default: 'good',
    },
    count: {
      type: Number,
      default: 1,
      min: 1,
    },
  },
  { _id: false }
);

const mistakeSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, trim: true, maxlength: 60 },
    label: { type: String, required: true, trim: true, maxlength: 120 },
    count: { type: Number, required: true, min: 1, default: 1 },
  },
  { _id: false }
);

const repScoreSchema = new mongoose.Schema(
  {
    repNumber: { type: Number, required: true, min: 1 },
    score: { type: Number, required: true, min: 0, max: 100 },
    isCorrect: { type: Boolean, required: true },
    minAngle: { type: Number, min: 0, max: 180 },
    mistakes: { type: [String], default: [] },
  },
  { _id: false }
);

const workoutSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required.'],
      index: true,
    },
    exerciseType: {
      type: String,
      required: [true, 'Exercise type is required.'],
      enum: {
        values: ['squats', 'push-ups', 'bicep-curls'],
        message: 'Exercise must be squats, push-ups, or bicep-curls.',
      },
      index: true,
    },
    totalReps: {
      type: Number,
      required: true,
      min: [0, 'Total repetitions cannot be negative.'],
      max: [10000, 'Total repetitions value is unrealistic.'],
    },
    correctReps: {
      type: Number,
      required: true,
      min: [0, 'Correct repetitions cannot be negative.'],
      max: [10000, 'Correct repetitions value is unrealistic.'],
    },
    incorrectReps: {
      type: Number,
      required: true,
      min: [0, 'Incorrect repetitions cannot be negative.'],
      max: [10000, 'Incorrect repetitions value is unrealistic.'],
    },
    duration: {
      type: Number,
      required: true,
      min: [0, 'Duration cannot be negative.'],
      max: [86400, 'Duration cannot exceed 24 hours.'],
    },
    formAccuracy: {
      type: Number,
      required: true,
      min: [0, 'Form accuracy cannot be negative.'],
      max: [100, 'Form accuracy cannot exceed 100.'],
    },
    formScore: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    mistakes: {
      type: [mistakeSchema],
      default: [],
    },
    repScores: {
      type: [repScoreSchema],
      default: [],
    },
    feedbackSummary: {
      type: [feedbackItemSchema],
      default: [],
    },
    clientSessionId: {
      type: String,
      trim: true,
      maxlength: 120,
    },
    completedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

workoutSchema.index({ userId: 1, completedAt: -1 });
workoutSchema.index({ userId: 1, exerciseType: 1, completedAt: -1 });
workoutSchema.index(
  { userId: 1, clientSessionId: 1 },
  { unique: true, sparse: true }
);

module.exports = mongoose.model('Workout', workoutSchema);
