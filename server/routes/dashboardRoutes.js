const express = require('express');
const {
  getStats,
  getAnalytics,
  getInsights,
  getCalendar,
  getLeaderboard,
} = require('../controllers/dashboardController');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authMiddleware);

router.get('/stats', getStats);
router.get('/analytics', getAnalytics);
router.get('/insights', getInsights);
router.get('/calendar', getCalendar);
router.get('/leaderboard', getLeaderboard);

module.exports = router;
