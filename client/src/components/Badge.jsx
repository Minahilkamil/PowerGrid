import React from 'react';

// Four calm tones instead of a rainbow: the colour tells you the state, the word tells you which.
const TONE = {
  good:    { bg: 'var(--success-tint)', color: 'var(--success)' },
  warn:    { bg: 'var(--warning-tint)', color: 'var(--accent-text)' },
  bad:     { bg: 'var(--danger-tint)',  color: 'var(--danger)' },
  neutral: { bg: 'var(--tint)',         color: 'var(--muted)' },
};

const TONE_OF = {
  paid: 'good', active: 'good', success: 'good', completed: 'good', resolved: 'good', present: 'good', low: 'good', approved: 'good',
  pending: 'warn', 'in-progress': 'warn', 'in progress': 'warn', late: 'warn', medium: 'warn', assigned: 'warn',
  overdue: 'bad', suspended: 'bad', failed: 'bad', high: 'bad', emergency: 'bad', rejected: 'bad', admin: 'bad',
};

export default function Badge({ value }) {
  const tone = TONE[TONE_OF[String(value).toLowerCase()] || 'neutral'];
  return (
    <span style={{
      background: tone.bg, color: tone.color,
      padding: '2px 10px', borderRadius: 999,
      fontSize: '.78rem', fontWeight: 600, textTransform: 'capitalize',
      display: 'inline-block', whiteSpace: 'nowrap',
    }}>
      {value}
    </span>
  );
}
