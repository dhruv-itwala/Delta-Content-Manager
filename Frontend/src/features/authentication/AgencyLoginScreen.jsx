import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { Mail, Lock, Eye, EyeOff, AlertCircle, Check, Sparkles, ArrowRight } from 'lucide-react';
import { usePlannerStore } from '../../store/usePlannerStore';
import { api } from '../../services/api';
import styles from './AgencyLoginScreen.module.css';

export default function AgencyLoginScreen() {
  const { setAgency, setCurrentUser, fetchBrands, fetchTeamMembers } = usePlannerStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();

    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();

    if (!cleanEmail) {
      const msg = 'Please enter your email address.';
      setErrorMsg(msg);
      toast.error(msg);
      return;
    }

    if (!cleanPassword) {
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
        email: cleanEmail,
        password: cleanPassword,
      };

      const res = await api.agency.login(payload);

      if (res.data?.success) {
        if (res.data.token) {
          localStorage.setItem('agency_token', res.data.token);
        }
        setAgency(res.data.agency);
        setCurrentUser(res.data.user);

        // Immediately fetch agency brands and team members
        if (fetchBrands) fetchBrands();
        if (fetchTeamMembers) fetchTeamMembers();

        const welcomeText = res.data.user?.name
          ? `Welcome back, ${res.data.user.name}!`
          : `Welcome back to ${res.data.agency.name}!`;
        setSuccessMsg(welcomeText);
        toast.success(welcomeText);
      }
    } catch (err) {
      console.warn('Login error:', err);
      const errMsg =
        err.response?.data?.message ||
        'Invalid email or password. Please check your credentials and try again.';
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
            Sign in with your email address and password to access your agency workspace.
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
          {/* Email Address */}
          <div className={styles.formGroup}>
            <label className={styles.formLabel}>Email Address</label>
            <div className={styles.inputWrapper}>
              <Mail size={16} className={styles.inputIcon} />
              <input
                type="email"
                placeholder="name@agency.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={styles.textInput}
                required
                autoFocus
              />
            </div>
          </div>

          {/* Password */}
          <div className={styles.formGroup}>
            <label className={styles.formLabel}>Password</label>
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
            <span>{loading ? 'Signing in...' : 'Sign In'}</span>
            <ArrowRight size={16} />
          </button>
        </form>
      </div>
    </div>
  );
}
