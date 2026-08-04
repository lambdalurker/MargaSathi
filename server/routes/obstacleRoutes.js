import express from 'express';
import { getObstacles, getMyObstacles, createObstacle, updateObstacle, deleteObstacle } from '../controllers/obstacleController.js';
import { authMiddleware } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/', getObstacles);
router.get('/my', authMiddleware, getMyObstacles);
router.post('/', authMiddleware, createObstacle);
router.put('/:id', authMiddleware, updateObstacle);
router.delete('/:id', authMiddleware, deleteObstacle);

export default router;
