import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Sparkles,
  Check,
  ArrowRight,
  ArrowLeft,
  FileSpreadsheet,
  Building2,
  AtSign,
  AlertCircle,
  ShieldCheck,
  Upload,
  Copy,
  Loader2,
} from 'lucide-react';
import InstagramIcon from '../../components/common/InstagramIcon';
import { usePlannerStore } from '../../store/usePlannerStore';
import api from '../../services/api';
import styles from './BrandOnboardingPage.module.css';

function BrandOnboardingPage() {
  const navigate = useNavigate();
  const { createBrand, isOwner } = usePlannerStore();

  React.useEffect(() => {
    if (isOwner && !isOwner()) {
      toast.error('Only Agency Owners have permission to onboard new client brands.');
      navigate('/dashboard', { replace: true });
    }
  }, [isOwner, navigate]);

  const [currentStep, setCurrentStep] = useState(1);
  const [validationError, setValidationError] = useState('');
  const [avatarError, setAvatarError] = useState(false);
  const [instagramUrl, setInstagramUrl] = useState('');
  const [isScraping, setIsScraping] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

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

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.handle.trim()) {
      setCurrentStep(1);
      const msg = 'Please provide both Brand Name and Instagram Handle.';
      setValidationError(msg);
      toast.error(msg);
      return;
    }

    setIsSubmitting(true);
    const formattedHandle = formData.handle.trim().startsWith('@')
      ? formData.handle.trim()
      : `@${formData.handle.trim()}`;

    try {
      const createdBrand = await createBrand({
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

      toast.success(`Brand workspace "${formData.name.trim()}" onboarded successfully!`);
      const targetSlug = createdBrand?.slug || formattedHandle.replace(/^@/, '');
      navigate(`/${targetSlug}/content-planner`);
    } catch (err) {
      toast.error('Failed to complete onboarding. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const formattedHandlePreview = formData.handle.trim()
    ? formData.handle.trim().startsWith('@')
      ? formData.handle.trim()
      : `@${formData.handle.trim()}`
    : '@brand';

  return (
    <div className={styles.pageContainer}>
      <div className={styles.onboardingCard}>
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.titleGroup}>
            <div className={styles.iconBadge}>
              <Sparkles size={20} />
            </div>
            <div>
              <h1 className={styles.title}>Brand Onboarding Wizard</h1>
              <p className={styles.subTitle}>
                {currentStep === 1
                  ? 'Step 1 of 2: Brand Identity & Public Profile'
                  : 'Step 2 of 2: Spreadsheet Integration & Real-Time Sync'}
              </p>
            </div>
          </div>
          <button
            type="button"
            className={styles.backToDashBtn}
            onClick={() => navigate('/dashboard')}
          >
            Go to Dashboard
          </button>
        </div>

        {/* 2-Step Progress Track */}
        <div className={styles.stepperBar}>
          <div
            className={`${styles.stepItem} ${currentStep === 1 ? styles.active : styles.completed}`}
            onClick={() => setCurrentStep(1)}
          >
            <div className={styles.stepCircle}>
              {currentStep > 1 ? <Check size={14} /> : '1'}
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

        {/* Form Body */}
        <form onSubmit={currentStep === 1 ? handleNextStep : handleSubmit} className={styles.form}>
          {validationError && (
            <div className={styles.errorNotice}>
              <AlertCircle size={16} />
              <span>{validationError}</span>
            </div>
          )}

          {/* STEP 1: Brand Identity & Profile */}
          {currentStep === 1 && (
            <>
              {/* Instagram Auto-Fill Card */}
              <div className={styles.igFastFillCard}>
                <div className={styles.igFastFillHeader}>
                  <div className={styles.igIconBadge}>
                    <InstagramIcon size={18} color="#fff" />
                  </div>
                  <div>
                    <div className={styles.igFastFillTitle}>Auto-Fill from Instagram</div>
                    
                  </div>
                </div>

                <div className={styles.igInputRow}>
                  <div className={styles.igInputWrapper}>
                    <AtSign size={15} className={styles.igInputIcon} />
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
                        <Loader2 size={14} className={styles.spinner} />
                        <span>Fetching...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles size={14} />
                        <span>Fetch</span>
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

              {/* Avatar Image URL with Live Circle Preview */}
              <div className={styles.formGroup}>
                <label className={styles.label}>Brand Profile Photo / Avatar URL</label>
                <div className={styles.avatarRow}>
                  <div className={styles.avatarCircle}>
                    {formData.avatar && !avatarError ? (
                      <img
                        src={formData.avatar}
                        alt="Avatar"
                        className={styles.avatarImg}
                        onError={() => setAvatarError(true)}
                        onLoad={() => setAvatarError(false)}
                      />
                    ) : (
                      (formData.name.trim() ? formData.name.trim().charAt(0).toUpperCase() : 'B')
                    )}
                  </div>
                  <input
                    type="url"
                    placeholder="https://example.com/logo.png"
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
                  Auto-populated from Instagram or enter a direct image URL.
                </span>
              </div>

              {/* Tagline */}
              <div className={styles.formGroup}>
                <label className={styles.label}>Brand Tagline</label>
                <input
                  type="text"
                  placeholder="e.g. Modern Architecture & Design Studio"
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
                  placeholder="Enter brand bio lines for the live Instagram feed mockup..."
                  value={formData.bio}
                  onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                  className={styles.textarea}
                />
              </div>

              {/* Step 1 Footer */}
              <div className={styles.footer}>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => navigate('/dashboard')}
                >
                  Cancel
                </button>
                <button type="submit" className={styles.primaryBtn}>
                  <span>Next: Spreadsheet Integration</span>
                  <ArrowRight size={16} />
                </button>
              </div>
            </>
          )}

          {/* STEP 2: Spreadsheet Integration */}
          {currentStep === 2 && (
            <>
              {/* Brand Summary Strip */}
              <div className={styles.brandSummaryPill}>
                <div className={styles.summaryAvatar}>
                  {formData.avatar && !avatarError ? (
                    <img src={formData.avatar} alt="Logo" className={styles.avatarImg} />
                  ) : (
                    formData.name.charAt(0).toUpperCase()
                  )}
                </div>
                <div>
                  <div className={styles.summaryName}>{formData.name}</div>
                  <div className={styles.summaryHandle}>{formattedHandlePreview}</div>
                </div>
              </div>

              {/* Combined Google Sheet & Service Account Card */}
              <div className={styles.integrationCard}>
                <div className={styles.integrationHeader}>
                  <div className={styles.integrationIconBadge}>
                    <FileSpreadsheet size={20} />
                  </div>
                  <div>
                    <h3 className={styles.integrationTitle}>Google Spreadsheet & Real-Time Sync</h3>
                    <p className={styles.integrationDesc}>
                      Provide your Google Sheet link and Service Account JSON to activate automatic 2-way sync.
                    </p>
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
                    Monthly schedule tabs (e.g. "January 2027") will automatically sync with your deliverables tray.
                  </span>
                </div>

                {/* Service Account JSON */}
                <div className={styles.formGroup} style={{ marginTop: '16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <label className={styles.label}>
                      <ShieldCheck size={13} className={styles.labelIcon} />
                      <span>Service Account JSON Key File</span>
                    </label>
                    <label className={styles.uploadJsonBtn}>
                      <Upload size={12} />
                      <span>Upload .json file</span>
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
                    className={styles.codeTextarea}
                  />

                  {formData.googleServiceAccountEmail ? (
                    <div className={styles.serviceAccountEmailBox}>
                      <span className={styles.emailText}>
                        Share your Google Sheet with: <strong>{formData.googleServiceAccountEmail}</strong> (Editor)
                      </span>
                      <button
                        type="button"
                        className={styles.copyEmailBtn}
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
                      Upload your Google Cloud service account JSON key to enable real-time reading & writing.
                    </span>
                  )}
                </div>
              </div>

              {/* Step 2 Footer */}
              <div className={styles.footer}>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={handlePrevStep}
                >
                  <ArrowLeft size={16} />
                  <span>Back to Profile</span>
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={styles.primaryBtn}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 size={16} className={styles.spinner} />
                      <span>Creating Workspace...</span>
                    </>
                  ) : (
                    <>
                      <Check size={16} />
                      <span>Complete Onboarding & Launch Workspace</span>
                    </>
                  )}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
}

export default BrandOnboardingPage;
export { BrandOnboardingPage };

