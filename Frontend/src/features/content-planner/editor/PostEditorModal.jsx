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
} from 'lucide-react';
import InstagramIcon from '../../../components/common/InstagramIcon';
import { usePlannerStore } from '../../../store/usePlannerStore';
import { resolveMediaInfo } from '../../../utils/mediaResolver';
import styles from './PostEditor.module.css';

export default function PostEditorModal() {
  const {
    isEditorOpen,
    closeEditor,
    selectedContentId,
    contentItems,
    assignments,
    activePlanId,
    updateContentItem,
    createContentItem,
    deleteContentItem,
    scheduleItem,
    unassignItem,
    getActiveBrand,
  } = usePlannerStore();

  const brand = getActiveBrand();

  const isEditing = Boolean(selectedContentId);
  const existingItem = contentItems.find((i) => i.id === selectedContentId);
  const existingAssignment = assignments.find(
    (a) => a.contentItemId === selectedContentId && a.calendarPlanId === activePlanId
  );

  const [isPlayingVideo, setIsPlayingVideo] = useState(false);
  const [imgLoadError, setImgLoadError] = useState(false);

  const [formData, setFormData] = useState({
    title: '',
    contentType: 'reel',
    status: 'draft',
    caption: '',
    hashtags: '',
    mediaUrl: '',
    scheduledDate: '2027-01-15',
    publishTime: '12:00',
  });

  useEffect(() => {
    if (existingItem) {
      setFormData({
        title: existingItem.title || '',
        contentType: existingItem.contentType || 'reel',
        status: existingItem.status || 'draft',
        caption: existingItem.caption || '',
        hashtags: existingItem.hashtags ? existingItem.hashtags.join(', ') : '',
        mediaUrl: existingItem.media?.[0]?.url || '',
        scheduledDate: existingAssignment?.scheduledDate || '2027-01-15',
        publishTime: existingAssignment?.publishTime || '12:00',
      });
    } else {
      setFormData({
        title: '',
        contentType: 'reel',
        status: 'draft',
        caption: '',
        hashtags: '',
        mediaUrl: '',
        scheduledDate: format(new Date(), 'yyyy-MM-dd'),
        publishTime: '12:00',
      });
    }
  }, [existingItem, existingAssignment, selectedContentId]);

  if (!isEditorOpen) return null;

  const handleSave = (e) => {
    e.preventDefault();

    const parsedHashtags = formData.hashtags
      .split(',')
      .map((t) => t.trim().replace(/^#/, ''))
      .filter(Boolean);

    const mediaList = formData.mediaUrl
      ? [
          {
            url: formData.mediaUrl,
            type: 'image',
            isCover: true,
          },
        ]
      : [];

    if (isEditing) {
      updateContentItem(selectedContentId, {
        title: formData.title,
        contentType: formData.contentType,
        status: formData.status,
        caption: formData.caption,
        hashtags: parsedHashtags,
        media: mediaList,
      });

      // If scheduled date changed or newly scheduled
      if (formData.scheduledDate) {
        scheduleItem(selectedContentId, formData.scheduledDate, formData.publishTime);
      }
      toast.success('Deliverable updated successfully!');
    } else {
      const created = createContentItem({
        title: formData.title,
        contentType: formData.contentType,
        status: formData.status,
        caption: formData.caption,
        hashtags: parsedHashtags,
        media: mediaList,
      });

      if (formData.scheduledDate) {
        scheduleItem(created.id, formData.scheduledDate, formData.publishTime);
      }
      toast.success('New deliverable created!');
    }

    closeEditor();
  };

  const handleUnschedule = () => {
    if (existingAssignment) {
      unassignItem(existingAssignment.id);
      toast.success('Post unscheduled and moved to Content Inventory.');
      closeEditor();
    }
  };

  const handleDelete = () => {
    if (window.confirm('Are you sure you want to permanently delete this deliverable?')) {
      deleteContentItem(selectedContentId);
      toast.success('Deliverable deleted.');
    }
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
              {isEditing ? 'Edit Deliverable' : 'Create Deliverable'}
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
            {/* Title */}
            <div className={styles.formGroup}>
              <label className={styles.label}>Title / Campaign Headline</label>
              <input
                type="text"
                required
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="e.g. 5 Morning Stretches for Kids"
                className={styles.textInput}
              />
            </div>

            {/* Type & Status */}
            <div className={styles.formRow2}>
              <div className={styles.formGroup}>
                <label className={styles.label}>Content Format</label>
                <select
                  value={formData.contentType}
                  onChange={(e) => setFormData({ ...formData, contentType: e.target.value })}
                  className={styles.selectInput}
                >
                  <option value="reel">Instagram Reel</option>
                  <option value="carousel">Carousel Post (Multiple Slides)</option>
                  <option value="single">Single Image Post</option>
                </select>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.label}>Approval Status</label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  className={styles.selectInput}
                >
                  <option value="draft">Draft</option>
                  <option value="in-review">In Review</option>
                  <option value="ready">Ready to Publish</option>
                  <option value="scheduled">Scheduled</option>
                </select>
              </div>
            </div>

            {/* Media Asset URL */}
            <div className={styles.formGroup}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <label className={styles.label}>
                  {formData.contentType === 'reel'
                    ? 'Reel / Video URL (Google Drive Link or Video Asset)'
                    : formData.contentType === 'carousel'
                    ? 'Carousel Media URL (Google Drive or Image URLs)'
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
                  : formData.contentType === 'carousel'
                  ? 'Shows multi-slide carousel preview with stacked indicators.'
                  : 'Google Drive sharing links convert directly into high-res streamable images.'}
              </span>
            </div>

            {/* Scheduling Date & Time */}
            <div className={styles.formRow2}>
              <div className={styles.formGroup}>
                <label className={styles.label}>Scheduled Date</label>
                <div className={styles.inputWithIcon}>
                  <Calendar size={15} className={styles.fieldIcon} />
                  <input
                    type="date"
                    value={formData.scheduledDate}
                    onChange={(e) => setFormData({ ...formData, scheduledDate: e.target.value })}
                    className={styles.textInput}
                  />
                </div>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.label}>Publishing Time</label>
                <div className={styles.inputWithIcon}>
                  <Clock size={15} className={styles.fieldIcon} />
                  <input
                    type="time"
                    value={formData.publishTime}
                    onChange={(e) => setFormData({ ...formData, publishTime: e.target.value })}
                    className={styles.textInput}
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
                value={formData.hashtags}
                onChange={(e) => setFormData({ ...formData, hashtags: e.target.value })}
                placeholder="fitness, youthcoaching, kidsmovement"
                className={styles.textInput}
              />
            </div>

            {/* Footer Buttons */}
            <div className={styles.formFooter}>
              {isEditing && (
                <button
                  type="button"
                  className={styles.deleteBtn}
                  onClick={handleDelete}
                  title="Delete post"
                >
                  <Trash2 size={16} />
                </button>
              )}

              {isEditing && existingAssignment && (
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
                const mediaInfo = resolveMediaInfo(formData.mediaUrl, formData.contentType);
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
                            onError={() => setImgLoadError(true)}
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
                        <div className={styles.carouselBadge}>
                          <Copy size={11} /> 1/3
                        </div>
                        <div className={styles.carouselDots}>
                          <span className={styles.dotActive} />
                          <span className={styles.dotInactive} />
                          <span className={styles.dotInactive} />
                        </div>
                        {displayImg && !imgLoadError ? (
                          <img
                            src={displayImg}
                            alt="Carousel slide"
                            className={styles.mockupImg}
                            onError={() => setImgLoadError(true)}
                          />
                        ) : (
                          <div className={styles.carouselPlaceholderFrame}>
                            <Copy size={34} style={{ color: 'var(--accent-secondary)', marginBottom: 8 }} />
                            <strong style={{ fontSize: '0.86rem', color: '#fff' }}>Carousel Post</strong>
                            <span style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.7)', marginTop: 4 }}>
                              Multiple slides & swipe preview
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
                          onError={() => setImgLoadError(true)}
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
