import { Router } from 'express';
import {
  getNotifications,
  markAsRead,
  markAllRead,
  getUnreadCount,
  broadcastNotification,
} from '../controllers/notification.controller.js';
import { protect, authorize } from '../middleware/auth.js';

const router = Router();

router.use(protect);

router.post('/broadcast', authorize('admin'), broadcastNotification);
router.get('/', getNotifications);
router.get('/unread-count', getUnreadCount);
router.put('/read-all', markAllRead);
router.put('/:id/read', markAsRead);

export default router;
