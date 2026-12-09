import React, { useEffect, useState } from 'react';
import { consumerAPI, authAPI } from '../../services/api.js';
import Badge from '../../components/Badge.jsx';
import { FiUser, FiMail, FiPhone, FiMapPin, FiHash, FiZap, FiLock, FiCamera, FiEdit2 } from 'react-icons/fi';
import toast from 'react-hot-toast';
import './ConsumerProfile.css';

const MIN_PASSWORD = 8;

const getImageUrl = (url) => {
  if (!url) return null;
  if (url.startsWith('http')) return url;
  return url.startsWith('/') ? url : `/${url}`;
};

function Info({ icon, label, value, wide }) {
  return (
    <div className={`pf-info${wide ? ' pf-info--wide' : ''}`}>
      <span className="pf-info-icon">{icon}</span>
      <div>
        <div className="pf-info-label">{label}</div>
        <div className="pf-info-value">{value || '-'}</div>
      </div>
    </div>
  );
}

export default function ConsumerProfilePage() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [passForm, setPassForm] = useState({ currentPassword: '', newPassword: '' });
  const [profileForm, setProfileForm] = useState({ fullName: '', phone: '', address: '', area: '' });
  const [isEditing, setIsEditing] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPass, setSavingPass] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => { loadProfile(); }, []);

  const loadProfile = async () => {
    try {
      const res = await consumerAPI.getProfile();
      const p = res.data.data;
      setProfile(p);
      setProfileForm({ fullName: p.fullName || '', phone: p.phone || '', address: p.address || '', area: p.area || '' });
    } catch (err) {
      console.error(err);
      toast.error('Failed to load profile');
    } finally {
      setLoading(false);
    }
  };

  const handleAvatarChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) return toast.error('Image size should be less than 2MB');
    const formData = new FormData();
    formData.append('profileImage', file);
    setUploading(true);
    try {
      const res = await consumerAPI.updateAvatar(formData);
      setProfile(res.data.data);
      toast.success('Profile picture updated');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await consumerAPI.updateProfile(profileForm);
      setProfile(res.data.data);
      setIsEditing(false);
      toast.success('Profile updated');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Update failed');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (passForm.newPassword.length < MIN_PASSWORD) {
      return toast.error(`New password must be at least ${MIN_PASSWORD} characters`);
    }
    setSavingPass(true);
    try {
      await authAPI.changePassword(passForm);
      toast.success('Password changed');
      setPassForm({ currentPassword: '', newPassword: '' });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to change password');
    } finally {
      setSavingPass(false);
    }
  };

  if (loading) return <div className="page-loading"><div className="spinner" /></div>;

  const joined = profile?.installationDate ? new Date(profile.installationDate).toLocaleDateString() : '-';

  return (
    <div className="pf-page">
      <header className="pf-header">
        <h1>Account settings</h1>
        <p>Manage your profile and security.</p>
      </header>

      <div className="pf-grid">
        <aside className="pf-side">
          <section className="pf-card pf-identity">
            <div className="pf-avatar-wrap">
              {profile?.profileImage ? (
                <img className="pf-avatar" src={getImageUrl(profile.profileImage)} alt="Profile" />
              ) : (
                <div className="pf-avatar pf-avatar--empty">
                  {uploading ? <div className="spinner-sm" /> : (profile?.fullName?.[0] || '?').toUpperCase()}
                </div>
              )}
              <label className={`pf-avatar-btn${uploading ? ' is-disabled' : ''}`} title="Change photo">
                <FiCamera />
                <input type="file" hidden accept="image/*" onChange={handleAvatarChange} disabled={uploading} />
              </label>
            </div>
            <h2 className="pf-name">{profile?.fullName}</h2>
            <p className="pf-email">{profile?.email}</p>
            <Badge value={profile?.status} />
          </section>

          <section className="pf-card">
            <h3 className="pf-card-title"><FiZap /> Connection details</h3>
            <dl className="pf-dl">
              <div><dt>Consumer ID</dt><dd>#{profile?._id?.slice(-8).toUpperCase()}</dd></div>
              <div><dt>Meter number</dt><dd>{profile?.meterNumber}</dd></div>
              <div><dt>Type</dt><dd className="pf-cap">{profile?.connectionType}</dd></div>
              <div><dt>Joined</dt><dd>{joined}</dd></div>
            </dl>
          </section>
        </aside>

        <div className="pf-main">
          {!isEditing ? (
            <section className="pf-card">
              <div className="pf-card-head">
                <h3 className="pf-card-title">Personal information</h3>
                <button type="button" className="pf-btn pf-btn--ghost" onClick={() => setIsEditing(true)}>
                  <FiEdit2 /> Edit
                </button>
              </div>
              <div className="pf-info-grid">
                <Info icon={<FiUser />} label="Full name" value={profile?.fullName} />
                <Info icon={<FiHash />} label="CNIC" value={profile?.cnic} />
                <Info icon={<FiMail />} label="Email" value={profile?.email} />
                <Info icon={<FiPhone />} label="Phone" value={profile?.phone} />
                <Info icon={<FiMapPin />} label="Address" value={profile?.address} wide />
                <Info icon={<FiMapPin />} label="Area" value={profile?.area} wide />
              </div>
            </section>
          ) : (
            <section className="pf-card">
              <h3 className="pf-card-title">Edit profile</h3>
              <form onSubmit={handleUpdateProfile} className="pf-form">
                <div className="pf-row">
                  <label className="pf-field">
                    <span>Full name</span>
                    <input className="pf-input" value={profileForm.fullName} required
                      onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })} />
                  </label>
                  <label className="pf-field">
                    <span>Phone number</span>
                    <input className="pf-input" value={profileForm.phone} required
                      onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} />
                  </label>
                </div>
                <label className="pf-field">
                  <span>Area</span>
                  <input className="pf-input" value={profileForm.area} placeholder="e.g. Model Town"
                    onChange={(e) => setProfileForm({ ...profileForm, area: e.target.value })} />
                </label>
                <label className="pf-field">
                  <span>Address</span>
                  <textarea className="pf-input" rows={3} value={profileForm.address} required
                    onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })} />
                </label>
                <div className="pf-actions">
                  <button type="button" className="pf-btn pf-btn--ghost" onClick={() => setIsEditing(false)}>Cancel</button>
                  <button type="submit" className="pf-btn pf-btn--primary" disabled={savingProfile}>
                    {savingProfile ? 'Saving...' : 'Save changes'}
                  </button>
                </div>
              </form>
            </section>
          )}

          <section className="pf-card">
            <h3 className="pf-card-title"><FiLock /> Security</h3>
            <form onSubmit={handleChangePassword} className="pf-form">
              <div className="pf-row">
                <label className="pf-field">
                  <span>Current password</span>
                  <input className="pf-input" type="password" autoComplete="current-password" required
                    value={passForm.currentPassword}
                    onChange={(e) => setPassForm({ ...passForm, currentPassword: e.target.value })} />
                </label>
                <label className="pf-field">
                  <span>New password</span>
                  <input className="pf-input" type="password" autoComplete="new-password" required
                    minLength={MIN_PASSWORD} value={passForm.newPassword}
                    onChange={(e) => setPassForm({ ...passForm, newPassword: e.target.value })} />
                  <small>At least {MIN_PASSWORD} characters.</small>
                </label>
              </div>
              <div className="pf-actions">
                <button type="submit" className="pf-btn pf-btn--primary" disabled={savingPass}>
                  {savingPass ? 'Updating...' : 'Change password'}
                </button>
              </div>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
