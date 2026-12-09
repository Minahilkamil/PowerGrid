import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { adminAPI } from '../../services/api.js';
import Badge from '../../components/Badge.jsx';
import { FiRefreshCw, FiArrowRight } from 'react-icons/fi';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import toast from 'react-hot-toast';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const money = (n) => `PKR ${Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
const day = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const TIP = { contentStyle: { border: '1px solid #D9DFDB', borderRadius: 8, boxShadow: 'none', fontSize: 13 }, cursor: { fill: '#F1F4F1' } };
const AXIS = { axisLine: false, tickLine: false, tick: { fill: '#52616C', fontSize: 12 } };

function monthLabel(r) { return r._id?.month ? MONTHS[r._id.month - 1] : '—'; }

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [pending, setPending] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatedAt, setUpdatedAt] = useState(null);

  const load = useCallback(async (quiet = false) => {
    quiet ? setRefreshing(true) : setLoading(true);
    try {
      const [s, t, p] = await Promise.all([
        adminAPI.getDashboard(), adminAPI.getRecentTransactions(), adminAPI.getPendingEmployees(),
      ]);
      setStats(s.data.data);
      setTransactions(t.data.data || []);
      setPending(p.data.data || []);
      setUpdatedAt(new Date());
    } catch {
      toast.error('Could not load the dashboard');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { const id = setInterval(() => load(true), 60000); return () => clearInterval(id); }, [load]);

  const decide = async (id, action) => {
    try {
      await adminAPI.approveEmployee(id, action);
      toast.success(`Application ${action === 'approve' ? 'approved' : 'rejected'}`);
      load(true);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed');
    }
  };

  if (loading) return <div className="page-loading"><div className="spinner" /></div>;

  const s = stats || {};
  const unpaid = (s.pendingBills || 0) + (s.overdueBills || 0);
  const totalBills = unpaid + (s.paidBills || 0);
  const revenue = (s.monthlyRevenue || []).map((r) => ({ name: monthLabel(r), value: Math.round(r.revenue || 0) }));
  const units = (s.consumptionTrend || []).map((r) => ({ name: monthLabel(r), value: Math.round(r.totalUnits || 0) }));

  const attention = [
    { n: pending.length, one: 'employee application waiting for approval', many: 'employee applications waiting for approval', to: '/admin/employees' },
    { n: s.unbilledReadings, one: 'meter reading waiting to be billed', many: 'meter readings waiting to be billed', to: '/admin/bills' },
    { n: s.overdueBills, one: 'overdue bill', many: 'overdue bills', to: '/admin/bills' },
    { n: s.readingsDue, one: 'consumer still has no reading this month', many: 'consumers still have no reading this month', to: '/admin/meter-readings' },
    { n: s.pendingComplaints, one: 'open complaint', many: 'open complaints', to: '/admin/complaints' },
    { n: s.activeOutages, one: 'active outage', many: 'active outages', to: '/admin/load-shedding' },
  ].filter((a) => a.n > 0);

  const seg = [
    { label: 'Paid', n: s.paidBills || 0, color: 'var(--success)' },
    { label: 'Pending', n: s.pendingBills || 0, color: 'var(--accent)' },
    { label: 'Overdue', n: s.overdueBills || 0, color: 'var(--danger)' },
  ];

  return (
    <div className="dashboard">
      <header className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p>{updatedAt ? `Updated ${updatedAt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : ''}</p>
        </div>
        <button className="btn btn-secondary" onClick={() => load(true)} disabled={refreshing}>
          <FiRefreshCw className={refreshing ? 'spin' : ''} /> Refresh
        </button>
      </header>

      <div className="stats-grid">
        <div className="stat-card"><div className="stat-body"><div className="stat-title">Consumers</div><div className="stat-value">{s.totalConsumers ?? 0}</div></div></div>
        <div className="stat-card"><div className="stat-body"><div className="stat-title">Revenue collected</div><div className="stat-value">{money(s.totalRevenue)}</div></div></div>
        <div className="stat-card"><div className="stat-body"><div className="stat-title">Unpaid bills</div><div className="stat-value">{unpaid}</div><div className="stat-sub">of {totalBills} total</div></div></div>
        <div className="stat-card"><div className="stat-body"><div className="stat-title">Employees</div><div className="stat-value">{s.totalEmployees ?? 0}</div></div></div>
      </div>

      <div className="analytics-grid">
        <section className="card section-card">
          <div className="section-header"><h3>Needs attention</h3></div>
          {attention.length === 0 ? <p className="empty-msg">Nothing needs attention right now.</p> : attention.map((a) => (
            <button key={a.to} className="attn-row" onClick={() => navigate(a.to)}>
              <span><strong>{a.n}</strong> {a.n === 1 ? a.one : a.many}</span><FiArrowRight />
            </button>
          ))}
          {pending.map((e) => (
            <div className="attn-person" key={e._id}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 600 }}>{e.name}</div>
                <div style={{ color: 'var(--muted)', fontSize: '.85rem' }}>{e.email} · applied {day(e.createdAt)}</div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-primary btn-sm" onClick={() => decide(e._id, 'approve')}>Approve</button>
                <button className="btn btn-secondary btn-sm" onClick={() => decide(e._id, 'reject')}>Reject</button>
              </div>
            </div>
          ))}
        </section>

        <section className="card section-card">
          <div className="section-header"><h3>Bill status</h3><span className="chart-badge">{totalBills} bills</span></div>
          {totalBills === 0 ? <p className="empty-msg">No bills generated yet.</p> : (
            <>
              <div className="stack-bar" role="img" aria-label={seg.map((x) => `${x.label} ${x.n}`).join(', ')}>
                {seg.filter((x) => x.n > 0).map((x) => <span key={x.label} style={{ flex: x.n, background: x.color }} />)}
              </div>
              <ul className="stack-legend">
                {seg.map((x) => (
                  <li key={x.label}>
                    <i style={{ background: x.color }} /> {x.label}
                    <b>{x.n}</b><span>{Math.round((x.n / totalBills) * 100)}%</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>


      {s.thisMonth && (
        <div className="analytics-grid">
          <section className="card section-card">
            <div className="section-header"><h3>Collection for {MONTHS[s.thisMonth.month - 1]} {s.thisMonth.year}</h3></div>
            <div className="cd-amount" style={{ fontSize: '2rem' }}>{s.thisMonth.billed ? Math.round((s.thisMonth.collected / s.thisMonth.billed) * 100) : 0}%</div>
            <div className="progress"><span style={{ width: `${s.thisMonth.billed ? Math.round((s.thisMonth.collected / s.thisMonth.billed) * 100) : 0}%` }} /></div>
            <p className="cd-sub">{money(s.thisMonth.collected)} collected of {money(s.thisMonth.billed)} billed · {s.thisMonth.paidBills} of {s.thisMonth.bills} bills paid</p>
          </section>
          <section className="card section-card">
            <div className="section-header"><h3>Highest usage that month</h3></div>
            {(s.topConsumers || []).length === 0 ? <p className="empty-msg">No bills yet.</p> : s.topConsumers.map((t) => (
              <div className="transaction-item row-between" key={t._id}>
                <span><strong>{t.consumer?.fullName}</strong> <span className="muted small">{t.consumer?.meterNumber}</span></span>
                <span className="num">{t.unitsConsumed} kWh</span>
              </div>
            ))}
          </section>
        </div>
      )}

      <div className="analytics-grid">
        <section className="card chart-card">
          <div className="chart-header"><h3>Revenue by month</h3><span className="chart-badge">PKR</span></div>
          {revenue.length === 0 ? <p className="empty-msg">No payments yet.</p> : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={revenue} margin={{ left: -8 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E3E8E4" />
                <XAxis dataKey="name" {...AXIS} /><YAxis {...AXIS} />
                <Tooltip {...TIP} formatter={(v) => [money(v), 'Revenue']} />
                <Bar dataKey="value" fill="#0F6B73" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </section>
        <section className="card chart-card">
          <div className="chart-header"><h3>Units consumed by month</h3><span className="chart-badge">kWh</span></div>
          {units.length === 0 ? <p className="empty-msg">No readings yet.</p> : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={units} margin={{ left: -8 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E3E8E4" />
                <XAxis dataKey="name" {...AXIS} /><YAxis {...AXIS} />
                <Tooltip {...TIP} formatter={(v) => [`${v} kWh`, 'Units']} />
                <Bar dataKey="value" fill="#E0A100" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </section>
      </div>

      <section className="card table-card">
        <div className="section-header" style={{ padding: '18px 22px 0' }}>
          <h3>Recent payments</h3>
          <button className="view-all-btn" onClick={() => navigate('/admin/payments')}>View all <FiArrowRight /></button>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Consumer</th><th>Method</th><th>Date</th><th style={{ textAlign: 'right' }}>Amount</th><th>Status</th></tr></thead>
            <tbody>
              {transactions.length === 0 ? <tr><td colSpan={5} className="empty-cell">No payments yet.</td></tr> : transactions.slice(0, 6).map((t) => (
                <tr key={t._id}>
                  <td>{t.consumer?.fullName || t.consumer?.user?.name || '—'}</td>
                  <td style={{ textTransform: 'capitalize' }}>{String(t.paymentMethod || '').replace('_', ' ')}</td>
                  <td>{day(t.paymentDate || t.createdAt)}</td>
                  <td style={{ textAlign: 'right', fontWeight: 600 }}>{money(t.amount)}</td>
                  <td><Badge value={t.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
