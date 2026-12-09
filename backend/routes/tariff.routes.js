import { Router } from 'express';
import Tariff from '../models/Tariff.js';
import Consumer from '../models/Consumer.js';
import { protect, authorize } from '../middleware/auth.js';
import { tariffFor, ensureDefaultTariffs, validateTariffInput, CONNECTION_TYPES } from '../utils/tariff.js';

const router = Router();
router.use(protect);

// Everyone signed in can read the published rates.
router.get('/', async (req, res, next) => {
  try {
    await ensureDefaultTariffs();
    const tariffs = await Tariff.find().lean();
    tariffs.sort((a, b) => CONNECTION_TYPES.indexOf(a.connectionType) - CONNECTION_TYPES.indexOf(b.connectionType));
    res.json({ success: true, data: tariffs });
  } catch (err) { next(err); }
});

// The tariff that applies to the signed-in consumer.
router.get('/me', authorize('consumer'), async (req, res, next) => {
  try {
    const consumer = await Consumer.findOne({ user: req.user._id }).select('connectionType');
    if (!consumer) return res.status(404).json({ success: false, message: 'Consumer profile not found' });
    res.json({ success: true, data: await tariffFor(consumer.connectionType) });
  } catch (err) { next(err); }
});

// Only admins change rates. Bills already generated keep the amounts they were issued with.
router.put('/:type', authorize('admin'), async (req, res, next) => {
  try {
    if (!CONNECTION_TYPES.includes(req.params.type)) return res.status(400).json({ success: false, message: 'Unknown connection type' });
    const { error, value } = validateTariffInput(req.body);
    if (error) return res.status(400).json({ success: false, message: error });
    const tariff = await Tariff.findOneAndUpdate({ connectionType: req.params.type }, { $set: value }, { new: true, upsert: true, runValidators: true });
    res.json({ success: true, data: tariff });
  } catch (err) { next(err); }
});

export default router;
