import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { Building2, Lock, Eye, EyeOff, AlertCircle, Check, Sparkles, ExternalLink } from 'lucide-react';
import { usePlannerStore } from '../../store/usePlannerStore';
import { api } from '../../services/api';
import styles from './AgencyLoginScreen.module.css';

export default function AgencyLoginScreen() {
  const { setAgency, setCurrentUser } = usePlannerStore();

  const [agencyId, setAgencyId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!agencyId.trim() || !password.trim()) {
      const msg = 'Please enter both your Agency ID and Password.';
      setErrorMsg(msg);
      toast.error(msg);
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
        if (res.data.token) {
          localStorage.setItem('agency_token', res.data.token);
        }
        setAgency(res.data.agency);
        setCurrentUser(res.data.user);
        const welcomeText = `Welcome back to ${res.data.agency.name}!`;
        setSuccessMsg(welcomeText);
        toast.success(welcomeText);
      }
    } catch (err) {
      console.warn('Agency login error:', err);
      const errMsg =
        err.response?.data?.message ||
        'Invalid Agency ID or Password. Please contact your Super Admin.';
      setErrorMsg(errMsg);
      toast.error(errMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.loginContainer}>
      <div className={styles.loginCard}>
        <div className={styles.cardHeader}>
          <div className={styles.brandBadge}>
            <Sparkles size={24} />
          </div>
          <h2 className={styles.appName}>Delta Content Manager</h2>
          <p className={styles.appSubtitle}>
            Agency Workspace Portal &bull; Enter your Agency credentials to access client calendars and planning boards.
          </p>
        </div>

        {errorMsg && (
          <div className={styles.errorBanner}>
            <AlertCircle size={16} />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className={styles.successBanner}>
            <Check size={16} />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className={styles.loginForm}>
          <div className={styles.formGroup}>
            <label className={styles.formLabel}>Agency ID (Provided by Super Admin)</label>
            <div className={styles.inputWrapper}>
              <Building2 size={16} className={styles.inputIcon} />
              <input
                type="text"
                placeholder="e.g. AGC-XXXX"
                value={agencyId}
                onChange={(e) => setAgencyId(e.target.value.toUpperCase())}
                className={styles.textInput}
                style={{ textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600 }}
                required
                autoFocus
              />
            </div>
          </div>

          <div className={styles.formGroup}>
            <label className={styles.formLabel}>Agency Owner or Team Password</label>
            <div className={styles.inputWrapper}>
              <Lock size={16} className={styles.inputIcon} />
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={styles.textInput}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className={styles.togglePassBtn}
                title={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button type="submit" disabled={loading} className={styles.submitBtn}>
            <Lock size={16} />
            <span>{loading ? 'Authenticating Agency...' : 'Unlock Agency Workspace'}</span>
          </button>
        </form>

        <div className={styles.cardFooter}>
          <div className={styles.footerNote}>
            Platform Super Admin?{' '}
            <a
              href="http://localhost:5174"
              target="_blank"
              rel="noreferrer"
              className={styles.adminLink}
            >
              Open Admin Portal (:5174)
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

