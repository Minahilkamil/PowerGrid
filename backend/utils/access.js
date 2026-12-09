import Consumer from '../models/Consumer.js';

/**
 * Admins and employees may access any consumer's data.
 * A consumer may only access records that belong to their own Consumer profile.
 */
export const canAccessConsumer = async (user, consumerId) => {
  if (user.role !== 'consumer') return true;
  if (!consumerId) return false;
  const own = await Consumer.findOne({ user: user._id }).select('_id');
  return !!own && String(own._id) === String(consumerId);
};

export const forbidden = (res) =>
  res.status(403).json({ success: false, message: 'You are not allowed to access this resource' });
