// Fills the database with realistic, clearly-tagged demo data so the app can be
// shown to recruiters without touching any real accounts.
//
//   npm run demo-data              -> create the demo data (skips if it already exists)
//   npm run demo-data -- --remove  -> delete ONLY the demo data
//
// Everything it creates is tagged:
//   * demo user emails always end with "@powergrid.demo"
//   * all demo passwords are "Demo@1234"
//   * load-shedding rows it creates have a reason ending in "(demo)"
// It needs an admin to already exist (run `npm run create-admin` first) and never
// creates or changes an admin.
import 'dotenv/config';
import mongoose from 'mongoose';
import connectDB from './config/db.js';
import User from './models/User.js';
import Consumer from './models/Consumer.js';
import MeterReading from './models/MeterReading.js';
import Bill from './models/Bill.js';
import Payment from './models/Payment.js';
import Complaint from './models/Complaint.js';
import LoadShedding from './models/LoadShedding.js';
import Notification from './models/Notification.js';
import { calculateBill } from './utils/billCalculator.js';
import { tariffFor } from './utils/tariff.js';

const DEMO_DOMAIN = '@powergrid.demo';
const DEMO_PASSWORD = 'Demo@1234';
const DEMO_EMAIL_RE = /@powergrid\.demo$/i;
const REMOVE = process.argv.slice(2).includes('--remove');

// ---------------------------------------------------------------------------
// Small deterministic pseudo-random generator (mulberry32) so every run creates
// exactly the same numbers, names and dates.
// ---------------------------------------------------------------------------
const mulberry32 = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const rand = mulberry32(20261215);
const int = (min, max) => Math.floor(rand() * (max - min + 1)) + min;
const pick = (arr) => arr[Math.floor(rand() * arr.length)];

const DAY = 24 * 60 * 60 * 1000;
// Noon UTC keeps the day stable regardless of the machine's timezone.
const atNoon = (year, month, day) => new Date(Date.UTC(year, month - 1, day, 12, 0, 0));

// ---------------------------------------------------------------------------
// Definitions
// ---------------------------------------------------------------------------
const STANDARD = 'residential';

const CONSUMERS = [
  { email: 'demo.consumer@powergrid.demo', fullName: 'Hamza Siddiqui', area: 'Model Town', address: 'House 12, Block C, Model Town, Lahore', connectionType: 'residential', meter: 'MTR-DEMO-01' },
  { email: 'ayesha.khan@powergrid.demo', fullName: 'Ayesha Khan', area: 'Gulberg', address: 'House 45, Gulberg III, Lahore', connectionType: 'residential', meter: 'MTR-DEMO-02' },
  { email: 'usman.ali@powergrid.demo', fullName: 'Usman Ali', area: 'DHA Phase 5', address: 'House 8, Street 4, DHA Phase 5, Lahore', connectionType: 'commercial', meter: 'MTR-DEMO-03' },
  { email: 'fatima.noor@powergrid.demo', fullName: 'Fatima Noor', area: 'Johar Town', address: 'House 220, Block G, Johar Town, Lahore', connectionType: 'residential', meter: 'MTR-DEMO-04' },
  { email: 'zain.malik@powergrid.demo', fullName: 'Zain Malik', area: 'Iqbal Town', address: 'House 77, Karim Block, Iqbal Town, Lahore', connectionType: 'residential', meter: 'MTR-DEMO-05' },
  { email: 'hira.aslam@powergrid.demo', fullName: 'Hira Aslam', area: 'Kot Lakhpat', address: 'House 3, Industrial Estate Road, Kot Lakhpat, Lahore', connectionType: 'residential', meter: 'MTR-DEMO-06' },
  { email: 'kamran.akmal@powergrid.demo', fullName: 'Kamran Akmal', area: 'Model Town', address: 'Plot 90, Link Road, Model Town, Lahore', connectionType: 'industrial', meter: 'MTR-DEMO-07' },
  { email: 'nida.raza@powergrid.demo', fullName: 'Nida Raza', area: 'Garden Town', address: 'House 61, Garden Town, Lahore', connectionType: 'residential', meter: 'MTR-DEMO-08' },
];

// Consumers whose most recent completed month is left unpaid + overdue.
const OVERDUE_INDEXES = [2, 4];
// Consumers (on top of the demo consumer) that get a current-month reading so the
// rest stay on the employee's "readings due" list.
const CURRENT_INDEXES = [0, 1, 3, 5];

const unitsFor = (type) => (type === 'commercial' ? int(300, 900) : type === 'industrial' ? int(900, 2500) : int(80, 350));

const COMPLAINTS = [
  { ci: 0, title: 'Frequent power outages in Model Town', description: 'The power has been cutting off several times a day for the past week. Please look into it.', category: 'power_outage', priority: 'high', status: 'pending' },
  { ci: 2, title: 'Fluctuating voltage damaging equipment', description: 'Voltage keeps spiking and dipping. It has already damaged one of our machines.', category: 'voltage_issue', priority: 'medium', status: 'pending' },
  { ci: 1, title: 'Bill amount looks too high for this month', description: 'My bill nearly doubled compared to last month even though usage is the same. Please recheck.', category: 'billing_issue', priority: 'medium', status: 'assigned' },
  { ci: 4, title: 'Meter showing an incorrect reading', description: 'The meter display does not match the units shown on my bill. Please verify the reading.', category: 'meter_issue', priority: 'high', status: 'in_progress' },
  { ci: 5, title: 'Broken wire near the street pole', description: 'A wire is hanging loose near the pole at the end of our street and sparks when it is windy.', category: 'wire_fault', priority: 'low', status: 'resolved' },
  { ci: 7, title: 'Transformer making a loud humming noise', description: 'The transformer outside our street has been humming loudly for two days and gets very hot.', category: 'transformer_fault', priority: 'urgent', status: 'resolved' },
];

// [offsetDays, startTime, endTime, type, reason]
const OUTAGES = [
  { area: 'Model Town', days: 0, start: '09:00', end: '11:00', type: 'scheduled', reason: 'Scheduled grid maintenance (demo)' },
  { area: 'Model Town', days: 2, start: '15:00', end: '17:00', type: 'scheduled', reason: 'Overhead line inspection (demo)' },
  { area: 'Gulberg', days: 1, start: '13:00', end: '15:30', type: 'maintenance', reason: 'Substation maintenance work (demo)' },
  { area: 'Johar Town', days: 1, start: '10:00', end: '12:00', type: 'scheduled', reason: 'Load management during peak hours (demo)' },
];
const PAST_OUTAGE = { area: 'Model Town', days: -3, start: '09:00', end: '12:00', type: 'emergency', reason: 'Cable replacement after a fault (demo)' };

const hoursBetween = (start, end) => {
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  let mins = eh * 60 + em - (sh * 60 + sm);
  if (mins <= 0) mins += 24 * 60; // runs past midnight
  return Math.round((mins / 60) * 100) / 100;
};

// ---------------------------------------------------------------------------
// Removal (only demo rows)
// ---------------------------------------------------------------------------
const removeDemo = async () => {
  const users = await User.find({ email: DEMO_EMAIL_RE });
  const userIds = users.map((u) => u._id);
  const consumers = await Consumer.find({ $or: [{ user: { $in: userIds } }, { email: DEMO_EMAIL_RE }] });
  const consumerIds = consumers.map((c) => c._id);

  const [notifications, payments, bills, readings, complaints, outages] = await Promise.all([
    Notification.deleteMany({ consumer: { $in: consumerIds } }),
    Payment.deleteMany({ consumer: { $in: consumerIds } }),
    Bill.deleteMany({ consumer: { $in: consumerIds } }),
    MeterReading.deleteMany({ consumer: { $in: consumerIds } }),
    Complaint.deleteMany({ consumer: { $in: consumerIds } }),
    LoadShedding.deleteMany({ reason: /\(demo\)\s*$/ }),
  ]);
  const removedConsumers = await Consumer.deleteMany({ _id: { $in: consumerIds } });
  const removedUsers = await User.deleteMany({ _id: { $in: userIds } });

  console.log(
    `Removed demo data: ${removedUsers.deletedCount} users, ${removedConsumers.deletedCount} consumers, ` +
      `${readings.deletedCount} readings, ${bills.deletedCount} bills, ${payments.deletedCount} payments, ` +
      `${complaints.deletedCount} complaints, ${notifications.deletedCount} notifications, ${outages.deletedCount} load-shedding entries.`
  );
};

// ---------------------------------------------------------------------------
// Creation
// ---------------------------------------------------------------------------
const createReadingAndBill = async (admin, consumer, opts) => {
  const { month, year, units, previousReading, readingDate, billDate, dueDate, status, paidDate, recordedBy } = opts;

  const reading = await MeterReading.create({
    consumer: consumer._id,
    meterNumber: consumer.meterNumber,
    previousReading,
    currentReading: previousReading + units,
    readingDate,
    month,
    year,
    recordedBy,
  });
  // Backdate createdAt. Mongoose marks createdAt immutable, so write it straight
  // through the driver collection instead of Model.updateOne.
  await MeterReading.collection.updateOne({ _id: reading._id }, { $set: { createdAt: readingDate, updatedAt: readingDate } });

  const tariff = await tariffFor(consumer.connectionType);
  const calc = calculateBill(reading.unitsConsumed, tariff);
  const lateFee = status === 'overdue' ? (tariff.lateFee ?? 200) : 0;
  const totalAmount = lateFee ? parseFloat((calc.totalAmount + lateFee).toFixed(2)) : calc.totalAmount;

  const bill = await Bill.create({
    consumer: consumer._id,
    meterReading: reading._id,
    meterNumber: consumer.meterNumber,
    month,
    year,
    unitsConsumed: reading.unitsConsumed,
    baseAmount: calc.baseAmount,
    fuelAdjustment: calc.fuelAdjustment,
    serviceTax: calc.serviceTax,
    meterRent: calc.meterRent,
    breakdown: calc.breakdown,
    lateFee,
    totalAmount,
    status,
    dueDate,
    paidDate,
    generatedBy: admin._id,
  });
  await Bill.collection.updateOne({ _id: bill._id }, { $set: { createdAt: billDate, updatedAt: billDate } });

  return { reading, bill };
};

const createPayment = async (consumer, bill, amount, paymentDate) => {
  const payment = await Payment.create({
    bill: bill._id,
    consumer: consumer._id,
    amount,
    paymentMethod: pick(['easypaisa', 'jazzcash', 'credit_card', 'bank_transfer']),
    status: 'success',
    paymentDate,
    processedBy: consumer.user,
  });
  await Payment.collection.updateOne({ _id: payment._id }, { $set: { createdAt: paymentDate, updatedAt: paymentDate } });
  return payment;
};

const createDemoData = async () => {
  const admin = await User.findOne({ role: 'admin' });
  if (!admin) {
    console.log('No admin account found. Run "npm run create-admin" first, then run this script again.');
    await mongoose.disconnect();
    process.exit(1);
  }

  const now = new Date();
  const curMonth = now.getMonth() + 1;
  const curYear = now.getFullYear();

  // Last four completed months, oldest first (e.g. Aug, Sep, Oct, Nov).
  const completed = [];
  let m = curMonth - 1;
  let y = curYear;
  for (let i = 0; i < 4; i++) {
    if (m <= 0) { m += 12; y -= 1; }
    completed.unshift({ month: m, year: y });
    m -= 1;
  }

  // Employees -----------------------------------------------------------------
  const bilal = await User.create({ name: 'Bilal Ahmed', email: `demo.employee${DEMO_DOMAIN}`, password: DEMO_PASSWORD, role: 'employee', isActive: true, approvalStatus: 'approved' });
  const sara = await User.create({ name: 'Sara Javed', email: `sara.javed${DEMO_DOMAIN}`, password: DEMO_PASSWORD, role: 'employee', isActive: true, approvalStatus: 'approved' });
  await User.create({ name: 'Imran Shah', email: `imran.shah${DEMO_DOMAIN}`, password: DEMO_PASSWORD, role: 'employee', isActive: true, approvalStatus: 'pending' });
  const recorders = [bilal._id, sara._id];

  // Consumers + readings + bills + payments -----------------------------------
  const built = [];
  let readingCount = 0;
  let billCount = 0;
  let paymentCount = 0;

  for (let i = 0; i < CONSUMERS.length; i++) {
    const spec = CONSUMERS[i];
    const user = await User.create({ name: spec.fullName, email: spec.email, password: DEMO_PASSWORD, role: 'consumer', isActive: true });
    const consumer = await Consumer.create({
      user: user._id,
      fullName: spec.fullName,
      cnic: `35202-${String(1000000 + i).padStart(7, '0')}-${(i % 9) + 1}`,
      email: spec.email,
      phone: `03${String(450000000 + i * 1111111).padStart(9, '0')}`,
      address: spec.address,
      area: spec.area,
      meterNumber: spec.meter,
      connectionType: spec.connectionType,
      installationDate: atNoon(curYear - 2, 1, 15),
      status: 'active',
      createdBy: admin._id,
    });

    const rec = { spec, user, consumer, bills: [], paidBills: [] };
    let prev = 100 + i * 250;

    for (let k = 0; k < completed.length; k++) {
      const { month, year } = completed[k];
      const units = spec.connectionType === STANDARD ? unitsFor(STANDARD) : unitsFor(spec.connectionType);
      const readingDate = atNoon(year, month, 20);
      const billDate = atNoon(year, month, 20);
      const dueDate = atNoon(year, month, 25);
      const isNewestCompleted = k === completed.length - 1;
      const overdue = isNewestCompleted && OVERDUE_INDEXES.includes(i);
      const status = overdue ? 'overdue' : 'paid';
      const paidDate = overdue ? undefined : atNoon(year, month, 21 + int(0, 3));

      const { bill } = await createReadingAndBill(admin, consumer, {
        month, year, units, previousReading: prev, readingDate, billDate, dueDate, status, paidDate, recordedBy: pick(recorders),
      });
      prev += units;
      readingCount++;
      billCount++;
      rec.bills.push(bill);

      if (!overdue) {
        const payment = await createPayment(consumer, bill, bill.totalAmount, paidDate);
        paymentCount++;
        rec.paidBills.push({ bill, payment });
      }
    }

    if (CURRENT_INDEXES.includes(i)) {
      const units = i === 0 ? 240 : unitsFor(spec.connectionType); // demo consumer ≈ 240 units -> PKR 10 slab
      const readingDate = now;
      const billDate = now;
      const dueDate = new Date(now.getTime() + 10 * DAY);
      const { bill } = await createReadingAndBill(admin, consumer, {
        month: curMonth, year: curYear, units, previousReading: prev, readingDate, billDate, dueDate, status: 'pending', recordedBy: pick(recorders),
      });
      prev += units;
      readingCount++;
      billCount++;
      rec.bills.push(bill);
    }

    built.push(rec);
  }

  // Complaints ----------------------------------------------------------------
  let complaintCount = 0;
  for (const c of COMPLAINTS) {
    const target = built[c.ci];
    await Complaint.create({
      consumer: target.consumer._id,
      title: c.title,
      description: c.description,
      category: c.category,
      priority: c.priority,
      status: c.status,
      assignedTo: c.status === 'pending' ? undefined : bilal._id,
      resolutionNotes: c.status === 'resolved' ? 'Issue inspected and fixed by the field team. Please reopen if it happens again.' : undefined,
      resolvedAt: c.status === 'resolved' ? new Date(now.getTime() - int(2, 20) * DAY) : undefined,
    });
    complaintCount++;
  }

  // Load shedding -------------------------------------------------------------
  const outageDocs = [...OUTAGES.map((o) => ({ ...o, status: 'upcoming' })), { ...PAST_OUTAGE, status: 'completed' }];
  for (const o of outageDocs) {
    const date = new Date(Date.UTC(curYear, curMonth - 1, now.getUTCDate() + o.days, 0, 0, 0));
    await LoadShedding.create({
      area: o.area,
      date,
      startTime: o.start,
      endTime: o.end,
      duration: hoursBetween(o.start, o.end),
      type: o.type,
      status: o.status,
      reason: o.reason,
      createdBy: admin._id,
    });
  }
  const outageCount = outageDocs.length;

  // Notifications -------------------------------------------------------------
  let notificationCount = 0;
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  for (let i = 0; i < built.length; i++) {
    const rec = built[i];
    const latestBill = rec.bills[rec.bills.length - 1];
    await Notification.create({
      consumer: rec.consumer._id,
      title: 'New bill generated',
      message: `Your electricity bill for ${monthNames[latestBill.month - 1]} ${latestBill.year} is ready. Amount due: PKR ${latestBill.totalAmount}.`,
      type: 'bill_generated',
      isRead: i === 0 ? false : rand() < 0.4,
    });
    notificationCount++;

    if (rec.paidBills.length) {
      const { bill, payment } = rec.paidBills[rec.paidBills.length - 1];
      await Notification.create({
        consumer: rec.consumer._id,
        title: 'Payment Successful',
        message: `Your payment of PKR ${payment.amount} for ${monthNames[bill.month - 1]} ${bill.year} bill has been received.`,
        type: 'payment_success',
        isRead: rand() < 0.5,
      });
      notificationCount++;
    }

    await Notification.create({
      consumer: rec.consumer._id,
      title: 'Billing office closed on Friday',
      message: 'Billing office closed on Friday (demo)',
      type: 'account_alert',
      isRead: rand() < 0.3,
    });
    notificationCount++;
  }

  console.log('Demo data created:');
  console.log(`  ${built.length} consumers (${CURRENT_INDEXES.length} with a current-month reading, ${OVERDUE_INDEXES.length} overdue)`);
  console.log(`  ${readingCount} meter readings, ${billCount} bills, ${paymentCount} payments`);
  console.log(`  ${complaintCount} complaints, ${outageCount} load-shedding entries, ${notificationCount} notifications`);
  console.log('\nSign in with:');
  console.log('  Consumer  demo.consumer@powergrid.demo / Demo@1234');
  console.log('  Employee  demo.employee@powergrid.demo / Demo@1234');
};

// ---------------------------------------------------------------------------
(async () => {
  await connectDB();

  if (REMOVE) {
    await removeDemo();
    await mongoose.disconnect();
    return;
  }

  const existing = await User.findOne({ email: `demo.consumer${DEMO_DOMAIN}` });
  if (existing) {
    console.log('Demo data already exists');
    await mongoose.disconnect();
    return;
  }

  await createDemoData();
  await mongoose.disconnect();
})().catch(async (err) => {
  console.error(`\nFailed: ${err.message}`);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
