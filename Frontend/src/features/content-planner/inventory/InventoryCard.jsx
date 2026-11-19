import React, { useState } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { Film, Copy, Image, GripVertical } from 'lucide-react';
import { resolveMediaInfo } from '../../../utils/mediaResolver';
import styles from './Inventory.module.css';

export default function InventoryCard({ item, onClick, canDrag = true }) {
  const [imgError, setImgError] = useState(false);

  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `inventory_item_${item.id}`,
    disabled: !canDrag,
    data: {
      type: 'inventory-item',
      contentItemId: item.id,
    },
  });

  const style = transform
    ? {
        transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
        zIndex: 100,
        opacity: isDragging ? 0.4 : 1,
      }
    : undefined;

  const coverMedia =
    item.media?.find((m) => m.isCover && m.url && m.url !== 'undefined') ||
    item.media?.find((m) => m.url && m.url !== 'undefined');
  const rawUrl = coverMedia?.url || item.coverImage || item.mediaUrl || '';

  const mediaInfo = resolveMediaInfo(rawUrl, item.contentType);
  const thumbSrc = mediaInfo.thumbnailUrl || (!mediaInfo.isVideo ? mediaInfo.directUrl : '');
  const hasValidThumb = thumbSrc && thumbSrc !== 'undefined' && !imgError;

  const displayTitle = item.title && item.title !== 'undefined' ? item.title : 'Untitled Post';
  const displayStatus = item.status && item.status !== 'undefined' ? item.status : 'ready';

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...(canDrag ? listeners : {})}
      className={`${styles.inventoryCard} ${isDragging ? styles.draggingCard : ''} ${!canDrag ? styles.nonDraggable : ''}`}
      onClick={() => onClick(item.id)}
    >
      {canDrag && (
        <div className={styles.dragHandle}>
          <GripVertical size={14} />
        </div>
      )}

      <div className={styles.thumbWrapper}>
        {hasValidThumb ? (
          <img
            src={thumbSrc}
            alt={displayTitle}
            className={styles.thumbImg}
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
            className={styles.thumbImg}
            preload="metadata"
            muted
            playsInline
          />
        ) : item.contentType === 'reel' ? (
          <div className={styles.thumbReelFallback} title="Instagram Reel">
            <Film size={18} className={styles.thumbFallbackIcon} />
          </div>
        ) : item.contentType === 'carousel' ? (
          <div className={styles.thumbCarouselFallback} title="Carousel Post">
            <Copy size={18} className={styles.thumbFallbackIcon} />
          </div>
        ) : (
          <div className={styles.thumbPlaceholder}>
            <Image size={18} />
          </div>
        )}
        <div className={styles.typeBadge}>
          {item.contentType === 'reel' && <Film size={11} />}
          {item.contentType === 'carousel' && <Copy size={11} />}
          {item.contentType === 'single' && <Image size={11} />}
        </div>
      </div>

      <div className={styles.cardInfo}>
        <h4 className={styles.itemTitle}>{displayTitle}</h4>
        <div className={styles.metaRow}>
          <span className={`${styles.statusBadge} ${styles.status_unassigned || styles.status_ready}`}>
            UNASSIGNED
          </span>
          <span className={styles.dragHint}>Drag to assign</span>
        </div>
      </div>
    </div>
  );
}

