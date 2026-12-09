import MeterReading from '../models/MeterReading.js';
import Consumer from '../models/Consumer.js';
import Bill from '../models/Bill.js';

// @desc    Add a meter reading
// @route   POST /api/meter-readings
// @access  Private/Admin|Employee
export const addReading = async (req, res, next) => {
  try {
    const { consumerId, notes } = req.body;
    const now = new Date();
    const month = Number(req.body.month) || now.getMonth() + 1;
    const year = Number(req.body.year) || now.getFullYear();
    const currentReading = Number(req.body.currentReading);

    const consumer = await Consumer.findById(consumerId);
    if (!consumer) return res.status(404).json({ success: false, message: 'Consumer not found' });
    if (consumer.status !== 'active') {
      return res.status(400).json({ success: false, message: 'This consumer account is not active' });
    }

    // The previous reading is the last one on record. Only an admin may override it
    // (field staff cannot change the starting point of a bill).
    let previousReading = Number(req.body.previousReading);
    if (req.user.role !== 'admin' || req.body.previousReading === undefined || req.body.previousReading === '' || Number.isNaN(previousReading)) {
      const last = await MeterReading.findOne({ consumer: consumerId }).sort({ year: -1, month: -1, createdAt: -1 });
      previousReading = last ? last.currentReading : 0;
    }

    if (currentReading < previousReading) {
      return res.status(400).json({
        success: false,
        message: `Current reading (${currentReading}) cannot be lower than the previous reading (${previousReading})`,
      });
    }

    const existing = await MeterReading.findOne({ consumer: consumerId, month, year });
    if (existing) {
      return res.status(400).json({ success: false, message: `A reading for ${month}/${year} already exists for this consumer` });
    }

    const reading = await MeterReading.create({
      consumer: consumerId,
      meterNumber: consumer.meterNumber,
      previousReading,
      currentReading,
      readingDate: req.body.readingDate || Date.now(),
      month,
      year,
      recordedBy: req.user._id,
      notes,
    });

    res.status(201).json({ success: true, data: reading });
  } catch (error) {
    next(error);
  }
};

// @desc    Active consumers that still have no reading for a month (default: this month)
// @route   GET /api/meter-readings/due
// @access  Private/Admin|Employee
export const getDueReadings = async (req, res, next) => {
  try {
    const now = new Date();
    const month = Number(req.query.month) || now.getMonth() + 1;
    const year = Number(req.query.year) || now.getFullYear();

    const [done, totalActive] = await Promise.all([
      MeterReading.distinct('consumer', { month, year }),
      Consumer.countDocuments({ status: 'active' }),
    ]);

    const due = await Consumer.find({ status: 'active', _id: { $nin: done } })
      .select('fullName meterNumber area address connectionType')
      .sort({ area: 1, meterNumber: 1 })
      .lean();

    // Last reading on record for each, so the form can show it as the starting point
    const last = await MeterReading.aggregate([
      { $match: { consumer: { $in: due.map((c) => c._id) } } },
      { $sort: { year: -1, month: -1, createdAt: -1 } },
      { $group: { _id: '$consumer', value: { $first: '$currentReading' }, date: { $first: '$readingDate' } } },
    ]);
    const lastBy = Object.fromEntries(last.map((l) => [String(l._id), { value: l.value, date: l.date }]));
    due.forEach((c) => { c.lastReading = lastBy[String(c._id)] || { value: 0, date: null }; });

    res.status(200).json({
      success: true,
      meta: { month, year, totalActive, due: due.length, done: totalActive - due.length < 0 ? 0 : Math.min(done.length, totalActive) },
      data: due,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Readings that have not been turned into a bill yet
// @route   GET /api/meter-readings/unbilled
// @access  Private/Admin
export const getUnbilledReadings = async (req, res, next) => {
  try {
    const billed = await Bill.distinct('meterReading');
    const readings = await MeterReading.find({ _id: { $nin: billed } })
      .populate('consumer', 'fullName meterNumber area connectionType')
      .sort({ year: -1, month: -1, createdAt: -1 })
      .limit(200);
    res.status(200).json({ success: true, count: readings.length, data: readings });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all readings (filterable)
// @route   GET /api/meter-readings
// @access  Private/Admin|Employee
export const getReadings = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const skip = (page - 1) * limit;

    const filter = {};
    if (req.query.consumer) filter.consumer = req.query.consumer;
    if (req.query.month) filter.month = parseInt(req.query.month, 10);
    if (req.query.year) filter.year = parseInt(req.query.year, 10);
    if (req.query.meterNumber) filter.meterNumber = req.query.meterNumber;
    if (req.query.mine === 'true') filter.recordedBy = req.user._id;

    const [readings, total] = await Promise.all([
      MeterReading.find(filter)
        .populate('consumer', 'fullName meterNumber area')
        .populate('recordedBy', 'name')
        .skip(skip)
        .limit(limit)
        .sort({ readingDate: -1 }),
      MeterReading.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      count: readings.length,
      total,
      page,
      pages: Math.ceil(total / limit),
      data: readings,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get readings for a specific consumer
// @route   GET /api/meter-readings/consumer/:consumerId
// @access  Private
export const getConsumerReadings = async (req, res, next) => {
  try {
    const filter = { consumer: req.params.consumerId };
    if (req.query.month) filter.month = parseInt(req.query.month, 10);
    if (req.query.year) filter.year = parseInt(req.query.year, 10);

    const readings = await MeterReading.find(filter)
      .populate('recordedBy', 'name')
      .sort({ year: -1, month: -1 });

    res.status(200).json({ success: true, count: readings.length, data: readings });
  } catch (error) {
    next(error);
  }
};

// @desc    Update a meter reading
// @route   PUT /api/meter-readings/:id
// @access  Private/Admin|Employee
export const updateReading = async (req, res, next) => {
  try {
    if (await Bill.exists({ meterReading: req.params.id })) {
      return res.status(409).json({ success: false, message: 'A bill was already generated from this reading, so it can no longer be edited' });
    }
    const { previousReading, currentReading, readingDate, notes } = req.body;

    const reading = await MeterReading.findById(req.params.id);
    if (!reading) {
      return res.status(404).json({ success: false, message: 'Reading not found' });
    }

    if (previousReading !== undefined) reading.previousReading = previousReading;
    if (currentReading !== undefined) reading.currentReading = currentReading;
    if (readingDate !== undefined) reading.readingDate = readingDate;
    if (notes !== undefined) reading.notes = notes;

    await reading.save(); // triggers pre-save to recalculate unitsConsumed

    res.status(200).json({ success: true, data: reading });
  } catch (error) {
    next(error);
  }
};

// @desc    Get reading history for a consumer (sorted chronologically)
// @route   GET /api/meter-readings/history/:consumerId
// @access  Private
export const getReadingHistory = async (req, res, next) => {
  try {
    const readings = await MeterReading.find({ consumer: req.params.consumerId })
      .sort({ year: 1, month: 1 })
      .populate('recordedBy', 'name');

    res.status(200).json({ success: true, count: readings.length, data: readings });
  } catch (error) {
    next(error);
  }
};
