import React, { useCallback, useEffect, useState } from 'react';
import Table from '../../components/Table.jsx';
import Badge from '../../components/Badge.jsx';
import Modal from '../../components/Modal.jsx';
import toast from 'react-hot-toast';
import { FiPlus, FiMapPin, FiTrash2, FiSlash } from 'react-icons/fi';
import { outageAPI } from '../../services/api.js';
import './Page.css';

const pretty = (s) => String(s || '').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

const phaseColor = (p) => {
  if (p === 'active') return 'red';
  if (p === 'upcoming') return 'yellow';
  if (p === 'cancelled') return 'orange';
  return 'green';
};

// Today's date in Pakistan time, as YYYY-MM-DD for the date input.
const todayPKT = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Karachi' });

const emptyForm = () => ({
  area: '',
  date: todayPKT(),
  startTime: '',
  endTime: '',
  type: 'scheduled',
  reason: '',
  notify: true,
});

const tabBtn = (active) => ({
  padding: '8px 16px',
  borderRadius: 8,
  border: '1px solid #cfd8dc',
  background: active ? '#14232b' : '#fff',
  color: active ? '#fff' : '#14232b',
  cursor: 'pointer',
  font: 'inherit',
});

export default function LoadSheddingPage() {
  const [tab, setTab] = useState('current');
  const [schedules, setSchedules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [addModal, setAddModal] = useState(false);
  const [form, setForm] = useState(emptyForm());
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await outageAPI.list({ when: tab });
      setSchedules(res.data.data || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load schedules');
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => { load(); }, [load]);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await outageAPI.create(form);
      const n = res.data.notified || 0;
      toast.success(form.notify ? `Schedule created. ${n} consumer(s) notified.` : 'Schedule created.');
      setAddModal(false);
      setForm(emptyForm());
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not create the schedule');
    } finally {
      setSaving(false);
    }
  };

  const cancelSchedule = async (s) => {
    if (!window.confirm(`Cancel the power cut in ${s.area}?`)) return;
    try {
      await outageAPI.update(s._id, { status: 'cancelled' });
      toast.success('Schedule cancelled');
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not cancel');
    }
  };

  const removeSchedule = async (s) => {
    if (!window.confirm(`Delete the schedule for ${s.area}? This cannot be undone.`)) return;
    try {
      await outageAPI.remove(s._id);
      toast.success('Schedule deleted');
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not delete');
    }
  };

  const columns = [
    {
      key: 'area',
      label: 'Area',
      render: (s) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <FiMapPin style={{ color: '#7B8A94' }} />
          <strong>{s.area}</strong>
        </div>
      ),
    },
    { key: 'date', label: 'Date', render: (s) => String(s.date).slice(0, 10) },
    { key: 'time', label: 'Time', render: (s) => `${s.startTime} - ${s.endTime}` },
    { key: 'duration', label: 'Duration', render: (s) => (s.duration != null ? `${s.duration} h` : '-') },
    { key: 'type', label: 'Type', render: (s) => pretty(s.type) },
    { key: 'phase', label: 'Status', render: (s) => <Badge value={pretty(s.phase)} color={phaseColor(s.phase)} /> },
    { key: 'reason', label: 'Reason', render: (s) => s.reason || '-' },
    {
      key: 'actions',
      label: '',
      render: (s) => (
        <div className="actions-cell">
          {(s.phase === 'upcoming' || s.phase === 'active') && (
            <button className="action-btn" title="Cancel this power cut" onClick={() => cancelSchedule(s)}>
              <FiSlash />
            </button>
          )}
          <button className="action-btn text-red" title="Delete" onClick={() => removeSchedule(s)}>
            <FiTrash2 />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="page-container">
      <div className="page-header-row">
        <div>
          <h1>Load shedding</h1>
          <p>Planned power cuts. Times are in Pakistan time. Consumers in the area are notified when you create a schedule.</p>
        </div>
        <button className="btn-add" onClick={() => setAddModal(true)}>
          <FiPlus /> Add schedule
        </button>
      </div>

      <div style={{ display: 'flex', gap: 8, margin: '16px 0' }}>
        <button style={tabBtn(tab === 'current')} onClick={() => setTab('current')}>Active and upcoming</button>
        <button style={tabBtn(tab === 'past')} onClick={() => setTab('past')}>Past</button>
      </div>

      <div className="table-card">
        <Table columns={columns} data={schedules} loading={loading} emptyMsg="No schedules found." />
      </div>

      <Modal open={addModal} onClose={() => setAddModal(false)} title="New outage schedule">
        <form onSubmit={submit}>
          <div className="lf-group">
            <label>Area</label>
            <input
              type="text"
              className="modal-input"
              placeholder="e.g. Model Town"
              maxLength={100}
              required
              value={form.area}
              onChange={(e) => setForm({ ...form, area: e.target.value })}
            />
          </div>
          <div className="lf-group">
            <label>Date</label>
            <input
              type="date"
              className="modal-input"
              required
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
            />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="lf-group">
              <label>Start time</label>
              <input
                type="time"
                className="modal-input"
                required
                value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
              />
            </div>
            <div className="lf-group">
              <label>End time</label>
              <input
                type="time"
                className="modal-input"
                required
                value={form.endTime}
                onChange={(e) => setForm({ ...form, endTime: e.target.value })}
              />
            </div>
          </div>
          <div className="lf-group">
            <label>Type</label>
            <select className="modal-input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              <option value="scheduled">Scheduled</option>
              <option value="maintenance">Maintenance</option>
              <option value="emergency">Emergency</option>
            </select>
          </div>
          <div className="lf-group">
            <label>Reason (optional)</label>
            <input
              type="text"
              className="modal-input"
              maxLength={300}
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
            />
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '8px 0' }}>
            <input
              type="checkbox"
              checked={form.notify}
              onChange={(e) => setForm({ ...form, notify: e.target.checked })}
            />
            Notify consumers in this area
          </label>
          <button type="submit" className="lf-submit" disabled={saving} style={{ marginTop: '1rem' }}>
            {saving ? 'Saving...' : 'Create schedule'}
          </button>
        </form>
      </Modal>
    </div>
  );
}
