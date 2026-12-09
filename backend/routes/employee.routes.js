import { Router } from 'express';
import Consumer from '../models/Consumer.js';
import MeterReading from '../models/MeterReading.js';
import Complaint from '../models/Complaint.js';
import { protect, authorize } from '../middleware/auth.js';

const router = Router();
router.use(protect, authorize('employee', 'admin'));

// Numbers for the employee dashboard: everything is counted from real records.
router.get('/summary', async (req, res, next) => {
  try {
    const now = new Date();
    const month = now.getMonth() + 1;
    const year = now.getFullYear();
    const me = req.user._id;

    const [totalActive, doneConsumers, myReadings, openMine, unassigned, resolvedByMe] = await Promise.all([
      Consumer.countDocuments({ status: 'active' }),
      MeterReading.distinct('consumer', { month, year }),
      MeterReading.countDocuments({ month, year, recordedBy: me }),
      Complaint.countDocuments({ assignedTo: me, status: { $in: ['assigned', 'in_progress'] } }),
      Complaint.countDocuments({ status: 'pending', $or: [{ assignedTo: null }, { assignedTo: { $exists: false } }] }),
      Complaint.countDocuments({ assignedTo: me, status: { $in: ['resolved', 'closed'] }, resolvedAt: { $gte: new Date(year, month - 1, 1) } }),
    ]);

    res.json({
      success: true,
      data: {
        month, year, totalActive,
        readingsDone: Math.min(doneConsumers.length, totalActive),
        readingsDue: Math.max(totalActive - doneConsumers.length, 0),
        myReadings, openComplaints: openMine, unassignedComplaints: unassigned, resolvedThisMonth: resolvedByMe,
      },
    });
  } catch (err) { next(err); }
});

export default router;
