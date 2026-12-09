import React, { useState } from 'react';
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import {
  FiHome, FiUsers, FiActivity, FiFileText, FiCreditCard,
  FiUser, FiLogOut, FiMenu, FiX, FiZap, FiChevronRight,
  FiBriefcase, FiMessageSquare, FiClock, FiShield,
  FiPieChart, FiBell, FiLock
} from 'react-icons/fi';
import './Layout.css';

// Navigation is grouped so each section stays short and scannable.
const adminNav = [
  { label: 'Overview', items: [
    { to: '/admin/dashboard', icon: <FiHome />, label: 'Dashboard' },
  ]},
  { label: 'People', items: [
    { to: '/admin/consumers', icon: <FiUsers />, label: 'Consumers' },
    { to: '/admin/employees', icon: <FiBriefcase />, label: 'Employees' },
    { to: '/admin/complaints', icon: <FiMessageSquare />, label: 'Complaints' },
  ]},
  { label: 'Billing', items: [
    { to: '/admin/meter-readings', icon: <FiActivity />, label: 'Meter readings' },
    { to: '/admin/bills', icon: <FiFileText />, label: 'Bills' },
    { to: '/admin/payments', icon: <FiCreditCard />, label: 'Payments' },
    { to: '/admin/tariffs', icon: <FiZap />, label: 'Tariff rates' },
  ]},
  { label: 'Network', items: [
    { to: '/admin/load-shedding', icon: <FiClock />, label: 'Load shedding' },
    { to: '/admin/notifications', icon: <FiBell />, label: 'Notifications' },
    { to: '/admin/reports', icon: <FiPieChart />, label: 'Reports' },
  ]},
  { label: 'Account', items: [
    { to: '/admin/account', icon: <FiUser />, label: 'Account' },
  ]},
];

const consumerNav = [
  { label: 'Overview', items: [
    { to: '/consumer/dashboard', icon: <FiHome />, label: 'Dashboard' },
  ]},
  { label: 'Billing', items: [
    { to: '/consumer/bills', icon: <FiFileText />, label: 'My bills' },
    { to: '/consumer/payments', icon: <FiCreditCard />, label: 'Payments' },
    { to: '/consumer/analytics', icon: <FiActivity />, label: 'Usage analytics' },
    { to: '/consumer/meter', icon: <FiZap />, label: 'Meter info' },
  ]},
  { label: 'Help & services', items: [
    { to: '/consumer/complaints', icon: <FiMessageSquare />, label: 'Complaints' },
    { to: '/consumer/outages', icon: <FiClock />, label: 'Load shedding' },
    { to: '/consumer/services', icon: <FiBriefcase />, label: 'Services' },
    { to: '/consumer/support', icon: <FiShield />, label: 'Support' },
  ]},
  { label: 'Account', items: [
    { to: '/consumer/notifications', icon: <FiBell />, label: 'Notifications' },
    { to: '/consumer/profile', icon: <FiUser />, label: 'Profile' },
  ]},
];

const employeeNav = [
  { label: 'Overview', items: [
    { to: '/employee/dashboard', icon: <FiHome />, label: 'Dashboard' },
  ]},
  { label: 'Field work', items: [
    { to: '/employee/meter-readings', icon: <FiActivity />, label: 'Meter readings' },
    { to: '/employee/complaints', icon: <FiMessageSquare />, label: 'Complaints' },
  ]},
  { label: 'Account', items: [
    { to: '/employee/profile', icon: <FiUser />, label: 'Account' },
  ]},
];

function getPageTitle(pathname, groups) {
  for (const g of groups) for (const item of g.items) if (pathname.startsWith(item.to)) return item.label;
  return 'PowerGrid';
}

export default function Layout({ role }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const nav = role === 'admin' ? adminNav : role === 'employee' ? employeeNav : consumerNav;
  const pageTitle = getPageTitle(location.pathname, nav);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="layout">
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-logo"><FiZap /></div>
          <div className="brand-name">PowerGrid</div>
          <button className="sidebar-close" onClick={() => setOpen(false)} aria-label="Close menu">
            <FiX />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Main">
          {nav.map((group) => (
            <div className="sidebar-section" key={group.label}>
              {nav.length > 1 && group.items.length > 0 && group.label !== 'Overview' && (
                <div className="sidebar-section-label">{group.label}</div>
              )}
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                  onClick={() => setOpen(false)}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-card">
            <div className="user-avatar">{user?.name?.[0]?.toUpperCase()}</div>
            <div className="user-info-text">
              <div className="user-name">{user?.name}</div>
              <div className="user-role">{user?.role}</div>
            </div>
          </div>
          <button className="logout-btn" onClick={handleLogout}>
            <FiLogOut /> Sign out
          </button>
        </div>
      </aside>

      {open && <div className="overlay" onClick={() => setOpen(false)} />}

      <div className="main-area">
        {/* Only shown on phones/tablets: opens the sidebar drawer */}
        <header className="topbar">
          <button className="menu-btn" onClick={() => setOpen(true)} aria-label="Open menu">
            <FiMenu />
          </button>
          <span className="topbar-title">{pageTitle}</span>
        </header>

        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
