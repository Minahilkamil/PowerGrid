import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Table from '../../components/Table.jsx';
import Badge from '../../components/Badge.jsx';
import Modal from '../../components/Modal.jsx';
import toast from 'react-hot-toast';
import { FiSearch, FiEdit2 } from 'react-icons/fi';
import { complaintAPI, adminAPI } from '../../services/api.js';
import './Page.css';

const STATUSES = ['pending', 'assigned', 'in_progress', 'resolved', 'closed'];

const pretty = (s) => String(s || '').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

const statusColor = (s) => {
  if (s === 'resolved' || s === 'closed') return 'green';
  if (s === 'in_progress') return 'blue';
  if (s === 'assigned') return 'orange';
  return 'yellow';
};

const priorityColor = (p) => {
  const v = String(p || '').toLowerCase();
  if (v === 'urgent' || v === 'critical') return 'red';
  if (v === 'high') return 'orange';
  return 'blue';
};

const pagerBtn = {
  padding: '8px 14px',
  border: '1px solid #cfd8dc',
  borderRadius: 8,
  background: '#fff',
  cursor: 'pointer',
  font: 'inherit',
};

export default function ComplaintsPage() {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [staff, setStaff] = useState([]);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState({ status: 'pending', assignedTo: '', resolutionNotes: '' });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 10 };
      if (statusFilter) params.status = statusFilter;
      const res = await complaintAPI.getAll(params);
      setComplaints(res.data.data || []);
      setPages(res.data.pages || 1);
      setTotal(res.data.total || 0);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load complaints');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => { load(); }, [load]);

  // Staff list for the "assign to" dropdown. If it cannot be loaded, assigning is simply hidden.
  useEffect(() => {
    adminAPI
      .getUsers({ role: 'employee', limit: 100 })
      .then((res) => {
        const list = res.data.data || res.data.users || [];
        setStaff(
          list.filter(
            (u) =>
              (!u.role || u.role === 'employee') &&
              u.approvalStatus !== 'pending' &&
              u.approvalStatus !== 'rejected' &&
              u.isActive !== false
          )
        );
      })
      .catch(() => setStaff([]));
  }, []);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return complaints;
    return complaints.filter((c) =>
      [c.title, c.complaintId, c.consumer?.fullName, c.consumer?.meterNumber, c.category]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [complaints, search]);

  const openComplaint = (c) => {
    setSelected(c);
    setForm({
      status: c.status || 'pending',
      assignedTo: c.assignedTo?._id || '',
      resolutionNotes: c.resolutionNotes || '',
    });
  };

  const save = async (e) => {
    e.preventDefault();
    const body = {};
    if (form.status !== selected.status) body.status = form.status;
    if (form.assignedTo && form.assignedTo !== (selected.assignedTo?._id || '')) body.assignedTo = form.assignedTo;
    if (form.resolutionNotes !== (selected.resolutionNotes || '')) body.resolutionNotes = form.resolutionNotes;
    if (Object.keys(body).length === 0) {
      setSelected(null);
      return;
    }
    setSaving(true);
    try {
      await complaintAPI.update(selected._id, body);
      toast.success('Complaint updated.');
      setSelected(null);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update the complaint');
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { key: 'complaintId', label: 'ID', render: (c) => <strong>{c.complaintId || String(c._id).slice(-6).toUpperCase()}</strong> },
    {
      key: 'consumer',
      label: 'Consumer',
      render: (c) => (
        <div>
          <div>{c.consumer?.fullName || '-'}</div>
          <div style={{ fontSize: '0.8rem', color: '#52616C' }}>{c.consumer?.meterNumber || ''}</div>
        </div>
      ),
    },
    { key: 'title', label: 'Issue' },
    { key: 'category', label: 'Category', render: (c) => pretty(c.category) },
    { key: 'priority', label: 'Priority', render: (c) => <Badge value={pretty(c.priority)} color={priorityColor(c.priority)} /> },
    { key: 'status', label: 'Status', render: (c) => <Badge value={pretty(c.status)} color={statusColor(c.status)} /> },
    { key: 'assignedTo', label: 'Assigned to', render: (c) => c.assignedTo?.name || 'Unassigned' },
    { key: 'createdAt', label: 'Date', render: (c) => new Date(c.createdAt).toLocaleDateString() },
    {
      key: 'actions',
      label: '',
      render: (c) => (
        <div className="actions-cell">
          <button className="action-btn" title="Manage" onClick={() => openComplaint(c)}>
            <FiEdit2 />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1>Complaint management</h1>
          <p>{total} complaint(s). Assign staff, update progress and add resolution notes.</p>
        </div>
      </div>

      <div className="filter-bar" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <div className="search-wrap">
          <FiSearch className="search-icon" />
          <input
            type="text"
            placeholder="Search this page by issue, ID, name or meter"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="modal-input"
          style={{ width: 'auto' }}
          value={statusFilter}
          onChange={(e) => { setPage(1); setStatusFilter(e.target.value); }}
        >
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{pretty(s)}</option>
          ))}
        </select>
      </div>

      <div className="table-card">
        <Table columns={columns} data={visible} loading={loading} emptyMsg="No complaints found." />
      </div>

      {pages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 12, marginTop: 16 }}>
          <button style={pagerBtn} disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
          <span>Page {page} of {pages}</span>
          <button style={pagerBtn} disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Next</button>
        </div>
      )}

      <Modal open={!!selected} onClose={() => setSelected(null)} title={selected ? `Complaint ${selected.complaintId || ''}` : ''}>
        {selected && (
          <form onSubmit={save}>
            <div className="lf-group">
              <label>Issue</label>
              <div><strong>{selected.title}</strong></div>
              <p style={{ margin: '6px 0 0', color: '#52616C' }}>{selected.description}</p>
            </div>
            <div className="lf-group">
              <label>Consumer</label>
              <div>
                {selected.consumer?.fullName} {selected.consumer?.meterNumber ? `(${selected.consumer.meterNumber})` : ''}
              </div>
              <div style={{ color: '#52616C', fontSize: '0.9rem' }}>
                {[selected.consumer?.phone, selected.consumer?.area, selected.consumer?.address].filter(Boolean).join(' | ')}
              </div>
            </div>

            <div className="lf-group">
              <label>Status</label>
              <select className="modal-input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{pretty(s)}</option>
                ))}
              </select>
            </div>

            {staff.length > 0 && (
              <div className="lf-group">
                <label>Assign to</label>
                <select className="modal-input" value={form.assignedTo} onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}>
                  <option value="">{selected.assignedTo ? `Keep ${selected.assignedTo.name}` : 'Leave unassigned'}</option>
                  {staff.map((u) => (
                    <option key={u._id} value={u._id}>{u.name}</option>
                  ))}
                </select>
              </div>
            )}

            <div className="lf-group">
              <label>Resolution notes (shown to the consumer)</label>
              <textarea
                className="modal-input"
                rows={3}
                value={form.resolutionNotes}
                onChange={(e) => setForm({ ...form, resolutionNotes: e.target.value })}
              />
            </div>

            <button type="submit" className="lf-submit" disabled={saving} style={{ marginTop: '1rem' }}>
              {saving ? 'Saving...' : 'Save changes'}
            </button>
          </form>
        )}
      </Modal>
    </div>
  );
}
