import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import toast from 'react-hot-toast';
import { FiArrowRight } from 'react-icons/fi';
import Brand from '../components/Brand.jsx';
import './SignIn.css';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);

  const signIn = async (email, password) => {
    setLoading(true);
    try {
      const user = await login(email, password);
      toast.success(`Welcome back, ${user.name}`);
      navigate('/'); // "/" sends each role to its own dashboard
    } catch (err) {
      toast.error(err.response?.data?.message || 'Invalid email or password');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.email.trim() || !form.password) return toast.error('Enter your email and password');
    signIn(form.email.trim(), form.password);
  };

  return (
    <div className="si-root si-single">
      <main className="si-main">
        <div className="si-card">
          <Brand className="si-card-brand" />
          <h1 className="si-title">Sign in</h1>
          <p className="si-lead">Electricity billing and account management.</p>

          <form onSubmit={handleSubmit} noValidate>
            <div className="si-field">
              <div className="si-label-row">
                <label className="si-label" htmlFor="si-email">Email</label>
              </div>
              <input
                id="si-email"
                className="si-input"
                type="email"
                autoComplete="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>

            <div className="si-field">
              <div className="si-label-row">
                <label className="si-label" htmlFor="si-password">Password</label>
                <Link className="si-link si-small" to="/forgot-password">Forgot password?</Link>
              </div>
              <div className="si-pass">
                <input
                  id="si-password"
                  className="si-input"
                  type={showPass ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
                <button type="button" className="si-toggle" onClick={() => setShowPass((v) => !v)} aria-pressed={showPass}>
                  {showPass ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <button type="submit" className="si-submit" disabled={loading}>
              {loading ? 'Signing in…' : <>Sign in <FiArrowRight aria-hidden="true" /></>}
            </button>
          </form>

          <div className="si-foot">
            <span>New here? <Link className="si-link" to="/register?role=consumer">Create a consumer account</Link></span>
            <span>Staff member? <Link className="si-link" to="/register?role=employee">Request employee access</Link></span>
          </div>

        </div>
      </main>
    </div>
  );
}
