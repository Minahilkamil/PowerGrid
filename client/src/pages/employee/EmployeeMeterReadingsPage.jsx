import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { meterAPI } from '../../services/api.js';
import Modal from '../../components/Modal.jsx';
import { day, MONTHS_LONG } from '../../utils/format.js';
import { FiSearch } from 'react-icons/fi';
import toast from 'react-hot-toast';

export default function EmployeeMeterReadingsPage() {
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState('due');
  const [due, setDue] = useState([]);
  const [meta, setMeta] = useState(null);
  const [mine, setMine] = useState({ rows: [], page: 1, pages: 1 });
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [target, setTarget] = useState(null);
  const [value, setValue] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const loadDue = useCallback(async () => {
    const res = await meterAPI.getDue();
    setDue(res.data.data || []);
    setMeta(res.data.meta);
  }, []);
  const loadMine = useCallback(async (page = 1) => {
    const res = await meterAPI.getAll({ mine: true, limit: 15, page });
    setMine({ rows: res.data.data || [], page: res.data.page || 1, pages: res.data.pages || 1 });
  }, []);

  useEffect(() => {
    (async () => {
      try { await Promise.all([loadDue(), loadMine(1)]); }
      catch { toast.error('Could not load readings'); }
      finally { setLoading(false); }
    })();
  }, [loadDue, loadMine]);

  // Opened from the dashboard: /employee/meter-readings?consumer=<id>
  useEffect(() => {
    const id = params.get('consumer');
    if (id && due.length) {
      const c = due.find((x) => x._id === id);
      if (c) openRecord(c);
      setParams({}, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [due, params]);

  const openRecord = (c) => { setTarget(c); setValue(''); setNotes(''); };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? due.filter((c) => [c.fullName, c.meterNumber, c.area].some((v) => String(v || '').toLowerCase().includes(q))) : due;
  }, [due, search]);

  const previous = target?.lastReading?.value ?? 0;
  const current = value === '' ? null : Number(value);
  const units = current === null ? null : current - previous;
  const tooLow = units !== null && units < 0;

  const save = async (e) => {
    e.preventDefault();
    if (current === null || Number.isNaN(current)) return toast.error('Enter the reading shown on the meter');
    if (tooLow) return toast.error(`The reading cannot be lower than the previous one (${previous})`);
    setSaving(true);
    try {
      await meterAPI.add({ consumerId: target._id, currentReading: current, notes: notes.trim() || undefined });
      toast.success(`Saved: ${units} units for ${target.fullName}`);
      setTarget(null);
      await Promise.all([loadDue(), loadMine(1)]);
    } catch (err) {
      toast.error(err.response?.data?.message || err.response?.data?.errors?.[0]?.msg || 'Could not save the reading');
    } finally { setSaving(false); }
  };

  if (loading) return <div className="page-loading"><div className="spinner" /></div>;

  return (
    <div className="page-container">
      <header className="page-header">
        <div>
          <h1>Meter readings</h1>
          <p>{meta ? `${MONTHS_LONG[meta.month - 1]} ${meta.year}: ${meta.due} still due` : ''}</p>
        </div>
      </header>

      <div className="filter-bar">
        <div className="filter-tabs">
          <button className={`filter-tab ${tab === 'due' ? 'active' : ''}`} onClick={() => setTab('due')}>Due ({due.length})</button>
          <button className={`filter-tab ${tab === 'mine' ? 'active' : ''}`} onClick={() => setTab('mine')}>Recorded by me</button>
        </div>
        {tab === 'due' && (
          <div className="search-wrap"><FiSearch /><input placeholder="Search name, meter or area" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search" /></div>
        )}
      </div>

      {tab === 'due' ? (
        <div className="card table-card"><div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Consumer</th><th>Meter</th><th>Area</th><th style={{ textAlign: 'right' }}>Last reading</th><th /></tr></thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={5} className="empty-cell">{due.length === 0 ? 'Every active consumer has a reading this month.' : 'No one matches your search.'}</td></tr>
              ) : filtered.map((c) => (
                <tr key={c._id}>
                  <td style={{ fontWeight: 600 }}>{c.fullName}</td>
                  <td>{c.meterNumber}</td>
                  <td>{c.area}</td>
                  <td style={{ textAlign: 'right' }} className="num">{c.lastReading?.value ?? 0}</td>
                  <td style={{ textAlign: 'right' }}><button className="btn btn-primary btn-sm" onClick={() => openRecord(c)}>Record</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div></div>
      ) : (
        <div className="card table-card"><div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Date</th><th>Consumer</th><th style={{ textAlign: 'right' }}>Previous</th><th style={{ textAlign: 'right' }}>Current</th><th style={{ textAlign: 'right' }}>Units</th></tr></thead>
            <tbody>
              {mine.rows.length === 0 ? <tr><td colSpan={5} className="empty-cell">You have not recorded any readings yet.</td></tr> : mine.rows.map((r) => (
                <tr key={r._id}>
                  <td>{day(r.readingDate)}</td>
                  <td><span style={{ fontWeight: 600 }}>{r.consumer?.fullName}</span> <span className="muted small">{r.meterNumber}</span></td>
                  <td style={{ textAlign: 'right' }} className="num">{r.previousReading}</td>
                  <td style={{ textAlign: 'right' }} className="num">{r.currentReading}</td>
                  <td style={{ textAlign: 'right', fontWeight: 600 }} className="num">{r.unitsConsumed}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {mine.pages > 1 && (
          <div className="pagination">
            <button disabled={mine.page <= 1} onClick={() => loadMine(mine.page - 1)}>Previous</button>
            <span>Page {mine.page} of {mine.pages}</span>
            <button disabled={mine.page >= mine.pages} onClick={() => loadMine(mine.page + 1)}>Next</button>
          </div>
        )}</div>
      )}

      <Modal open={!!target} onClose={() => setTarget(null)} title="Record reading" width="440px">
        {target && (
          <form onSubmit={save} noValidate>
            <p style={{ fontWeight: 600 }}>{target.fullName}</p>
            <p className="muted small" style={{ marginBottom: 14 }}>{target.meterNumber} · {target.address}, {target.area}</p>
            <div className="kv"><span>Previous reading</span><b className="num">{previous}</b></div>
            <div className="form-group" style={{ marginTop: 12 }}>
              <label htmlFor="mr-current">Reading shown on the meter now</label>
              <input id="mr-current" type="number" inputMode="decimal" min="0" step="any" autoFocus value={value} onChange={(e) => setValue(e.target.value)} />
            </div>
            <div className={`kv ${tooLow ? 'bad' : ''}`}>
              <span>Units this month</span>
              <b className="num">{units === null ? '—' : tooLow ? 'lower than previous' : `${units} kWh`}</b>
            </div>
            {units !== null && units > 2000 && <p className="field-hint" style={{ color: 'var(--warning)' }}>That is very high usage. Please check the digits before saving.</p>}
            <div className="form-group" style={{ marginTop: 12 }}>
              <label htmlFor="mr-notes">Note (optional)</label>
              <input id="mr-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. meter hard to reach" />
            </div>
            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setTarget(null)}>Cancel</button>
              <button className="btn btn-primary" disabled={saving || tooLow}>{saving ? 'Saving…' : 'Save reading'}</button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
