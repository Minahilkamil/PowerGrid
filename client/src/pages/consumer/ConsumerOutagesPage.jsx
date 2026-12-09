import React, { useEffect, useState, useCallback } from 'react';
import { consumerAPI, outageAPI } from '../../services/api.js';
import Badge from '../../components/Badge.jsx';
import { day, label } from '../../utils/format.js';
import toast from 'react-hot-toast';

const PHASE_TEXT = { active: 'In progress now', upcoming: 'Upcoming', completed: 'Finished', cancelled: 'Cancelled' };

export default function ConsumerOutagesPage() {
  const [area, setArea] = useState('');
  const [tab, setTab] = useState('current');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (when) => {
    setLoading(true);
    try {
      const [p, o] = await Promise.all([consumerAPI.getProfile(), outageAPI.list({ mine: true, when })]);
      setArea(p.data.data?.area || '');
      setItems(o.data.data || []);
    } catch { toast.error('Could not load the schedule'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(tab); }, [tab, load]);

  return (
    <div className="page-container">
      <header className="page-header">
        <div>
          <h1>Load shedding</h1>
          <p>{area ? `Power cuts announced for ${area}. Times are Pakistan time.` : 'Power cuts announced for your area.'}</p>
        </div>
      </header>

      <div className="filter-bar">
        <div className="filter-tabs">
          <button className={`filter-tab ${tab === 'current' ? 'active' : ''}`} onClick={() => setTab('current')}>Upcoming</button>
          <button className={`filter-tab ${tab === 'past' ? 'active' : ''}`} onClick={() => setTab('past')}>Past</button>
        </div>
      </div>

      {loading ? <div className="page-loading"><div className="spinner" /></div> : items.length === 0 ? (
        <div className="card section-card">
          <p className="empty-msg">{tab === 'current' ? 'No power cuts are planned for your area right now. You will get a notification when one is announced.' : 'No past power cuts on record for your area.'}</p>
        </div>
      ) : items.map((o) => (
        <article className="card section-card work-card" key={o._id}>
          <div className="row-between">
            <div>
              <h3>{day(o.date)}, {o.startTime} to {o.endTime}</h3>
              <div className="muted small" style={{ textTransform: 'capitalize' }}>{o.area} · {label(o.type)} · {o.duration} hours</div>
            </div>
            <Badge value={PHASE_TEXT[o.phase] || o.phase} />
          </div>
          {o.reason && <p style={{ marginTop: 8, color: 'var(--ink-2)' }}>{o.reason}</p>}
        </article>
      ))}
    </div>
  );
}
