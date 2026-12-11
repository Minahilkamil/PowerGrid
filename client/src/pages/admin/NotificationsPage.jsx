import React, { useState } from 'react';
import { FiSend } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { notificationAPI } from '../../services/api.js';
import './Page.css';

const TYPES = [
  { value: 'account_alert', label: 'General notice' },
  { value: 'payment_reminder', label: 'Payment reminder' },
  { value: 'outage_alert', label: 'Outage alert' },
  { value: 'emergency', label: 'Emergency' },
];

const typeLabel = (v) => TYPES.find((t) => t.value === v)?.label || v;

export default function NotificationsPage() {
  const [form, setForm] = useState({ title: '', message: '', type: 'account_alert', area: '' });
  const [sending, setSending] = useState(false);
  // The server does not keep a list for admins, so this only shows what was sent since you opened the page.
  const [sent, setSent] = useState([]);

  const submit = async (e) => {
    e.preventDefault();
    const who = form.area.trim() ? `active consumers in "${form.area.trim()}"` : 'ALL active consumers';
    if (!window.confirm(`Send this notice to ${who}?`)) return;

    setSending(true);
    try {
      const res = await notificationAPI.broadcast({
        title: form.title.trim(),
        message: form.message.trim(),
        type: form.type,
        area: form.area.trim(),
      });
      const count = res.data.count || 0;
      toast.success(`Sent to ${count} consumer(s)`);
      setSent((prev) => [
        { title: form.title.trim(), type: form.type, area: form.area.trim(), count, at: new Date() },
        ...prev,
      ]);
      setForm({ ...form, title: '', message: '' });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not send the notice');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1>Notifications</h1>
          <p>Send an in-app notice to consumers. They see it on their Notifications page.</p>
        </div>
      </div>

      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))' }}>
        <div className="section-card">
          <h3>Send a notice</h3>
          <form onSubmit={submit}>
            <div className="lf-group">
              <label>Type</label>
              <select className="modal-input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {TYPES.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
            </div>
            <div className="lf-group">
              <label>Area (leave empty for all consumers)</label>
              <input
                type="text"
                className="modal-input"
                placeholder="e.g. Gulberg"
                value={form.area}
                onChange={(e) => setForm({ ...form, area: e.target.value })}
              />
            </div>
            <div className="lf-group">
              <label>Title ({form.title.length}/100)</label>
              <input
                type="text"
                className="modal-input"
                maxLength={100}
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </div>
            <div className="lf-group">
              <label>Message ({form.message.length}/500)</label>
              <textarea
                className="modal-input"
                rows={5}
                maxLength={500}
                required
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
              />
            </div>
            <button
              type="submit"
              className="lf-submit"
              disabled={sending}
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
            >
              <FiSend /> {sending ? 'Sending...' : 'Send notice'}
            </button>
          </form>
        </div>

        <div className="section-card">
          <h3>Sent in this session</h3>
          {sent.length === 0 ? (
            <p style={{ color: '#52616C' }}>Nothing sent yet. Notices you send will appear here until you leave this page.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {sent.map((n, i) => (
                <div key={i} style={{ padding: '1rem', background: '#EEF2EF', borderRadius: 8, borderLeft: '4px solid #0B5563' }}>
                  <div style={{ fontWeight: 600 }}>{n.title}</div>
                  <div style={{ fontSize: '0.85rem', color: '#52616C', marginTop: 4 }}>
                    {typeLabel(n.type)} | {n.area || 'All areas'} | {n.count} consumer(s) | {n.at.toLocaleTimeString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
