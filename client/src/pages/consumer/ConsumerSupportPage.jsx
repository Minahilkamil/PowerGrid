import React, { useEffect, useState } from 'react';
import { supportAPI } from '../../services/api.js';
import Modal from '../../components/Modal.jsx';
import Badge from '../../components/Badge.jsx';
import { FiFileText, FiHelpCircle, FiPhone, FiPlus, FiUser, FiArrowRight, FiMail } from 'react-icons/fi';
import toast from 'react-hot-toast';
import './Consumer.css';

const FAQS = [
  { q: 'How do I pay my bill online?', a: 'You can pay via EasyPaisa, JazzCash, or Credit Card through the Payments section.' },
  { q: 'What to do during a power outage?', a: 'Check the Load Shedding section for schedules. If not scheduled, register a complaint.' },
  { q: 'How to apply for a new connection?', a: 'Go to Services > New Connection and fill out the application form with required documents.' },
  { q: 'Where can I find my consumer ID?', a: 'Your consumer ID is printed on your physical bill and also visible in your Profile.' },
];

export default function ConsumerSupportPage() {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('tickets');
  const [newTicketModal, setNewTicketModal] = useState(false);
  const [viewTicketModal, setViewTicketModal] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({ subject: '', category: 'general', description: '' });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const res = await supportAPI.getTickets();
      setTickets(res.data.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await supportAPI.createTicket(form);
      toast.success('Support ticket created!');
      setNewTicketModal(false);
      setForm({ subject: '', category: 'general', description: '' });
      loadData();
    } catch (err) {
      toast.error('Failed to create ticket');
    } finally {
      setSaving(false);
    }
  };

  const openTicket = (t) => {
    setSelectedTicket(t);
    setViewTicketModal(true);
  };

  if (loading) return <div className="page-loading"><div className="spinner" /></div>;

  return (
    <div className="support-page">
      <div className="page-header">
        <h1>Help & Support</h1>
        <p>Get assistance with your account and services</p>
      </div>

      <div className="support-tabs">
        <button className={`tab-btn ${activeTab === 'tickets' ? 'active' : ''}`} onClick={() => setActiveTab('tickets')}>
          <FiFileText /> My Tickets
        </button>
        <button className={`tab-btn ${activeTab === 'faq' ? 'active' : ''}`} onClick={() => setActiveTab('faq')}>
          <FiHelpCircle /> FAQs
        </button>
      </div>

      {activeTab === 'tickets' && (
        <div className="tickets-section">
          <div className="card-header-row">
            <h3>Support Tickets</h3>
            <button className="btn btn--primary" onClick={() => setNewTicketModal(true)}><FiPlus /> New Ticket</button>
          </div>
          
          <div className="tickets-list">
            {tickets.length === 0 ? (
              <div className="empty-msg">No support tickets found</div>
            ) : tickets.map(t => (
              <div key={t._id} className="card ticket-item" onClick={() => openTicket(t)}>
                <div className="ti-info">
                  <div className="ti-header">
                    <h4>{t.subject}</h4>
                    <Badge value={t.status} />
                  </div>
                  <p>{t.description.substring(0, 80)}...</p>
                  <div className="ti-meta">
                    <span>ID: #{t._id.slice(-6).toUpperCase()}</span>
                    <span>Category: {t.category}</span>
                    <span>Last Update: {new Date(t.updatedAt).toLocaleDateString()}</span>
                  </div>
                </div>
                <FiArrowRight className="ti-arrow" />
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'faq' && (
        <div className="faq-section">
          <div className="faq-grid">
            {FAQS.map((f, i) => (
              <div key={i} className="card faq-item">
                <h4>{f.q}</h4>
                <p>{f.a}</p>
              </div>
            ))}
          </div>
          <div className="contact-support-card card">
            <h3>Still need help?</h3>
            <p>Our support team is available 24/7 to assist you.</p>
            <div className="contact-options">
              <div className="co-item"><FiPhone /> <span>118 (Toll Free)</span></div>
              <div className="co-item"><FiMail /> <span>support@powergrid.com</span></div>
            </div>
          </div>
        </div>
      )}

      {/* New Ticket Modal */}
      <Modal open={newTicketModal} onClose={() => setNewTicketModal(false)} title="Create Support Ticket" width="500px">
        <form onSubmit={handleCreate} className="support-form">
          <div className="form-group">
            <label>Subject</label>
            <input 
              type="text" 
              placeholder="What do you need help with?"
              value={form.subject}
              onChange={(e) => setForm({...form, subject: e.target.value})}
              required
            />
          </div>
          <div className="form-group">
            <label>Category</label>
            <select value={form.category} onChange={(e) => setForm({...form, category: e.target.value})}>
              <option value="general">General Inquiry</option>
              <option value="billing">Billing Issue</option>
              <option value="technical">Technical Support</option>
              <option value="feedback">Feedback</option>
            </select>
          </div>
          <div className="form-group">
            <label>Description</label>
            <textarea 
              placeholder="Describe your issue in detail..."
              value={form.description}
              onChange={(e) => setForm({...form, description: e.target.value})}
              required
              rows={5}
            />
          </div>
          <div className="modal-actions">
            <button type="button" className="btn btn--light" onClick={() => setNewTicketModal(false)}>Cancel</button>
            <button type="submit" className="btn btn--primary" disabled={saving}>
              {saving ? 'Creating...' : 'Create Ticket'}
            </button>
          </div>
        </form>
      </Modal>

      {/* View Ticket Modal */}
      <Modal open={viewTicketModal} onClose={() => setViewTicketModal(false)} title="Ticket Conversation" width="600px">
        {selectedTicket && (
          <div className="ticket-view">
            <div className="tv-header">
              <h3>{selectedTicket.subject}</h3>
              <Badge value={selectedTicket.status} />
            </div>
            <div className="tv-chat">
              <div className="msg-item initial">
                <div className="msg-sender">You &bull; {new Date(selectedTicket.createdAt).toLocaleString()}</div>
                <div className="msg-text">{selectedTicket.description}</div>
              </div>
              {selectedTicket.messages?.map(m => (
                <div key={m._id} className={`msg-item ${m.sender.role}`}>
                  <div className="msg-sender">{m.sender.name} &bull; {new Date(m.createdAt).toLocaleString()}</div>
                  <div className="msg-text">{m.text}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
