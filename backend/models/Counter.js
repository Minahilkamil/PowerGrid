import mongoose from 'mongoose';

// Tiny atomic counters (used to number consumers: CON-0001, CON-0002, ...)
const counterSchema = new mongoose.Schema({ _id: String, seq: { type: Number, default: 0 } });
export default mongoose.model('Counter', counterSchema);
