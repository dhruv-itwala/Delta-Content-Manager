import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Settings,
  Building,
  FileSpreadsheet,
  Trash2,
  Save,
  Sparkles,
  Copy,
  Check,
  CheckCircle,
  ExternalLink,
  Upload,
  AlertTriangle,
  RefreshCw,
  AtSign,
  FileText,
  User,
} from 'lucide-react';
import InstagramIcon from '../../components/common/InstagramIcon';
import { usePlannerStore } from '../../store/usePlannerStore';
import api from '../../services/api';
import toast from 'react-hot-toast';
import styles from './BrandSettingsPage.module.css';

export default function BrandSettingsPage() {
  const { brandSlug } = useParams();
  const navigate = useNavigate();

  const {
    brands,
    activeBrandId,
    setActiveBrandId,
    getActiveBrand,
    updateBrand,
    deleteBrand,
    autoSyncBrandSheet,
    canEditBrandSettings,
    canDeleteBrand,
  } = usePlannerStore();

  const canEdit = canEditBrandSettings ? canEditBrandSettings() : false;
  const canDelete = canDeleteBrand ? canDeleteBrand() : false;

  useEffect(() => {
    if (canEditBrandSettings && !canEditBrandSettings()) {
      toast.error('You do not have permission to view or edit Brand Settings.');
      navigate(`/${brandSlug || 'dashboard'}/content-planner`, { replace: true });
    }
  }, [canEditBrandSettings, brandSlug, navigate]);

  const brand =
    brands.find(
      (b) =>
        b.slug === brandSlug ||
        b.handle?.replace(/^@/, '') === brandSlug ||
        b.id === brandSlug
    ) || getActiveBrand();

  useEffect(() => {
    if (brand && brand.id !== activeBrandId) {
      setActiveBrandId(brand.id);
    }
  }, [brand, activeBrandId, setActiveBrandId]);

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    handle: '',
    tagline: '',
    bio: '',
    avatar: '',
    followers: '0',
    followingCount: 0,
    postsCount: 0,
    googleSheetLink: '',
    googleServiceAccountJson: '',
    googleServiceAccountEmail: '',
  });

  const [igUrlInput, setIgUrlInput] = useState('');
  const [isScraping, setIsScraping] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isTestingSheet, setIsTestingSheet] = useState(false);
  const [isSyncingSheet, setIsSyncingSheet] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);

  useEffect(() => {
    if (brand) {
      setFormData({
        name: brand.name || '',
        handle: brand.handle || '',
        tagline: brand.tagline || '',
        bio: brand.bio || '',
        avatar: brand.avatar || '',
        followers: brand.followers || '0',
        followingCount: brand.followingCount || 0,
        postsCount: brand.postsCount || 0,
        googleSheetLink: brand.googleSheetLink || '',
        googleServiceAccountJson: brand.googleServiceAccountJson || '',
        googleServiceAccountEmail: brand.googleServiceAccountEmail || '',
      });
      setIgUrlInput(brand.handle ? `https://www.instagram.com/${brand.handle.replace(/^@/, '')}` : '');
    }
  }, [brand?.id]);

  if (!brand) {
    return (
      <div className={styles.container}>
        <div className={styles.card} style={{ textAlign: 'center', padding: '3rem' }}>
          <Building size={48} color="var(--sage)" style={{ margin: '0 auto 1rem auto' }} />
          <h2>No Brand Selected</h2>
          <p className={styles.subtitle}>Select a brand workspace or onboard a new client brand.</p>
          <button
            className={styles.saveBtn}
            onClick={() => navigate('/brand-onboard')}
            style={{ marginTop: '1.5rem', display: 'inline-flex' }}
          >
            Onboard Brand
          </button>
        </div>
      </div>
    );
  }

  // 1-Click Instagram Profile Auto-Fetch
  const handleAutoFetchInstagram = async () => {
    if (!igUrlInput.trim()) {
      toast.error('Please enter an Instagram profile link or handle');
      return;
    }

    setIsScraping(true);
    const toastId = toast.loading('Fetching profile details from Instagram...');
    try {
      const res = await api.instagram.scrapeProfile(igUrlInput.trim());
      if (res.data?.success && res.data?.data) {
        const d = res.data.data;
        setFormData((prev) => ({
          ...prev,
          name: d.name || prev.name,
          handle: d.handle ? `@${d.handle}` : prev.handle,
          bio: d.bio || prev.bio,
          tagline: d.tagline || prev.tagline,
          avatar: d.avatar || prev.avatar,
          followers: d.stats?.followers || prev.followers,
          followingCount: d.stats?.following ? parseInt(d.stats.following.replace(/,/g, ''), 10) : prev.followingCount,
          postsCount: d.stats?.posts ? parseInt(d.stats.posts.replace(/,/g, ''), 10) : prev.postsCount,
        }));
        toast.success(`Loaded profile for @${d.handle}!`, { id: toastId });
      } else {
        toast.error('Could not auto-fetch Instagram details', { id: toastId });
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to auto-fetch Instagram profile', {
        id: toastId,
      });
    } finally {
      setIsScraping(false);
    }
  };

  // Handle Service Account JSON Upload
  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target.result);
        const email = parsed.client_email || '';
        setFormData((prev) => ({
          ...prev,
          googleServiceAccountJson: JSON.stringify(parsed, null, 2),
          googleServiceAccountEmail: email || prev.googleServiceAccountEmail,
        }));
        toast.success(
          email
            ? `Service account key loaded! Email: ${email}`
            : 'Service account JSON loaded successfully!'
        );
      } catch (err) {
        toast.error('Invalid JSON key file. Please select a valid service-account.json');
      }
    };
    reader.readAsText(file);
  };

  const handleJsonPaste = (val) => {
    let email = formData.googleServiceAccountEmail;
    try {
      const parsed = JSON.parse(val);
      if (parsed.client_email) {
        email = parsed.client_email;
      }
    } catch {
      // not full valid json yet, ignore
    }
    setFormData((prev) => ({
      ...prev,
      googleServiceAccountJson: val,
      googleServiceAccountEmail: email,
    }));
  };

  const handleCopyEmail = () => {
    const email = formData.googleServiceAccountEmail || 'dcm-service@project.iam.gserviceaccount.com';
    navigator.clipboard.writeText(email);
    setCopiedEmail(true);
    toast.success('Service account email copied! Share your Google Sheet with Editor access.');
    setTimeout(() => setCopiedEmail(false), 2500);
  };

  const handleTestConnection = async () => {
    if (!formData.googleSheetLink) {
      toast.error('Please enter a Google Sheet URL first.');
      return;
    }
    setIsTestingSheet(true);
    const toastId = toast.loading('Testing Google Sheet connection...');
    try {
      const res = await api.google.testSheetConnection({
        brandId: brand.id || brand._id || brand.slug,
        sheetUrl: formData.googleSheetLink,
        serviceAccount: formData.googleServiceAccountJson,
        serviceAccountJson: formData.googleServiceAccountJson,
      });
      if (res.data?.success) {
        toast.success(
          `Connected! Found sheet: "${res.data.sheetTitle || 'Google Sheet'}" (${res.data.tabCount || 1} tabs)`,
          { id: toastId }
        );
      } else {
        toast.error(res.data?.message || 'Connection failed', { id: toastId });
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to connect to Google Sheet', {
        id: toastId,
      });
    } finally {
      setIsTestingSheet(false);
    }
  };

  const handleSyncNow = async () => {
    if (!brand.id) return;
    setIsSyncingSheet(true);
    const toastId = toast.loading('Syncing latest deliverables from Google Sheet...');
    try {
      await autoSyncBrandSheet(brand.id);
      toast.success('Google Sheet deliverables synced successfully!', { id: toastId });
    } catch (err) {
      toast.error(err.message || 'Auto-sync failed', { id: toastId });
    } finally {
      setIsSyncingSheet(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    const toastId = toast.loading('Saving brand settings...');
    try {
      await updateBrand(brand.id, formData);
      toast.success('Brand settings saved successfully!', { id: toastId });
    } catch (err) {
      toast.error(err.message || 'Failed to save brand settings', { id: toastId });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteBrand = async () => {
    const confirmed = window.confirm(
      `Are you sure you want to delete brand "${brand.name}"?\n\nThis will permanently delete this client brand workspace, calendar schedule, and deliverables.`
    );
    if (!confirmed) return;

    const toastId = toast.loading('Deleting brand workspace...');
    try {
      const targetId = brand._id || brand.id || brand.slug;
      await deleteBrand(targetId);
      toast.success(`Brand "${brand.name}" deleted.`, { id: toastId });
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.message || 'Failed to delete brand', { id: toastId });
    }
  };

  const serviceEmail =
    formData.googleServiceAccountEmail || 'dcm-service@project.iam.gserviceaccount.com';

  return (
    <div className={styles.container}>
      {/* Top Header */}
      <div className={styles.header}>
        <div className={styles.titleArea}>
          <h1 className={styles.title}>{brand.name} - Brand Settings</h1>
        </div>

        <div className={styles.headerActions}>
          {canEdit && (
            <button
              type="button"
              className={styles.saveBtn}
              onClick={handleSave}
              disabled={isSaving}
            >
              <Save size={16} />
              {isSaving ? 'Saving...' : 'Save Changes'}
            </button>
          )}
          {canDelete && (
            <button
              type="button"
              className={styles.deleteBtn}
              onClick={handleDeleteBrand}
            >
              <Trash2 size={16} />
              Delete Brand Workspace
            </button>
          )}
        </div>
      </div>

      {!canEdit && (
        <div style={{
          margin: '0 0 16px 0',
          padding: '10px 14px',
          borderRadius: 'var(--radius-md)',
          backgroundColor: 'rgba(217, 119, 6, 0.12)',
          border: '1px solid rgba(217, 119, 6, 0.4)',
          color: '#f59e0b',
          fontSize: '0.82rem',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
        }}>
          <AlertTriangle size={16} />
          <span>Read-Only Mode: You have view-only access to this client brand. Only Agency Owners and Content Managers can modify settings.</span>
        </div>
      )}

      <form className={styles.formContainer} onSubmit={handleSave}>
        {/* CARD 1: Brand Profile */}
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <div className={styles.cardTitleGroup}>
              <User size={22} className={styles.cardIcon} />
              <div>
                <h2 className={styles.cardTitle}>Brand Identity & Profile</h2>
                <div className={styles.cardDescription}>
                  Public name, Instagram handle, bio, and visual avatar for client deliverables.
                </div>
              </div>
            </div>
          </div>

          {/* 1-Click Instagram Auto-Fill */}
          <div className={styles.autoFetchBanner}>
            <div className={styles.autoFetchTitle}>
              <InstagramIcon size={17} />
              <span>1-Click Instagram Profile Auto-Fill</span>
            </div>
            <div className={styles.autoFetchInputRow}>
              <input
                type="text"
                placeholder="https://www.instagram.com/acmestudio or @acmestudio"
                value={igUrlInput}
                onChange={(e) => setIgUrlInput(e.target.value)}
                className={styles.autoFetchInput}
              />
              <button
                type="button"
                className={styles.autoFetchBtn}
                onClick={handleAutoFetchInstagram}
                disabled={isScraping}
              >
                <Sparkles size={14} />
                {isScraping ? 'Fetching...' : 'Auto-Fill'}
              </button>
            </div>
          </div>

          <div className={styles.formGrid}>
            <div className={styles.formGroup}>
              <label className={styles.label}>
                <Building size={14} /> Brand Name *
              </label>
              <input
                type="text"
                required
                className={styles.input}
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. Acme Studio"
              />
            </div>

            <div className={styles.formGroup}>
              <label className={styles.label}>
                <AtSign size={14} /> Instagram Handle *
              </label>
              <input
                type="text"
                required
                className={styles.input}
                value={formData.handle}
                onChange={(e) => setFormData({ ...formData, handle: e.target.value })}
                placeholder="@acmestudio"
              />
            </div>

            <div className={styles.formGroup}>
              <label className={styles.label}>
                <FileText size={14} /> Tagline / Category
              </label>
              <input
                type="text"
                className={styles.input}
                value={formData.tagline}
                onChange={(e) => setFormData({ ...formData, tagline: e.target.value })}
                placeholder="e.g. Specialty Coffee & Bakery"
              />
            </div>

            <div className={styles.formGroup}>
              <label className={styles.label}>
                <User size={14} /> Profile Picture / Avatar URL
              </label>
              <input
                type="url"
                className={styles.input}
                value={formData.avatar}
                onChange={(e) => setFormData({ ...formData, avatar: e.target.value })}
                placeholder="https://images.unsplash.com/..."
              />
            </div>

            <div className={`${styles.formGroup} ${styles.fullWidth}`}>
              <label className={styles.label}>Bio / Pitch</label>
              <textarea
                className={styles.textarea}
                value={formData.bio}
                onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                placeholder="Brand bio, aesthetic guidelines, or customer pitch..."
              />
            </div>
          </div>
        </div>

        {/* CARD 2: Consolidated Google Spreadsheet & 2-Way Sync Integration */}
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <div className={styles.cardTitleGroup}>
              <FileSpreadsheet size={22} className={styles.cardIcon} />
              <div>
                <h2 className={styles.cardTitle}>
                  Google Spreadsheet & 2-Way Real-Time Sync
                </h2>
                <div className={styles.cardDescription}>
                  Connect your live Google Sheet and Service Account JSON for automatic deliverable imports.
                </div>
              </div>
            </div>
          </div>

          <div className={styles.formGrid}>
            <div className={`${styles.formGroup} ${styles.fullWidth}`}>
              <label className={styles.label}>
                <FileSpreadsheet size={14} /> Attached Google Spreadsheet Link *
              </label>
              <input
                type="url"
                className={styles.input}
                value={formData.googleSheetLink}
                onChange={(e) => setFormData({ ...formData, googleSheetLink: e.target.value })}
                placeholder="https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit"
              />
            </div>

            <div className={`${styles.formGroup} ${styles.fullWidth}`}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '0.4rem',
                }}
              >
                <label className={styles.label}>Google Service Account Key (JSON)</label>
                <label
                  htmlFor="serviceAccountUpload"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    fontSize: '0.8rem',
                    fontWeight: '600',
                    color: 'var(--terracotta)',
                    cursor: 'pointer',
                  }}
                >
                  <Upload size={13} />
                  <span>Upload .json file</span>
                </label>
                <input
                  id="serviceAccountUpload"
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileUpload}
                  style={{ display: 'none' }}
                />
              </div>

              <textarea
                className={styles.textarea}
                style={{ fontFamily: 'monospace', fontSize: '0.8rem', minHeight: '110px' }}
                value={formData.googleServiceAccountJson}
                onChange={(e) => handleJsonPaste(e.target.value)}
                placeholder='Paste service account JSON here: { "type": "service_account", "client_email": "...", ... }'
              />
            </div>
          </div>

          {/* Service Email Sharing Helper */}
          <div className={styles.serviceEmailNotice}>
            <div className={styles.serviceEmailText}>
              <div className={styles.serviceEmailLabel}>
                Required Step: Grant Editor Access
              </div>
              <div className={styles.serviceEmailCode}>{serviceEmail}</div>
            </div>
            <button
              type="button"
              className={styles.copyEmailBtn}
              onClick={handleCopyEmail}
            >
              {copiedEmail ? <Check size={14} color="#2e7d32" /> : <Copy size={14} />}
              <span>{copiedEmail ? 'Copied!' : 'Copy Service Email'}</span>
            </button>
          </div>

          {/* Action Row */}
          <div className={styles.syncActions}>
            <button
              type="button"
              className={styles.testBtn}
              onClick={handleTestConnection}
              disabled={isTestingSheet || !formData.googleSheetLink}
            >
              <CheckCircle size={15} />
              {isTestingSheet ? 'Testing Connection...' : 'Test Sheet Connection'}
            </button>

            {brand.googleSheetLink && (
              <button
                type="button"
                className={styles.testBtn}
                onClick={handleSyncNow}
                disabled={isSyncingSheet}
              >
                <RefreshCw size={15} className={isSyncingSheet ? 'spin' : ''} />
                {isSyncingSheet ? 'Syncing...' : 'Sync Deliverables Now'}
              </button>
            )}

            {formData.googleSheetLink && (
              <a
                href={formData.googleSheetLink}
                target="_blank"
                rel="noreferrer"
                className={styles.testBtn}
                style={{ marginLeft: 'auto', textDecoration: 'none' }}
              >
                <ExternalLink size={14} />
                Open Live Sheet
              </a>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}

