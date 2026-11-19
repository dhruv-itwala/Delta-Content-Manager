import React, { useState } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { Film, Copy, Image, Clock, MoreVertical, X } from 'lucide-react';
import { resolveMediaInfo } from '../../../utils/mediaResolver';
import styles from './Calendar.module.css';

export default function CalendarPostCard({ item, onClick, onUnschedule, canDrag = true, canUnschedule = true }) {
  const { assignment } = item;
  const coverMedia = item.media?.find((m) => m.isCover) || item.media?.[0];
  const rawUrl = coverMedia?.url || item.coverImage || item.mediaUrl || '';
  const [imgError, setImgError] = useState(false);

  const mediaInfo = resolveMediaInfo(rawUrl, item.contentType);
  const thumbSrc = mediaInfo.thumbnailUrl || (!mediaInfo.isVideo ? mediaInfo.directUrl : '');

  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `calendar_item_${assignment.id}`,
    disabled: !canDrag,
    data: {
      type: 'calendar-item',
      assignmentId: assignment.id,
      contentItemId: item.id,
      currentDate: assignment.scheduledDate,
    },
  });

  const style = transform
    ? {
        transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
        zIndex: 100,
        opacity: isDragging ? 0.4 : 1,
      }
    : undefined;

  const hasValidThumb = thumbSrc && thumbSrc !== 'undefined' && !imgError;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...(canDrag ? listeners : {})}
      className={`${styles.postCard} ${isDragging ? styles.draggingCard : ''} ${!canDrag ? styles.nonDraggable : ''}`}
      onClick={(e) => {
        e.stopPropagation();
        onClick(item.id);
      }}
    >
      <div className={styles.postThumbnailWrapper}>
        {hasValidThumb ? (
          <img
            src={thumbSrc}
            alt={item.title}
            className={styles.postThumbnail}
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
        ) : mediaInfo.isVideo && (mediaInfo.directUrl || rawUrl) ? (
          <video
            src={`${mediaInfo.directUrl || rawUrl}#t=0.001`}
            className={styles.postThumbnail}
            preload="metadata"
            muted
            playsInline
          />
        ) : item.contentType === 'reel' ? (
          <div className={styles.postThumbReel} title="Instagram Reel">
            <Film size={12} className={styles.postThumbIcon} />
          </div>
        ) : item.contentType === 'carousel' ? (
          <div className={styles.postThumbCarousel} title="Carousel Post">
            <Copy size={12} className={styles.postThumbIcon} />
          </div>
        ) : (
          <div className={styles.postThumbPlaceholder}>
            <Image size={12} className={styles.postThumbIcon} />
          </div>
        )}
        <div className={styles.postTypeTag}>
          {item.contentType === 'reel' && <Film size={9} />}
          {item.contentType === 'carousel' && <Copy size={9} />}
          {item.contentType === 'single' && <Image size={9} />}
        </div>
      </div>

      <div className={styles.postInfo}>
        <p className={styles.postTitle} title={item.title}>
          {item.title}
        </p>
      </div>

      {canUnschedule && onUnschedule && (
        <button
          className={styles.unscheduleBtn}
          title="Unassign from calendar (return to deliverables tray)"
          onClick={(e) => {
            e.stopPropagation();
            onUnschedule(assignment.id);
          }}
        >
          <X size={12} />
        </button>
      )}
    </div>
  );
}

