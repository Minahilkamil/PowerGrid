import User from '../models/User.js';
import sendNotification from '../utils/sendNotification.js';
import Complaint from '../models/Complaint.js';
import Consumer from '../models/Consumer.js';

// @desc    Register a new complaint
// @route   POST /api/complaints
// @access  Private/Consumer
export const registerComplaint = async (req, res, next) => {
  try {
    const consumer = await Consumer.findOne({ user: req.user._id });
    if (!consumer) {
      return res.status(404).json({ success: false, message: 'Consumer not found' });
    }

    const { title, description, category, priority, images } = req.body;

    const complaint = await Complaint.create({
      consumer: consumer._id,
      title,
      description,
      category,
      priority,
      images,
    });

    res.status(201).json({
      success: true,
      data: complaint,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get consumer's own complaints
// @route   GET /api/complaints/me
// @access  Private/Consumer
export const getMyComplaints = async (req, res, next) => {
  try {
    const consumer = await Consumer.findOne({ user: req.user._id });
    if (!consumer) {
      return res.status(404).json({ success: false, message: 'Consumer not found' });
    }

    const complaints = await Complaint.find({ consumer: consumer._id }).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      data: complaints,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all complaints (Admin/Employee)
// @route   GET /api/complaints
// @access  Private/Admin|Employee
export const getComplaints = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = Math.min(parseInt(req.query.limit, 10) || 10, 100);
    const skip = (page - 1) * limit;

    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.category) filter.category = req.query.category;

    if (req.query.assignedTo === 'me') {
      filter.assignedTo = req.user._id;
    } else if (req.user.role === 'employee') {
      // Staff see their own complaints plus unassigned ones they can pick up
      filter.$or = [{ assignedTo: req.user._id }, { assignedTo: null }, { assignedTo: { $exists: false } }];
    } else if (req.query.assignedTo === 'none') {
      filter.assignedTo = null;
    }

    const [complaints, total] = await Promise.all([
      Complaint.find(filter)
        .populate('consumer', 'fullName meterNumber phone area address')
        .populate('assignedTo', 'name')
        .skip(skip)
        .limit(limit)
        .sort({ createdAt: -1 }),
      Complaint.countDocuments(filter),
    ]);

    res.status(200).json({ success: true, total, page, pages: Math.ceil(total / limit), data: complaints });
  } catch (error) {
    next(error);
  }
};

// @desc    Update complaint status/resolution
// @route   PUT /api/complaints/:id
// @access  Private/Admin|Employee
const STATUS_LABEL = { pending: 'received', assigned: 'assigned to a technician', in_progress: 'being worked on', resolved: 'resolved', closed: 'closed' };

export const updateComplaint = async (req, res, next) => {
  try {
    const { status, assignedTo, resolutionNotes, expectedResolutionTime } = req.body;
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) return res.status(404).json({ success: false, message: 'Complaint not found' });

    const isAdmin = req.user.role === 'admin';
    const mine = String(complaint.assignedTo || '') === String(req.user._id);

    if (status && !Object.keys(STATUS_LABEL).includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' });
    }

    if (!isAdmin) {
      // Staff can work on what is assigned to them, or pick up an unassigned complaint for themselves
      const claiming = !complaint.assignedTo && (!assignedTo || String(assignedTo) === String(req.user._id));
      if (!mine && !claiming) {
        return res.status(403).json({ success: false, message: 'This complaint is assigned to someone else' });
      }
      if (assignedTo && String(assignedTo) !== String(req.user._id)) {
        return res.status(403).json({ success: false, message: 'Only an admin can assign complaints to other staff' });
      }
    }

    if (assignedTo) {
      const staff = await User.findOne({ _id: assignedTo, role: 'employee', approvalStatus: 'approved', isActive: true });
      if (!staff) return res.status(400).json({ success: false, message: 'Choose an approved, active employee' });
      complaint.assignedTo = staff._id;
      if (!status && complaint.status === 'pending') complaint.status = 'assigned';
    }

    const previousStatus = complaint.status;
    if (status) {
      complaint.status = status;
      complaint.resolvedAt = ['resolved', 'closed'].includes(status) ? complaint.resolvedAt || new Date() : undefined;
    }
    if (resolutionNotes !== undefined) complaint.resolutionNotes = resolutionNotes;
    if (expectedResolutionTime) complaint.expectedResolutionTime = expectedResolutionTime;

    await complaint.save();

    if (complaint.status !== previousStatus) {
      await sendNotification(
        complaint.consumer,
        'Complaint update',
        `Your complaint ${complaint.complaintId} is now ${STATUS_LABEL[complaint.status]}.${resolutionNotes ? ` Note: ${resolutionNotes}` : ''}`,
        'complaint_update'
      );
    }

    await complaint.populate([{ path: 'consumer', select: 'fullName email' }, { path: 'assignedTo', select: 'name' }]);
    res.status(200).json({ success: true, data: complaint });
  } catch (error) {
    next(error);
  }
};
