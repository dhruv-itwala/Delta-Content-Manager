import React, { useState, useEffect } from 'react';
import toast, { Toaster } from 'react-hot-toast';
import {
  Users,
  Check,
  X,
  Eye,
  EyeOff,
  Trash2,
  RefreshCw,
  Search,
  LogOut,
  Clock,
  CheckCircle2,
  Ban,
} from 'lucide-react';
import DeltaLogo from './components/DeltaLogo';
import { api } from './services/api';
import styles from './App.module.css';

const toastOptions = {
  duration: 3500,
  style: {
    background: '#FFFFFF',
    color: '#0F172A',
    border: '1px solid #E2E8F0',
    fontSize: '0.85rem',
    fontWeight: '500',
    borderRadius: '10px',
    boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.1)',
  },
};

export default function App() {
  const [adminUser, setAdminUser] = useState(() => {
    try {
      const saved = localStorage.getItem('delta_superadmin');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showAdminPass, setShowAdminPass] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    if (adminUser) {
      loadUsers();
    }
  }, [adminUser]);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const res = await api.admin.getUsers();
      if (res.data?.users) {
        setUsers(res.data.users);
      }
    } catch (err) {
      console.error('Failed to load users:', err);
      toast.error('Failed to fetch users from database');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setIsLoggingIn(true);
    setLoginError('');
    try {
      const res = await api.admin.login({ email: username, password });
      if (res.data?.success) {
        setAdminUser(res.data.admin);
        localStorage.setItem('delta_superadmin', JSON.stringify(res.data.admin));
        if (res.data.token) {
          localStorage.setItem('delta_admin_token', res.data.token);
        }
        toast.success(`Signed in as ${res.data.admin.email}`);
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Invalid Admin credentials';
      setLoginError(msg);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    try {
      await api.admin.logout();
    } catch {}
    setAdminUser(null);
    localStorage.removeItem('delta_superadmin');
    localStorage.removeItem('delta_admin_token');
    toast.success('Logged out');
  };

  const handleUpdateStatus = async (userId, newStatus, email) => {
    try {
      await api.admin.updateUserStatus(userId, newStatus);
      toast.success(`User "${email}" marked as ${newStatus}`);
      loadUsers();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update user status');
    }
  };

  const handleDeleteUser = async (userId, email) => {
    if (!window.confirm(`Permanently delete user "${email}" and all their brands & posts?`)) return;
    try {
      await api.admin.deleteUser(userId);
      toast.success(`User "${email}" deleted.`);
      loadUsers();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not delete user');
    }
  };

  const filtered = users.filter((u) => {
    const matchesStatus = statusFilter === 'all' || u.status === statusFilter;
    const matchesSearch =
      !search ||
      u.name?.toLowerCase().includes(search.toLowerCase()) ||
      u.email?.toLowerCase().includes(search.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  const pendingCount = users.filter((u) => u.status === 'pending').length;
  const approvedCount = users.filter((u) => u.status === 'approved').length;
  const blockedCount = users.filter((u) => u.status === 'rejected' || u.status === 'suspended').length;

  if (!adminUser) {
    return (
      <div className={styles.loginPage}>
        <Toaster position="top-right" toastOptions={toastOptions} />
        <div className={styles.loginCard}>
          <div className={styles.loginHeader}>
            <DeltaLogo variant="full" size={38} />
            <div>
              <h1 className={styles.loginTitle}>Social By SM CREATIVES</h1>
              <p className={styles.loginSubtitle}>User Access & Approval Management</p>
            </div>
          </div>

          <form onSubmit={handleLogin} className={styles.modalForm}>
            {loginError && (
              <div className={styles.errorBox} role="alert">
                {loginError}
              </div>
            )}

            <div className={styles.formGroup}>
              <label htmlFor="admin-email" className={styles.formLabel}>
                Admin Email
              </label>
              <input
                id="admin-email"
                type="email"
                className={styles.formInput}
                placeholder="admin@example.com"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                autoFocus
              />
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="admin-password" className={styles.formLabel}>
                Password
              </label>
              <div className={styles.passwordWrap}>
                <input
                  id="admin-password"
                  type={showAdminPass ? 'text' : 'password'}
                  className={styles.formInput}
                  placeholder="Enter admin password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  style={{ paddingRight: 44 }}
                  required
                />
                <button
                  type="button"
                  className={styles.eyeBtn}
                  onClick={() => setShowAdminPass(!showAdminPass)}
                  aria-label={showAdminPass ? 'Hide password' : 'Show password'}
                >
                  {showAdminPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={isLoggingIn} className={styles.submitBtn}>
              {isLoggingIn ? 'Verifying...' : 'Sign In as Admin'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <Toaster position="top-right" toastOptions={toastOptions} />

      <header className={styles.navbar}>
        <div className={styles.brandGroup}>
          <DeltaLogo variant="full" size={32} />
          <span className={styles.brandTag}>Admin</span>
        </div>

        <div className={styles.navActions}>
          <button onClick={handleLogout} className={styles.logoutBtn}>
            <LogOut size={15} />
            <span>Logout</span>
          </button>
        </div>
      </header>

      <main className={styles.main}>
        <div className={styles.headerRow}>
          <div>
            <h1 className={styles.pageTitle}>User Access & Approval</h1>
            <p className={styles.pageSubtitle}>
              Review Google sign-in requests and manage individual user permissions in real time.
            </p>
          </div>
          <button onClick={loadUsers} className={styles.refreshBtn} disabled={loading}>
            <RefreshCw size={15} className={loading ? styles.spin : ''} />
            <span>Refresh</span>
          </button>
        </div>

        <div className={styles.statsGrid}>
          <button
            type="button"
            className={`${styles.statCard} ${statusFilter === 'all' ? styles.statCardActive : ''}`}
            onClick={() => setStatusFilter('all')}
          >
            <div className={`${styles.statIcon} ${styles.statIconIndigo}`}>
              <Users size={20} />
            </div>
            <div className={styles.statMeta}>
              <span className={styles.statValue}>{users.length}</span>
              <span className={styles.statLabel}>Total Users</span>
            </div>
          </button>

          <button
            type="button"
            className={`${styles.statCard} ${statusFilter === 'pending' ? styles.statCardActive : ''}`}
            onClick={() => setStatusFilter('pending')}
          >
            <div className={`${styles.statIcon} ${styles.statIconAmber}`}>
              <Clock size={20} />
            </div>
            <div className={styles.statMeta}>
              <span className={styles.statValue}>{pendingCount}</span>
              <span className={styles.statLabel}>Pending Approval</span>
            </div>
          </button>

          <button
            type="button"
            className={`${styles.statCard} ${statusFilter === 'approved' ? styles.statCardActive : ''}`}
            onClick={() => setStatusFilter('approved')}
          >
            <div className={`${styles.statIcon} ${styles.statIconEmerald}`}>
              <CheckCircle2 size={20} />
            </div>
            <div className={styles.statMeta}>
              <span className={styles.statValue}>{approvedCount}</span>
              <span className={styles.statLabel}>Approved Users</span>
            </div>
          </button>

          <button
            type="button"
            className={`${styles.statCard} ${statusFilter === 'rejected' ? styles.statCardActive : ''}`}
            onClick={() => setStatusFilter('rejected')}
          >
            <div className={`${styles.statIcon} ${styles.statIconRose}`}>
              <Ban size={20} />
            </div>
            <div className={styles.statMeta}>
              <span className={styles.statValue}>{blockedCount}</span>
              <span className={styles.statLabel}>Rejected / Suspended</span>
            </div>
          </button>
        </div>

        <div className={styles.toolbar}>
          <div className={styles.filterTabs} role="tablist" aria-label="Filter users by status">
            {['all', 'pending', 'approved', 'rejected', 'suspended'].map((st) => (
              <button
                key={st}
                role="tab"
                aria-selected={statusFilter === st}
                onClick={() => setStatusFilter(st)}
                className={`${styles.filterTab} ${statusFilter === st ? styles.filterTabActive : ''}`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className={styles.searchBar}>
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              aria-label="Search users"
              placeholder="Search by name or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>User</th>
                <th>Email</th>
                <th>Status</th>
                <th>Brands</th>
                <th>Requested</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan="6" className={styles.emptyState}>
                    {loading ? 'Loading users...' : 'No users found matching your filter.'}
                  </td>
                </tr>
              ) : (
                filtered.map((user) => (
                  <tr key={user.id || user._id}>
                    <td>
                      <div className={styles.userCell}>
                        {user.avatar ? (
                          <img
                            src={user.avatar}
                            alt={user.name}
                            referrerPolicy="no-referrer"
                            className={styles.avatarImg}
                          />
                        ) : (
                          <div className={styles.avatarFallback}>
                            {(user.name || user.email || '?')[0].toUpperCase()}
                          </div>
                        )}
                        <span className={styles.userName}>{user.name || 'Unnamed User'}</span>
                      </div>
                    </td>
                    <td className={styles.userEmail}>{user.email}</td>
                    <td>
                      <span className={`${styles.statusBadge} ${styles[`status_${user.status}`] || ''}`}>
                        {user.status}
                      </span>
                    </td>
                    <td>{user.brandsCount ?? 0}</td>
                    <td className={styles.userEmail}>
                      {user.requestedAt ? new Date(user.requestedAt).toLocaleDateString() : '-'}
                    </td>
                    <td>
                      <div className={styles.actionsCell}>
                        {user.status !== 'approved' && (
                          <button
                            onClick={() => handleUpdateStatus(user.id || user._id, 'approved', user.email)}
                            className={`${styles.actionBtn} ${styles.approveBtn}`}
                          >
                            <Check size={14} /> Approve
                          </button>
                        )}
                        {user.status === 'pending' && (
                          <button
                            onClick={() => handleUpdateStatus(user.id || user._id, 'rejected', user.email)}
                            className={`${styles.actionBtn} ${styles.rejectBtn}`}
                          >
                            <X size={14} /> Reject
                          </button>
                        )}
                        {user.status === 'approved' && (
                          <button
                            onClick={() => handleUpdateStatus(user.id || user._id, 'suspended', user.email)}
                            className={`${styles.actionBtn} ${styles.suspendBtn}`}
                          >
                            <Ban size={14} /> Suspend
                          </button>
                        )}
                        <button
                          onClick={() => handleDeleteUser(user.id || user._id, user.email)}
                          className={styles.deleteBtn}
                          aria-label={`Delete ${user.email}`}
                          title="Delete User"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </main>

      <footer
        style={{
          padding: '18px 24px',
          textAlign: 'center',
          fontSize: '0.78rem',
          color: '#6B7280',
        }}
      >
        Designed and Developed by{' '}
        <a
          href="https://smcreatives.in/"
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: '#9146FF', fontWeight: 700, textDecoration: 'none' }}
        >
          SM CREATIVES
        </a>
      </footer>
    </div>
  );
}
