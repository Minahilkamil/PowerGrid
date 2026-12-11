import React, { useEffect, useMemo, useState } from 'react';
import { consumerAPI, meterAPI } from '../../services/api.js';
import { FiZap, FiActivity, FiAlertCircle, FiCalendar, FiBox, FiClock, FiCheckCircle, FiList } from 'react-icons/fi';
import Badge from '../../components/Badge.jsx';
import Table from '../../components/Table.jsx';
import toast from 'react-hot-toast';
import './Consumer.css';

const pretty = (s) => String(s || '').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString() : 'N/A');

export default function ConsumerMeterPage() {
  const [profile, setProfile] = useState(null);
  const [readings, setReadings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const pRes = await consumerAPI.getProfile();
        const p = pRes.data.data;
        setProfile(p);
        const mRes = await meterAPI.getByConsumer(p._id);
        const list = mRes.data.data || [];
        // Newest first, whatever order the server returns them in.
        setReadings([...list].sort((a, b) => new Date(b.readingDate) - new Date(a.readingDate)));
      } catch (err) {
        console.error(err);
        toast.error('Failed to load meter data');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const latest = readings[0];

  // Compare the latest month with the average of the earlier ones. Real numbers only.
  const usage = useMemo(() => {
    if (readings.length < 2) {
      return { kind: 'info', title: 'Usage trend', text: 'Your trend appears after two or more monthly readings.' };
    }
    const earlier = readings.slice(1).map((r) => Number(r.unitsConsumed) || 0);
    const avg = earlier.reduce((a, b) => a + b, 0) / earlier.length;
    const last = Number(latest.unitsConsumed) || 0;
    if (avg <= 0) {
      return { kind: 'info', title: 'Usage trend', text: `Your latest reading used ${last} units.` };
    }
    const pct = Math.round(((last - avg) / avg) * 100);
    if (pct > 25) {
      return { kind: 'warning', title: 'Higher than usual', text: `Your latest reading (${last} units) is ${pct}% above your average of ${Math.round(avg)} units.` };
    }
    if (pct < -25) {
      return { kind: 'success', title: 'Lower than usual', text: `Your latest reading (${last} units) is ${Math.abs(pct)}% below your average of ${Math.round(avg)} units.` };
    }
    return { kind: 'success', title: 'Steady usage', text: `Your latest reading (${last} units) is close to your average of ${Math.round(avg)} units.` };
  }, [readings, latest]);

  const columns = [
    { key: 'readingDate', label: 'Reading date', render: (r) => <span>{fmtDate(r.readingDate)}</span> },
    { key: 'currentReading', label: 'Meter reading', render: (r) => <span className="font-bold">{r.currentReading} kWh</span> },
    {
      key: 'unitsConsumed',
      label: 'Units used',
      render: (r) => <Badge value={`${r.unitsConsumed} units`} color={r.unitsConsumed > 300 ? 'red' : 'green'} />,
    },
    { key: 'recordedBy', label: 'Recorded by', render: (r) => <span>{r.recordedBy?.name || 'Staff'}</span> },
  ];

  if (loading) return <div className="page-loading"><div className="spinner" /></div>;

  return (
    <div className="meter-page">
      <div className="page-header">
        <div>
          <h1>Meter information</h1>
          <p>Your meter details and reading history</p>
        </div>
      </div>

      <div className="meter-stats-grid">
        <div className="card stat-card-alt">
          <div className="sca-icon blue"><FiZap /></div>
          <div className="sca-info">
            <label>Account status</label>
            <h3>{pretty(profile?.status) || 'Active'}</h3>
            <span className="text-success"><FiCheckCircle /> Meter {profile?.meterNumber}</span>
          </div>
        </div>
        <div className="card stat-card-alt">
          <div className="sca-icon purple"><FiActivity /></div>
          <div className="sca-info">
            <label>Last reading</label>
            <h3>{latest ? `${latest.currentReading} kWh` : 'No reading yet'}</h3>
            <span>Recorded: {fmtDate(latest?.readingDate)}</span>
          </div>
        </div>
        <div className="card stat-card-alt">
          <div className="sca-icon yellow"><FiBox /></div>
          <div className="sca-info">
            <label>Connection type</label>
            <h3>{pretty(profile?.connectionType)}</h3>
            <span>{profile?.meterNumber}</span>
          </div>
        </div>
      </div>

      <div className="meter-overview">
        <div className="card meter-details-card">
          <div className="mdc-header">
            <div className="mdc-icon"><FiZap /></div>
            <div>
              <h3>Meter details</h3>
              <p>Information on record for your connection</p>
            </div>
          </div>

          <div className="mdc-grid">
            <div className="mdc-item">
              <FiBox className="mi-icon" />
              <div><label>Meter number</label><span>{profile?.meterNumber}</span></div>
            </div>
            <div className="mdc-item">
              <FiCalendar className="mi-icon" />
              <div><label>Installation date</label><span>{fmtDate(profile?.installationDate)}</span></div>
            </div>
            <div className="mdc-item">
              <FiList className="mi-icon" />
              <div><label>Readings on record</label><span>{readings.length}</span></div>
            </div>
            <div className="mdc-item">
              <FiClock className="mi-icon" />
              <div><label>Billing cycle</label><span>Monthly</span></div>
            </div>
          </div>
        </div>

        <div className="meter-alerts-section">
          <div className={`card alert-card-mini ${usage.kind}`}>
            {usage.kind === 'warning' ? <FiAlertCircle /> : <FiActivity />}
            <div>
              <h4>{usage.title}</h4>
              <p>{usage.text}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="card table-card" style={{ marginTop: '1.5rem' }}>
        <div className="card-header-row">
          <h3>Reading history</h3>
        </div>
        <Table columns={columns} data={readings} loading={loading} emptyMsg="No readings have been recorded for your meter yet." />
      </div>
    </div>
  );
}
