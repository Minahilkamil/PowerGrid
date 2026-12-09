import React, { useState } from 'react';
import { authAPI } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import toast from 'react-hot-toast';

// Shared by employee and admin: change your name / email and your password.
export default function AccountPage() {
  const { user, updateUser } = useAuth();
  const [profile, setProfile] = useState({ name: user?.name || '', email: user?.email || '' });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [saving, setSaving] = useState(false);
  const [changing, setChanging] = useState(false);

  const saveProfile = async (e) => {
    e.preventDefault();
    if (!profile.name.trim()) return toast.error('Enter your name');
    if (!/^\S+@\S+\.\S+$/.test(profile.email)) return toast.error('Enter a valid email address');
    setSaving(true);
    try {
      await authAPI.updateProfile({ name: profile.name.trim(), email: profile.email.trim() });
      updateUser({ name: profile.name.trim(), email: profile.email.trim() });
      toast.success('Account updated');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update your account');
    } finally { setSaving(false); }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    if (pw.newPassword.length < 6) return toast.error('New password must be at least 6 characters');
    if (pw.newPassword !== pw.confirm) return toast.error('The two new passwords do not match');
    setChanging(true);
    try {
      const res = await authAPI.changePassword({ currentPassword: pw.currentPassword, newPassword: pw.newPassword });
      if (res.data.token) localStorage.setItem('token', res.data.token);
      setPw({ currentPassword: '', newPassword: '', confirm: '' });
      toast.success('Password changed');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not change your password');
    } finally { setChanging(false); }
  };

  return (
    <div className="page-container">
      <header className="page-header">
        <div><h1>Account</h1><p style={{ textTransform: 'capitalize' }}>Signed in as {user?.role}</p></div>
      </header>

      <div className="analytics-grid">
        <section className="card section-card">
          <div className="section-header"><h3>Your details</h3></div>
          <form onSubmit={saveProfile} noValidate>
            <div className="form-group"><label htmlFor="ac-name">Name</label>
              <input id="ac-name" value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} /></div>
            <div className="form-group"><label htmlFor="ac-email">Email</label>
              <input id="ac-email" type="email" value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} /></div>
            <button className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button>
          </form>
        </section>

        <section className="card section-card">
          <div className="section-header"><h3>Change password</h3></div>
          <form onSubmit={savePassword} noValidate>
            <div className="form-group"><label htmlFor="ac-cur">Current password</label>
              <input id="ac-cur" type="password" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} /></div>
            <div className="form-group"><label htmlFor="ac-new">New password</label>
              <input id="ac-new" type="password" autoComplete="new-password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />
              <div className="field-hint">At least 6 characters.</div></div>
            <div className="form-group"><label htmlFor="ac-conf">Confirm new password</label>
              <input id="ac-conf" type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} /></div>
            <button className="btn btn-secondary" disabled={changing}>{changing ? 'Changing…' : 'Change password'}</button>
          </form>
        </section>
      </div>
    </div>
  );
}
