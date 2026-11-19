import React, { useState } from 'react';
import toast from 'react-hot-toast';
import {
  X,
  Sparkles,
  Check,
  ArrowRight,
  ArrowLeft,
  FileSpreadsheet,
  Building2,
  AtSign,
  Palette,
  AlertCircle,
  ShieldCheck,
  Upload,
  Copy,
  Loader2,
} from 'lucide-react';
import InstagramIcon from '../../components/common/InstagramIcon';
import { usePlannerStore } from '../../store/usePlannerStore';
import { api } from '../../services/api';
import styles from './CreateBrandModal.module.css';

const PRESET_COLORS = [
  '#B66B45', // Terracotta
  '#647568', // Sage
  '#252824', // Charcoal
  '#3B82F6', // Cobalt
  '#6366F1', // Indigo
  '#8B5CF6', // Purple
  '#EC4899', // Pink
  '#10B981', // Emerald
  '#F59E0B', // Amber
];

export default function CreateBrandModal({ isOpen, onClose }) {
  const { createBrand } = usePlannerStore();

  const [currentStep, setCurrentStep] = useState(1);
  const [validationError, setValidationError] = useState('');
  const [avatarError, setAvatarError] = useState(false);
  const [instagramUrl, setInstagramUrl] = useState('');
  const [isScraping, setIsScraping] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    handle: '',
    tagline: '',
    bio: '',
    avatar: '',
    googleSheetLink: '',
    googleServiceAccountJson: '',
    googleServiceAccountEmail: '',
  });

  if (!isOpen) return null;

  // Auto-Fill Brand Profile from Instagram URL or Handle
  const handleScrapeInstagram = async () => {
    if (!instagramUrl.trim()) {
      toast.error('Please enter an Instagram profile link or handle first.');
      return;
    }

    setIsScraping(true);
    setValidationError('');

    try {
      const response = await api.instagram.scrapeProfile(instagramUrl.trim());
      const data = response.data?.data;

      if (data) {
        setFormData((prev) => ({
          ...prev,
          name: data.name || prev.name,
          handle: data.handle || prev.handle,
          avatar: data.avatar || prev.avatar,
          tagline: data.tagline || prev.tagline,
          bio: data.bio || prev.bio,
        }));
        setAvatarError(false);
        toast.success(`Successfully imported profile for ${data.handle}!`);
      } else {
        toast.error('Could not extract details from Instagram.');
      }
    } catch (err) {
      console.warn('[Instagram Scraper Notice]', err.message);
      // Fallback: extract handle from the entered string and set basic data
      const cleanHandle = instagramUrl.split('?')[0].replace(/\/+$/, '').split('/').pop().replace(/^@/, '');
      if (cleanHandle) {
        const formattedName = cleanHandle
          .split(/[._]/)
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(' ');
        setFormData((prev) => ({
          ...prev,
          name: prev.name || formattedName,
          handle: prev.handle || `@${cleanHandle}`,
          avatar: prev.avatar || `https://unavatar.io/instagram/${cleanHandle}`,
          tagline: prev.tagline || `${formattedName} | Official Profile`,
        }));
        toast.success(`Populated profile fields for @${cleanHandle}!`);
      } else {
        toast.error('Could not retrieve Instagram profile. Please fill manually.');
      }
    } finally {
      setIsScraping(false);
    }
  };

  const handleNextStep = (e) => {
    if (e) e.preventDefault();
    if (!formData.name.trim()) {
      const msg = 'Brand Name is required to proceed.';
      setValidationError(msg);
      toast.error(msg);
      return;
    }
    if (!formData.handle.trim()) {
      const msg = 'Instagram Handle is required to proceed.';
      setValidationError(msg);
      toast.error(msg);
      return;
    }

    setValidationError('');
    setCurrentStep(2);
  };

  const handlePrevStep = () => {
    setValidationError('');
    setCurrentStep(1);
  };

  const handleServiceAccountUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result;
      if (typeof content === 'string') {
        let email = '';
        try {
          const parsed = JSON.parse(content);
          if (parsed.client_email) email = parsed.client_email;
        } catch (err) {}
        setFormData((prev) => ({
          ...prev,
          googleServiceAccountJson: content,
          googleServiceAccountEmail: email || prev.googleServiceAccountEmail,
        }));
        toast.success(email ? `Service account loaded: ${email}` : 'Service account JSON loaded!');
      }
    };
    reader.readAsText(file);
  };

  const handleServiceAccountChange = (val) => {
    let email = '';
    try {
      const parsed = JSON.parse(val);
      if (parsed.client_email) email = parsed.client_email;
    } catch (e) {}

    setFormData((prev) => ({
      ...prev,
      googleServiceAccountJson: val,
      googleServiceAccountEmail: email || prev.googleServiceAccountEmail,
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.handle.trim()) {
      setCurrentStep(1);
      const msg = 'Please provide both Brand Name and Instagram Handle.';
      setValidationError(msg);
      toast.error(msg);
      return;
    }

    const formattedHandle = formData.handle.trim().startsWith('@')
      ? formData.handle.trim()
      : `@${formData.handle.trim()}`;

    createBrand({
      name: formData.name.trim(),
      handle: formattedHandle,
      tagline: formData.tagline.trim(),
      bio: formData.bio.trim(),
      avatar: formData.avatar.trim(),
      googleDriveLink: '',
      googleSheetLink: formData.googleSheetLink.trim(),
      googleApiKey: '',
      googleServiceAccountJson: formData.googleServiceAccountJson.trim(),
      googleServiceAccountEmail: formData.googleServiceAccountEmail.trim(),
    });

    toast.success(`Brand workspace "${formData.name.trim()}" created successfully!`);

    // Reset and close
    setCurrentStep(1);
    setValidationError('');
    setInstagramUrl('');
    onClose();
  };

  const formattedHandlePreview = formData.handle.trim()
    ? formData.handle.trim().startsWith('@')
      ? formData.handle.trim()
      : `@${formData.handle.trim()}`
    : '@yourbrand';

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        {/* Top Header */}
        <div className={styles.header}>
          <div className={styles.titleGroup}>
            <div className={styles.iconBadge}>
              <Sparkles size={18} />
            </div>
            <div>
              <h3 className={styles.title}>Brand Onboarding Wizard</h3>
              <p className={styles.subTitle}>
                {currentStep === 1
                  ? 'Step 1 of 2: Brand Identity & Profile'
                  : 'Step 2 of 2: Brand Spreadsheet & 2-Way Sync'}
              </p>
            </div>
          </div>
          <button className={styles.closeBtn} onClick={onClose} title="Close">
            <X size={16} />
          </button>
        </div>

        {/* 2-Step Progress Track */}
        <div className={styles.stepperBar}>
          <div
            className={`${styles.stepItem} ${currentStep === 1 ? styles.active : styles.completed}`}
            onClick={() => setCurrentStep(1)}
          >
            <div className={styles.stepCircle}>
              {currentStep > 1 ? <Check size={13} /> : '1'}
            </div>
            <span className={styles.stepLabel}>1. Brand Identity & Profile</span>
          </div>

          <div className={styles.stepDivider} />

          <div
            className={`${styles.stepItem} ${currentStep === 2 ? styles.active : ''}`}
            onClick={() => {
              if (formData.name.trim() && formData.handle.trim()) {
                setCurrentStep(2);
                setValidationError('');
              } else {
                setValidationError('Please enter Brand Name and Handle first.');
              }
            }}
          >
            <div className={styles.stepCircle}>2</div>
            <span className={styles.stepLabel}>2. Google Sheet & Sync</span>
          </div>
        </div>

        {/* Main Onboarding Form */}
        <form onSubmit={currentStep === 1 ? handleNextStep : handleSubmit} className={styles.form}>
          {validationError && (
            <div className={styles.sectionNotice} style={{ borderLeftColor: '#ef4444', color: '#b91c1c' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertCircle size={15} />
                <span>{validationError}</span>
              </div>
            </div>
          )}

          {/* STEP 1: Brand Identity & Profile */}
          {currentStep === 1 && (
            <>
              {/* Instagram Profile Fast-Fill Card */}
              <div className={styles.igFastFillCard}>
                <div className={styles.igFastFillHeader}>
                  <div className={styles.igIconBadge}>
                    <InstagramIcon size={18} color="#fff" />
                  </div>
                  <div>
                    <div className={styles.igFastFillTitle}>Auto-Fill from Instagram</div>
                    <div className={styles.igFastFillSub}>
                      Paste your Instagram profile link to automatically fetch Name, Handle, Profile Photo, Tagline, and Bio.
                    </div>
                  </div>
                </div>

                <div className={styles.igInputRow}>
                  <div className={styles.igInputWrapper}>
                    <AtSign size={14} className={styles.igInputIcon} />
                    <input
                      type="text"
                      placeholder="https://www.instagram.com/acmestudio or @acmestudio"
                      value={instagramUrl}
                      onChange={(e) => setInstagramUrl(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleScrapeInstagram();
                        }
                      }}
                      className={styles.igInput}
                    />
                  </div>
                  <button
                    type="button"
                    className={styles.igScrapeBtn}
                    onClick={handleScrapeInstagram}
                    disabled={isScraping || !instagramUrl.trim()}
                  >
                    {isScraping ? (
                      <>
                        <Loader2 size={14} className={styles.spinnerIcon} />
                        <span>Fetching...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles size={14} />
                        <span>Auto-Fill</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className={styles.formRow2}>
                <div className={styles.formGroup}>
                  <label className={styles.label}>
                    <Building2 size={13} className={styles.labelIcon} />
                    <span>Brand Name *</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Acme Studio"
                    value={formData.name}
                    onChange={(e) => {
                      setFormData({ ...formData, name: e.target.value });
                      if (validationError) setValidationError('');
                    }}
                    className={styles.input}
                    autoFocus
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label}>
                    <AtSign size={13} className={styles.labelIcon} />
                    <span>Instagram Handle *</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="@acmestudio"
                    value={formData.handle}
                    onChange={(e) => {
                      setFormData({ ...formData, handle: e.target.value });
                      if (validationError) setValidationError('');
                    }}
                    className={styles.input}
                  />
                </div>
              </div>

              {/* Brand Logo / Avatar URL with Live Circle Preview */}
              <div className={styles.formGroup}>
                <label className={styles.label}>Brand Logo / Avatar URL</label>
                <div className={styles.avatarRow}>
                  <div
                    className={styles.avatarPreviewCircle}
                    style={{ backgroundColor: 'var(--charcoal, #252824)' }}
                  >
                    {formData.avatar && !avatarError ? (
                      <img
                        src={formData.avatar}
                        alt="Logo"
                        className={styles.avatarImg}
                        onError={() => setAvatarError(true)}
                        onLoad={() => setAvatarError(false)}
                      />
                    ) : (
                      formData.name.trim() ? formData.name.trim().charAt(0).toUpperCase() : 'B'
                    )}
                  </div>
                  <input
                    type="url"
                    placeholder="https://... profile photo URL"
                    value={formData.avatar}
                    onChange={(e) => {
                      setFormData({ ...formData, avatar: e.target.value });
                      setAvatarError(false);
                    }}
                    className={styles.input}
                    style={{ flex: 1 }}
                  />
                </div>
                <span className={styles.hint}>
                  Auto-populated from Instagram, or enter a direct image URL.
                </span>
              </div>

              {/* Tagline */}
              <div className={styles.formGroup}>
                <label className={styles.label}>Tagline</label>
                <input
                  type="text"
                  placeholder="e.g. Making the internet a little less serious 🌸"
                  value={formData.tagline}
                  onChange={(e) => setFormData({ ...formData, tagline: e.target.value })}
                  className={styles.input}
                />
              </div>

              {/* Bio */}
              <div className={styles.formGroup}>
                <label className={styles.label}>Instagram Profile Bio</label>
                <textarea
                  rows={4}
                  placeholder="Enter brand bio lines for the Instagram feed mockup preview..."
                  value={formData.bio}
                  onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                  className={styles.textarea}
                />
              </div>

              {/* Step 1 Footer */}
              <div className={styles.footer}>
                <button type="button" className={styles.leftFooterBtn} onClick={onClose}>
                  Cancel
                </button>
                <button type="submit" className={styles.primaryActionBtn}>
                  <span>Next: Spreadsheet Setup</span>
                  <ArrowRight size={16} />
                </button>
              </div>
            </>
          )}

          {/* STEP 2: Brand Spreadsheet & 2-Way Sync */}
          {currentStep === 2 && (
            <>
              {/* Live Brand Identity Preview Pill */}
              <div className={styles.previewPill}>
                <div
                  className={styles.previewAvatar}
                  style={{ backgroundColor: 'var(--charcoal, #252824)' }}
                >
                  {formData.avatar && !avatarError ? (
                    <img
                      src={formData.avatar}
                      alt="Logo"
                      style={{ width: '100%', height: '100%', borderRadius: 'inherit', objectFit: 'cover' }}
                    />
                  ) : (
                    formData.name.trim() ? formData.name.trim().charAt(0).toUpperCase() : 'B'
                  )}
                </div>
                <div className={styles.previewMeta}>
                  <span className={styles.previewName}>{formData.name || 'Untitled Brand'}</span>
                  <span className={styles.previewHandle}>{formattedHandlePreview}</span>
                </div>
              </div>

              {/* Google Sheet Link */}
              <div className={styles.formGroup}>
                <label className={styles.label}>
                  <FileSpreadsheet size={13} className={styles.labelIcon} />
                  <span>Google Sheet Link (Content Planning Spreadsheet) *</span>
                </label>
                <input
                  type="url"
                  placeholder="https://docs.google.com/spreadsheets/d/.../edit"
                  value={formData.googleSheetLink}
                  onChange={(e) => setFormData({ ...formData, googleSheetLink: e.target.value })}
                  className={styles.input}
                  autoFocus
                />
                <span className={styles.hint}>
                  Paste your Google Sheet link. Deliverables and monthly schedule tabs will automatically sync.
                </span>
              </div>

              {/* Google Service Account JSON Key */}
              <div className={styles.formGroup}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <label className={styles.label}>
                    <ShieldCheck size={13} className={styles.labelIcon} />
                    <span>Service Account JSON File (2-Way Real-Time Sync)</span>
                  </label>
                  <label style={{ fontSize: '0.74rem', color: 'var(--accent-primary)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 600 }}>
                    <Upload size={12} />
                    <span>Upload .json</span>
                    <input
                      type="file"
                      accept=".json"
                      onChange={handleServiceAccountUpload}
                      style={{ display: 'none' }}
                    />
                  </label>
                </div>
                <textarea
                  rows={4}
                  placeholder="Upload your service account .json file or paste its contents here..."
                  value={formData.googleServiceAccountJson}
                  onChange={(e) => handleServiceAccountChange(e.target.value)}
                  className={styles.textarea}
                  style={{ fontFamily: 'monospace', fontSize: '0.78rem' }}
                />
                {formData.googleServiceAccountEmail ? (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', background: 'rgba(100, 117, 104, 0.15)', borderRadius: '8px', border: '1px solid rgba(100, 117, 104, 0.3)', marginTop: '6px' }}>
                    <span style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                      Share your Google Sheet with: <strong style={{ color: 'var(--text-primary)' }}>{formData.googleServiceAccountEmail}</strong> (Editor)
                    </span>
                    <button
                      type="button"
                      style={{ background: 'none', border: 'none', color: 'var(--accent-primary)', cursor: 'pointer', fontSize: '0.74rem', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 700 }}
                      onClick={() => {
                        navigator.clipboard.writeText(formData.googleServiceAccountEmail);
                        toast.success('Service account email copied!');
                      }}
                    >
                      <Copy size={12} /> Copy Email
                    </button>
                  </div>
                ) : (
                  <span className={styles.hint}>
                    Upload your Google Service Account key file to auto-detect its email and enable secure sheet reading & writing.
                  </span>
                )}
              </div>

              {/* Step 2 Footer */}
              <div className={styles.footer}>
                <button type="button" className={styles.leftFooterBtn} onClick={handlePrevStep}>
                  <ArrowLeft size={16} />
                  <span>Back to Profile</span>
                </button>
                <button type="submit" className={styles.primaryActionBtn}>
                  <Check size={16} />
                  <span>Complete Onboarding & Launch Workspace</span>
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
