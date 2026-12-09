import React, { useEffect, useState } from 'react';
import { FiEdit2, FiSave, FiX, FiPlus, FiTrash2 } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { tariffAPI } from '../../services/api';
import './Page.css';

const money = (n) => `PKR ${Number(n)}`;

// Turns saved slabs into a readable range label, e.g. "1 - 100 units", "Above 300 units"
const slabLabel = (slabs, i) => {
  const from = i === 0 ? 1 : Number(slabs[i - 1].upTo) + 1;
  const last = i === slabs.length - 1;
  return last ? `Above ${from - 1} units` : `${from} - ${slabs[i].upTo} units`;
};

const toDraft = (t) => ({
  slabs: t.slabs.map((s) => ({ upTo: s.upTo == null ? '' : String(s.upTo), rate: String(s.rate) })),
  fuelAdjustmentPct: String(t.fuelAdjustmentPct),
  taxPct: String(t.taxPct),
  meterRent: String(t.meterRent),
  lateFee: String(t.lateFee),
});

const row = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 };
const input = { width: 90, textAlign: 'right', padding: '6px 8px' };

export default function TariffPage() {
  const [tariffs, setTariffs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null); // connectionType being edited
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const res = await tariffAPI.getAll();
      setTariffs(res.data.data || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load tariffs');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const startEdit = (t) => { setEditing(t.connectionType); setDraft(toDraft(t)); };
  const cancel = () => { setEditing(null); setDraft(null); };

  const setField = (key, value) => setDraft((d) => ({ ...d, [key]: value }));
  const setSlab = (i, key, value) =>
    setDraft((d) => ({ ...d, slabs: d.slabs.map((s, idx) => (idx === i ? { ...s, [key]: value } : s)) }));
  const addSlab = () =>
    setDraft((d) => (d.slabs.length >= 6 ? d : { ...d, slabs: [...d.slabs, { upTo: '', rate: '' }] }));
  const removeSlab = (i) =>
    setDraft((d) => (d.slabs.length <= 1 ? d : { ...d, slabs: d.slabs.filter((_, idx) => idx !== i) }));

  const save = async () => {
    const last = draft.slabs.length - 1;
    const body = {
      slabs: draft.slabs.map((s, i) => ({ upTo: i === last ? null : s.upTo, rate: s.rate })),
      fuelAdjustmentPct: draft.fuelAdjustmentPct,
      taxPct: draft.taxPct,
      meterRent: draft.meterRent,
      lateFee: draft.lateFee,
    };
    setSaving(true);
    try {
      await tariffAPI.save(editing, body);
      toast.success('Tariff saved. New bills will use these rates.');
      cancel();
      await load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not save tariff');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="page-container"><p>Loading tariffs...</p></div>;
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1>Tariff Management</h1>
          <p>Rates are charged per unit by slab. Bills already issued keep their original amounts.</p>
        </div>
      </div>

      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))' }}>
        {tariffs.map((t) => {
          const isEditing = editing === t.connectionType;
          const view = isEditing ? draft : null;
          return (
            <div key={t.connectionType} className="section-card" style={{ borderTop: '4px solid #0B5563' }}>
              <div style={{ ...row, marginBottom: '1.25rem' }}>
                <h3 style={{ textTransform: 'capitalize', fontSize: '1.2rem' }}>{t.connectionType}</h3>
                {isEditing ? (
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button className="action-btn text-green" onClick={save} disabled={saving} title="Save"><FiSave /></button>
                    <button className="action-btn text-red" onClick={cancel} disabled={saving} title="Cancel"><FiX /></button>
                  </div>
                ) : (
                  <button className="action-btn" onClick={() => startEdit(t)} disabled={editing !== null} title="Edit"><FiEdit2 /></button>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <strong style={{ fontSize: '0.9rem' }}>Rate per unit</strong>

                {!isEditing && t.slabs.map((s, i) => (
                  <div key={i} style={row}>
                    <span style={{ color: '#52616C' }}>{slabLabel(t.slabs, i)}</span>
                    <strong>{money(s.rate)}</strong>
                  </div>
                ))}

                {isEditing && view.slabs.map((s, i) => {
                  const isLast = i === view.slabs.length - 1;
                  return (
                    <div key={i} style={row}>
                      <span style={{ color: '#52616C', minWidth: 70 }}>Slab {i + 1}</span>
                      {isLast ? (
                        <span style={{ color: '#52616C', fontSize: '0.85rem' }}>and above</span>
                      ) : (
                        <label style={{ fontSize: '0.85rem', color: '#52616C' }}>
                          up to{' '}
                          <input type="number" min="1" style={{ ...input, width: 70 }} value={s.upTo}
                            onChange={(e) => setSlab(i, 'upTo', e.target.value)} />
                        </label>
                      )}
                      <label style={{ fontSize: '0.85rem', color: '#52616C' }}>
                        PKR{' '}
                        <input type="number" min="0" step="0.01" style={{ ...input, width: 70 }} value={s.rate}
                          onChange={(e) => setSlab(i, 'rate', e.target.value)} />
                      </label>
                      <button className="action-btn text-red" onClick={() => removeSlab(i)}
                        disabled={view.slabs.length <= 1} title="Remove slab"><FiTrash2 /></button>
                    </div>
                  );
                })}

                {isEditing && (
                  <button className="action-btn" onClick={addSlab} disabled={view.slabs.length >= 6}
                    style={{ alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <FiPlus /> Add slab
                  </button>
                )}

                <hr style={{ border: 0, borderTop: '1px solid #e3e8ea', margin: '0.5rem 0' }} />

                {[
                  ['Fuel adjustment (%)', 'fuelAdjustmentPct', `${t.fuelAdjustmentPct}%`, '0.1'],
                  ['Tax (%)', 'taxPct', `${t.taxPct}%`, '0.1'],
                  ['Meter rent', 'meterRent', money(t.meterRent), '1'],
                  ['Late fee', 'lateFee', money(t.lateFee), '1'],
                ].map(([label, key, shown, step]) => (
                  <div key={key} style={row}>
                    <span style={{ color: '#52616C' }}>{label}</span>
                    {isEditing ? (
                      <input type="number" min="0" step={step} style={input} value={view[key]}
                        onChange={(e) => setField(key, e.target.value)} />
                    ) : (
                      <strong>{shown}</strong>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
