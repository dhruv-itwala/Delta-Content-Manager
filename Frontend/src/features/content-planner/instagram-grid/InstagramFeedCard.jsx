import React, { useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Film, Copy, Image, Calendar, Clock, Play } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { resolveMediaInfo } from '../../../utils/mediaResolver';
import styles from './InstagramGrid.module.css';

export default function InstagramFeedCard({
  item,
  index,
  feedMode,
  onClick,
  isSortable = true,
}) {
  const { assignment } = item;
  const coverMedia = item.media?.find((m) => m.isCover) || item.media?.[0];
  const rawUrl = coverMedia?.url || item.coverImage || item.mediaUrl || '';
  const [imgError, setImgError] = useState(false);

  const mediaInfo = resolveMediaInfo(rawUrl, item.contentType);
  const thumbSrc = mediaInfo.thumbnailUrl || (!mediaInfo.isVideo ? mediaInfo.directUrl : '');

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: assignment.id,
    disabled: !isSortable,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.35 : 1,
    zIndex: isDragging ? 100 : 'auto',
  };

  // Format scheduled date
  let formattedDate = '';
  try {
    if (assignment.scheduledDate) {
      formattedDate = format(parseISO(assignment.scheduledDate), 'MMM d');
    }
  } catch (e) {
    formattedDate = assignment.scheduledDate;
  }

  const hasValidThumb = thumbSrc && thumbSrc !== 'undefined' && !imgError;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={`${styles.feedCard} ${isDragging ? styles.dragging : ''}`}
      onClick={() => onClick(item.id)}
    >
      {/* Media Image, Auto-Thumbnail, or Styled Reel / Carousel Fallback */}
      {hasValidThumb ? (
        <>
          <img
            src={thumbSrc}
            alt={item.title}
            className={styles.feedCardImg}
            loading="lazy"
            crossOrigin="anonymous"
            referrerPolicy="no-referrer"
            onError={(e) => {
              if (mediaInfo.fallbackThumbnailUrl && e.target.src !== mediaInfo.fallbackThumbnailUrl) {
                e.target.src = mediaInfo.fallbackThumbnailUrl;
              } else if (mediaInfo.directUrl && e.target.src !== mediaInfo.directUrl) {
                e.target.src = mediaInfo.directUrl;
              } else {
                setImgError(true);
              }
            }}
          />
          {item.contentType === 'reel' && (
            <div className={styles.reelCenterPlay}>
              <div className={styles.reelPlayCircle}>
                <Play size={16} fill="#fff" />
              </div>
            </div>
          )}
          {item.contentType === 'carousel' && (
            <div className={styles.carouselSlideBadge}>
              <Copy size={10} /> 1/3
            </div>
          )}
        </>
      ) : mediaInfo.isVideo && (mediaInfo.directUrl || rawUrl) ? (
        <>
          <video
            src={`${mediaInfo.directUrl || rawUrl}#t=0.001`}
            className={styles.feedCardImg}
            preload="metadata"
            muted
            playsInline
          />
          <div className={styles.reelCenterPlay}>
            <div className={styles.reelPlayCircle}>
              <Play size={16} fill="#fff" />
            </div>
          </div>
        </>
      ) : item.contentType === 'reel' ? (
        <div className={styles.reelFeedFallback}>
          <div className={styles.reelFallbackIconRing}>
            <Play size={20} fill="var(--accent-primary)" style={{ marginLeft: '2px' }} />
          </div>
          <span className={styles.reelFallbackBadge}>REEL</span>
          <span className={styles.fallbackText}>{item.title}</span>
        </div>
      ) : item.contentType === 'carousel' ? (
        <div className={styles.carouselFeedFallback}>
          <div className={styles.carouselStackedCard}>
            <Copy size={22} className={styles.carouselFallbackIcon} />
          </div>
          <span className={styles.carouselFallbackBadge}>CAROUSEL • 3 SLIDES</span>
          <span className={styles.fallbackText}>{item.title}</span>
        </div>
      ) : (
        <div className={styles.feedCardFallback}>
          <Image size={24} className={styles.fallbackIcon} />
          <span className={styles.fallbackText}>{item.title}</span>
        </div>
      )}

      {/* Top Right Media Type Badge */}
      <div className={styles.typeBadge}>
        {item.contentType === 'reel' && <Film size={13} />}
        {item.contentType === 'carousel' && <Copy size={13} />}
        {item.contentType === 'single' && <Image size={13} />}
      </div>

      {/* Hover Overlay with Metadata */}
      <div className={styles.cardOverlay}>
        <div className={styles.overlayDate}>
          <Calendar size={12} />
          <span>{formattedDate}</span>
          <span className={styles.overlayDot}>•</span>
          <Clock size={12} />
          <span>{assignment.publishTime || '12:00'}</span>
        </div>
        <p className={styles.overlayTitle}>{item.title}</p>
        <div className={styles.statusRow}>
          <span className={`${styles.statusPill} ${styles[`status_${item.status}`]}`}>
            {item.status}
          </span>
        </div>
      </div>
    </div>
  );
}

