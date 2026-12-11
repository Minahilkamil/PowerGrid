import React, { useEffect, useState } from 'react';
import { notificationAPI } from '../../services/api.js';
import { FiBell, FiMail, FiMessageSquare, FiAlertTriangle, FiCheckCircle, FiClock, FiZap } from 'react-icons/fi';
import toast from 'react-hot-toast';
import './Consumer.css';

// The server sends these types; the icon classes (bill, payment, outage, complaint, alert) already exist in Consumer.css.
const ICONS = {
  bill: { Icon: FiMail, cls: 'bill' },
  payment: { Icon: FiCheckCircle, cls: 'payment' },
  payment_reminder: { Icon: FiMail, cls: 'bill' },
  outage: { Icon: FiZap, cls: 'outage' },
  outage_alert: { Icon: FiZap, cls: 'outage' },
  emergency: { Icon: FiAlertTriangle, cls: 'alert' },
  complaint: { Icon: FiMessageSquare, cls: 'complaint' },
  complaint_update: { Icon: FiMessageSquare, cls: 'complaint' },
  alert: { Icon: FiAlertTriangle, cls: 'alert' },
  account_alert: { Icon: FiBell, cls: 'default' },
};

const iconFor = (type) => {
  const { Icon, cls } = ICONS[type] || { Icon: FiBell, cls: 'default' };
  return <Icon className={`notif-icon ${cls}`} />;
};

export default function ConsumerNotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    (async () => {
      try {
        const res = await notificationAPI.getAll({ limit: 50 });
        setNotifications(res.data.data || []);
      } catch (err) {
        console.error(err);
        toast.error('Failed to load notifications');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const markRead = async (id) => {
    try {
      await notificationAPI.markRead(id);
      setNotifications((list) => list.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
    } catch (err) {
      console.error(err);
    }
  };

  const markAllRead = async () => {
    try {
      await notificationAPI.markAllRead();
      setNotifications((list) => list.map((n) => ({ ...n, isRead: true })));
      toast.success('All marked as read');
    } catch (err) {
      toast.error('Could not mark all as read');
    }
  };

  const unread = notifications.filter((n) => !n.isRead).length;
  const filtered = filter === 'unread' ? notifications.filter((n) => !n.isRead) : notifications;

  if (loading) return <div className="page-loading"><div className="spinner" /></div>;

  return (
    <div className="notifications-page">
      <div className="page-header">
        <div>
          <h1>Notifications</h1>
          <p>Alerts and announcements about your account</p>
        </div>
        <div className="header-actions">
          <button className="btn btn--outline" onClick={markAllRead} disabled={unread === 0}>
            Mark all as read
          </button>
        </div>
      </div>

      <div className="stats-grid" style={{ marginBottom: '2rem' }}>
        <div className="card stat-card-alt">
          <div className="sca-icon blue"><FiBell /></div>
          <div className="sca-info">
            <label>Total</label>
            <h3>{notifications.length}</h3>
            <span>Latest 50 shown</span>
          </div>
        </div>
        <div className="card stat-card-alt">
          <div className="sca-icon red"><FiAlertTriangle /></div>
          <div className="sca-info">
            <label>Unread</label>
            <h3>{unread}</h3>
            <span className={unread ? 'text-danger' : 'text-success'}>{unread ? 'Waiting for you' : 'All caught up'}</span>
          </div>
        </div>
        <div className="card stat-card-alt">
          <div className="sca-icon green"><FiCheckCircle /></div>
          <div className="sca-info">
            <label>Read</label>
            <h3>{notifications.length - unread}</h3>
            <span className="text-success">Acknowledged</span>
          </div>
        </div>
      </div>

      <div className="notif-container">
        <div className="notif-sidebar">
          <button className={`ns-item ${filter === 'all' ? 'active' : ''}`} onClick={() => setFilter('all')}>
            All <span className="count">{notifications.length}</span>
          </button>
          <button className={`ns-item ${filter === 'unread' ? 'active' : ''}`} onClick={() => setFilter('unread')}>
            Unread <span className="count">{unread}</span>
          </button>
        </div>

        <div className="notif-list-card card">
          {filtered.length === 0 ? (
            <div className="empty-state">
              <FiBell className="empty-icon" />
              <p>{filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}</p>
            </div>
          ) : (
            <div className="notif-list">
              {filtered.map((n) => (
                <div
                  key={n._id}
                  className={`notif-item ${n.isRead ? 'read' : 'unread'}`}
                  onClick={() => !n.isRead && markRead(n._id)}
                >
                  <div className="notif-icon-wrap">{iconFor(n.type)}</div>
                  <div className="notif-content">
                    <div className="notif-title-row">
                      <h4>{n.title}</h4>
                      <span className="notif-time"><FiClock /> {new Date(n.createdAt).toLocaleString()}</span>
                    </div>
                    <p>{n.message}</p>
                  </div>
                  {!n.isRead && <div className="unread-dot" />}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
