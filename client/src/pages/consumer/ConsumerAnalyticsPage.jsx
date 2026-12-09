import React, { useEffect, useState } from 'react';
import { consumerAPI, billAPI } from '../../services/api.js';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { MONTHS, MONTHS_LONG, money, money2 } from '../../utils/format.js';
import toast from 'react-hot-toast';

const TIP = { contentStyle: { border: '1px solid #D9DFDB', borderRadius: 8, boxShadow: 'none', fontSize: 13 }, cursor: { fill: '#F1F4F1' } };
const AXIS = { axisLine: false, tickLine: false, tick: { fill: '#52616C', fontSize: 12 } };

export default function ConsumerAnalyticsPage() {
  const [bills, setBills] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const p = await consumerAPI.getProfile();
        const b = await billAPI.getByConsumer(p.data.data._id, { limit: 12 });
        setBills(b.data.data || []);
      } catch { toast.error('Could not load your usage'); }
      finally { setLoading(false); }
    })();
  }, []);

  if (loading) return <div className="page-loading"><div className="spinner" /></div>;

  const latest = bills[0];
  const previous = bills[1];
  const series = [...bills].reverse().map((b) => ({ name: MONTHS[b.month - 1], units: b.unitsConsumed, amount: Math.round(b.totalAmount) }));
  const avgUnits = bills.length ? bills.reduce((s, b) => s + b.unitsConsumed, 0) / bills.length : 0;
  const peak = bills.reduce((m, b) => (!m || b.unitsConsumed > m.unitsConsumed ? b : m), null);
  const change = latest && previous?.unitsConsumed ? ((latest.unitsConsumed - previous.unitsConsumed) / previous.unitsConsumed) * 100 : null;

  if (!latest) {
    return (
      <div className="page-container">
        <header className="page-header"><div><h1>Usage analytics</h1></div></header>
        <div className="card section-card"><p className="empty-msg">Your usage will appear here after your first meter reading is billed.</p></div>
      </div>
    );
  }

  const rows = [
    ...(latest.breakdown?.length
      ? latest.breakdown.map((l) => [`Units ${l.from} to ${l.to}`, `${l.units} units × PKR ${l.rate}`, l.amount])
      : [['Energy charges', `${latest.unitsConsumed} units`, latest.baseAmount]]),
    ['Fuel adjustment', '', latest.fuelAdjustment],
    ['Sales tax', '', latest.serviceTax],
    ['Meter rent', '', latest.meterRent],
    ...(latest.lateFee ? [['Late fee', '', latest.lateFee]] : []),
  ];

  return (
    <div className="analytics-page">
      <header className="page-header"><div><h1>Usage analytics</h1><p>Built from your bills, so every number here matches what you were charged.</p></div></header>

      <div className="stats-grid">
        <div className="stat-card"><div className="stat-body"><div className="stat-title">Latest bill</div><div className="stat-value">{latest.unitsConsumed} kWh</div>
          <div className="stat-sub">{MONTHS_LONG[latest.month - 1]} {latest.year}</div></div></div>
        <div className="stat-card"><div className="stat-body"><div className="stat-title">Change from last month</div>
          <div className="stat-value">{change === null ? '—' : `${change > 0 ? '+' : ''}${change.toFixed(0)}%`}</div>
          <div className="stat-sub">{previous ? `${previous.unitsConsumed} to ${latest.unitsConsumed} kWh` : 'No earlier bill yet'}</div></div></div>
        <div className="stat-card"><div className="stat-body"><div className="stat-title">Average per month</div><div className="stat-value">{Math.round(avgUnits)} kWh</div>
          <div className="stat-sub">over {bills.length} bill{bills.length === 1 ? '' : 's'}</div></div></div>
        <div className="stat-card"><div className="stat-body"><div className="stat-title">Highest month</div><div className="stat-value">{peak.unitsConsumed} kWh</div>
          <div className="stat-sub">{MONTHS_LONG[peak.month - 1]} {peak.year}</div></div></div>
      </div>

      <div className="analytics-grid">
        <section className="card chart-card">
          <div className="chart-header"><h3>Units by month</h3><span className="chart-badge">kWh</span></div>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={series} margin={{ left: -16 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E3E8E4" />
              <XAxis dataKey="name" {...AXIS} /><YAxis {...AXIS} />
              <Tooltip {...TIP} formatter={(v) => [`${v} kWh`, 'Used']} />
              <Bar dataKey="units" fill="#0F6B73" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </section>
        <section className="card chart-card">
          <div className="chart-header"><h3>Amount by month</h3><span className="chart-badge">PKR</span></div>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={series} margin={{ left: -8 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E3E8E4" />
              <XAxis dataKey="name" {...AXIS} /><YAxis {...AXIS} />
              <Tooltip {...TIP} formatter={(v) => [money(v), 'Bill']} />
              <Bar dataKey="amount" fill="#E0A100" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </section>
      </div>

      <section className="card section-card">
        <div className="section-header"><h3>What your latest bill paid for</h3><span className="chart-badge">{MONTHS_LONG[latest.month - 1]} {latest.year}</span></div>
        <table className="data-table"><tbody>
          {rows.map(([name, detail, amt], i) => (
            <tr key={i}><td>{name}</td><td className="muted">{detail}</td><td className="num" style={{ textAlign: 'right' }}>{money2(amt)}</td></tr>
          ))}
          <tr><td style={{ fontWeight: 700 }}>Total</td><td /><td className="num" style={{ textAlign: 'right', fontWeight: 700 }}>{money2(latest.totalAmount)}</td></tr>
        </tbody></table>
      </section>
    </div>
  );
}
