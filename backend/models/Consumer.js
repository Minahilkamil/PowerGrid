import mongoose from 'mongoose';
import Counter from './Counter.js';

const consumerSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
    },
    cnic: {
      type: String,
      required: [true, 'CNIC is required'],
      unique: true,
      trim: true,
      match: [/^\d{5}-\d{7}-\d{1}$/, 'CNIC must be in format XXXXX-XXXXXXX-X'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
    },
    address: {
      type: String,
      required: [true, 'Address is required'],
      trim: true,
    },
    area: {
      type: String,
      required: [true, 'Area is required'],
      trim: true,
    },
    consumerId: {
      type: String,
      unique: true,
      trim: true,
    },
    profileImage: {
      type: String,
      default: '',
    },
    meterNumber: {
      type: String,
      required: [true, 'Meter number is required'],
      unique: true,
      trim: true,
    },
    connectionType: {
      type: String,
      enum: ['residential', 'commercial', 'industrial'],
      default: 'residential',
    },
    installationDate: {
      type: Date,
      default: Date.now,
    },
    status: {
      type: String,
      enum: ['active', 'inactive', 'suspended'],
      default: 'active',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true }
);


// Every consumer gets a unique, human-friendly number (CON-0001, CON-0002, ...).
// Without this, the unique index on consumerId rejected the second registration (two missing values = two nulls).
consumerSchema.pre('validate', async function (next) {
  if (!this.isNew || this.consumerId) return next();
  try {
    let counter = await Counter.findOneAndUpdate({ _id: 'consumerId' }, { $inc: { seq: 1 } }, { new: true, upsert: true });
    if (counter.seq === 1) {
      // first use: continue after any ids that already exist (e.g. CON-003 from older data)
      const existing = await this.constructor.find({ consumerId: /^CON-\d+$/ }).select('consumerId').lean();
      const max = existing.reduce((m, c) => Math.max(m, parseInt(c.consumerId.slice(4), 10) || 0), 0);
      if (max >= 1) counter = await Counter.findOneAndUpdate({ _id: 'consumerId' }, { $set: { seq: max + 1 } }, { new: true });
    }
    this.consumerId = `CON-${String(counter.seq).padStart(4, '0')}`;
    next();
  } catch (err) {
    next(err);
  }
});

const Consumer = mongoose.model('Consumer', consumerSchema);
export default Consumer;
