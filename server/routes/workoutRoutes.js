const express = require('express');
const {
  createWorkout,
  getWorkouts,
  getWorkoutById,
  deleteWorkout,
} = require('../controllers/workoutController');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authMiddleware);

router.post('/', createWorkout);
router.get('/', getWorkouts);
router.get('/:id', getWorkoutById);
router.delete('/:id', deleteWorkout);

module.exports = router;
