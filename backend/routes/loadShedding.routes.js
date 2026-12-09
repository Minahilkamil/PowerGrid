import { Router } from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { listSchedules, createSchedule, updateSchedule, deleteSchedule } from '../controllers/loadShedding.controller.js';

const router = Router();
router.use(protect);

router.get('/', listSchedules); // everyone signed in can see what is planned
router.post('/', authorize('admin'), createSchedule);
router.put('/:id', authorize('admin'), updateSchedule);
router.delete('/:id', authorize('admin'), deleteSchedule);

export default router;
