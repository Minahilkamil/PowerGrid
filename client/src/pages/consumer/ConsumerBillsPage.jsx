import React, { useEffect, useState } from 'react';
import { consumerAPI, billAPI, paymentAPI } from '../../services/api.js';
import Table from '../../components/Table.jsx';
import Badge from '../../components/Badge.jsx';
import Modal from '../../components/Modal.jsx';
import toast from 'react-hot-toast';
import { FiCreditCard, FiDownload, FiEye, FiPrinter, FiMail, FiBarChart2, FiShield, FiZap, FiCheckCircle, FiSmartphone, FiHome } from 'react-icons/fi';
import '../admin/Page.css';
import './Consumer.css';

const EMPTY_PAY_FORM = { mobile: '', cardNumber: '', holder: '', expiry: '', cvc: '', account: '' };

// Luhn checksum – the same check real card forms run before sending anything
const luhnValid = (digits) => {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return sum % 10 === 0;
};

const validatePayment = (method, f) => {
  if (method === 'easypaisa' || method === 'jazzcash') {
    if (!/^03\d{9}$/.test(f.mobile)) return 'Enter a valid mobile account number (03XXXXXXXXX)';
  }
  if (method === 'credit_card') {
    const digits = f.cardNumber.replace(/\s/g, '');
    if (!/^\d{16}$/.test(digits)) return 'Card number must be 16 digits';
    if (!luhnValid(digits)) return 'This card number is not valid';
    if (!f.holder.trim()) return 'Enter the cardholder name';
    const m = f.expiry.match(/^(0[1-9]|1[0-2])\/(\d{2})$/);
    if (!m) return 'Expiry must be in MM/YY format';
    if (new Date(2000 + Number(m[2]), Number(m[1]), 1) <= new Date()) return 'This card has expired';
    if (!/^\d{3}$/.test(f.cvc)) return 'CVC must be 3 digits';
  }
  if (method === 'bank_transfer') {
    if (!/^[A-Za-z0-9]{10,24}$/.test(f.account.replace(/\s/g, ''))) return 'Enter a valid account number / IBAN (10–24 characters)';
  }
  return null;
};

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

export default function ConsumerBillsPage() {
  const [bills, setBills] = useState([]);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [payModal, setPayModal] = useState(false);
  const [viewModal, setViewModal] = useState(false);
  const [receiptModal, setReceiptModal] = useState(false);
  const [selectedBill, setSelectedBill] = useState(null);
  const [paymentResult, setPaymentResult] = useState(null);
  const [payMethod, setPayMethod] = useState('easypaisa');
  const [payForm, setPayForm] = useState(EMPTY_PAY_FORM);
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const pRes = await consumerAPI.getProfile();
      const profileData = pRes.data.data;
      setProfile(profileData);
      
      const bRes = await billAPI.getByConsumer(profileData._id, { limit: 50 });
      setBills(bRes.data.data || []);
    } catch (err) {
      console.error('Bills Load Error:', err);
      toast.error('Failed to load bills');
    } finally {
      setLoading(false);
    }
  };

  const openPay = (bill) => { setSelectedBill(bill); setPayForm(EMPTY_PAY_FORM); setPayModal(true); };
  const openView = (bill) => { setSelectedBill(bill); setViewModal(true); };

  const handlePay = async (e) => {
    e.preventDefault();
    const problem = validatePayment(payMethod, payForm);
    if (problem) return toast.error(problem);
    setPaying(true);
    try {
      const res = await paymentAPI.process({ 
        billId: selectedBill._id, 
        paymentMethod: payMethod, // card / wallet details are validated here and never sent to the server
      });
      setPaymentResult(res.data.data);
      toast.success('Payment successful!');
      setPayModal(false);
      setReceiptModal(true);
      loadData();
    } catch (err) { 
      toast.error(err.response?.data?.message || 'Payment failed'); 
    } finally { 
      setPaying(false); 
    }
  };

  const downloadReceipt = (payment) => {
    toast.success('Downloading payment receipt...');
    // Simulated PDF download
    const receiptContent = `
      POWERGRID PAYMENT RECEIPT
      -------------------------
      Receipt #: ${payment.receiptNumber}
      Transaction ID: ${payment.transactionId || 'N/A'}
      Date: ${new Date(payment.paymentDate).toLocaleString()}
      Consumer: ${profile?.fullName}
      Meter: ${profile?.meterNumber}
      Bill Period: ${MONTHS[payment.bill.month-1]} ${payment.bill.year}
      Amount Paid: PKR ${payment.amount.toLocaleString()}
      Payment Method: ${payment.paymentMethod.toUpperCase()}
      Status: SUCCESS
    `;
    const blob = new Blob([receiptContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Receipt_${payment.receiptNumber}.txt`;
    link.click();
  };

  const downloadPDF = async (billId) => {
    toast.success('Generating PDF bill...');
    try {
      const response = await billAPI.download(billId);
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Bill_${billId}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      console.error('Download Error:', err);
      toast.error('Failed to download bill');
    }
  };

  const columns = [
    { key: 'month', label: 'Period', render: (r) => <span className="font-bold">{MONTHS[r.month-1]} {r.year}</span> },
    { key: 'unitsConsumed', label: 'Units (kWh)', render: (r) => <span className="units-badge">{r.unitsConsumed}</span> },
    { key: 'totalAmount', label: 'Total Amount', render: (r) => <span className="amount-text">PKR {r.totalAmount?.toLocaleString()}</span> },
    { key: 'dueDate', label: 'Due Date', render: (r) => <span className={r.status === 'overdue' ? 'text-danger font-bold' : ''}>{new Date(r.dueDate).toLocaleDateString()}</span> },
    { key: 'status', label: 'Status', render: (r) => <Badge value={r.status} /> },
    { key: 'actions', label: 'Actions', render: (r) => (
      <div className="table-actions">
        <button className="icon-btn" onClick={() => openView(r)} title="View Details"><FiEye /></button>
        <button className="icon-btn" onClick={() => downloadPDF(r._id)} title="Download PDF"><FiDownload /></button>
        {r.status !== 'paid' && (
          <button className="btn btn--primary btn--sm" onClick={() => openPay(r)}>Pay Now</button>
        )}
      </div>
    )},
  ];

  const latestBill = bills[0];

  return (
    <div className="page-content">
      <div className="page-header">
        <div>
          <h1>Billing History</h1>
          <p>View, manage and pay your electricity bills</p>
        </div>
        <div className="header-actions">
          <button className="btn btn--outline" onClick={() => toast.success('Analytics report generated!')}>
            <FiBarChart2 /> Analytics
          </button>
        </div>
      </div>

      {latestBill && latestBill.status !== 'paid' && (
        <div className="bill-hero-card">
          <div className="bh-info">
            <div className="bh-label">Current Amount Due</div>
            <div className="bh-amount">PKR {latestBill.totalAmount?.toLocaleString()}</div>
            <div className="bh-meta">Due Date: {new Date(latestBill.dueDate).toLocaleDateString()} &bull; Units: {latestBill.unitsConsumed} kWh</div>
          </div>
          <div className="bh-actions">
            <button className="btn btn--primary" onClick={() => openPay(latestBill)}><FiCreditCard /> Pay Current Bill</button>
            <button className="btn btn--light" onClick={() => downloadPDF(latestBill._id)}><FiDownload /> Download Bill</button>
          </div>
        </div>
      )}

      <div className="card table-card" style={{ marginTop: '1.5rem' }}>
        <Table columns={columns} data={bills} loading={loading} emptyMsg="No billing records found." />
      </div>

      {/* Payment Modal */}
      <Modal open={payModal} onClose={() => setPayModal(false)} title="Secure Online Payment" width="450px">
        {selectedBill && (
          <form onSubmit={handlePay} className="payment-form">
            <div className="payment-summary">
              <div className="ps-row">
                <span>Bill Period</span>
                <strong>{MONTHS[selectedBill.month-1]} {selectedBill.year}</strong>
              </div>
              <div className="ps-row">
                <span>Consumer ID</span>
                <strong>#{profile?._id?.slice(-8).toUpperCase()}</strong>
              </div>
              <div className="ps-total">
                <span>Total Payable</span>
                <strong>PKR {selectedBill.totalAmount?.toLocaleString()}</strong>
              </div>
            </div>

            <div className="form-group">
              <label>Select Payment Method</label>
              <div className="payment-methods-grid">
                {[
                  { id: 'easypaisa', label: 'EasyPaisa', icon: <FiSmartphone /> },
                  { id: 'jazzcash', label: 'JazzCash', icon: <FiSmartphone /> },
                  { id: 'credit_card', label: 'Debit/Credit Card', icon: <FiCreditCard /> },
                  { id: 'bank_transfer', label: 'Bank Transfer', icon: <FiHome /> }
                ].map(m => (
                  <div 
                    key={m.id} 
                    className={`pm-item ${payMethod === m.id ? 'active' : ''}`}
                    onClick={() => setPayMethod(m.id)}
                  >
                    <span className="pm-icon">{m.icon}</span>
                    <span className="pm-label">{m.label}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="card-details-fields animate-fade-in">
              <div style={{ background: '#FFF1CC', border: '1px solid #9A6700', color: '#7A5200', borderRadius: 10, padding: '.6rem .8rem', fontSize: '.8rem', marginBottom: '.9rem' }}>
                <strong>Demo mode</strong> – no real money is charged and these details are not stored.
                {payMethod === 'credit_card' && <> Test card: <code>4242 4242 4242 4242</code>, any future expiry, any 3-digit CVC.</>}
                {(payMethod === 'easypaisa' || payMethod === 'jazzcash') && <> Use any number like <code>03001234567</code>.</>}
                {payMethod === 'bank_transfer' && <> Use any 10–24 character value, e.g. <code>PK36DEMO0000001234567890</code>.</>}
              </div>

              {(payMethod === 'easypaisa' || payMethod === 'jazzcash') && (
                <div className="form-group">
                  <label>{payMethod === 'easypaisa' ? 'EasyPaisa' : 'JazzCash'} Mobile Account Number</label>
                  <input type="tel" inputMode="numeric" placeholder="03XXXXXXXXX" maxLength={11} value={payForm.mobile}
                    onChange={(e) => setPayForm({ ...payForm, mobile: e.target.value.replace(/\D/g, '') })} />
                </div>
              )}

              {payMethod === 'credit_card' && (
                <>
                  <div className="form-group">
                    <label>Card Number</label>
                    <input type="text" inputMode="numeric" placeholder="1234 5678 9012 3456" maxLength={19} autoComplete="off"
                      value={payForm.cardNumber}
                      onChange={(e) => setPayForm({ ...payForm, cardNumber: e.target.value.replace(/\D/g, '').slice(0, 16).replace(/(.{4})/g, '$1 ').trim() })} />
                  </div>
                  <div className="form-group">
                    <label>Cardholder Name</label>
                    <input type="text" placeholder="Name on card" autoComplete="off" value={payForm.holder}
                      onChange={(e) => setPayForm({ ...payForm, holder: e.target.value })} />
                  </div>
                  <div className="form-row">
                    <div className="form-group">
                      <label>Expiry Date</label>
                      <input type="text" inputMode="numeric" placeholder="MM/YY" maxLength={5} autoComplete="off" value={payForm.expiry}
                        onChange={(e) => {
                          const d = e.target.value.replace(/\D/g, '').slice(0, 4);
                          setPayForm({ ...payForm, expiry: d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d });
                        }} />
                    </div>
                    <div className="form-group">
                      <label>CVC</label>
                      <input type="password" inputMode="numeric" placeholder="***" maxLength={3} autoComplete="off" value={payForm.cvc}
                        onChange={(e) => setPayForm({ ...payForm, cvc: e.target.value.replace(/\D/g, '') })} />
                    </div>
                  </div>
                </>
              )}

              {payMethod === 'bank_transfer' && (
                <div className="form-group">
                  <label>Your Account Number / IBAN</label>
                  <input type="text" placeholder="PK36XXXX0000001234567890" maxLength={24} autoComplete="off" value={payForm.account}
                    onChange={(e) => setPayForm({ ...payForm, account: e.target.value.replace(/[^A-Za-z0-9\s]/g, '').toUpperCase() })} />
                </div>
              )}
            </div>

            <div className="modal-actions">
              <button type="button" className="btn btn--light" onClick={() => setPayModal(false)}>Cancel</button>
              <button type="submit" className="btn btn--primary" disabled={paying}>
                {paying ? 'Processing...' : `Pay PKR ${selectedBill.totalAmount?.toLocaleString()}`}
              </button>
            </div>
            <p className="payment-footer">
              <FiShield /> Demo checkout – simulated payment, no real transaction
            </p>
          </form>
        )}
      </Modal>

      {/* Payment Receipt Modal */}
      <Modal open={receiptModal} onClose={() => setReceiptModal(false)} title="Payment Receipt" width="450px">
        {paymentResult && (
          <div className="receipt-view">
            <div className="receipt-success-icon">
              <FiCheckCircle />
            </div>
            <h2 className="receipt-title">Payment Successful!</h2>
            <p className="receipt-subtitle">Thank you for your payment.</p>

            <div className="receipt-details">
              <div className="rd-row">
                <span>Receipt Number</span>
                <strong>{paymentResult.receiptNumber}</strong>
              </div>
              <div className="rd-row">
                <span>Amount Paid</span>
                <strong>PKR {paymentResult.amount?.toLocaleString()}</strong>
              </div>
              <div className="rd-row">
                <span>Payment Date</span>
                <strong>{new Date(paymentResult.paymentDate).toLocaleString()}</strong>
              </div>
              <div className="rd-row">
                <span>Method</span>
                <Badge value={paymentResult.paymentMethod} />
              </div>
            </div>

            <div className="receipt-actions">
              <button className="btn btn--primary full-width" onClick={() => downloadReceipt(paymentResult)}>
                <FiDownload /> Download Receipt
              </button>
              <button className="btn btn--light full-width" onClick={() => setReceiptModal(false)}>
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* View Details Modal */}
      <Modal open={viewModal} onClose={() => setViewModal(false)} title="Bill Details" width="600px">
        {selectedBill && (
          <div className="bill-details-view">
            <div className="bd-header">
              <div className="bd-brand"><FiZap /> PowerGrid</div>
              <div className="bd-status"><Badge value={selectedBill.status} /></div>
            </div>

            <div className="bd-grid">
              <div className="bd-section">
                <h4>Consumer Info</h4>
                <p><strong>{profile?.fullName}</strong></p>
                <p>{profile?.meterNumber}</p>
                <p>{profile?.address}</p>
              </div>
              <div className="bd-section text-right">
                <h4>Bill Info</h4>
                <p>Period: {MONTHS[selectedBill.month-1]} {selectedBill.year}</p>
                <p>Due Date: {new Date(selectedBill.dueDate).toLocaleDateString()}</p>
                <p>Units: {selectedBill.unitsConsumed} kWh</p>
              </div>
            </div>

            <div className="bd-breakdown">
              <h4>Bill Breakdown</h4>
              <div className="bdb-row"><span>Base Amount</span><span>PKR {selectedBill.baseAmount?.toLocaleString()}</span></div>
              <div className="bdb-row"><span>Fuel Adjustment</span><span>PKR {selectedBill.fuelAdjustment?.toLocaleString()}</span></div>
              <div className="bdb-row"><span>Service Tax</span><span>PKR {selectedBill.serviceTax?.toLocaleString()}</span></div>
              <div className="bdb-row"><span>Meter Rent</span><span>PKR {selectedBill.meterRent?.toLocaleString()}</span></div>
              {selectedBill.lateFee > 0 && <div className="bdb-row text-danger"><span>Late Fee</span><span>PKR {selectedBill.lateFee?.toLocaleString()}</span></div>}
              <div className="bdb-total"><span>Total Payable</span><span>PKR {selectedBill.totalAmount?.toLocaleString()}</span></div>
            </div>

            <div className="bd-actions">
              <button className="btn btn--outline" onClick={() => window.print()}><FiPrinter /> Print</button>
              <button className="btn btn--outline" onClick={() => toast.success('Bill copy sent to email!')}><FiMail /> Email Copy</button>
              <button className="btn btn--primary" onClick={() => downloadPDF(selectedBill._id)}><FiDownload /> Download PDF</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
