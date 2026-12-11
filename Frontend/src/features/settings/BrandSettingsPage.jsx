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
import { FormPageSkeleton } from '../../components/common/Skeletons';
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
    isLoadingBrands,
    hasFetchedBrands,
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
    brandEmail: '',
    googleDriveLink: '',
  });

  const [igUrlInput, setIgUrlInput] = useState('');
  const [isScraping, setIsScraping] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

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
        brandEmail: brand.brandEmail || '',
        googleDriveLink: brand.googleDriveLink || '',
      });
      setIgUrlInput(brand.handle ? `https://www.instagram.com/${brand.handle.replace(/^@/, '')}` : '');
    }
  }, [brand?.id]);

  if (!brand) {
    if (isLoadingBrands || !hasFetchedBrands) {
      return <FormPageSkeleton />;
    }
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
                Brand Viewer Email ID (Read-Only Brand Access)
              </label>
              <input
                type="email"
                className={styles.input}
                value={formData.brandEmail}
                onChange={(e) => setFormData({ ...formData, brandEmail: e.target.value })}
                placeholder="client@brand.com"
              />
              <span style={{ fontSize: '0.78rem', color: 'var(--text-tertiary)', marginTop: 4 }}>
                Anyone signing in with Google using this email can view this brand&apos;s calendar &amp; Instagram grid.
              </span>
            </div>

            <div className={`${styles.formGroup} ${styles.fullWidth}`}>
              <label className={styles.label}>
                <FileSpreadsheet size={14} /> Brand Google Drive Folder Link (Optional)
              </label>
              <input
                type="url"
                className={styles.input}
                value={formData.googleDriveLink}
                onChange={(e) => setFormData({ ...formData, googleDriveLink: e.target.value })}
                placeholder="https://drive.google.com/drive/folders/..."
              />
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}

