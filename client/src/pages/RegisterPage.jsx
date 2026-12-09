import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { authAPI } from '../services/api.js';
import toast from 'react-hot-toast';
import Brand from '../components/Brand.jsx';
import './SignIn.css';

const DEPARTMENTS = ['Billing & Revenue', 'Field Operations', 'Customer Service', 'Technical Support', 'Meter Management', 'Administration'];

// The backend only accepts CNICs as XXXXX-XXXXXXX-X, so format while typing.
const formatCnic = (v) => {
  const d = v.replace(/\D/g, '').slice(0, 13);
  return [d.slice(0, 5), d.slice(5, 12), d.slice(12)].filter(Boolean).join('-');
};

function Field({ id, label, hint, children }) {
  return (
    <div className="si-field">
      <label className="si-label" htmlFor={id}>{label}</label>
      {children}
      {hint && <div className="si-hint">{hint}</div>}
    </div>
  );
}

export default function RegisterPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const role = params.get('role') === 'employee' ? 'employee' : 'consumer';
  const isEmp = role === 'employee';

  const [step, setStep] = useState(1);
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [form, setForm] = useState({
    name: '', email: '', password: '', confirmPassword: '',
    cnic: '', phone: '', area: '', address: '', meterNumber: '', connectionType: 'residential',
    department: '', employeeId: '',
  });
  const set = (k, fmt = (v) => v) => (e) => { setError(''); setForm((f) => ({ ...f, [k]: fmt(e.target.value) })); };

  const checkAccount = () => {
    if (!form.name.trim()) return 'Enter your full name.';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) return 'Enter a valid email address.';
    if (form.password.length < 8) return 'Password must be at least 8 characters.';
    if (form.password !== form.confirmPassword) return 'The two passwords do not match.';
    return '';
  };
  const checkDetails = () => {
    if (!/^\d{5}-\d{7}-\d$/.test(form.cnic)) return 'Enter your 13-digit CNIC.';
    if (!/^\+?\d{10,13}$/.test(form.phone)) return 'Enter a valid phone number (10–13 digits).';
    if (isEmp) return form.department ? '' : 'Choose your department.';
    if (!form.area.trim()) return 'Enter your area.';
    if (!form.address.trim()) return 'Enter your address.';
    if (!form.meterNumber.trim()) return 'Enter the meter number printed on your bill.';
    return '';
  };

  const next = (e) => {
    e.preventDefault();
    const problem = checkAccount();
    if (problem) return setError(problem);
    setError(''); setStep(2);
  };

  const submit = async (e) => {
    e.preventDefault();
    const problem = checkDetails();
    if (problem) return setError(problem);
    setLoading(true);
    try {
      const res = await authAPI.register({
        name: form.name.trim(), email: form.email.trim(), password: form.password, role, fullName: form.name.trim(),
        cnic: form.cnic, phone: form.phone, address: form.address, area: form.area,
        ...(isEmp
          ? { department: form.department, employeeId: form.employeeId }
          : { meterNumber: form.meterNumber.trim(), connectionType: form.connectionType }),
      });
      if (res.data.pending) setSubmitted(true);
      else { toast.success('Account created. Please sign in.'); navigate('/login'); }
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const aside = (
    <aside className="si-aside" aria-label="About registration">
      <Brand />
      <div className="si-aside-body">
        <h1 className="si-headline">{isEmp ? 'Request employee access.' : 'Create your consumer account.'}</h1>
        {isEmp ? (
          <p className="si-sub">Staff accounts are reviewed by an administrator. You can sign in once your request is approved.</p>
        ) : (
          <>
            <p className="si-sub">Keep these ready. It takes about a minute.</p>
            <ul className="si-checklist">
              <li>Your CNIC number</li>
              <li>A mobile phone number</li>
              <li>The meter number printed on your electricity bill</li>
            </ul>
          </>
        )}
      </div>
    </aside>
  );

  if (submitted) {
    return (
      <div className="si-root">
        {aside}
        <main className="si-main">
          <div className="si-form-wrap">
            <h2 className="si-title">Request submitted</h2>
            <p className="si-lead">An administrator will review your application. You will be able to sign in once it is approved.</p>
            <Link className="si-submit" style={{ textDecoration: 'none' }} to="/login">Back to sign in</Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="si-root">
      {aside}
      <main className="si-main">
        <Brand className="si-mobile-brand" />
        <div className="si-form-wrap">
          <p className="si-step">Step {step} of 2</p>
          <h2 className="si-title">{step === 1 ? 'Your account' : 'Your details'}</h2>
          <p className="si-lead">
            {step === 1 ? 'You will use these to sign in.' : isEmp ? 'We use these to verify you as staff.' : 'These link your account to your meter.'}
          </p>

          {step === 1 ? (
            <form onSubmit={next} noValidate>
              <Field id="rg-name" label="Full name">
                <input id="rg-name" className="si-input" autoComplete="name" value={form.name} onChange={set('name')} />
              </Field>
              <Field id="rg-email" label="Email">
                <input id="rg-email" className="si-input" type="email" autoComplete="email" value={form.email} onChange={set('email')} />
              </Field>
              <Field id="rg-pass" label="Password" hint="At least 8 characters.">
                <div className="si-pass">
                  <input id="rg-pass" className="si-input" type={showPass ? 'text' : 'password'} autoComplete="new-password" value={form.password} onChange={set('password')} />
                  <button type="button" className="si-toggle" onClick={() => setShowPass((v) => !v)} aria-pressed={showPass}>{showPass ? 'Hide' : 'Show'}</button>
                </div>
              </Field>
              <Field id="rg-pass2" label="Confirm password">
                <input id="rg-pass2" className="si-input" type={showPass ? 'text' : 'password'} autoComplete="new-password" value={form.confirmPassword} onChange={set('confirmPassword')} />
              </Field>
              {error && <div className="si-alert" role="alert">{error}</div>}
              <button type="submit" className="si-submit">Continue</button>
            </form>
          ) : (
            <form onSubmit={submit} noValidate>
              <Field id="rg-cnic" label="CNIC" hint="Format: 35201-1234567-1">
                <input id="rg-cnic" className="si-input" inputMode="numeric" placeholder="XXXXX-XXXXXXX-X" value={form.cnic} onChange={set('cnic', formatCnic)} />
              </Field>
              <Field id="rg-phone" label="Phone number">
                <input id="rg-phone" className="si-input" type="tel" inputMode="tel" autoComplete="tel" placeholder="03001234567" value={form.phone} onChange={set('phone', (v) => v.replace(/[^\d+]/g, '').slice(0, 13))} />
              </Field>
              {isEmp ? (
                <>
                  <Field id="rg-dept" label="Department">
                    <select id="rg-dept" className="si-input" value={form.department} onChange={set('department')}>
                      <option value="">Select a department</option>
                      {DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}
                    </select>
                  </Field>
                  <Field id="rg-emp" label="Employee ID (optional)">
                    <input id="rg-emp" className="si-input" value={form.employeeId} onChange={set('employeeId')} />
                  </Field>
                </>
              ) : (
                <>
                  <div className="si-two">
                    <Field id="rg-area" label="Area">
                      <input id="rg-area" className="si-input" placeholder="e.g. Model Town" value={form.area} onChange={set('area')} />
                    </Field>
                    <Field id="rg-type" label="Connection type">
                      <select id="rg-type" className="si-input" value={form.connectionType} onChange={set('connectionType')}>
                        <option value="residential">Residential</option>
                        <option value="commercial">Commercial</option>
                        <option value="industrial">Industrial</option>
                      </select>
                    </Field>
                  </div>
                  <Field id="rg-addr" label="Address">
                    <input id="rg-addr" className="si-input" autoComplete="street-address" value={form.address} onChange={set('address')} />
                  </Field>
                  <Field id="rg-meter" label="Meter number" hint="Printed on your electricity bill.">
                    <input id="rg-meter" className="si-input" placeholder="e.g. MTR-001" value={form.meterNumber} onChange={set('meterNumber')} />
                  </Field>
                </>
              )}
              {error && <div className="si-alert" role="alert">{error}</div>}
              <div className="si-two">
                <button type="button" className="si-secondary" onClick={() => { setError(''); setStep(1); }}>Back</button>
                <button type="submit" className="si-submit" disabled={loading}>{loading ? 'Creating…' : isEmp ? 'Submit request' : 'Create account'}</button>
              </div>
            </form>
          )}

          <div className="si-foot">
            <span>Already registered? <Link className="si-link" to="/login">Sign in</Link></span>
            <span>
              {isEmp ? <>Not staff? <Link className="si-link" to="/register?role=consumer">Register as a consumer</Link></>
                     : <>Staff member? <Link className="si-link" to="/register?role=employee">Request employee access</Link></>}
            </span>
          </div>
        </div>
      </main>
    </div>
  );
}
