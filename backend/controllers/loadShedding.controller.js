import LoadShedding from '../models/LoadShedding.js';
import Consumer from '../models/Consumer.js';
import Notification from '../models/Notification.js';

// Schedules are entered and shown in Pakistan Standard Time (UTC+5, no daylight saving),
// whatever timezone the server itself runs in.
const PKT = '+05:00';
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const windowOf = (doc) => {
  const day = new Date(doc.date).toISOString().slice(0, 10);
  const start = new Date(`${day}T${doc.startTime}:00${PKT}`);
  let end = new Date(`${day}T${doc.endTime}:00${PKT}`);
  if (end <= start) end = new Date(end.getTime() + 24 * 60 * 60 * 1000); // runs past midnight
  return { start, end };
};

export const phaseOf = (doc, now = new Date()) => {
  if (doc.status === 'cancelled') return 'cancelled';
  const { start, end } = windowOf(doc);
  if (now < start) return 'upcoming';
  return now <= end ? 'active' : 'completed';
};

const present = (doc, now) => {
  const { start, end } = windowOf(doc);
  return { ...doc.toObject(), phase: phaseOf(doc, now), startsAt: start, endsAt: end };
};

const areaMatches = (consumerArea, doc) => {
  const mine = String(consumerArea || '').toLowerCase();
  const names = [doc.area, ...(doc.affectedAreas || [])].map((a) => String(a).toLowerCase());
  return names.some((n) => n && (mine.includes(n) || n.includes(mine)));
};

/** How many cuts are in progress right now (used by the admin dashboard). */
export const countActiveNow = async () => {
  const today = new Date(); today.setUTCHours(0, 0, 0, 0);
  const docs = await LoadShedding.find({ date: { $gte: new Date(today.getTime() - 86400000) }, status: { $ne: 'cancelled' } });
  const now = new Date();
  return docs.filter((d) => phaseOf(d, now) === 'active').length;
};

// GET /api/load-shedding?when=current|past|all&area=...&mine=true
export const listSchedules = async (req, res, next) => {
  try {
    const when = ['current', 'past', 'all'].includes(req.query.when) ? req.query.when : 'current';
    const filter = {};
    if (req.query.area) filter.area = new RegExp(escapeRegex(req.query.area), 'i');

    const startOfToday = new Date(); startOfToday.setUTCHours(0, 0, 0, 0);
    if (when === 'current') filter.date = { $gte: new Date(startOfToday.getTime() - 86400000) };
    if (when === 'past') filter.date = { $lt: startOfToday };

    const now = new Date();
    let docs = await LoadShedding.find(filter).sort({ date: when === 'past' ? -1 : 1, startTime: 1 }).limit(300);

    if (req.query.mine === 'true' && req.user.role === 'consumer') {
      const consumer = await Consumer.findOne({ user: req.user._id }).select('area');
      docs = docs.filter((d) => areaMatches(consumer?.area, d));
    }

    let data = docs.map((d) => present(d, now));
    if (when === 'current') data = data.filter((d) => d.phase === 'upcoming' || d.phase === 'active');
    if (when === 'past') data = data.filter((d) => d.phase === 'completed' || d.phase === 'cancelled');

    res.json({ success: true, count: data.length, data });
  } catch (err) { next(err); }
};

const validateInput = (b) => {
  const area = String(b.area || '').trim();
  if (!area || area.length > 100) return { error: 'Enter the area (up to 100 characters).' };
  if (!b.date || Number.isNaN(new Date(b.date).getTime())) return { error: 'Choose a valid date.' };
  if (!HHMM.test(b.startTime || '') || !HHMM.test(b.endTime || '')) return { error: 'Start and end time must look like 14:30.' };
  const type = b.type || 'scheduled';
  if (!['scheduled', 'emergency', 'maintenance'].includes(type)) return { error: 'Invalid type.' };
  const reason = String(b.reason || '').trim().slice(0, 300);

  const day = new Date(b.date).toISOString().slice(0, 10);
  const start = new Date(`${day}T${b.startTime}:00${PKT}`);
  let end = new Date(`${day}T${b.endTime}:00${PKT}`);
  if (end <= start) end = new Date(end.getTime() + 86400000);
  const duration = Math.round(((end - start) / 3600000) * 100) / 100;
  return { value: { area, date: new Date(day), startTime: b.startTime, endTime: b.endTime, type, reason, duration } };
};

// POST /api/load-shedding (admin) – also tells the consumers in that area
export const createSchedule = async (req, res, next) => {
  try {
    const { error, value } = validateInput(req.body);
    if (error) return res.status(400).json({ success: false, message: error });

    const doc = await LoadShedding.create({ ...value, createdBy: req.user._id });

    let notified = 0;
    if (req.body.notify !== false && phaseOf(doc) !== 'completed') {
      const consumers = await Consumer.find({ status: 'active', area: new RegExp(escapeRegex(value.area), 'i') }).select('_id');
      const when = `${doc.date.toISOString().slice(0, 10)}, ${value.startTime} to ${value.endTime}`;
      const title = value.type === 'emergency' ? 'Emergency power cut' : value.type === 'maintenance' ? 'Maintenance power cut' : 'Planned power cut';
      const message = `${value.area}: ${when}.${value.reason ? ` ${value.reason}` : ''}`;
      if (consumers.length) {
        await Notification.insertMany(consumers.map((c) => ({ consumer: c._id, title, message, type: value.type === 'emergency' ? 'emergency' : 'outage_alert' })));
      }
      notified = consumers.length;
    }

    res.status(201).json({ success: true, data: present(doc, new Date()), notified });
  } catch (err) { next(err); }
};

// PUT /api/load-shedding/:id (admin) – edit details or cancel
export const updateSchedule = async (req, res, next) => {
  try {
    const doc = await LoadShedding.findById(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: 'Schedule not found' });

    if (req.body.status === 'cancelled') {
      doc.status = 'cancelled';
    } else {
      const { error, value } = validateInput({ ...doc.toObject(), ...req.body });
      if (error) return res.status(400).json({ success: false, message: error });
      Object.assign(doc, value);
    }
    await doc.save();
    res.json({ success: true, data: present(doc, new Date()) });
  } catch (err) { next(err); }
};

// DELETE /api/load-shedding/:id (admin)
export const deleteSchedule = async (req, res, next) => {
  try {
    const doc = await LoadShedding.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: 'Schedule not found' });
    res.json({ success: true, message: 'Deleted' });
  } catch (err) { next(err); }
};
