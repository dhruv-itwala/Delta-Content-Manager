import React, { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import {
  X,
  Calendar,
  Clock,
  Trash2,
  Film,
  Copy,
  Image,
  Sparkles,
  ExternalLink,
  RotateCcw,
  Check,
  Hash,
  Play,
  Pause,
  Video,
  Layers,
  Plus,
  ChevronLeft,
  ChevronRight,
  ListPlus,
  Download,
} from 'lucide-react';
import InstagramIcon from '../../../components/common/InstagramIcon';
import { PlatformMultiSelect } from '../../../components/common/PlatformIcons';
import { usePlannerStore } from '../../../store/usePlannerStore';
import { resolveMediaInfo } from '../../../utils/mediaResolver';
import styles from './PostEditor.module.css';

export default function PostEditorModal() {
  const {
    isEditorOpen,
    closeEditor,
    selectedContentId,
    editorDraft,
    openPostReady,
    contentItems,
    assignments,
    activePlanId,
    updateContentItem,
    createContentItem,
    deleteContentItem,
    scheduleItem,
    unassignItem,
    getActiveBrand,
    canCreateContent,
    canDeleteContent,
    canSchedule,
    isReadOnly,
  } = usePlannerStore();

  const isCreatable = canCreateContent ? canCreateContent() : true;
  const isDeletable = canDeleteContent ? canDeleteContent() : true;
  const isSchedulable = canSchedule ? canSchedule() : true;
  const isViewer = isReadOnly ? isReadOnly() : false;

  const brand = getActiveBrand();

  const isEditing = Boolean(selectedContentId);
  const existingItem = contentItems.find((i) => i.id === selectedContentId);
  const existingAssignment = assignments.find(
    (a) => a.contentItemId === selectedContentId && a.calendarPlanId === activePlanId
  );

  const [isPlayingVideo, setIsPlayingVideo] = useState(false);
  const [imgLoadError, setImgLoadError] = useState(false);
  const [previewSlideIdx, setPreviewSlideIdx] = useState(0);
  const [showBulkPaste, setShowBulkPaste] = useState(false);
  const [bulkText, setBulkText] = useState('');

  const [formData, setFormData] = useState({
    title: '',
    contentType: 'reel',
    platforms: ['instagram'],
    status: 'assigned',
    caption: '',
    hashtags: '',
    mediaUrl: '',
    slides: [''],
    scheduledDate: format(new Date(), 'yyyy-MM-dd'),
    publishTime: '12:00',
  });

  useEffect(() => {
    if (existingItem) {
      const existingSlides =
        existingItem.media && existingItem.media.length > 0
          ? existingItem.media.map((m) => (typeof m === 'string' ? m : m.url)).filter(Boolean)
          : existingItem.mediaUrl
          ? [existingItem.mediaUrl]
          : [''];

      setFormData({
        title: existingItem.title || '',
        contentType: existingItem.contentType || 'reel',
        platforms:
          Array.isArray(existingItem.platforms) && existingItem.platforms.length > 0
            ? existingItem.platforms
            : ['instagram'],
        status: 'assigned',
        caption: existingItem.caption || '',
        hashtags: existingItem.hashtags ? existingItem.hashtags.join(', ') : '',
        mediaUrl: existingItem.media?.[0]?.url || existingItem.mediaUrl || '',
        slides: existingSlides.length > 0 ? existingSlides : [''],
        scheduledDate: existingAssignment?.scheduledDate || existingItem.suggestedDate || format(new Date(), 'yyyy-MM-dd'),
        publishTime: existingAssignment?.publishTime || '12:00',
      });
      setPreviewSlideIdx(0);
      setShowBulkPaste(false);
      setBulkText('');
    } else if (editorDraft) {
      setFormData({
        title: editorDraft.title || '',
        contentType: editorDraft.contentType || 'reel',
        platforms:
          Array.isArray(editorDraft.platforms) && editorDraft.platforms.length > 0
            ? editorDraft.platforms
            : ['instagram'],
        status: 'assigned',
        caption: editorDraft.caption || '',
        hashtags: Array.isArray(editorDraft.hashtags)
          ? editorDraft.hashtags.join(', ')
          : editorDraft.hashtags || '',
        mediaUrl: '',
        slides: [''],
        scheduledDate: format(new Date(), 'yyyy-MM-dd'),
        publishTime: '12:00',
      });
      setPreviewSlideIdx(0);
      setShowBulkPaste(false);
      setBulkText('');
    } else {
      setFormData({
        title: '',
        contentType: 'reel',
        platforms: ['instagram'],
        status: 'assigned',
        caption: '',
        hashtags: '',
        mediaUrl: '',
        slides: [''],
        scheduledDate: format(new Date(), 'yyyy-MM-dd'),
        publishTime: '12:00',
      });
      setPreviewSlideIdx(0);
      setShowBulkPaste(false);
      setBulkText('');
    }
  }, [existingItem, existingAssignment, selectedContentId, editorDraft]);

  if (!isEditorOpen) return null;

  // Carousel slide helpers
  const handleSlideChange = (idx, value) => {
    const updated = [...formData.slides];
    updated[idx] = value;
    setFormData({
      ...formData,
      slides: updated,
      mediaUrl: updated[0] || formData.mediaUrl,
    });
    setImgLoadError(false);
  };

  const handleSlidePaste = (idx, e) => {
    const pasted = e.clipboardData.getData('text');
    if (pasted && (pasted.includes('\n') || pasted.includes(',') || pasted.includes('http'))) {
      const urls = pasted
        .split(/[\r\n,]+/)
        .map((s) => s.trim())
        .filter((s) => s.startsWith('http'));
      if (urls.length > 1) {
        e.preventDefault();
        const updated = [...formData.slides];
        updated.splice(idx, 1, ...urls);
        setFormData({
          ...formData,
          slides: updated,
          mediaUrl: updated[0] || '',
        });
        toast.success(`Imported ${urls.length} slides automatically!`);
      }
    }
  };

  const handleAddSlide = () => {
    setFormData({
      ...formData,
      slides: [...formData.slides, ''],
    });
  };

  const handleRemoveSlide = (idx) => {
    if (formData.slides.length <= 1) return;
    const updated = formData.slides.filter((_, i) => i !== idx);
    setFormData({
      ...formData,
      slides: updated,
      mediaUrl: updated[0] || '',
    });
    if (previewSlideIdx >= updated.length) {
      setPreviewSlideIdx(Math.max(0, updated.length - 1));
    }
  };

  const handleApplyBulkLinks = () => {
    if (!bulkText.trim()) return;
    const urls = bulkText
      .split(/[\r\n,]+/)
      .map((s) => s.trim())
      .filter((s) => s.startsWith('http'));

    if (urls.length === 0) {
      toast.error('No valid web or Google Drive links found in text');
      return;
    }

    setFormData({
      ...formData,
      slides: urls,
      mediaUrl: urls[0] || '',
    });
    setShowBulkPaste(false);
    setBulkText('');
    setPreviewSlideIdx(0);
    toast.success(`Added ${urls.length} slides to carousel!`);
  };

  const handleSave = async (e) => {
    e.preventDefault();

    if (!formData.scheduledDate) {
      toast.error('Please select a scheduled date before uploading content.');
      return;
    }

    const parsedHashtags = formData.hashtags
      .split(',')
      .map((t) => t.trim().replace(/^#/, ''))
      .filter(Boolean);

    let mediaList = [];
    if (formData.contentType === 'carousel') {
      const validSlides = formData.slides.map((s) => s.trim()).filter(Boolean);
      if (validSlides.length > 0) {
        mediaList = validSlides.map((url, idx) => ({
          url,
          type: 'image',
          isCover: idx === 0,
        }));
      } else if (formData.mediaUrl.trim()) {
        mediaList = [{ url: formData.mediaUrl.trim(), type: 'image', isCover: true }];
      }
    } else if (formData.mediaUrl.trim()) {
      mediaList = [
        {
          url: formData.mediaUrl.trim(),
          type: formData.contentType === 'reel' ? 'video' : 'image',
          isCover: true,
        },
      ];
    }

    const deliverableStatus = 'assigned';

    try {
      if (isEditing) {
        await updateContentItem(selectedContentId, {
          title: formData.title,
          contentType: formData.contentType,
          platforms: formData.platforms,
          suggestedDate: formData.scheduledDate,
          status: deliverableStatus,
          caption: formData.caption,
          hashtags: parsedHashtags,
          media: mediaList,
        });

        await scheduleItem(selectedContentId, formData.scheduledDate, formData.publishTime || '12:00');
        toast.success('Post updated successfully!');
      } else {
        const created = await createContentItem({
          title: formData.title,
          contentType: formData.contentType,
          platforms: formData.platforms,
          suggestedDate: formData.scheduledDate,
          status: deliverableStatus,
          caption: formData.caption,
          hashtags: parsedHashtags,
          media: mediaList,
        });

        if (created) {
          await scheduleItem(created.id || created._id, formData.scheduledDate, formData.publishTime || '12:00');
        }

        toast.success('New post uploaded & scheduled!');
      }
      closeEditor();
    } catch (err) {
      toast.error(err.message || 'Failed to save deliverable.');
    }
  };

  const handleUnschedule = () => {
    if (existingAssignment) {
      unassignItem(existingAssignment.id);
      toast.success('Deliverable unassigned and returned to Deliverables Tray.');
      closeEditor();
    }
  };

  const handleDelete = () => {
    if (window.confirm('Are you sure you want to permanently delete this deliverable?')) {
      deleteContentItem(selectedContentId);
      toast.success('Deliverable deleted.');
    }
  };

  const handleCopyCaption = async () => {
    if (!formData.caption) {
      toast.error('No caption to copy');
      return;
    }
    try {
      await navigator.clipboard.writeText(formData.caption);
      toast.success('Caption copied!');
    } catch {
      toast.error('Failed to copy');
    }
  };

  const handleCopyHashtags = async () => {
    if (!formData.hashtags) {
      toast.error('No hashtags to copy');
      return;
    }
    try {
      const formatted = formData.hashtags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .map((t) => (t.startsWith('#') ? t : `#${t}`))
        .join(' ');
      await navigator.clipboard.writeText(formatted);
      toast.success('Hashtags copied!');
    } catch {
      toast.error('Failed to copy');
    }
  };

  const handleDownloadMedia = () => {
    const raw = formData.slides?.[previewSlideIdx] || formData.mediaUrl;
    if (!raw) {
      toast.error('No media link available');
      return;
    }
    const resolved = resolveMediaInfo(raw, formData.contentType);
    const link = document.createElement('a');
    link.href = resolved.directUrl || raw;
    link.target = '_blank';
    link.download = `${formData.title || 'deliverable'}.${formData.contentType === 'reel' ? 'mp4' : 'png'}`;
    link.click();
  };

  return (
    <div className={styles.modalOverlay} onClick={closeEditor}>
      <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
        {/* Modal Header */}
        <div className={styles.modalHeader}>
          <div className={styles.headerTitleRow}>
            <div className={styles.modalTypePill}>
              {formData.contentType === 'reel' && <Film size={13} />}
              {formData.contentType === 'carousel' && <Copy size={13} />}
              {formData.contentType === 'single' && <Image size={13} />}
              <span>{formData.contentType.toUpperCase()}</span>
            </div>
            <h2 className={styles.modalHeading}>
              {!isCreatable ? 'Deliverable Details' : isEditing ? 'Edit Deliverable' : 'Create Deliverable'}
            </h2>
          </div>
          <button className={styles.closeBtn} onClick={closeEditor}>
            <X size={18} />
          </button>
        </div>

        {/* Modal Body: Split 2 columns (Form + Live Mockup Preview) */}
        <div className={styles.modalBody}>
          {/* Left: Input Form */}
          <form className={styles.formSection} onSubmit={handleSave}>
            {isEditing && (
              <div style={{
                padding: '8px 12px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--bg-secondary)',
                border: '1px solid var(--border-normal)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 8,
                marginBottom: 12,
              }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Quick Actions:</span>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={handleCopyCaption}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4,
                      padding: '4px 8px',
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border-normal)',
                      borderRadius: 4,
                      color: 'var(--text-primary)',
                      fontSize: '0.75rem',
                      cursor: 'pointer',
                    }}
                  >
                    <Copy size={12} /> Copy Caption
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyHashtags}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4,
                      padding: '4px 8px',
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border-normal)',
                      borderRadius: 4,
                      color: 'var(--text-primary)',
                      fontSize: '0.75rem',
                      cursor: 'pointer',
                    }}
                  >
                    <Hash size={12} /> Copy Hashtags
                  </button>
                  {(formData.slides?.[previewSlideIdx] || formData.mediaUrl) && (
                    <button
                      type="button"
                      onClick={handleDownloadMedia}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4,
                        padding: '4px 8px',
                        background: 'var(--accent-primary)',
                        border: 'none',
                        borderRadius: 4,
                        color: '#fff',
                        fontSize: '0.75rem',
                        cursor: 'pointer',
                        fontWeight: 600,
                      }}
                    >
                      <Download size={12} /> Download Deliverable
                    </button>
                  )}
                </div>
              </div>
            )}
            {/* Title */}
            <div className={styles.formGroup}>
              <label className={styles.label}>Title / Campaign Headline</label>
              <input
                type="text"
                required
                disabled={!isCreatable}
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="e.g. 5 Morning Stretches for Kids"
                className={styles.textInput}
              />
            </div>

            {/* Content Format */}
            <div className={styles.formGroup}>
              <label className={styles.label}>Content Format</label>
              <select
                disabled={!isCreatable}
                value={formData.contentType}
                onChange={(e) => setFormData({ ...formData, contentType: e.target.value })}
                className={styles.selectInput}
              >
                <option value="reel">Instagram Reel</option>
                <option value="carousel">Carousel Post (Multiple Slides)</option>
                <option value="single">Single Image Post</option>
              </select>
            </div>

            {/* Media Asset URL / Carousel Slides */}
            {formData.contentType === 'carousel' ? (
              <div className={styles.formGroup}>
                <div className={styles.carouselHeaderRow}>
                  <label className={styles.label} style={{ margin: 0 }}>
                    Carousel Slides ({formData.slides.filter((s) => s.trim()).length} slides)
                  </label>
                  {isCreatable && (
                    <div className={styles.carouselActionBtns}>
                      <button
                        type="button"
                        className={styles.bulkPasteToggleBtn}
                        onClick={() => setShowBulkPaste(!showBulkPaste)}
                        title="Paste multiple links at once"
                      >
                        <ListPlus size={13} /> {showBulkPaste ? 'Single Inputs' : 'Paste Multiple Links'}
                      </button>
                    </div>
                  )}
                </div>

                {showBulkPaste ? (
                  <div className={styles.bulkPasteBox}>
                    <span className={styles.fieldHint}>
                      Paste all Google Drive slide links below (one per line or separated by commas):
                    </span>
                    <textarea
                      rows={4}
                      value={bulkText}
                      onChange={(e) => setBulkText(e.target.value)}
                      placeholder={`https://drive.google.com/file/d/1HX4SuWd_43d5eucX9qoVgSBAbMouaZBh/view\nhttps://drive.google.com/file/d/1w9nO0Lrt-QD-FrfnTT6nBO-jwumPbD8h/view`}
                      className={styles.textArea}
                    />
                    <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
                      <button
                        type="button"
                        className={styles.applyBulkBtn}
                        onClick={handleApplyBulkLinks}
                      >
                        Apply Slides
                      </button>
                      <button
                        type="button"
                        className={styles.cancelBulkBtn}
                        onClick={() => setShowBulkPaste(false)}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className={styles.slidesList}>
                    {formData.slides.map((slideUrl, idx) => {
                      const slideMedia = resolveMediaInfo(slideUrl, 'single');
                      return (
                        <div key={idx} className={styles.slideRow}>
                          <div className={styles.slideNumberBadge}>
                            {idx === 0 ? 'Cover' : `Slide ${idx + 1}`}
                          </div>
                          <div className={styles.slideInputWrapper}>
                            <input
                              type="text"
                              disabled={!isCreatable}
                              value={slideUrl}
                              onChange={(e) => handleSlideChange(idx, e.target.value)}
                              onPaste={(e) => handleSlidePaste(idx, e)}
                              placeholder={
                                idx === 0
                                  ? 'Slide 1 / Cover (Drive link or image URL)'
                                  : `Slide ${idx + 1} (Drive link or image URL)`
                              }
                              className={styles.textInput}
                            />
                          </div>
                          {slideMedia.thumbnailUrl && (
                            <div className={styles.slideThumbPreview}>
                              <img
                                src={slideMedia.thumbnailUrl}
                                alt={`Slide ${idx + 1}`}
                                referrerPolicy="no-referrer"
                                onError={(e) => {
                                  if (slideMedia.directUrl && e.target.src !== slideMedia.directUrl) {
                                    e.target.src = slideMedia.directUrl;
                                  } else if (slideMedia.fallbackThumbnailUrl && e.target.src !== slideMedia.fallbackThumbnailUrl) {
                                    e.target.src = slideMedia.fallbackThumbnailUrl;
                                  }
                                }}
                              />
                            </div>
                          )}
                          {isCreatable && formData.slides.length > 1 && (
                            <button
                              type="button"
                              className={styles.removeSlideBtn}
                              onClick={() => handleRemoveSlide(idx)}
                              title="Delete slide"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      );
                    })}

                    {isCreatable && (
                      <button
                        type="button"
                        className={styles.addSlideBtn}
                        onClick={handleAddSlide}
                      >
                        <Plus size={14} /> Add Another Slide
                      </button>
                    )}
                  </div>
                )}
                <span className={styles.fieldHint} style={{ fontSize: '0.73rem', color: 'var(--text-tertiary)', marginTop: '4px' }}>
                  Paste Google Drive share links for each slide. You can also paste multiple links into any slide field to auto-split them.
                </span>
              </div>
            ) : (
              <div className={styles.formGroup}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <label className={styles.label}>
                    {formData.contentType === 'reel'
                      ? 'Reel / Video URL (Google Drive Link or Video Asset)'
                      : 'Media Asset URL (Google Drive or Image URL)'}
                  </label>
                  {brand?.googleApiKey && (
                    <span style={{ fontSize: '0.72rem', color: 'var(--accent-secondary)', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 600 }}>
                      <Sparkles size={11} /> Google Drive API Active
                    </span>
                  )}
                </div>
                <input
                  type="url"
                  disabled={!isCreatable}
                  value={formData.mediaUrl}
                  onChange={(e) => {
                    setFormData({ ...formData, mediaUrl: e.target.value });
                    setImgLoadError(false);
                    setIsPlayingVideo(false);
                  }}
                  placeholder={
                    formData.contentType === 'reel'
                      ? 'https://drive.google.com/file/d/.../view (Google Drive video link)'
                      : 'https://drive.google.com/... or image link'
                  }
                  className={styles.textInput}
                />
                <span className={styles.fieldHint} style={{ fontSize: '0.73rem', color: 'var(--text-tertiary)', marginTop: '4px' }}>
                  {formData.contentType === 'reel'
                    ? 'Auto-extracts video thumbnail from Google Drive. If no static cover image exists, the live interactive Reel player will be displayed.'
                    : 'Google Drive sharing links convert directly into high-res streamable images.'}
                </span>
              </div>
            )}

            {/* Target Platforms & Compulsory Scheduled Date */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                gap: '12px',
                alignItems: 'end',
              }}
            >
              <div className={styles.formGroup} style={{ marginBottom: 0 }}>
                <label className={styles.label}>Target Platforms *</label>
                <PlatformMultiSelect
                  value={formData.platforms}
                  onChange={(platforms) => setFormData({ ...formData, platforms })}
                  disabled={!isCreatable}
                />
              </div>

              <div className={styles.formGroup} style={{ marginBottom: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px', gap: '8px' }}>
                  <label className={styles.label} style={{ margin: 0 }}>Scheduled Date *</label>
                  <span style={{ fontSize: '0.72rem', color: formData.scheduledDate ? 'var(--accent-emerald, #059669)' : 'var(--accent-rose, #DC2626)', fontWeight: 600 }}>
                    {formData.scheduledDate ? `● ${formData.scheduledDate}` : '● Required'}
                  </span>
                </div>
                <div className={styles.inputWithIcon}>
                  <Calendar size={15} className={styles.fieldIcon} />
                  <input
                    type="date"
                    required
                    disabled={!isSchedulable}
                    value={formData.scheduledDate}
                    onChange={(e) => setFormData({ ...formData, scheduledDate: e.target.value })}
                    className={styles.textInput}
                    placeholder="Select calendar date"
                  />
                </div>
              </div>
            </div>

            {/* Caption */}
            <div className={styles.formGroup}>
              <div className={styles.labelRow}>
                <label className={styles.label}>Instagram Caption</label>
                <span className={styles.charCounter}>{formData.caption.length} / 2,200</span>
              </div>
              <textarea
                rows={4}
                disabled={!isCreatable}
                value={formData.caption}
                onChange={(e) => setFormData({ ...formData, caption: e.target.value })}
                placeholder="Write hook, value, and call to action..."
                className={styles.textArea}
              />
            </div>

            {/* Hashtags */}
            <div className={styles.formGroup}>
              <div className={styles.labelRow}>
                <label className={styles.label}>Hashtags (comma separated)</label>
                <span className={styles.charCounter}>
                  {formData.hashtags.split(',').filter(Boolean).length} tags
                </span>
              </div>
              <input
                type="text"
                disabled={!isCreatable}
                value={formData.hashtags}
                onChange={(e) => setFormData({ ...formData, hashtags: e.target.value })}
                placeholder="fitness, youthcoaching, kidsmovement"
                className={styles.textInput}
              />
            </div>

            {/* Footer Buttons */}
            <div className={styles.formFooter}>
              {isEditing && isDeletable && (
                <button
                  type="button"
                  className={styles.deleteBtn}
                  onClick={handleDelete}
                  title="Delete post"
                >
                  <Trash2 size={16} />
                </button>
              )}

              {isEditing && existingAssignment && isSchedulable && (
                <button
                  type="button"
                  className={styles.unscheduleActionBtn}
                  onClick={handleUnschedule}
                  title="Remove from calendar back to deliverables tray"
                >
                  <RotateCcw size={14} />
                  <span>Unschedule</span>
                </button>
              )}

              <div className={styles.rightActionGroup}>
                {isEditing && (
                  <button
                    type="button"
                    className={styles.unscheduleActionBtn}
                    onClick={() => {
                      const targetId = existingItem?.id || existingItem?._id || selectedContentId;
                      closeEditor();
                      if (targetId && openPostReady) openPostReady(targetId);
                    }}
                    style={{ background: '#9146FF', color: '#F0F0FF', borderColor: '#9146FF', fontWeight: 800 }}
                  >
                    <ExternalLink size={14} />
                    <span>One-Click Post</span>
                  </button>
                )}
                <button type="button" className={styles.cancelBtn} onClick={closeEditor}>
                  Cancel
                </button>
                <button type="submit" className={styles.submitBtn}>
                  <Check size={16} />
                  <span>{isEditing ? 'Save Changes' : 'Create Deliverable'}</span>
                </button>
              </div>
            </div>
          </form>

          {/* Right: Live Social Preview Phone Frame */}
          <div className={styles.previewSection}>
            <div className={styles.previewHeading}>Live Post Preview</div>
            <div className={styles.phoneMockup}>
              {/* Phone Header */}
              <div className={styles.mockupHeader}>
                <img
                  src={brand?.avatar}
                  alt={brand?.name}
                  className={styles.mockupAvatar}
                />
                <div className={styles.mockupUserMeta}>
                  <div className={styles.mockupHandle}>{brand?.handle}</div>
                  <div className={styles.mockupLocation}>Original Audio</div>
                </div>
                <InstagramIcon size={16} className={styles.mockupIgIcon} />
              </div>

              {/* Mockup Media Frame */}
              {(() => {
                const isCarousel = formData.contentType === 'carousel';
                const validSlides = isCarousel
                  ? formData.slides.filter((s) => s.trim()).length > 0
                    ? formData.slides.filter((s) => s.trim())
                    : formData.mediaUrl.trim()
                    ? [formData.mediaUrl.trim()]
                    : []
                  : [];

                const totalSlides = validSlides.length;
                const safeSlideIdx = Math.min(previewSlideIdx, Math.max(0, totalSlides - 1));
                const currentCarouselUrl = validSlides[safeSlideIdx] || '';

                const activeMediaUrl = isCarousel ? currentCarouselUrl : formData.mediaUrl;
                const mediaInfo = resolveMediaInfo(activeMediaUrl, formData.contentType);
                const displayImg = mediaInfo.thumbnailUrl || (!mediaInfo.isVideo ? mediaInfo.directUrl : '');

                return (
                  <div className={styles.mockupMedia}>
                    {/* State 1: Active Interactive Video Streaming */}
                    {isPlayingVideo && mediaInfo.embedUrl ? (
                      <>
                        <iframe
                          src={mediaInfo.embedUrl}
                          className={styles.mockupIframe}
                          allow="autoplay; encrypted-media"
                          title="Reel video stream"
                        />
                        <button
                          type="button"
                          className={styles.toggleMediaModeBtn}
                          onClick={() => setIsPlayingVideo(false)}
                        >
                          <Pause size={10} /> Show Cover
                        </button>
                      </>
                    ) : isPlayingVideo && mediaInfo.directUrl ? (
                      <>
                        <video
                          src={mediaInfo.directUrl}
                          controls
                          autoPlay
                          className={styles.mockupVideo}
                        />
                        <button
                          type="button"
                          className={styles.toggleMediaModeBtn}
                          onClick={() => setIsPlayingVideo(false)}
                        >
                          <Pause size={10} /> Show Cover
                        </button>
                      </>
                    ) : formData.contentType === 'reel' ? (
                      /* State 2: Reel Mode */
                      displayImg && !imgLoadError ? (
                        <>
                          <img
                            src={displayImg}
                            alt="Reel preview"
                            className={styles.mockupImg}
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              if (mediaInfo.directUrl && e.target.src !== mediaInfo.directUrl) {
                                e.target.src = mediaInfo.directUrl;
                              } else if (mediaInfo.fallbackThumbnailUrl && e.target.src !== mediaInfo.fallbackThumbnailUrl) {
                                e.target.src = mediaInfo.fallbackThumbnailUrl;
                              } else {
                                setImgLoadError(true);
                              }
                            }}
                          />
                          <div
                            className={styles.playOverlay}
                            onClick={() => {
                              if (mediaInfo.embedUrl || mediaInfo.directUrl) {
                                setIsPlayingVideo(true);
                              }
                            }}
                          >
                            <div className={styles.playIconCircle}>
                              <Play size={20} fill="#111" />
                            </div>
                            <span className={styles.playLabel}>
                              {mediaInfo.embedUrl ? 'STREAM REEL' : 'INSTAGRAM REEL'}
                            </span>
                          </div>
                        </>
                      ) : (
                        <div className={styles.reelPlaceholderFrame}>
                          <Film size={34} style={{ color: 'var(--accent-primary)', marginBottom: 8 }} />
                          <strong style={{ fontSize: '0.86rem', color: '#fff' }}>Instagram Reel</strong>
                          <span style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.7)', marginTop: 4 }}>
                            {mediaInfo.embedUrl ? 'Google Drive video connected' : 'Video asset will play here'}
                          </span>
                          {mediaInfo.embedUrl && (
                            <button
                              type="button"
                              className={styles.playIconCircle}
                              style={{ marginTop: 12, cursor: 'pointer', border: 'none' }}
                              onClick={() => setIsPlayingVideo(true)}
                              title="Play Video"
                            >
                              <Play size={18} fill="#111" />
                            </button>
                          )}
                        </div>
                      )
                    ) : formData.contentType === 'carousel' ? (
                      /* State 3: Carousel Mode */
                      <>
                        {totalSlides > 1 && (
                          <>
                            <button
                              type="button"
                              className={styles.previewNavBtnLeft}
                              onClick={(e) => {
                                e.stopPropagation();
                                setPreviewSlideIdx((prev) => (prev > 0 ? prev - 1 : totalSlides - 1));
                              }}
                              title="Previous Slide"
                            >
                              <ChevronLeft size={16} />
                            </button>
                            <button
                              type="button"
                              className={styles.previewNavBtnRight}
                              onClick={(e) => {
                                e.stopPropagation();
                                setPreviewSlideIdx((prev) => (prev < totalSlides - 1 ? prev + 1 : 0));
                              }}
                              title="Next Slide"
                            >
                              <ChevronRight size={16} />
                            </button>
                          </>
                        )}
                        <div className={styles.carouselBadge}>
                          <Copy size={11} /> {totalSlides > 0 ? `${safeSlideIdx + 1}/${totalSlides}` : '0/0'}
                        </div>
                        {totalSlides > 1 && (
                          <div className={styles.carouselDots}>
                            {validSlides.map((_, dotIdx) => (
                              <span
                                key={dotIdx}
                                className={dotIdx === safeSlideIdx ? styles.dotActive : styles.dotInactive}
                              />
                            ))}
                          </div>
                        )}
                        {displayImg && !imgLoadError ? (
                          <img
                            src={displayImg}
                            alt={`Carousel slide ${safeSlideIdx + 1}`}
                            className={styles.mockupImg}
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              if (mediaInfo.directUrl && e.target.src !== mediaInfo.directUrl) {
                                e.target.src = mediaInfo.directUrl;
                              } else if (mediaInfo.fallbackThumbnailUrl && e.target.src !== mediaInfo.fallbackThumbnailUrl) {
                                e.target.src = mediaInfo.fallbackThumbnailUrl;
                              } else {
                                setImgLoadError(true);
                              }
                            }}
                          />
                        ) : (
                          <div className={styles.carouselPlaceholderFrame}>
                            <Copy size={34} style={{ color: 'var(--accent-secondary)', marginBottom: 8 }} />
                            <strong style={{ fontSize: '0.86rem', color: '#fff' }}>Carousel Post</strong>
                            <span style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.7)', marginTop: 4 }}>
                              {totalSlides > 0 ? 'Loading slide preview...' : 'Add slide links on the left'}
                            </span>
                          </div>
                        )}
                      </>
                    ) : (
                      /* State 4: Single Image Post */
                      displayImg && !imgLoadError ? (
                        <img
                          src={displayImg}
                          alt="Post preview"
                          className={styles.mockupImg}
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            if (mediaInfo.directUrl && e.target.src !== mediaInfo.directUrl) {
                              e.target.src = mediaInfo.directUrl;
                            } else if (mediaInfo.fallbackThumbnailUrl && e.target.src !== mediaInfo.fallbackThumbnailUrl) {
                              e.target.src = mediaInfo.fallbackThumbnailUrl;
                            } else {
                              setImgLoadError(true);
                            }
                          }}
                        />
                      ) : (
                        <div className={styles.mockupPlaceholder}>
                          <Image size={32} className={styles.mockupPlaceholderIcon} />
                          <span className={styles.mockupPlaceholderText}>Paste media image or Drive link above</span>
                        </div>
                      )
                    )}

                    <div className={styles.mockupTypeBadge}>
                      {formData.contentType === 'reel' && <Film size={14} />}
                      {formData.contentType === 'carousel' && <Copy size={14} />}
                      {formData.contentType === 'single' && <Image size={14} />}
                    </div>
                  </div>
                );
              })()}

              {/* Mockup Caption */}
              <div className={styles.mockupCaptionArea}>
                <div className={styles.mockupLikes}>248 likes</div>
                <p className={styles.mockupCaption}>
                  <span className={styles.mockupBoldHandle}>{brand?.handle}</span>{' '}
                  {formData.caption || 'Your engaging Instagram caption will preview here...'}
                </p>
                {formData.hashtags && (
                  <div className={styles.mockupHashtags}>
                    {formData.hashtags.split(',').map((tag, idx) => {
                      const clean = tag.trim().replace(/^#/, '');
                      return clean ? <span key={idx}>#{clean} </span> : null;
                    })}
                  </div>
                )}
                <div className={styles.mockupDate}>
                  Scheduled for {formData.scheduledDate} at {formData.publishTime}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
