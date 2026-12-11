import React, { useState, useEffect, useRef } from 'react';
import toast from 'react-hot-toast';
import { AlertCircle, Clock, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import DeltaLogo from '../../components/common/DeltaLogo';
import { usePlannerStore } from '../../store/usePlannerStore';
import { api } from '../../services/api';
import styles from './AgencyLoginScreen.module.css';

export default function AgencyLoginScreen() {
  const { pendingUser, setCurrentUser, setPendingUser, logoutUser, fetchBrands } = usePlannerStore();

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const googleBtnRef = useRef(null);

  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

  const handleGoogleCredentialResponse = async (response) => {
    if (!response?.credential) {
      setErrorMsg('Google sign-in did not return a credential.');
      return;
    }

    setLoading(true);
    setErrorMsg('');

    try {
      const res = await api.auth.googleLogin({ credential: response.credential });
      const data = res.data;

      if (data?.status === 'pending' && !data?.isBrandViewer) {
        setPendingUser(data.user);
        toast('Access request submitted. Waiting for admin approval.', { icon: '⏳' });
        return;
      }

      if (data?.success && data?.token) {
        localStorage.setItem('delta_user_token', data.token);
        setCurrentUser(data.user);
        if (fetchBrands) fetchBrands();
        toast.success(`Welcome, ${data.user.name}!`);
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Google sign-in failed. Please try again.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (pendingUser || !googleClientId) return;

    const initGsi = () => {
      if (window.google?.accounts?.id && googleBtnRef.current) {
        window.google.accounts.id.initialize({
          client_id: googleClientId,
          callback: handleGoogleCredentialResponse,
        });
        window.google.accounts.id.renderButton(googleBtnRef.current, {
          theme: 'filled_black',
          size: 'large',
          width: 340,
          text: 'continue_with',
          shape: 'rectangular',
        });
      }
    };

    if (window.google?.accounts?.id) {
      initGsi();
    } else {
      const timer = setInterval(() => {
        if (window.google?.accounts?.id) {
          clearInterval(timer);
          initGsi();
        }
      }, 250);
      return () => clearInterval(timer);
    }
  }, [pendingUser, googleClientId]);

  const handleFallbackOAuthPopup = () => {
    if (!googleClientId) {
      setErrorMsg('Google Client ID (VITE_GOOGLE_CLIENT_ID) is not configured.');
      toast.error('Google Client ID is not configured.');
      return;
    }
    if (window.google?.accounts?.oauth2) {
      const tokenClient = window.google.accounts.oauth2.initTokenClient({
        client_id: googleClientId,
        scope: 'openid email profile',
        callback: async (tokenResponse) => {
          if (!tokenResponse?.access_token) return;
          setLoading(true);
          setErrorMsg('');
          try {
            const res = await api.auth.googleLogin({ accessToken: tokenResponse.access_token });
            const data = res.data;
            if (data?.status === 'pending' && !data?.isBrandViewer) {
              setPendingUser(data.user);
              toast('Access request submitted. Waiting for admin approval.', { icon: '⏳' });
              return;
            }
            if (data?.success && data?.token) {
              localStorage.setItem('delta_user_token', data.token);
              setCurrentUser(data.user);
              if (fetchBrands) fetchBrands();
              toast.success(`Welcome, ${data.user.name}!`);
            }
          } catch (err) {
            const msg = err.response?.data?.message || 'Google sign-in failed.';
            setErrorMsg(msg);
            toast.error(msg);
          } finally {
            setLoading(false);
          }
        },
      });
      tokenClient.requestAccessToken();
    }
  };

  // Pending Approval Screen
  if (pendingUser) {
    return (
      <div className={styles.loginContainer}>
        <div className={styles.loginCard}>
          <div className={styles.cardHeader}>
            <div className={styles.brandBadge} style={{ background: 'rgba(245, 158, 11, 0.15)', color: '#fbbf24' }}>
              <Clock size={26} />
            </div>
            <h2 className={styles.appName}>Access Request Pending</h2>
            <p className={styles.appSubtitle}>
              Your request to access <strong>Delta Content Manager</strong> has been generated and sent to the administrator.
            </p>
          </div>

          <div
            style={{
              background: 'rgba(255,255,255,0.04)',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: 10,
              padding: '14px 16px',
              marginBottom: 20,
              display: 'flex',
              alignItems: 'center',
              gap: 12,
            }}
          >
            {pendingUser.avatar ? (
              <img
                src={pendingUser.avatar}
                alt={pendingUser.name}
                referrerPolicy="no-referrer"
                style={{ width: 40, height: 40, borderRadius: '50%', objectFit: 'cover' }}
              />
            ) : null}
            <div style={{ overflow: 'hidden' }}>
              <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>{pendingUser.name}</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-tertiary, #9DA39A)' }}>{pendingUser.email}</div>
            </div>
          </div>

          <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary, #c2c6bf)', textAlign: 'center', marginBottom: 20, lineHeight: 1.5 }}>
            Once the administrator approves your account from the Admin Portal, click <strong>Continue with Google</strong> again to enter your workspace.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <button
              type="button"
              className={styles.submitBtn}
              onClick={() => {
                setPendingUser(null);
              }}
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
            >
              <RefreshCw size={16} />
              <span>Try Signing In Again</span>
            </button>
            <button
              type="button"
              onClick={logoutUser}
              style={{
                background: 'transparent',
                border: '1px solid rgba(255,255,255,0.12)',
                borderRadius: 10,
                padding: '10px 14px',
                color: 'var(--text-secondary, #c2c6bf)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                fontSize: '0.85rem',
              }}
            >
              <LogOut size={15} />
              <span>Use a Different Google Account</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.loginContainer}>
      <div className={styles.loginCard}>
        <div className={styles.cardHeader}>
          <div style={{ marginBottom: 14 }}>
            <DeltaLogo size={48} />
          </div>
          <h2 className={styles.appName}>Delta Content Manager</h2>
          {/* <p className={styles.appSubtitle}>
            Sign in with your Google account to manage your brands, content calendar, and Instagram grid preview.
          </p> */}
        </div>

        {errorMsg && (
          <div className={styles.errorBanner}>
            <AlertCircle size={16} />
            <span>{errorMsg}</span>
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, marginTop: 12 }}>
          {googleClientId ? (
            <>
              <div ref={googleBtnRef} style={{ minHeight: 44, display: 'flex', justifyContent: 'center' }} />
              {loading && (
                <span style={{ fontSize: '0.82rem', color: 'var(--text-tertiary, #9DA39A)' }}>
                  Verifying Google account...
                </span>
              )}
            </>
          ) : (
            <button
              type="button"
              className={styles.submitBtn}
              onClick={handleFallbackOAuthPopup}
              disabled={loading}
              style={{ width: '100%' }}
            >
              Continue with Google
            </button>
          )}
        </div>

        <div
          style={{
            marginTop: 22,
            paddingTop: 16,
            borderTop: '1px solid rgba(255,255,255,0.08)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            fontSize: '0.78rem',
            color: 'var(--text-tertiary, #9DA39A)',
          }}
        >
          <ShieldCheck size={14} />
          <span>New accounts require Admin approval. <br /> Brand viewers sign in with their Brand Email.</span>
        </div>
      </div>
    </div>
  );
}
