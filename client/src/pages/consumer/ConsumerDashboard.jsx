import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { consumerAPI, billAPI, paymentAPI, complaintAPI, outageAPI, tariffAPI } from '../../services/api.js';
import Badge from '../../components/Badge.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { FiDownload, FiArrowRight } from 'react-icons/fi';
import { daysUntil, label } from '../../utils/format.js';
import { BarChart, Bar, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import toast from 'react-hot-toast';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const money = (n) => `PKR ${Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
const day = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const TIP = { contentStyle: { border: '1px solid #D9DFDB', borderRadius: 8, boxShadow: 'none', fontSize: 13 }, cursor: { fill: '#F1F4F1' } };
const AXIS = { axisLine: false, tickLine: false, tick: { fill: '#52616C', fontSize: 12 } };

function ChartEmpty({ children }) {
  return <div className="chart-empty" style={{ height: 240, display: 'grid', placeItems: 'center' }}>{children}</div>;
}

// Shows where your last bill's units sit among the tariff slabs, and what the next unit would cost.
function SlabMeter({ units, slabs }) {
  const finite = slabs.filter((s) => s.upTo != null);
  const top = finite.length ? finite[finite.length - 1].upTo : units;
  const scale = Math.max(top * 1.25, units * 1.1, 1);
  let from = 0;
  const segs = slabs.map((s) => {
    const to = s.upTo == null ? scale : s.upTo;
    const seg = { from, to, rate: s.rate, width: ((to - from) / scale) * 100 };
    from = to;
    return seg;
  });
  const current = segs.find((g) => units <= g.to) || segs[segs.length - 1];
  const next = segs[segs.indexOf(current) + 1];
  return (
    <section className="card section-card slab">
      <div className="section-header"><h3>Where your usage sits</h3><span className="chart-badge">last bill: {units} units</span></div>
      <div className="slab-bar" role="img" aria-label={`${units} units, in the PKR ${current.rate} per unit slab`}>
        {segs.map((g, i) => (
          <div key={i} className={`slab-seg ${g === current ? 'on' : ''}`} style={{ width: `${g.width}%` }}>
            <span>PKR {g.rate}</span>
          </div>
        ))}
        <i className="slab-marker" style={{ left: `${Math.min((units / scale) * 100, 99.5)}%` }} />
      </div>
      <p className="cd-sub" style={{ marginTop: 10 }}>
        You are in the <strong>PKR {current.rate}</strong> per unit slab.
        {next ? <> The rate rises to <strong>PKR {next.rate}</strong> after {current.to} units, which is {Math.max(current.to - units, 0)} units away.</> : ' This is the highest slab.'}
      </p>
    </section>
  );
}

export default function ConsumerDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [bills, setBills] = useState([]);
  const [payments, setPayments] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [outages, setOutages] = useState([]);
  const [tariff, setTariff] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const profileRes = await consumerAPI.getProfile();
      const p = profileRes.data.data;
      setProfile(p);
      // Each piece loads independently: one failing request must not blank the dashboard.
      const [b, pay, c, o, t] = await Promise.allSettled([
        billAPI.getByConsumer(p._id, { limit: 12 }),
        paymentAPI.getByConsumer(p._id, { limit: 5 }),
        complaintAPI.getMy(),
        outageAPI.list({ mine: true, when: 'current' }),
        tariffAPI.getMine(),
      ]);
      if (b.status === 'fulfilled') setBills(b.value.data.data || []);
      if (pay.status === 'fulfilled') setPayments(pay.value.data.data || []);
      if (c.status === 'fulfilled') setComplaints(c.value.data.data || []);
      if (o.status === 'fulfilled') setOutages(o.value.data.data || []);
      if (t.status === 'fulfilled') setTariff(t.value.data.data);
    } catch (err) {
      toast.error(err.response?.status === 404
        ? 'Consumer profile not found. Please contact support.'
        : 'Could not load your dashboard. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const downloadBill = async (bill) => {
    try {
      const res = await billAPI.download(bill._id);
      const url = URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url; a.download = `Bill_${bill.billNumber || bill._id}.pdf`;
      document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    } catch {
      toast.error('Could not download the bill');
    }
  };

  if (loading) return <div className="page-loading"><div className="spinner" /></div>;

  // ── Everything below is derived from real records ──
  const unpaid = bills.filter((b) => b.status === 'pending' || b.status === 'overdue');
  const due = unpaid[0];
  const totalDue = unpaid.reduce((s, b) => s + (b.totalAmount || 0), 0);
  const latest = bills[0];
  const dueLeft = due ? daysUntil(due.dueDate) : 0;
  const dueText = !due ? '' : dueLeft > 1 ? `Due in ${dueLeft} days (${day(due.dueDate)})`
    : dueLeft === 1 ? `Due tomorrow (${day(due.dueDate)})`
    : dueLeft === 0 ? 'Due today'
    : `${Math.abs(dueLeft)} day${dueLeft === -1 ? '' : 's'} overdue. Pay now to avoid further charges.`;
  const previous = bills[1];
  const change = latest && previous?.unitsConsumed
    ? ((latest.unitsConsumed - previous.unitsConsumed) / previous.unitsConsumed) * 100 : null;
  const lastPayment = payments[0];
  const recent3 = bills.slice(0, 3);
  const estimate = recent3.length ? recent3.reduce((s, b) => s + b.totalAmount, 0) / recent3.length : null;
  const openComplaints = complaints.filter((c) => ['pending', 'assigned', 'in_progress'].includes(c.status)).length;

  const monthly = [...bills].reverse().slice(-6).map((b) => ({ name: MONTHS[b.month - 1], units: b.unitsConsumed || 0 }));
  const amounts = [...bills].reverse().slice(-6).map((b) => ({ name: MONTHS[b.month - 1], amount: Math.round(b.totalAmount || 0) }));

  return (
    <div className="dashboard">
      <header className="page-header">
        <div>
          <h1>Hello, {(user?.name || profile?.fullName || '').split(' ')[0]}</h1>
          <p>Meter {profile?.meterNumber} · <span style={{ textTransform: 'capitalize' }}>{profile?.connectionType}</span> connection</p>
        </div>
      </header>

      <div className="cd-top">
        <section className="card cd-bill">
          <div className="cd-label">Amount due</div>
          <div className="cd-amount">{money(totalDue)}</div>
          {due ? (
            <>
              <p className="cd-sub">
                Bill for {MONTHS[due.month - 1]} {due.year} · {due.unitsConsumed} kWh{' '}
                <Badge value={due.status} />
              </p>
              <p className={`cd-sub cd-due ${dueLeft < 0 ? 'late' : dueLeft <= 3 ? 'soon' : ''}`}>{dueText}</p>
              {unpaid.length > 1 && <p className="cd-sub">Includes {unpaid.length - 1} earlier unpaid bill{unpaid.length > 2 ? 's' : ''}.</p>}
              <div className="cd-actions">
                <button className="btn btn-primary" onClick={() => navigate('/consumer/bills')}>Pay now</button>
                <button className="btn btn-secondary" onClick={() => downloadBill(due)}><FiDownload /> Download bill</button>
              </div>
            </>
          ) : (
            <>
              <p className="cd-sub">{latest ? 'You are all paid up. Nothing is due right now.' : 'No bills have been generated for your meter yet.'}</p>
              <div className="cd-actions">
                <button className="btn btn-secondary" onClick={() => navigate('/consumer/bills')}>View bills</button>
              </div>
            </>
          )}
        </section>

        <section className="card cd-glance">
          <h3>This month at a glance</h3>
          <dl>
            <div><dt>Units used</dt><dd>{latest ? `${latest.unitsConsumed} kWh` : '—'}
              {change !== null && <small className={change > 0 ? 'up' : 'down'}> {change > 0 ? '+' : ''}{change.toFixed(0)}% vs last month</small>}</dd></div>
            <div><dt>Last payment</dt><dd>{lastPayment ? `${money(lastPayment.amount)}` : '—'}
              {lastPayment && <small> {day(lastPayment.paymentDate || lastPayment.createdAt)}</small>}</dd></div>
            <div><dt>Estimated next bill</dt><dd>{estimate !== null ? money(estimate) : '—'}
              {estimate !== null && <small> average of your last {recent3.length}</small>}</dd></div>
            <div><dt>Open complaints</dt><dd>{openComplaints}
              {openComplaints > 0 && <button className="cd-link" onClick={() => navigate('/consumer/complaints')}>View</button>}</dd></div>
          </dl>
        </section>
      </div>


      {tariff && latest && <SlabMeter units={latest.unitsConsumed} slabs={tariff.slabs} />}

      <div className="analytics-grid">
        <section className="card chart-card">
          <div className="chart-header"><h3>Monthly consumption</h3><span className="chart-badge">kWh</span></div>
          {monthly.length === 0 ? <ChartEmpty>No bills yet.</ChartEmpty> : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={monthly} margin={{ left: -16 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E3E8E4" />
                <XAxis dataKey="name" {...AXIS} /><YAxis {...AXIS} />
                <Tooltip {...TIP} formatter={(v) => [`${v} kWh`, 'Used']} />
                <Bar dataKey="units" radius={[4, 4, 0, 0]}>
                  {monthly.map((_, i) => <Cell key={i} fill={i === monthly.length - 1 ? '#E0A100' : '#0F6B73'} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </section>

        <section className="card chart-card">
          <div className="chart-header"><h3>Bill amount</h3><span className="chart-badge">PKR</span></div>
          {amounts.length === 0 ? <ChartEmpty>No bills yet.</ChartEmpty> : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={amounts} margin={{ left: -8 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E3E8E4" />
                <XAxis dataKey="name" {...AXIS} /><YAxis {...AXIS} />
                <Tooltip {...TIP} formatter={(v) => [money(v), 'Bill']} />
                <Bar dataKey="amount" fill="#0F6B73" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </section>
      </div>

      <div className="analytics-grid">
        <section className="card section-card">
          <div className="section-header">
            <h3>Recent payments</h3>
            <button className="view-all-btn" onClick={() => navigate('/consumer/payments')}>View all <FiArrowRight /></button>
          </div>
          {payments.length === 0 ? <p className="empty-msg">No payments yet.</p> : payments.slice(0, 5).map((p) => (
            <div className="transaction-item" key={p._id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
              <div>
                <div style={{ fontWeight: 600 }}>{money(p.amount)}</div>
                <div style={{ color: 'var(--muted)', fontSize: '.85rem', textTransform: 'capitalize' }}>
                  {String(p.paymentMethod || '').replace('_', ' ')} · {day(p.paymentDate || p.createdAt)}
                </div>
              </div>
              <Badge value={p.status} />
            </div>
          ))}
        </section>

        <section className="card section-card">
          <div className="section-header">
            <h3>Power cuts in your area</h3>
            <button className="view-all-btn" onClick={() => navigate('/consumer/outages')}>Schedule <FiArrowRight /></button>
          </div>
          {outages.length === 0 ? <p className="empty-msg">No power cuts planned right now.</p> : outages.slice(0, 3).map((o) => (
            <div className="transaction-item" key={o._id}>
              <div className="row-between">
                <div style={{ fontWeight: 600 }}>{day(o.date)}, {o.startTime} to {o.endTime}</div>
                <Badge value={o.phase === 'active' ? 'Now' : 'Upcoming'} />
              </div>
              <div className="muted small" style={{ textTransform: 'capitalize' }}>{o.area} · {label(o.type)}{o.reason ? ` · ${o.reason}` : ''}</div>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
