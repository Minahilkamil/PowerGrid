import { canAccessConsumer, forbidden } from '../utils/access.js';
import Bill from '../models/Bill.js';
import MeterReading from '../models/MeterReading.js';
import Consumer from '../models/Consumer.js';
import { calculateBill, LATE_FEE } from '../utils/billCalculator.js';
import sendNotification from '../utils/sendNotification.js';
import { tariffFor } from '../utils/tariff.js';

// @desc    Generate a bill from a meter reading
// @route   POST /api/bills/generate
// @access  Private/Admin|Employee
// Creates one bill from a meter reading using the tariff of the consumer's connection type.
const createBillFromReading = async (reading, dueDate, userId) => {
  const tariff = await tariffFor(reading.consumer.connectionType);
  const { baseAmount, fuelAdjustment, serviceTax, meterRent, totalAmount, breakdown } = calculateBill(reading.unitsConsumed, tariff);
  const billDueDate = dueDate ? new Date(dueDate) : new Date(Date.now() + 15 * 24 * 60 * 60 * 1000); // 15 days from now

  const bill = await Bill.create({
    consumer: reading.consumer._id,
    meterReading: reading._id,
    meterNumber: reading.meterNumber,
    month: reading.month,
    year: reading.year,
    unitsConsumed: reading.unitsConsumed,
    baseAmount, fuelAdjustment, serviceTax, meterRent, breakdown,
    lateFee: 0,
    totalAmount,
    status: 'pending',
    dueDate: billDueDate,
    generatedBy: userId,
  });

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  await sendNotification(
    reading.consumer._id,
    'New bill generated',
    `Your electricity bill for ${monthNames[reading.month - 1]} ${reading.year} is ready. Amount due: PKR ${totalAmount}. Due date: ${billDueDate.toDateString()}.`,
    'bill_generated'
  );
  return bill;
};

// @desc    Generate a bill from one meter reading
// @route   POST /api/bills/generate
// @access  Private/Admin
export const generateBill = async (req, res, next) => {
  try {
    const { readingId, dueDate } = req.body;
    const reading = await MeterReading.findById(readingId).populate('consumer');
    if (!reading) return res.status(404).json({ success: false, message: 'Meter reading not found' });
    if (await Bill.findOne({ meterReading: readingId })) {
      return res.status(400).json({ success: false, message: 'Bill already generated for this reading' });
    }
    const bill = await createBillFromReading(reading, dueDate, req.user._id);
    res.status(201).json({ success: true, data: bill });
  } catch (error) {
    next(error);
  }
};

// @desc    Generate bills for every reading that has none yet (optionally only one month)
// @route   POST /api/bills/generate-all
// @access  Private/Admin
export const generateAllBills = async (req, res, next) => {
  try {
    const { month, year, dueDate } = req.body || {};
    const billed = await Bill.distinct('meterReading');
    const filter = { _id: { $nin: billed } };
    if (month) filter.month = Number(month);
    if (year) filter.year = Number(year);
    const readings = await MeterReading.find(filter).populate('consumer');

    let created = 0;
    for (const reading of readings) {
      if (!reading.consumer) continue;
      await createBillFromReading(reading, dueDate, req.user._id);
      created++;
    }
    res.status(201).json({ success: true, created, message: created ? `${created} bill(s) generated` : 'No readings are waiting to be billed' });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all bills (paginated + filterable)
// @route   GET /api/bills
// @access  Private/Admin|Employee
export const getBills = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const skip = (page - 1) * limit;

    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.month) filter.month = parseInt(req.query.month, 10);
    if (req.query.year) filter.year = parseInt(req.query.year, 10);
    if (req.query.consumer) filter.consumer = req.query.consumer;
    if (req.query.meterNumber) filter.meterNumber = req.query.meterNumber;

    const [bills, total] = await Promise.all([
      Bill.find(filter)
        .populate('consumer', 'fullName meterNumber email')
        .populate('generatedBy', 'name')
        .skip(skip)
        .limit(limit)
        .sort({ createdAt: -1 }),
      Bill.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      count: bills.length,
      total,
      page,
      pages: Math.ceil(total / limit),
      data: bills,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single bill
// @route   GET /api/bills/:id
// @access  Private
export const getBill = async (req, res, next) => {
  try {
    const bill = await Bill.findById(req.params.id)
      .populate('consumer', 'fullName meterNumber email phone address cnic connectionType')
      .populate('meterReading', 'previousReading currentReading readingDate')
      .populate('generatedBy', 'name');

    if (!bill) {
      return res.status(404).json({ success: false, message: 'Bill not found' });
    }

    if (!(await canAccessConsumer(req.user, bill.consumer?._id))) return forbidden(res);

    res.status(200).json({ success: true, data: bill });
  } catch (error) {
    next(error);
  }
};

// @desc    Get bills for a specific consumer
// @route   GET /api/bills/consumer/:consumerId
// @access  Private
export const getConsumerBills = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const skip = (page - 1) * limit;

    if (!(await canAccessConsumer(req.user, req.params.consumerId))) return forbidden(res);

    const filter = { consumer: req.params.consumerId };
    if (req.query.status) filter.status = req.query.status;

    const [bills, total] = await Promise.all([
      Bill.find(filter)
        .skip(skip)
        .limit(limit)
        .sort({ year: -1, month: -1 }),
      Bill.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      count: bills.length,
      total,
      page,
      pages: Math.ceil(total / limit),
      data: bills,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Mark overdue bills (bills past due date that are still pending)
// @route   PUT /api/bills/mark-overdue
// @access  Private/Admin|Employee
export const markOverdue = async (req, res, next) => {
  try {
    const overdue = await Bill.find({ status: 'pending', dueDate: { $lt: new Date() } }).populate('consumer', 'connectionType');
    const tariffs = {};
    let modifiedCount = 0;

    for (const bill of overdue) {
      const type = bill.consumer?.connectionType || 'residential';
      tariffs[type] = tariffs[type] || (await tariffFor(type));
      const fee = tariffs[type].lateFee ?? LATE_FEE;
      bill.status = 'overdue';
      bill.lateFee = (bill.lateFee || 0) + fee;
      bill.totalAmount = parseFloat(((bill.totalAmount || 0) + fee).toFixed(2));
      await bill.save();
      modifiedCount++;
      if (bill.consumer) {
        await sendNotification(bill.consumer._id, 'Bill overdue',
          `Your bill ${bill.billNumber || ''} is past its due date. A late fee of PKR ${fee} was added. New total: PKR ${bill.totalAmount}.`, 'payment_reminder');
      }
    }

    res.status(200).json({ success: true, message: `${modifiedCount} bill(s) marked as overdue`, modifiedCount });
  } catch (error) {
    next(error);
  }
};

// @desc    Get bill data formatted for PDF generation
// @route   GET /api/bills/:id/download
// @access  Private
export const downloadBill = async (req, res, next) => {
  try {
    const bill = await Bill.findById(req.params.id)
      .populate('consumer', 'fullName meterNumber email phone address cnic connectionType installationDate')
      .populate('meterReading', 'previousReading currentReading readingDate')
      .populate('generatedBy', 'name');

    if (!bill) {
      return res.status(404).json({ success: false, message: 'Bill not found' });
    }

    if (!(await canAccessConsumer(req.user, bill.consumer?._id))) return forbidden(res);

    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'];

    const billData = {
      billId: bill._id,
      billNumber: `BILL-${bill.year}-${String(bill.month).padStart(2, '0')}-${bill._id.toString().slice(-6).toUpperCase()}`,
      consumer: {
        name: bill.consumer.fullName,
        cnic: bill.consumer.cnic,
        email: bill.consumer.email,
        phone: bill.consumer.phone,
        address: bill.consumer.address,
        meterNumber: bill.consumer.meterNumber,
        connectionType: bill.consumer.connectionType,
      },
      billing: {
        month: monthNames[bill.month - 1],
        year: bill.year,
        previousReading: bill.meterReading?.previousReading,
        currentReading: bill.meterReading?.currentReading,
        readingDate: bill.meterReading?.readingDate,
        unitsConsumed: bill.unitsConsumed,
      },
      charges: {
        baseAmount: bill.baseAmount,
        fuelAdjustment: bill.fuelAdjustment,
        serviceTax: bill.serviceTax,
        meterRent: bill.meterRent,
        lateFee: bill.lateFee,
        totalAmount: bill.totalAmount,
      },
      status: bill.status,
      dueDate: bill.dueDate,
      paidDate: bill.paidDate,
      generatedAt: bill.createdAt,
    };

    res.status(200).json({ success: true, data: billData });
  } catch (error) {
    next(error);
  }
};
