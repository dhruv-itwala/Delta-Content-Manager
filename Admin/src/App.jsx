import React, { useState, useEffect } from 'react';
import toast, { Toaster } from 'react-hot-toast';
import {
  ShieldAlert,
  Plus,
  Building2,
  Users,
  Copy,
  Check,
  Eye,
  EyeOff,
  Trash2,
  RefreshCw,
  Search,
  Lock,
  Key,
  ExternalLink,
  LogOut,
  X,
  Sparkles,
} from 'lucide-react';
import { api } from './services/api';
import styles from './App.module.css';

export default function App() {
  const [adminUser, setAdminUser] = useState(() => {
    try {
      const saved = localStorage.getItem('delta_superadmin');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // Login form
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showAdminPass, setShowAdminPass] = useState(false);
  const [showModalPass, setShowModalPass] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Agency data
  const [agencies, setAgencies] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [revealed, setRevealed] = useState({});
  const [copiedKey, setCopiedKey] = useState(null);

  // Modal
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [recentCreds, setRecentCreds] = useState(null);

  // Form
  const [agencyName, setAgencyName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [customPassword, setCustomPassword] = useState('');
  const [tier, setTier] = useState('Agency Pro');
  const [brandsLimit, setBrandsLimit] = useState(25);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (adminUser) {
      loadAgencies();
    }
  }, [adminUser]);

  const loadAgencies = async () => {
    setLoading(true);
    try {
      const res = await api.admin.getAgencies();
      if (res.data?.agencies) {
        setAgencies(res.data.agencies);
      }
    } catch (err) {
      console.error('Failed to load agencies:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setIsLoggingIn(true);
    setLoginError('');
    try {
      const res = await api.admin.login({ username, password });
      if (res.data?.success) {
        setAdminUser(res.data.admin);
        localStorage.setItem('delta_superadmin', JSON.stringify(res.data.admin));
        toast.success(`Welcome back, ${res.data.admin.username}!`);
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Invalid Super Admin credentials';
      setLoginError(msg);
      toast.error(msg);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = () => {
    setAdminUser(null);
    localStorage.removeItem('delta_superadmin');
    toast.success('Logged out from Super Admin.');
  };

  const handleCreateAgency = async (e) => {
    e.preventDefault();
    if (!agencyName || !ownerName || !ownerEmail) {
      const msg = 'Please enter Agency Name, Owner Name, and Owner Email.';
      setFormError(msg);
      toast.error(msg);
      return;
    }

    setIsSubmitting(true);
    setFormError('');

    try {
      const res = await api.admin.createAgency({
        name: agencyName,
        ownerName,
        ownerEmail,
        customPassword,
        tier,
        brandsLimit,
      });

      if (res.data?.success) {
        setRecentCreds(res.data.credentials);
        setIsCreateOpen(false);
        setAgencyName('');
        setOwnerName('');
        setOwnerEmail('');
        setCustomPassword('');
        toast.success(`Agency "${res.data.agency?.name || agencyName}" created!`);
        loadAgencies();
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to create agency';
      setFormError(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const copyToClipboard = (text, key) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast.success('Copied to clipboard!');
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const toggleStatus = async (agency) => {
    const newStatus = agency.status === 'active' ? 'suspended' : 'active';
    try {
      await api.admin.updateAgency(agency._id || agency.agencyId, { status: newStatus });
      toast.success(`Agency "${agency.name}" is now ${newStatus}.`);
      loadAgencies();
    } catch (err) {
      console.error('Update status failed:', err);
      toast.error('Could not update agency status');
    }
  };

  const handleResetPassword = async (agency) => {
    if (!window.confirm(`Reset and generate a new password for agency "${agency.name}"?`)) return;
    try {
      const res = await api.admin.updateAgency(agency._id || agency.agencyId, { resetPassword: true });
      if (res.data?.newPassword) {
        setRecentCreds({
          agencyId: agency.agencyId,
          password: res.data.newPassword,
          ownerName: agency.ownerName,
          ownerEmail: agency.ownerEmail,
        });
        toast.success(`New password generated for ${agency.name}!`);
      }
      loadAgencies();
    } catch (err) {
      console.error('Password reset failed:', err);
      toast.error('Password reset failed');
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Delete agency "${name}"?`)) return;
    try {
      await api.admin.deleteAgency(id);
      toast.success(`Agency "${name}" deleted.`);
      loadAgencies();
    } catch (err) {
      console.error('Delete failed:', err);
      toast.error('Could not delete agency');
    }
  };

  const filtered = agencies.filter(
    (a) =>
      a.name?.toLowerCase().includes(search.toLowerCase()) ||
      a.agencyId?.toLowerCase().includes(search.toLowerCase()) ||
      a.ownerEmail?.toLowerCase().includes(search.toLowerCase())
  );

  // If not logged in, render the login card
  if (!adminUser) {
    return (
      <div className={styles.container}>
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 3500,
            style: {
              background: '#252824',
              color: '#F4F0E8',
              border: '1px solid rgba(229, 222, 210, 0.25)',
              fontSize: '0.85rem',
            },
          }}
        />
        <div className={styles.loginCard}>
          <div className={styles.modalHeader}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div className={styles.shieldIcon}>
                <ShieldAlert size={22} />
              </div>
              <div>
                <h3 className={styles.modalTitle}>Delta Super Admin</h3>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-tertiary)' }}>
                  Platform Agency Provisioning Portal
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleLogin} className={styles.modalForm}>
            {loginError && (
              <div
                style={{
                  padding: '10px 14px',
                  backgroundColor: 'rgba(184, 93, 85, 0.15)',
                  border: '1px solid var(--accent-rose)',
                  borderRadius: 'var(--radius-md)',
                  color: 'var(--accent-rose)',
                  fontSize: '0.84rem',
                }}
              >
                {loginError}
              </div>
            )}

            <div className={styles.formGroup}>
              <label className={styles.formLabel}>Super Admin Username or Email</label>
              <input
                type="text"
                className={styles.formInput}
                placeholder="itwala_dhruv or dhruvpitwala@gmail.com"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </div>

            <div className={styles.formGroup}>
              <label className={styles.formLabel}>Master Password</label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <input
                  type={showAdminPass ? 'text' : 'password'}
                  className={styles.formInput}
                  placeholder="Enter master password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  style={{ width: '100%', paddingRight: 40 }}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowAdminPass(!showAdminPass)}
                  style={{
                    position: 'absolute',
                    right: 12,
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-tertiary)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                  }}
                  title={showAdminPass ? 'Hide password' : 'Show password'}
                >
                  {showAdminPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={isLoggingIn} className={styles.submitBtn} style={{ marginTop: 8 }}>
              {isLoggingIn ? 'Verifying...' : 'Sign In as Super Admin'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 3500,
          style: {
            background: '#252824',
            color: '#F4F0E8',
            border: '1px solid rgba(229, 222, 210, 0.25)',
            fontSize: '0.85rem',
          },
        }}
      />
      {/* Top Navbar */}
      <header className={styles.navbar}>
        <div className={styles.brandGroup}>
          <div className={styles.shieldIcon}>
            <ShieldAlert size={22} />
          </div>
          <span className={styles.brandTitle}>Delta Content Manager</span>
          <span className={styles.brandTag}>ADMIN PROJECT</span>
        </div>

        <div className={styles.navActions}>
          <a
            href="http://localhost:5173"
            target="_blank"
            rel="noreferrer"
            className={styles.logoutBtn}
            style={{ textDecoration: 'none' }}
          >
            <ExternalLink size={15} />
            <span>Open Frontend Studio (5173)</span>
          </a>
          <button onClick={handleLogout} className={styles.logoutBtn}>
            <LogOut size={15} />
            <span>Logout</span>
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className={styles.main}>
        <div className={styles.headerRow}>
          <div>
            <h1 className={styles.pageHeading}>Agency Management Portal</h1>
            <p className={styles.pageSub}>
              Create client agencies, generate unique Agency IDs & Owner Passwords, and govern access.
            </p>
          </div>

          <button onClick={() => setIsCreateOpen(true)} className={styles.createBtn}>
            <Plus size={18} />
            Create Agency
          </button>
        </div>

        {/* Metrics */}
        <div className={styles.statsRow}>
          <div className={styles.statCard}>
            <div className={styles.statIcon}>
              <Building2 size={22} />
            </div>
            <div>
              <div className={styles.statNumber}>{agencies.length}</div>
              <div className={styles.statTitle}>Total Agencies</div>
            </div>
          </div>

          <div className={styles.statCard}>
            <div className={`${styles.statIcon} ${styles.sage}`}>
              <Check size={22} />
            </div>
            <div>
              <div className={styles.statNumber}>
                {agencies.filter((a) => a.status === 'active').length}
              </div>
              <div className={styles.statTitle}>Active Subscriptions</div>
            </div>
          </div>

          <div className={styles.statCard}>
            <div className={styles.statIcon}>
              <Users size={22} />
            </div>
            <div>
              <div className={styles.statNumber}>
                {agencies.reduce((acc, a) => acc + (a.teamMembers?.length || 1), 0)}
              </div>
              <div className={styles.statTitle}>Total Team Members</div>
            </div>
          </div>
        </div>

        {/* Provisioned Credentials Banner */}
        {recentCreds && (
          <div className={styles.noticeCard}>
            <div className={styles.noticeBody}>
              <div className={styles.noticeTitle}>
                <Check size={18} /> Agency Created Successfully!
              </div>
              <p style={{ fontSize: '0.85rem' }}>
                Hand off these credentials to the agency owner (
                <strong>{recentCreds.ownerName}</strong> &bull; {recentCreds.ownerEmail}):
              </p>
              <div className={styles.credPills}>
                <div>
                  Agency ID: <span className={styles.pillCode}>{recentCreds.agencyId}</span>
                </div>
                <div>
                  Password: <span className={styles.pillCode}>{recentCreds.password}</span>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button
                onClick={() =>
                  copyToClipboard(
                    `Delta Content Manager — Agency Login Credentials\nAgency ID: ${recentCreds.agencyId}\nPassword: ${recentCreds.password}\nOwner: ${recentCreds.ownerName}\nPortal: http://localhost:5173`,
                    'banner'
                  )
                }
                className={styles.copyNoticeBtn}
              >
                {copiedKey === 'banner' ? <Check size={16} /> : <Copy size={16} />}
                {copiedKey === 'banner' ? 'Copied!' : 'Copy Credentials'}
              </button>
              <button
                onClick={() => setRecentCreds(null)}
                style={{ color: 'var(--text-tertiary)', padding: 4 }}
              >
                <X size={18} />
              </button>
            </div>
          </div>
        )}

        {/* Search & Actions */}
        <div className={styles.toolbar}>
          <div className={styles.searchWrap}>
            <Search size={16} color="var(--text-tertiary)" />
            <input
              type="text"
              className={styles.searchInput}
              placeholder="Search by agency name, ID, or owner email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <button onClick={loadAgencies} className={styles.logoutBtn}>
            <RefreshCw size={14} className={loading ? 'spin' : ''} />
            Refresh
          </button>
        </div>

        {/* Agencies Table */}
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Agency</th>
                <th>Agency ID</th>
                <th>Owner Details</th>
                <th>Security (DB)</th>
                <th>Tier & Limits</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((agency) => {
                const isPassShown = !!revealed[agency.agencyId];

                return (
                  <tr key={agency._id || agency.agencyId}>
                    <td>
                      <div className={styles.agencyCell}>
                        <div className={styles.agencyAvatar}>
                          {agency.name?.charAt(0).toUpperCase() || 'A'}
                        </div>
                        <div>
                          <div className={styles.agencyName}>{agency.name}</div>
                          <div className={styles.agencyMembers}>
                            {agency.teamMembers?.length || 1} team members
                          </div>
                        </div>
                      </div>
                    </td>

                    <td>
                      <span className={styles.agencyIdPill}>
                        {agency.agencyId}
                        <button
                          onClick={() => copyToClipboard(agency.agencyId, `id-${agency.agencyId}`)}
                          className={styles.copyIconBtn}
                          title="Copy Agency ID"
                        >
                          {copiedKey === `id-${agency.agencyId}` ? (
                            <Check size={14} color="var(--accent-secondary)" />
                          ) : (
                            <Copy size={14} />
                          )}
                        </button>
                      </span>
                    </td>

                    <td>
                      <div>
                        <div style={{ fontWeight: 600 }}>{agency.ownerName}</div>
                        <div style={{ fontSize: '0.76rem', color: 'var(--text-tertiary)' }}>
                          {agency.ownerEmail}
                        </div>
                      </div>
                    </td>

                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontFamily: 'monospace', fontSize: '0.84rem' }}>
                          {isPassShown ? (agency.plainPassword || agency.password) : '••••••••'}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setRevealed((prev) => ({
                              ...prev,
                              [agency.agencyId]: !prev[agency.agencyId],
                            }))
                          }
                          className={styles.copyIconBtn}
                          title={isPassShown ? 'Hide Password' : 'Show Decrypted Password'}
                        >
                          {isPassShown ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => copyToClipboard(agency.plainPassword || agency.password, `pass-${agency.agencyId}`)}
                          className={styles.copyIconBtn}
                          title="Copy Password"
                        >
                          {copiedKey === `pass-${agency.agencyId}` ? (
                            <Check size={14} color="var(--accent-secondary)" />
                          ) : (
                            <Copy size={14} />
                          )}
                        </button>
                      </div>
                      <div style={{ fontSize: '0.68rem', color: 'var(--accent-secondary)', marginTop: 2, display: 'flex', alignItems: 'center', gap: 3 }}>
                        <Check size={10} /> Encrypted (AES-256)
                      </div>
                    </td>

                    <td>
                      <div style={{ fontWeight: 600, fontSize: '0.84rem' }}>{agency.tier}</div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-tertiary)' }}>
                        Max {agency.brandsLimit} Brands
                      </div>
                    </td>

                    <td>
                      <span
                        className={`${styles.statusPill} ${
                          agency.status === 'active' ? styles.statusActive : styles.statusSuspended
                        }`}
                      >
                        {agency.status === 'active' ? 'Active' : 'Suspended'}
                      </span>
                    </td>

                    <td>
                      <div className={styles.actions}>
                        <button
                          onClick={() => handleResetPassword(agency)}
                          className={styles.actionBtn}
                          title="Reset Password (Generates fresh temporary password)"
                        >
                          <Key size={14} />
                        </button>
                        <button
                          onClick={() => toggleStatus(agency)}
                          className={styles.actionBtn}
                          title="Toggle Active/Suspended"
                        >
                          <RefreshCw size={14} />
                        </button>
                        <button
                          onClick={() =>
                            handleDelete(agency._id || agency.agencyId, agency.name)
                          }
                          className={`${styles.actionBtn} ${styles.danger}`}
                          title="Delete Agency"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </main>

      {/* Create Agency Modal */}
      {isCreateOpen && (
        <div className={styles.modalBackdrop}>
          <div className={styles.modal}>
            <div className={styles.modalHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Building2 size={20} color="var(--accent-primary)" />
                <h3 className={styles.modalTitle}>Provision New Agency</h3>
              </div>
              <button
                onClick={() => setIsCreateOpen(false)}
                className={styles.cancelBtn}
                style={{ padding: 4 }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateAgency} className={styles.modalForm}>
              {formError && (
                <div
                  style={{
                    padding: '8px 12px',
                    backgroundColor: 'rgba(184, 93, 85, 0.15)',
                    border: '1px solid var(--accent-rose)',
                    borderRadius: 'var(--radius-sm)',
                    color: 'var(--accent-rose)',
                    fontSize: '0.82rem',
                  }}
                >
                  {formError}
                </div>
              )}

              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Agency Company Name *</label>
                <input
                  type="text"
                  className={styles.formInput}
                  placeholder="e.g. Apex Media Agency"
                  value={agencyName}
                  onChange={(e) => setAgencyName(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Owner Full Name *</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder="e.g. Alex Rivera"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    required
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Owner Email Address *</label>
                  <input
                    type="email"
                    className={styles.formInput}
                    placeholder="alex@apexmedia.io"
                    value={ownerEmail}
                    onChange={(e) => setOwnerEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.formLabel}>
                  Custom Password (Optional - leave blank to auto-generate)
                </label>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <input
                    type={showModalPass ? 'text' : 'password'}
                    className={styles.formInput}
                    placeholder="Leave empty for auto-generated 8-character password"
                    value={customPassword}
                    onChange={(e) => setCustomPassword(e.target.value)}
                    style={{ width: '100%', paddingRight: 40 }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowModalPass(!showModalPass)}
                    style={{
                      position: 'absolute',
                      right: 12,
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-tertiary)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                    }}
                    title={showModalPass ? 'Hide password' : 'Show password'}
                  >
                    {showModalPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Subscription Tier</label>
                  <select
                    className={styles.formInput}
                    value={tier}
                    onChange={(e) => setTier(e.target.value)}
                  >
                    <option value="Starter">Starter (5 Brands)</option>
                    <option value="Agency Pro">Agency Pro (25 Brands)</option>
                    <option value="Enterprise">Enterprise (Unlimited)</option>
                  </select>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Brand Limit</label>
                  <input
                    type="number"
                    min="1"
                    max="500"
                    className={styles.formInput}
                    value={brandsLimit}
                    onChange={(e) => setBrandsLimit(e.target.value)}
                  />
                </div>
              </div>

              <div className={styles.modalFooter} style={{ margin: '10px -24px -24px -24px' }}>
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className={styles.cancelBtn}
                >
                  Cancel
                </button>
                <button type="submit" disabled={isSubmitting} className={styles.submitBtn}>
                  {isSubmitting ? 'Creating Agency...' : 'Provision Agency & Generate ID'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

