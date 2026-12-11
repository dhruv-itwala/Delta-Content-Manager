import React, { useState } from 'react';
import { format } from 'date-fns';
import { Clock, Calendar as CalendarIcon, CheckCircle2, AlertCircle, Plus, Sparkles, Film, Copy, Image } from 'lucide-react';
import { resolveMediaInfo } from '../../../utils/mediaResolver';
import { SkeletonBlock } from '../../../components/common/Skeletons';
import styles from './Calendar.module.css';

function TodayMedia({ item }) {
  const [imgError, setImgError] = useState(false);
  const coverMedia = item.media?.find((m) => m.isCover) || item.media?.[0];
  const rawUrl = coverMedia?.url || item.coverImage || item.mediaUrl || '';
  const mediaInfo = resolveMediaInfo(rawUrl, item.contentType);
  const thumbSrc = mediaInfo.thumbnailUrl || (!mediaInfo.isVideo ? mediaInfo.directUrl : '');
  const hasValidThumb = thumbSrc && thumbSrc !== 'undefined' && !imgError;

  return hasValidThumb ? (
    <img
      src={thumbSrc}
      alt={item.title}
      className={styles.timelineImg}
      onError={() => setImgError(true)}
    />
  ) : mediaInfo.isVideo && (mediaInfo.directUrl || rawUrl) ? (
    <video
      src={`${mediaInfo.directUrl || rawUrl}#t=0.001`}
      className={styles.timelineImg}
      preload="metadata"
      muted
      playsInline
    />
  ) : item.contentType === 'reel' ? (
    <div className={styles.timelineReelPlaceholder}>
      <Film size={22} />
      <span className={styles.cardTypeLabel}>REEL</span>
    </div>
  ) : item.contentType === 'carousel' ? (
    <div className={styles.timelineCarouselPlaceholder}>
      <Copy size={22} />
      <span className={styles.cardTypeLabel}>CAROUSEL</span>
    </div>
  ) : (
    <div className={styles.timelinePlaceholder}>
      <Image size={24} />
    </div>
  );
}

export default function TodayView({
  currentDate,
  scheduledItems,
  isLoading = false,
  onPostClick,
  onQuickAdd,
}) {
  const today = new Date();
  const todayStr = format(today, 'yyyy-MM-dd');
  const todayItems = scheduledItems.filter((i) => i.assignment.scheduledDate === todayStr);

  return (
    <div className={styles.todayContainer}>
      <div className={styles.todayHeaderCard}>
        <div className={styles.todayDateInfo}>
          <div className={styles.todayPill}>Today's Schedule</div>
          <h2 className={styles.todayMainDate}>{format(today, 'EEEE, MMMM d, yyyy')}</h2>
          <p className={styles.todaySubText}>
            You have {todayItems.length} deliverable{todayItems.length === 1 ? '' : 's'} scheduled for publication today.
          </p>
        </div>
        <button className={styles.todayAddAction} onClick={() => onQuickAdd(todayStr)}>
          <Plus size={16} />
          <span>Schedule Post for Today</span>
        </button>
      </div>

      <div className={styles.todayTimeline}>
        <h3 className={styles.timelineTitle}>Publishing Timeline</h3>
        {isLoading && scheduledItems.length === 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <SkeletonBlock height={96} radius={12} />
            <SkeletonBlock height={96} radius={12} />
          </div>
        ) : todayItems.length === 0 ? (
          <div className={styles.todayEmpty}>
            <CalendarIcon size={32} className={styles.emptyIcon} />
            <p>No content scheduled for today yet.</p>
            <span>Click the button above or drag deliverables from the tray into today!</span>
          </div>
        ) : (
          <div className={styles.timelineList}>
            {todayItems.map((item) => (
              <div
                key={item.assignment.id}
                className={styles.timelineItem}
                onClick={() => onPostClick(item.id)}
              >
                <div className={styles.timelineTimeBlock}>
                  <Clock size={16} />
                  <span>{item.assignment.publishTime || '12:00'}</span>
                </div>
                <div className={styles.timelineCard}>
                  <TodayMedia item={item} />
                  <div className={styles.timelineBody}>
                    <div className={styles.timelineSeq}>Publishing #{item.assignment.sequencePosition}</div>
                    <h4 className={styles.timelinePostTitle}>{item.title}</h4>
                    <p className={styles.timelineCaption}>{item.caption}</p>
                    <div className={styles.timelineStatus}>
                      <span className={`${styles.statusPill} ${styles[`status_${item.status}`]}`}>
                        {item.status}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

