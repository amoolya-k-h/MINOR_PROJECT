const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Workout = require('../models/Workout');
const { TOKEN_COOKIE_NAME } = require('../middleware/authMiddleware');

const getCookieOptions = (rememberMe = false) => {
  const isProd = process.env.NODE_ENV === 'production';
  const maxAgeMs = rememberMe
    ? 30 * 24 * 60 * 60 * 1000
    : 24 * 60 * 60 * 1000;

  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    maxAge: maxAgeMs,
    path: '/',
  };
};

const signToken = (userId, rememberMe = false) => {
  if (!process.env.JWT_SECRET) {
    const err = new Error('Server configuration error: JWT_SECRET is not set.');
    err.statusCode = 500;
    throw err;
  }
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: rememberMe ? '30d' : '1d',
  });
};

const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const register = async (req, res, next) => {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const email =
      typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const confirmPassword =
      typeof req.body.confirmPassword === 'string'
        ? req.body.confirmPassword
        : undefined;

    if (!name || name.length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Full name must be at least 2 characters.',
      });
    }
    if (!email || !isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address.',
      });
    }
    if (!password || password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long.',
      });
    }
    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'Passwords do not match.',
      });
    }

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        success: false,
        message: 'Server configuration error: JWT_SECRET is not set.',
      });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
      });
    }

    const user = await User.create({ name, email, password });
    const token = signToken(user._id, false);
    res.cookie(TOKEN_COOKIE_NAME, token, getCookieOptions(false));

    return res.status(201).json({
      success: true,
      message: 'Account created successfully.',
      user: user.toJSON(),
    });
  } catch (err) {
    return next(err);
  }
};

const login = async (req, res, next) => {
  try {
    const email =
      typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const rememberMe = Boolean(req.body.rememberMe);

    if (!email || !isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address.',
      });
    }
    if (!password) {
      return res.status(400).json({
        success: false,
        message: 'Password is required.',
      });
    }

    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const token = signToken(user._id, rememberMe);
    res.cookie(TOKEN_COOKIE_NAME, token, getCookieOptions(rememberMe));

    return res.status(200).json({
      success: true,
      message: 'Logged in successfully.',
      user: user.toJSON(),
    });
  } catch (err) {
    return next(err);
  }
};

const logout = (_req, res) => {
  const isProd = process.env.NODE_ENV === 'production';
  res.clearCookie(TOKEN_COOKIE_NAME, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/',
  });

  return res.status(200).json({
    success: true,
    message: 'Logged out successfully.',
  });
};

const getMe = (req, res) => {
  return res.status(200).json({
    success: true,
    user: req.user,
  });
};

const getProfile = async (req, res, next) => {
  try {
    const [summary] = await Workout.aggregate([
      { $match: { userId: req.user._id } },
      {
        $group: {
          _id: null,
          totalWorkouts: { $sum: 1 },
          totalReps: { $sum: '$totalReps' },
          totalCorrectReps: { $sum: '$correctReps' },
          totalDuration: { $sum: '$duration' },
          avgFormScore: { $avg: '$formScore' },
          bestReps: { $max: '$totalReps' },
          bestAccuracy: { $max: '$formAccuracy' },
          bestScore: { $max: '$formScore' },
        },
      },
    ]);

    const perExerciseBest = await Workout.aggregate([
      { $match: { userId: req.user._id } },
      {
        $group: {
          _id: '$exerciseType',
          bestReps: { $max: '$totalReps' },
          bestAccuracy: { $max: '$formAccuracy' },
          bestScore: { $max: '$formScore' },
        },
      },
    ]);

    const totalWorkouts = summary?.totalWorkouts || 0;
    const totalReps = summary?.totalReps || 0;
    const totalCorrectReps = summary?.totalCorrectReps || 0;
    const totalDuration = summary?.totalDuration || 0;
    const averageFormAccuracy =
      totalReps > 0 ? Math.round((totalCorrectReps / totalReps) * 100) : 0;

    return res.status(200).json({
      success: true,
      user: req.user,
      stats: {
        totalWorkouts,
        totalReps,
        totalCorrectReps,
        totalDuration,
        averageFormAccuracy,
        averageFormScore: totalWorkouts > 0 ? Math.round(summary?.avgFormScore || averageFormAccuracy) : 0,
      },
      personalBests: {
        overallBestReps: summary?.bestReps || 0,
        overallBestAccuracy: summary?.bestAccuracy || 0,
        overallBestScore: summary?.bestScore || 0,
        byExercise: perExerciseBest.map((item) => ({
          exerciseType: item._id,
          bestReps: item.bestReps || 0,
          bestAccuracy: item.bestAccuracy || 0,
          bestScore: item.bestScore || 0,
        })),
      },
    });
  } catch (err) {
    return next(err);
  }
};

const updateProfile = async (req, res, next) => {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : undefined;
    const currentPassword =
      typeof req.body.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword =
      typeof req.body.newPassword === 'string' ? req.body.newPassword : '';
    const confirmNewPassword =
      typeof req.body.confirmNewPassword === 'string'
        ? req.body.confirmNewPassword
        : undefined;

    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    if (name !== undefined) {
      if (name.length < 2 || name.length > 80) {
        return res.status(400).json({
          success: false,
          message: 'Name must be between 2 and 80 characters.',
        });
      }
      user.name = name;
    }

    // Safe goals update
    if (req.body.goals && typeof req.body.goals === 'object') {
      const dailyReps = Number(req.body.goals.dailyReps);
      const weeklyWorkouts = Number(req.body.goals.weeklyWorkouts);
      if (Number.isFinite(dailyReps)) {
        if (dailyReps < 5 || dailyReps > 1000) {
          return res.status(400).json({
            success: false,
            message: 'Daily repetition goal must be between 5 and 1000.',
          });
        }
        user.goals.dailyReps = Math.round(dailyReps);
      }
      if (Number.isFinite(weeklyWorkouts)) {
        if (weeklyWorkouts < 1 || weeklyWorkouts > 21) {
          return res.status(400).json({
            success: false,
            message: 'Weekly workout goal must be between 1 and 21.',
          });
        }
        user.goals.weeklyWorkouts = Math.round(weeklyWorkouts);
      }
    }

    // Safe privacy / leaderboard preferences (never touches achievements, streak, or scores!)
    if (typeof req.body.leaderboardOptIn === 'boolean') {
      user.leaderboardOptIn = req.body.leaderboardOptIn;
    }
    if (typeof req.body.shareStats === 'boolean') {
      user.shareStats = req.body.shareStats;
    }
    if (typeof req.body.displayName === 'string') {
      user.displayName = req.body.displayName.trim().slice(0, 40);
    }

    if (newPassword || currentPassword) {
      if (!currentPassword) {
        return res.status(400).json({
          success: false,
          message: 'Current password is required to set a new password.',
        });
      }
      const isMatch = await user.comparePassword(currentPassword);
      if (!isMatch) {
        return res.status(400).json({
          success: false,
          message: 'Current password is incorrect.',
        });
      }
      if (!newPassword || newPassword.length < 6) {
        return res.status(400).json({
          success: false,
          message: 'New password must be at least 6 characters long.',
        });
      }
      if (confirmNewPassword !== undefined && newPassword !== confirmNewPassword) {
        return res.status(400).json({
          success: false,
          message: 'New passwords do not match.',
        });
      }
      user.password = newPassword;
    }

    await user.save();

    return res.status(200).json({
      success: true,
      message: newPassword
        ? 'Profile and password updated successfully.'
        : 'Profile updated successfully.',
      user: user.toJSON(),
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  register,
  login,
  logout,
  getMe,
  getProfile,
  updateProfile,
};
