import React, { useEffect, useState, useCallback } from 'react';
import { complaintAPI } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import Badge from '../../components/Badge.jsx';
import Modal from '../../components/Modal.jsx';
import { day, label } from '../../utils/format.js';
import toast from 'react-hot-toast';

const TABS = [
  { id: 'mine', text: 'Assigned to me' },
  { id: 'open', text: 'Waiting for someone' },
  { id: 'done', text: 'Resolved' },
];
const PRIORITY_TONE = { low: 'low', medium: 'medium', high: 'high', urgent: 'high' };

export default function EmployeeComplaintsPage() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [tab, setTab] = useState('mine');
  const [loading, setLoading] = useState(true);
  const [resolving, setResolving] = useState(null);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await complaintAPI.getAll({ limit: 100 });
      setItems(res.data.data || []);
    } catch { toast.error('Could not load complaints'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const isMine = (c) => c.assignedTo?._id === user?.id;
  const lists = {
    mine: items.filter((c) => isMine(c) && ['assigned', 'in_progress'].includes(c.status)),
    open: items.filter((c) => !c.assignedTo && c.status === 'pending'),
    done: items.filter((c) => isMine(c) && ['resolved', 'closed'].includes(c.status)),
  };

  const act = async (c, body, success) => {
    setBusy(true);
    try { await complaintAPI.update(c._id, body); toast.success(success); await load(); return true; }
    catch (err) { toast.error(err.response?.data?.message || 'That did not work'); return false; }
    finally { setBusy(false); }
  };

  const resolve = async (e) => {
    e.preventDefault();
    if (!notes.trim()) return toast.error('Write what you did to fix it');
    if (await act(resolving, { status: 'resolved', resolutionNotes: notes.trim() }, 'Marked as resolved')) { setResolving(null); setNotes(''); }
  };

  if (loading) return <div className="page-loading"><div className="spinner" /></div>;
  const list = lists[tab];

  return (
    <div className="page-container">
      <header className="page-header"><div><h1>Complaints</h1><p>Take a complaint, work on it, and close it with a note. The consumer is told at each step.</p></div></header>

      <div className="filter-bar">
        <div className="filter-tabs">
          {TABS.map((t) => (
            <button key={t.id} className={`filter-tab ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>{t.text} ({lists[t.id].length})</button>
          ))}
        </div>
      </div>

      {list.length === 0 ? (
        <div className="card section-card"><p className="empty-msg">{tab === 'mine' ? 'Nothing is assigned to you. Pick one up from "Waiting for someone".' : tab === 'open' ? 'No complaints are waiting.' : 'You have not resolved any complaints yet.'}</p></div>
      ) : list.map((c) => (
        <article className="card section-card work-card" key={c._id}>
          <div className="row-between">
            <div style={{ minWidth: 0 }}>
              <div className="muted small">{c.complaintId} · {label(c.category)} · {day(c.createdAt)}</div>
              <h3 style={{ margin: '2px 0 6px' }}>{c.title}</h3>
            </div>
            <div style={{ display: 'flex', gap: 6 }}><Badge value={c.priority} /><Badge value={label(c.status)} /></div>
          </div>
          <p style={{ color: 'var(--ink-2)', marginBottom: 10 }}>{c.description}</p>
          <div className="muted small">
            {c.consumer?.fullName} · {c.consumer?.meterNumber} · {c.consumer?.address}, {c.consumer?.area}
            {c.consumer?.phone && <> · <a className="si-link" href={`tel:${c.consumer.phone}`}>{c.consumer.phone}</a></>}
          </div>
          {c.resolutionNotes && <div className="info-banner" style={{ marginTop: 10 }}>Resolution: {c.resolutionNotes}</div>}
          <div className="cd-actions" style={{ marginTop: 14 }}>
            {!c.assignedTo && c.status === 'pending' && <button className="btn btn-primary" disabled={busy} onClick={() => act(c, { assignedTo: user.id }, 'You took this complaint')}>Take this complaint</button>}
            {isMine(c) && c.status === 'assigned' && <button className="btn btn-primary" disabled={busy} onClick={() => act(c, { status: 'in_progress' }, 'Marked as in progress')}>Start work</button>}
            {isMine(c) && ['assigned', 'in_progress'].includes(c.status) && <button className="btn btn-secondary" disabled={busy} onClick={() => { setResolving(c); setNotes(''); }}>Mark resolved</button>}
          </div>
        </article>
      ))}

      <Modal open={!!resolving} onClose={() => setResolving(null)} title="Resolve complaint" width="460px">
        <form onSubmit={resolve} noValidate>
          <p className="muted" style={{ marginBottom: 12 }}>{resolving?.title}</p>
          <div className="form-group"><label htmlFor="rs-notes">What did you do?</label>
            <textarea id="rs-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Replaced the fuse and checked voltage at the meter." maxLength={500} /></div>
          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setResolving(null)}>Cancel</button>
            <button className="btn btn-primary" disabled={busy}>Mark resolved</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
