import React from 'react';
import './StatCard.css';

// Label above, number below. `icon` and `color` are accepted for older callers but intentionally not rendered.
export default function StatCard({ title, value, sub }) {
  return (
    <div className="stat-card">
      <div className="stat-body">
        <div className="stat-title">{title}</div>
        <div className="stat-value">{value ?? '—'}</div>
        {sub && <div className="stat-sub">{sub}</div>}
      </div>
    </div>
  );
}
