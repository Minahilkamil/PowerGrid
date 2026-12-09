import mongoose from 'mongoose';

// One tariff per connection type. Slabs are progressive: units up to `upTo` cost `rate` each,
// the next block costs its own rate, and the last slab (upTo = null) has no upper limit.
const slabSchema = new mongoose.Schema(
  {
    upTo: { type: Number, default: null, min: 1 },
    rate: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const tariffSchema = new mongoose.Schema(
  {
    connectionType: { type: String, enum: ['residential', 'commercial', 'industrial'], required: true, unique: true },
    slabs: { type: [slabSchema], required: true },
    fuelAdjustmentPct: { type: Number, default: 2, min: 0, max: 100 },
    taxPct: { type: Number, default: 17, min: 0, max: 100 },
    meterRent: { type: Number, default: 50, min: 0 },
    lateFee: { type: Number, default: 200, min: 0 },
  },
  { timestamps: true }
);

export default mongoose.model('Tariff', tariffSchema);
