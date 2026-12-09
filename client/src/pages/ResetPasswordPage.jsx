import React, { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { authAPI } from '../services/api.js';
import toast from 'react-hot-toast';
import Brand from '../components/Brand.jsx';
import './SignIn.css';

export default function ResetPasswordPage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (password.length < 6) return toast.error('Password must be at least 6 characters');
    if (password !== confirm) return toast.error('The two passwords do not match');
    setLoading(true);
    try {
      await authAPI.resetPassword(token, { password });
      setDone(true);
      setTimeout(() => navigate('/login'), 2500);
    } catch (err) {
      toast.error(err.response?.data?.message || 'This reset link is invalid or has expired');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="si-root si-single">
      <main className="si-main">
        <div className="si-card">
          <Brand className="si-card-brand" />
          <h2 className="si-title">{done ? 'Password updated' : 'Choose a new password'}</h2>
          {done ? (
            <p className="si-lead">Taking you to sign in…</p>
          ) : (
            <form onSubmit={submit} noValidate>
              <div className="si-field">
                <label className="si-label" htmlFor="rp-pass">New password</label>
                <div className="si-pass">
                  <input id="rp-pass" className="si-input" type={show ? 'text' : 'password'} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
                  <button type="button" className="si-toggle" onClick={() => setShow((v) => !v)} aria-pressed={show}>{show ? 'Hide' : 'Show'}</button>
                </div>
                <div className="si-hint">At least 6 characters.</div>
              </div>
              <div className="si-field">
                <label className="si-label" htmlFor="rp-confirm">Confirm password</label>
                <input id="rp-confirm" className="si-input" type={show ? 'text' : 'password'} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
              </div>
              <button type="submit" className="si-submit" disabled={loading}>{loading ? 'Saving…' : 'Update password'}</button>
            </form>
          )}
          <div className="si-foot"><Link className="si-link" to="/login">Back to sign in</Link></div>
        </div>
      </main>
    </div>
  );
}
