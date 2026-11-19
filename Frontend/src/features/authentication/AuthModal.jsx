import React, { useState } from 'react';
import { X, Lock, Building2, ShieldAlert, Sparkles, Check, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { usePlannerStore } from '../../store/usePlannerStore';
import { api } from '../../services/api';
import styles from './AuthModal.module.css';

export default function AuthModal() {
  const {
    isAuthModalOpen,
    closeAuthModal,
    setAgency,
    setCurrentUser,
    setActiveModule,
  } = usePlannerStore();

  const [agencyId, setAgencyId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  if (!isAuthModalOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!agencyId.trim() || !password.trim()) {
      setErrorMsg('Please enter both your Agency ID and Password.');
      return;
    }

    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const res = await api.agency.login({
        agencyId: agencyId.trim().toUpperCase(),
        password: password.trim(),
      });

      if (res.data?.success) {
        setAgency(res.data.agency);
        setCurrentUser(res.data.user);
        setSuccessMsg(`Authenticated as ${res.data.agency.name}!`);
        setTimeout(() => {
          closeAuthModal();
        }, 800);
      }
    } catch (err) {
      console.warn('Agency login error:', err);
      setErrorMsg(
        err.response?.data?.message ||
          'Invalid Agency ID or Password. Please check with your Super Admin.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleOpenAdmin = () => {
    closeAuthModal();
    window.open('http://localhost:5174', '_blank');
  };

  return (
    <div className={styles.overlay} onClick={closeAuthModal}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <div className={styles.titleBadge}>
            <Building2 size={22} />
          </div>
          <h3 className={styles.title}>Agency Workspace Portal</h3>
          <p className={styles.subtitle}>
            Enter the Agency ID and Password provisioned by your Super Admin.
          </p>
          <button className={styles.closeBtn} onClick={closeAuthModal}>
            <X size={16} />
          </button>
        </div>

        {errorMsg && (
          <div className={styles.errorAlert}>
            <AlertCircle size={15} />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div
            style={{
              margin: '14px 24px 0 24px',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '8px 12px',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'rgba(100, 117, 104, 0.15)',
              border: '1px solid var(--accent-secondary)',
              color: 'var(--accent-secondary)',
              fontSize: '0.78rem',
              fontWeight: 600,
            }}
          >
            <Check size={15} />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.inputGroup}>
            <label className={styles.label}>Agency ID (Provided by Admin)</label>
            <div className={styles.inputWrapper}>
              <Building2 size={16} className={styles.inputIcon} />
              <input
                type="text"
                placeholder="e.g. AGC-8492"
                value={agencyId}
                onChange={(e) => setAgencyId(e.target.value.toUpperCase())}
                className={styles.input}
                style={{ textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600 }}
                required
              />
            </div>
          </div>

          <div className={styles.inputGroup}>
            <label className={styles.label}>Agency Owner / Member Password</label>
            <div className={styles.inputWrapper}>
              <Lock size={16} className={styles.inputIcon} />
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={styles.input}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                style={{
                  color: 'var(--text-tertiary)',
                  padding: 4,
                  display: 'flex',
                  alignItems: 'center',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                }}
                title={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button type="submit" disabled={loading} className={styles.submitBtn}>
            <Lock size={16} />
            {loading ? 'Authenticating Agency...' : 'Sign In to Agency Workspace'}
          </button>
        </form>

        <div className={styles.footer}>
          <div className={styles.footerText}>
            Are you a platform administrator?{' '}
            <span onClick={handleOpenAdmin} className={styles.toggleLink}>
              Open Admin Control Center
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
