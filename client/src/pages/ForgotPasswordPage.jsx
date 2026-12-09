import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { authAPI } from '../services/api.js';
import toast from 'react-hot-toast';
import Brand from '../components/Brand.jsx';
import './SignIn.css';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) return toast.error('Enter a valid email address');
    setLoading(true);
    try {
      const res = await authAPI.forgotPassword({ email: email.trim() });
      setSent(res.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="si-root si-single">
      <main className="si-main">
        <div className="si-card">
          <Brand className="si-card-brand" />
          <h2 className="si-title">Reset your password</h2>
          {!sent ? (
            <>
              <p className="si-lead">Enter the email you registered with.</p>
              <form onSubmit={submit} noValidate>
                <div className="si-field">
                  <label className="si-label" htmlFor="fp-email">Email</label>
                  <input id="fp-email" className="si-input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <button type="submit" className="si-submit" disabled={loading}>{loading ? 'Sending…' : 'Send reset instructions'}</button>
              </form>
            </>
          ) : sent.resetToken ? (
            <>
              <p className="si-lead">Development mode: email is not connected, so the reset link is shown here.</p>
              <Link className="si-submit" style={{ textDecoration: 'none' }} to={`/reset-password/${sent.resetToken}`}>Choose a new password</Link>
            </>
          ) : (
            <p className="si-lead">{sent.message}</p>
          )}
          <div className="si-foot"><Link className="si-link" to="/login">Back to sign in</Link></div>
        </div>
      </main>
    </div>
  );
}
