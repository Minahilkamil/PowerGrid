import React, { useState } from 'react';
import { FiDownload, FiUsers, FiFileText, FiCreditCard, FiMessageSquare } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { consumerAPI, billAPI, paymentAPI, complaintAPI } from '../../services/api.js';
import './Page.css';

// Fetch every page of a list endpoint (100 rows at a time).
const fetchAllPages = async (fetchPage) => {
  const rows = [];
  let page = 1;
  let pages = 1;
  do {
    const res = await fetchPage({ page, limit: 100 });
    rows.push(...(res.data.data || []));
    pages = res.data.pages || 1;
    page += 1;
  } while (page <= pages && page <= 200);
  return rows;
};

const SKIP_KEY = /password|token|hash|__v/i;

// Turn nested objects into flat "consumer.fullName" style columns (two levels deep).
const flatten = (obj, prefix = '', depth = 0, out = {}) => {
  Object.entries(obj || {}).forEach(([k, v]) => {
    if (SKIP_KEY.test(k)) return;
    const key = prefix ? `${prefix}.${k}` : k;
    if (v === null || v === undefined) out[key] = '';
    else if (Array.isArray(v)) out[key] = v.every((x) => typeof x !== 'object') ? v.join('; ') : '';
    else if (typeof v === 'object') {
      if (depth < 2) flatten(v, key, depth + 1, out);
    } else out[key] = v;
  });
  return out;
};

const cell = (v) => {
  let s = String(v ?? '');
  // Stop spreadsheet apps from running a cell that starts like a formula.
  if (typeof v === 'string' && /^[=@]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const toCsv = (rows) => {
  const flat = rows.map((r) => flatten(r));
  const headers = [];
  flat.forEach((r) => Object.keys(r).forEach((k) => { if (!headers.includes(k)) headers.push(k); }));
  const lines = [headers.map(cell).join(',')];
  flat.forEach((r) => lines.push(headers.map((h) => cell(r[h])).join(',')));
  return lines.join('\r\n');
};

const download = (filename, text) => {
  const blob = new Blob(['\uFEFF' + text], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};

const REPORTS = [
  { key: 'bills', title: 'Bills', desc: 'Every bill with period, units, amount breakdown and status.', icon: <FiFileText />, fetch: (p) => billAPI.getAll(p) },
  { key: 'payments', title: 'Payments', desc: 'Every payment with amount, method, receipt and date.', icon: <FiCreditCard />, fetch: (p) => paymentAPI.getAll(p) },
  { key: 'consumers', title: 'Consumers', desc: 'Consumer list with meter, area, connection type and status.', icon: <FiUsers />, fetch: (p) => consumerAPI.getAll(p) },
  { key: 'complaints', title: 'Complaints', desc: 'All complaints with category, priority, status and assignee.', icon: <FiMessageSquare />, fetch: (p) => complaintAPI.getAll(p) },
];

export default function ReportsPage() {
  const [busy, setBusy] = useState('');

  const exportReport = async (r) => {
    setBusy(r.key);
    try {
      const rows = await fetchAllPages(r.fetch);
      if (rows.length === 0) {
        toast('Nothing to export yet.');
        return;
      }
      const stamp = new Date().toISOString().slice(0, 10);
      download(`powergrid-${r.key}-${stamp}.csv`, toCsv(rows));
      toast.success(`Exported ${rows.length} row(s)`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Export failed');
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1>Reports</h1>
          <p>Download your data as CSV files. They open in Excel or Google Sheets.</p>
        </div>
      </div>

      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))' }}>
        {REPORTS.map((r) => (
          <div key={r.key} className="section-card" style={{ display: 'flex', gap: '1.5rem', alignItems: 'flex-start' }}>
            <div style={{ padding: '1rem', background: '#EEF2EF', borderRadius: 12, color: '#0B5563', fontSize: '1.5rem' }}>
              {r.icon}
            </div>
            <div style={{ flex: 1 }}>
              <h3 style={{ marginBottom: '0.5rem' }}>{r.title}</h3>
              <p style={{ color: '#52616C', fontSize: '0.9rem', marginBottom: '1.25rem' }}>{r.desc}</p>
              <button
                className="add-btn"
                style={{ padding: '0.5rem 1rem', fontSize: '0.85rem', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                disabled={busy !== ''}
                onClick={() => exportReport(r)}
              >
                <FiDownload /> {busy === r.key ? 'Preparing...' : 'Download CSV'}
              </button>
            </div>
          </div>
        ))}
      </div>

      <p style={{ color: '#52616C', fontSize: '0.85rem', marginTop: 24 }}>
        These files contain personal data (names, phone numbers, CNICs). Keep them safe and do not share them publicly.
      </p>
    </div>
  );
}
