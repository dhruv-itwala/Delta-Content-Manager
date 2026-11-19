import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { Building2, Lock, Eye, EyeOff, AlertCircle, Check, Sparkles, Mail, Users } from 'lucide-react';
import { usePlannerStore } from '../../store/usePlannerStore';
import { api } from '../../services/api';
import styles from './AgencyLoginScreen.module.css';

export default function AgencyLoginScreen() {
  const { setAgency, setCurrentUser } = usePlannerStore();

  const [loginType, setLoginType] = useState('owner'); // 'owner' | 'team'
  const [agencyId, setAgencyId] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!agencyId.trim()) {
      const msg = 'Please enter your Agency ID.';
      setErrorMsg(msg);
      toast.error(msg);
      return;
    }

    if (loginType === 'team' && !email.trim()) {
      const msg = 'Please enter your team member email address.';
      setErrorMsg(msg);
      toast.error(msg);
      return;
    }

    if (!password.trim()) {
      const msg = 'Please enter your password.';
      setErrorMsg(msg);
      toast.error(msg);
      return;
    }

    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const payload = {
        agencyId: agencyId.trim().toUpperCase(),
        password: password.trim(),
        ...(loginType === 'team' && email.trim() ? { email: email.trim().toLowerCase() } : {}),
      };

      const res = await api.agency.login(payload);

      if (res.data?.success) {
        if (res.data.token) {
          localStorage.setItem('agency_token', res.data.token);
        }
        setAgency(res.data.agency);
        setCurrentUser(res.data.user);
        const welcomeText = res.data.user?.name
          ? `Welcome back, ${res.data.user.name} (${res.data.user.role})!`
          : `Welcome back to ${res.data.agency.name}!`;
        setSuccessMsg(welcomeText);
        toast.success(welcomeText);
      }
    } catch (err) {
      console.warn('Agency login error:', err);
      const errMsg =
        err.response?.data?.message ||
        'Invalid credentials. Please verify your Agency ID, email, and password.';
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
            Agency Workspace Portal &bull; Sign in to access multi-brand content calendars and planning trays.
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
          {/* Role Mode Selector */}
          <div className={styles.tabContainer}>
            <button
              type="button"
              className={`${styles.tabBtn} ${loginType === 'owner' ? styles.activeTab : ''}`}
              onClick={() => {
                setLoginType('owner');
                setErrorMsg('');
              }}
            >
              <Building2 size={15} />
              <span>Agency Owner</span>
            </button>

            <button
              type="button"
              className={`${styles.tabBtn} ${loginType === 'team' ? styles.activeTab : ''}`}
              onClick={() => {
                setLoginType('team');
                setErrorMsg('');
              }}
            >
              <Users size={15} />
              <span>Team Member</span>
            </button>
          </div>

          {/* Agency ID */}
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
            <span className={styles.fieldHint}>
              {loginType === 'owner'
                ? 'Your unique agency workspace identifier.'
                : 'Ask your Agency Owner or Admin for your agency code.'}
            </span>
          </div>

          {/* Team Member Email (Only shown for Team Member login) */}
          {loginType === 'team' && (
            <div className={styles.formGroup}>
              <label className={styles.formLabel}>Your Work Email Address</label>
              <div className={styles.inputWrapper}>
                <Mail size={16} className={styles.inputIcon} />
                <input
                  type="email"
                  placeholder="designer@agency.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={styles.textInput}
                  required
                />
              </div>
              <span className={styles.fieldHint}>
                The email your Agency Owner used when creating your team account.
              </span>
            </div>
          )}

          {/* Password */}
          <div className={styles.formGroup}>
            <label className={styles.formLabel}>
              {loginType === 'owner' ? 'Agency Owner Master Password' : 'Your Account Password'}
            </label>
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
            <span>
              {loading
                ? 'Authenticating...'
                : loginType === 'owner'
                ? 'Unlock Agency Workspace'
                : 'Sign In as Team Member'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
