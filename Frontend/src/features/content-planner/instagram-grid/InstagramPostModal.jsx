import React, { useState } from 'react';
import toast from 'react-hot-toast';
import {
  X,
  Download,
  Copy,
  Hash,
  Check,
  Calendar,
  Clock,
  Film,
  Layers,
  Image as ImageIcon,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Edit3,
  Send,
} from 'lucide-react';
import { resolveMediaInfo, getDownloadUrl, resolveAvatarUrl } from '../../../utils/mediaResolver';
import { usePlannerStore } from '../../../store/usePlannerStore';
import styles from './InstagramPostModal.module.css';

export default function InstagramPostModal({ item, brand, onClose, onEditInCalendar }) {
  if (!item) return null;

  const { openPostReady } = usePlannerStore();
  const { assignment } = item;
  const mediaList = item.media && item.media.length > 0
    ? item.media
    : item.mediaUrl
    ? [{ url: item.mediaUrl, type: item.contentType === 'reel' ? 'video' : 'image', isCover: true }]
    : [];

  const [currentSlide, setCurrentSlide] = useState(0);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [copiedTags, setCopiedTags] = useState(false);
  const [copiedAll, setCopiedAll] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  const activeMedia = mediaList[currentSlide] || mediaList[0] || {};
  const rawUrl = activeMedia.url || item.coverImage || item.mediaUrl || '';
  const mediaInfo = resolveMediaInfo(rawUrl, item.contentType);

  // Format hashtags
  const rawTags = item.hashtags || [];
  const formattedTags = rawTags
    .map((t) => (t.startsWith('#') ? t.trim() : `#${t.trim()}`))
    .filter(Boolean);
  const tagsString = formattedTags.join(' ');

  // Copy Caption
  const handleCopyCaption = async () => {
    if (!item.caption) {
      toast.error('No caption to copy');
      return;
    }
    try {
      await navigator.clipboard.writeText(item.caption);
      setCopiedCaption(true);
      toast.success('Caption copied to clipboard!');
      setTimeout(() => setCopiedCaption(false), 2000);
    } catch (e) {
      toast.error('Failed to copy caption');
    }
  };

  // Copy Hashtags
  const handleCopyHashtags = async () => {
    if (!tagsString) {
      toast.error('No hashtags to copy');
      return;
    }
    try {
      await navigator.clipboard.writeText(tagsString);
      setCopiedTags(true);
      toast.success('Hashtags copied to clipboard!');
      setTimeout(() => setCopiedTags(false), 2000);
    } catch (e) {
      toast.error('Failed to copy hashtags');
    }
  };

  // Copy Caption + Hashtags Combined
  const handleCopyAll = async () => {
    const combined = [item.caption, tagsString].filter(Boolean).join('\n\n');
    if (!combined) {
      toast.error('No caption or hashtags to copy');
      return;
    }
    try {
      await navigator.clipboard.writeText(combined);
      setCopiedAll(true);
      toast.success('Caption & hashtags copied to clipboard!');
      setTimeout(() => setCopiedAll(false), 2000);
    } catch (e) {
      toast.error('Failed to copy');
    }
  };

  // Download deliverable media
  const handleDownloadDeliverable = async () => {
    if (!rawUrl) {
      toast.error('No deliverable media URL found to download');
      return;
    }

    setIsDownloading(true);
    const toastId = toast.loading('Preparing deliverable download...');

    try {
      const downloadLink = getDownloadUrl(rawUrl);
      const filename = `${(item.title || 'deliverable').replace(/[^a-z0-9]/gi, '_')}${
        item.contentType === 'reel' ? '.mp4' : '.jpg'
      }`;

      // Try fetching blob for seamless native download
      try {
        const response = await fetch(downloadLink, { mode: 'cors' });
        if (response.ok) {
          const blob = await response.blob();
          const blobUrl = window.URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = blobUrl;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          window.URL.revokeObjectURL(blobUrl);
          document.body.removeChild(a);
          toast.success('Deliverable downloaded successfully!', { id: toastId });
          setIsDownloading(false);
          return;
        }
      } catch (blobErr) {
        // Fall back to direct link triggering if cross-origin restrictions apply
      }

      // Fallback: Trigger direct download via anchor
      const a = document.createElement('a');
      a.href = downloadLink;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      toast.success('Deliverable download opened!', { id: toastId });
    } catch (err) {
      toast.error('Failed to download deliverable: ' + err.message, { id: toastId });
    } finally {
      setIsDownloading(false);
    }
  };

  // Carousel Next / Prev
  const handlePrevSlide = () => {
    setCurrentSlide((prev) => (prev > 0 ? prev - 1 : mediaList.length - 1));
  };

  const handleNextSlide = () => {
    setCurrentSlide((prev) => (prev < mediaList.length - 1 ? prev + 1 : 0));
  };

  return (
    <div className={styles.modalBackdrop} onClick={onClose}>
      <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
        {/* Left Column: Media Viewport */}
        <div className={styles.mediaColumn}>
          {mediaList.length > 1 && (
            <>
              <button
                className={`${styles.carouselNavBtn} ${styles.carouselPrev}`}
                onClick={handlePrevSlide}
                title="Previous Slide"
              >
                <ChevronLeft size={20} />
              </button>
              <button
                className={`${styles.carouselNavBtn} ${styles.carouselNext}`}
                onClick={handleNextSlide}
                title="Next Slide"
              >
                <ChevronRight size={20} />
              </button>
              <div className={styles.carouselSlideIndicator}>
                {currentSlide + 1} / {mediaList.length}
              </div>
            </>
          )}

          <div className={styles.mediaWrapper}>
            {mediaInfo.isVideo && (mediaInfo.directUrl || rawUrl) ? (
              <video
                src={mediaInfo.directUrl || rawUrl}
                controls
                autoPlay
                playsInline
                className={styles.videoPlayer}
              />
            ) : mediaInfo.directUrl || mediaInfo.thumbnailUrl ? (
              <img
                src={mediaInfo.thumbnailUrl || mediaInfo.directUrl}
                alt={item.title}
                className={styles.mediaImage}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  if (mediaInfo.directUrl && e.target.src !== mediaInfo.directUrl) {
                    e.target.src = mediaInfo.directUrl;
                  } else if (mediaInfo.fallbackThumbnailUrl && e.target.src !== mediaInfo.fallbackThumbnailUrl) {
                    e.target.src = mediaInfo.fallbackThumbnailUrl;
                  }
                }}
              />
            ) : (
              <div className={styles.mediaFallback}>
                {item.contentType === 'reel' ? (
                  <Film size={48} className={styles.mediaFallbackIcon} />
                ) : item.contentType === 'carousel' ? (
                  <Layers size={48} className={styles.mediaFallbackIcon} />
                ) : (
                  <ImageIcon size={48} className={styles.mediaFallbackIcon} />
                )}
                <span className={styles.mediaFallbackTitle}>{item.title}</span>
                <span style={{ fontSize: '0.8rem', color: '#8a8378' }}>
                  {item.contentType?.toUpperCase()} DELIVERABLE
                </span>
              </div>
            )}
          </div>

          {/* Bottom Float Download Deliverable Button */}
          {rawUrl && (
            <div className={styles.mediaBottomBar}>
              <button
                className={styles.downloadMediaFloatBtn}
                onClick={handleDownloadDeliverable}
                disabled={isDownloading}
                title="Download this deliverable to your device"
              >
                <Download size={14} />
                <span>{isDownloading ? 'Downloading...' : 'Download Deliverable'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Right Column: Details & Copy Actions */}
        <div className={styles.detailsColumn}>
          {/* Header */}
          <div className={styles.detailsHeader}>
            <div className={styles.headerBrand}>
              {brand?.avatar ? (
                <img
                  src={resolveAvatarUrl(brand.avatar, brand.handle)}
                  alt={brand.name}
                  className={styles.brandAvatar}
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className={styles.brandAvatarPlaceholder}>
                  {(brand?.name || 'B').charAt(0).toUpperCase()}
                </div>
              )}
              <div className={styles.brandMeta}>
                <span className={styles.brandHandle}>{brand?.handle || brand?.name || 'Instagram'}</span>
                {assignment?.scheduledDate && (
                  <span className={styles.brandScheduleInfo}>
                    📅 {assignment.scheduledDate} • {assignment.publishTime || '12:00'}
                  </span>
                )}
              </div>
            </div>

            <button className={styles.closeBtn} onClick={onClose} title="Close Preview">
              <X size={18} />
            </button>
          </div>

          {/* Body */}
          <div className={styles.detailsBody}>
            {/* Title & Content Type */}
            <div className={styles.titleRow}>
              <h3 className={styles.postTitle}>{item.title}</h3>
              <span className={styles.typeBadge}>
                {item.contentType === 'reel' && <Film size={12} />}
                {item.contentType === 'carousel' && <Layers size={12} />}
                {item.contentType === 'single' && <ImageIcon size={12} />}
                <span>{item.contentType}</span>
              </span>
            </div>

            {/* Quick Action Grid */}
            <div className={styles.quickActionsBar}>
              <button
                className={`${styles.actionBtn} ${styles.primaryActionBtn}`}
                onClick={handleDownloadDeliverable}
                disabled={isDownloading}
              >
                <Download size={14} />
                <span>Download Media</span>
              </button>

              <button
                className={`${styles.actionBtn} ${copiedAll ? styles.actionBtnCopied : ''}`}
                onClick={handleCopyAll}
              >
                {copiedAll ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedAll ? 'Copied All!' : 'Copy Caption & Tags'}</span>
              </button>
            </div>

            {/* Captions Section */}
            <div className={styles.sectionCard}>
              <div className={styles.sectionHeader}>
                <span className={styles.sectionTitle}>Caption</span>
                <button
                  className={styles.copySmallBtn}
                  onClick={handleCopyCaption}
                  title="Copy caption text only"
                >
                  {copiedCaption ? <Check size={12} /> : <Copy size={12} />}
                  <span>{copiedCaption ? 'Copied' : 'Copy Caption'}</span>
                </button>
              </div>
              <div className={styles.captionBox}>
                {item.caption ? (
                  item.caption
                ) : (
                  <span className={styles.emptyText}>No caption added for this deliverable.</span>
                )}
              </div>
            </div>

            {/* Hashtags Section */}
            <div className={styles.sectionCard}>
              <div className={styles.sectionHeader}>
                <span className={styles.sectionTitle}>Hashtags ({formattedTags.length})</span>
                {formattedTags.length > 0 && (
                  <button
                    className={styles.copySmallBtn}
                    onClick={handleCopyHashtags}
                    title="Copy all hashtags"
                  >
                    {copiedTags ? <Check size={12} /> : <Hash size={12} />}
                    <span>{copiedTags ? 'Copied' : 'Copy Hashtags'}</span>
                  </button>
                )}
              </div>
              {formattedTags.length > 0 ? (
                <div className={styles.hashtagsWrapper}>
                  {formattedTags.map((tag, idx) => (
                    <span key={idx} className={styles.hashtagPill}>
                      {tag}
                    </span>
                  ))}
                </div>
              ) : (
                <div className={styles.captionBox}>
                  <span className={styles.emptyText}>No hashtags specified.</span>
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className={styles.detailsFooter}>
            <div className={styles.statusIndicator}>
              <span>● Status: {item.status?.toUpperCase() || 'ASSIGNED'}</span>
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                className={styles.editInCalendarBtn}
                style={{ background: '#FCA311', color: '#14213D', borderColor: '#14213D', fontWeight: 800 }}
                onClick={() => {
                  const targetId = item.id || item._id;
                  onClose();
                  if (targetId && openPostReady) openPostReady(targetId);
                }}
                title="Open One-Click Post Ready page"
              >
                <Send size={13} />
                <span>One-Click Post</span>
              </button>

              <button
                className={styles.editInCalendarBtn}
                onClick={() => {
                  onClose();
                  if (onEditInCalendar) onEditInCalendar(item.id);
                }}
                title="Edit deliverable details in Calendar"
              >
                <Edit3 size={13} />
                <span>Edit in Calendar</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

