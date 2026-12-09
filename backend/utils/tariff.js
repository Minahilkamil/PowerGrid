import Tariff from '../models/Tariff.js';
import { DEFAULT_TARIFF } from './billCalculator.js';

export const CONNECTION_TYPES = ['residential', 'commercial', 'industrial'];

/** The tariff that applies to a connection type (falls back to the defaults if none is saved). */
export const tariffFor = async (connectionType = 'residential') => {
  const saved = await Tariff.findOne({ connectionType }).lean();
  return saved || { ...DEFAULT_TARIFF, connectionType };
};

/** Creates the three default tariffs once; never overwrites what an admin has edited. */
export const ensureDefaultTariffs = async () => {
  for (const connectionType of CONNECTION_TYPES) {
    await Tariff.updateOne({ connectionType }, { $setOnInsert: { ...DEFAULT_TARIFF, connectionType } }, { upsert: true });
  }
};

/** Validates an admin-submitted tariff. Returns { error } or { value }. */
export const validateTariffInput = (body) => {
  const { slabs, fuelAdjustmentPct, taxPct, meterRent, lateFee } = body || {};
  if (!Array.isArray(slabs) || slabs.length < 1 || slabs.length > 6) return { error: 'Provide between 1 and 6 slabs.' };
  let prev = 0;
  for (let i = 0; i < slabs.length; i++) {
    const rate = Number(slabs[i].rate);
    if (!Number.isFinite(rate) || rate < 0) return { error: `Slab ${i + 1}: rate must be a number of 0 or more.` };
    const last = i === slabs.length - 1;
    if (last) {
      if (slabs[i].upTo != null && slabs[i].upTo !== '') return { error: 'The last slab must have no upper limit.' };
    } else {
      const upTo = Number(slabs[i].upTo);
      if (!Number.isFinite(upTo) || upTo <= prev) return { error: `Slab ${i + 1}: the limit must be higher than the previous slab (${prev}).` };
      prev = upTo;
    }
  }
  const num = (v, min, max, label) => {
    const n = Number(v);
    return Number.isFinite(n) && n >= min && n <= max ? null : `${label} must be between ${min} and ${max}.`;
  };
  const problem = num(fuelAdjustmentPct, 0, 100, 'Fuel adjustment %') || num(taxPct, 0, 100, 'Tax %')
    || num(meterRent, 0, 100000, 'Meter rent') || num(lateFee, 0, 100000, 'Late fee');
  if (problem) return { error: problem };
  return {
    value: {
      slabs: slabs.map((s, i) => ({ upTo: i === slabs.length - 1 ? null : Number(s.upTo), rate: Number(s.rate) })),
      fuelAdjustmentPct: Number(fuelAdjustmentPct), taxPct: Number(taxPct), meterRent: Number(meterRent), lateFee: Number(lateFee),
    },
  };
};
