/**
 * Bill calculation driven by a tariff (slabs + percentages + fixed charges).
 * DEFAULT_TARIFF is used when no tariff has been saved yet:
 *   1-100 units: PKR 5, 101-300: PKR 10, 301+: PKR 15, fuel adjustment 2%, tax 17%, meter rent 50, late fee 200.
 */
export const DEFAULT_TARIFF = {
  slabs: [
    { upTo: 100, rate: 5 },
    { upTo: 300, rate: 10 },
    { upTo: null, rate: 15 },
  ],
  fuelAdjustmentPct: 2,
  taxPct: 17,
  meterRent: 50,
  lateFee: 200,
};

export const LATE_FEE = DEFAULT_TARIFF.lateFee;

const round2 = (n) => parseFloat(Number(n).toFixed(2));

/** Splits `units` across the slabs: [{ from, to, units, rate, amount }] */
export const slabBreakdown = (units, slabs = DEFAULT_TARIFF.slabs) => {
  const lines = [];
  let remaining = units;
  let from = 0;
  for (const slab of slabs) {
    if (remaining <= 0) break;
    const capacity = slab.upTo == null ? Infinity : slab.upTo - from;
    const used = Math.min(remaining, capacity);
    if (used > 0) {
      lines.push({ from: from + 1, to: from + used, units: used, rate: slab.rate, amount: round2(used * slab.rate) });
    }
    remaining -= used;
    from = slab.upTo == null ? from + used : slab.upTo;
  }
  return lines;
};

export const calculateBill = (unitsConsumed, tariff = DEFAULT_TARIFF) => {
  const breakdown = slabBreakdown(unitsConsumed, tariff.slabs);
  const baseAmount = round2(breakdown.reduce((sum, l) => sum + l.amount, 0));
  const fuelAdjustment = round2((baseAmount * (tariff.fuelAdjustmentPct ?? 2)) / 100);
  const serviceTax = round2((baseAmount * (tariff.taxPct ?? 17)) / 100);
  const meterRent = tariff.meterRent ?? 50;
  const totalAmount = round2(baseAmount + fuelAdjustment + serviceTax + meterRent);
  return { baseAmount, fuelAdjustment, serviceTax, meterRent, totalAmount, breakdown };
};
