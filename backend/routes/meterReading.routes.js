import { Router } from 'express';
import { body } from 'express-validator';
import {
  addReading,
  getReadings,
  getConsumerReadings,
  updateReading,
  getReadingHistory,
  getDueReadings,
  getUnbilledReadings,
} from '../controllers/meterReading.controller.js';
import { protect, authorize } from '../middleware/auth.js';
import validate from '../middleware/validate.js';

const router = Router();

router.use(protect);

router.post(
  '/',
  authorize('admin', 'employee'),
  [
    body('consumerId').notEmpty().withMessage('Consumer ID is required'),
    body('previousReading').optional({ checkFalsy: true }).isNumeric().withMessage('Previous reading must be a number'),
    body('currentReading').isNumeric().withMessage('Current reading must be a number'),
    body('currentReading').isFloat({ min: 0 }).withMessage('Reading cannot be negative'),
    body('month').optional().isInt({ min: 1, max: 12 }).withMessage('Month must be between 1 and 12'),
    body('year').optional().isInt({ min: 2000 }).withMessage('Valid year is required'),
  ],
  validate,
  addReading
);

router.get('/', authorize('admin', 'employee'), getReadings);
router.get('/due', authorize('admin', 'employee'), getDueReadings);
router.get('/unbilled', authorize('admin'), getUnbilledReadings);
router.get('/consumer/:consumerId', getConsumerReadings);
router.get('/history/:consumerId', getReadingHistory);
router.put('/:id', authorize('admin', 'employee'), updateReading);

export default router;
