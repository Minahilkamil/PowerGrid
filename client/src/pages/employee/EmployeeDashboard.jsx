import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { employeeAPI, meterAPI, complaintAPI } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import Badge from '../../components/Badge.jsx';
import { MONTHS_LONG, label } from '../../utils/format.js';
import { FiArrowRight } from 'react-icons/fi';
import toast from 'react-hot-toast';

export default function EmployeeDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);
  const [due, setDue] = useState([]);
  const [mine, setMine] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [s, d, c] = await Promise.all([
        employeeAPI.summary(),
        meterAPI.getDue(),
        complaintAPI.getAll({ assignedTo: 'me', limit: 50 }),
      ]);
      setSummary(s.data.data);
      setDue(d.data.data || []);
      setMine((c.data.data || []).filter((x) => ['assigned', 'in_progress'].includes(x.status)));
    } catch {
      toast.error('Could not load your dashboard');
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  if (loading) return <div className="page-loading"><div className="spinner" /></div>;

  const s = summary || {};
  const pct = s.totalActive ? Math.round((s.readingsDone / s.totalActive) * 100) : 0;

  return (
    <div className="dashboard">
      <header className="page-header">
        <div>
          <h1>Hello, {(user?.name || '').split(' ')[0]}</h1>
          <p>{MONTHS_LONG[(s.month || 1) - 1]} {s.year}</p>
        </div>
      </header>

      <div className="cd-top">
        <section className="card cd-bill">
          <div className="cd-label">Readings still due this month</div>
          <div className="cd-amount">{s.readingsDue ?? 0}</div>
          {s.totalActive === 0 ? (
            <p className="cd-sub">There are no active consumers yet.</p>
          ) : (
            <>
              <div className="progress" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${pct}%` }} /></div>
              <p className="cd-sub">{s.readingsDone} of {s.totalActive} consumers done ({pct}%)</p>
            </>
          )}
          <div className="cd-actions">
            <button className="btn btn-primary" onClick={() => navigate('/employee/meter-readings')}>
              {s.readingsDue ? 'Record readings' : 'View readings'}
            </button>
          </div>
        </section>

        <section className="card cd-glance">
          <h3>Your work</h3>
          <dl>
            <div><dt>Readings you recorded</dt><dd>{s.myReadings ?? 0}</dd></div>
            <div><dt>Complaints assigned to you</dt><dd>{s.openComplaints ?? 0}</dd></div>
            <div><dt>Waiting for someone to take them</dt><dd>{s.unassignedComplaints ?? 0}</dd></div>
            <div><dt>Resolved this month</dt><dd>{s.resolvedThisMonth ?? 0}</dd></div>
          </dl>
        </section>
      </div>

      <div className="analytics-grid">
        <section className="card section-card">
          <div className="section-header">
            <h3>Next readings</h3>
            <button className="view-all-btn" onClick={() => navigate('/employee/meter-readings')}>See all <FiArrowRight /></button>
          </div>
          {due.length === 0 ? <p className="empty-msg">All readings for this month are recorded.</p> : due.slice(0, 6).map((c) => (
            <div className="transaction-item row-between" key={c._id}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 600 }}>{c.fullName}</div>
                <div className="muted small">{c.meterNumber} · {c.area}</div>
              </div>
              <button className="btn btn-secondary btn-sm" onClick={() => navigate(`/employee/meter-readings?consumer=${c._id}`)}>Record</button>
            </div>
          ))}
        </section>

        <section className="card section-card">
          <div className="section-header">
            <h3>Your open complaints</h3>
            <button className="view-all-btn" onClick={() => navigate('/employee/complaints')}>See all <FiArrowRight /></button>
          </div>
          {mine.length === 0 ? <p className="empty-msg">Nothing assigned to you right now.</p> : mine.slice(0, 5).map((c) => (
            <div className="transaction-item row-between" key={c._id}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 600 }}>{c.title}</div>
                <div className="muted small">{c.consumer?.fullName} · {c.consumer?.area} · {label(c.category)}</div>
              </div>
              <Badge value={label(c.status)} />
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
