import React, { useState } from 'react';
import {
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  format,
  isSameDay,
} from 'date-fns';
import { Clock, Plus, Film, Copy, Image, MoreHorizontal, CheckCircle2 } from 'lucide-react';
import { usePlannerStore } from '../../../store/usePlannerStore';
import { resolveMediaInfo } from '../../../utils/mediaResolver';
import CalendarPostCard from './CalendarPostCard';
import { SkeletonBlock } from '../../../components/common/Skeletons';
import styles from './Calendar.module.css';

function WeeklyMedia({ item }) {
  const [imgError, setImgError] = useState(false);
  const coverMedia = item.media?.find((m) => m.isCover) || item.media?.[0];
  const rawUrl = coverMedia?.url || item.coverImage || item.mediaUrl || '';
  const mediaInfo = resolveMediaInfo(rawUrl, item.contentType);
  const thumbSrc = mediaInfo.thumbnailUrl || (!mediaInfo.isVideo ? mediaInfo.directUrl : '');
  const hasValidThumb = thumbSrc && thumbSrc !== 'undefined' && !imgError;

  return (
    <div className={styles.weekCardMedia}>
      {hasValidThumb ? (
        <img
          src={thumbSrc}
          alt={item.title}
          onError={() => setImgError(true)}
        />
      ) : mediaInfo.isVideo && (mediaInfo.directUrl || rawUrl) ? (
        <video
          src={`${mediaInfo.directUrl || rawUrl}#t=0.001`}
          preload="metadata"
          muted
          playsInline
        />
      ) : item.contentType === 'reel' ? (
        <div className={styles.weekCardReelPlaceholder}>
          <Film size={24} className={styles.reelIconFallback} />
          <span className={styles.cardTypeLabel}>REEL</span>
        </div>
      ) : item.contentType === 'carousel' ? (
        <div className={styles.weekCardCarouselPlaceholder}>
          <Copy size={24} className={styles.carouselIconFallback} />
          <span className={styles.cardTypeLabel}>CAROUSEL</span>
        </div>
      ) : (
        <div className={styles.weekCardPlaceholder}>
          <Image size={20} />
        </div>
      )}
      <div className={styles.cardTypeTag}>
        {item.contentType === 'reel' && <Film size={12} />}
        {item.contentType === 'carousel' && <Copy size={12} />}
        {item.contentType === 'single' && <Image size={12} />}
      </div>
    </div>
  );
}

export default function WeeklyView({
  currentDate,
  scheduledItems,
  isLoading = false,
  onPostClick,
  onUnschedule,
  onQuickAdd,
}) {
  const { canSchedule, canCreateContent } = usePlannerStore();
  const isSchedulable = canSchedule ? canSchedule() : true;
  const isCreatable = canCreateContent ? canCreateContent() : true;
  const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 });
  const weekEnd = endOfWeek(currentDate, { weekStartsOn: 1 });
  const days = eachDayOfInterval({ start: weekStart, end: weekEnd });

  const itemsByDate = scheduledItems.reduce((acc, item) => {
    const d = item.assignment.scheduledDate;
    if (!acc[d]) acc[d] = [];
    acc[d].push(item);
    return acc;
  }, {});

  return (
    <div className={styles.weeklyContainer}>
      <div className={styles.weeklyGrid}>
        {days.map((day) => {
          const dateStr = format(day, 'yyyy-MM-dd');
          const dayName = format(day, 'EEE');
          const dayNum = format(day, 'd MMM');
          const isToday = isSameDay(day, new Date());
          const dayItems = itemsByDate[dateStr] || [];

          return (
            <div key={dateStr} className={`${styles.weekColumn} ${isToday ? styles.todayCol : ''}`}>
              <div className={styles.weekColHeader}>
                <div>
                  <div className={styles.weekDayName}>{dayName}</div>
                  <div className={styles.weekDayNum}>{dayNum}</div>
                </div>
                {isCreatable && isSchedulable && (
                  <button
                    className={styles.weekColAddBtn}
                    onClick={() => onQuickAdd(dateStr)}
                    title={`Add post on ${dateStr}`}
                  >
                    <Plus size={14} />
                  </button>
                )}
              </div>

              <div className={styles.weekColContent}>
                {isLoading && scheduledItems.length === 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <SkeletonBlock height={120} radius={10} />
                    <SkeletonBlock height={90} radius={10} />
                  </div>
                ) : dayItems.length === 0 ? (
                  <div className={styles.weekEmptySlot}>
                    <span>No posts scheduled</span>
                  </div>
                ) : (
                  dayItems.map((item) => (
                    <div
                      key={item.assignment.id}
                      className={styles.weekDetailedCard}
                      onClick={() => onPostClick(item.id)}
                    >
                      <WeeklyMedia item={item} />
                      <div className={styles.weekCardBody}>
                        <div className={styles.weekCardTime}>
                          <Clock size={12} />
                          <span>{item.assignment.publishTime || '12:00'}</span>
                          <span className={styles.weekCardSeq}>#{item.assignment.sequencePosition}</span>
                        </div>
                        <h4 className={styles.weekCardTitle}>{item.title}</h4>
                        <p className={styles.weekCardCaption}>{item.caption}</p>
                        <div className={styles.weekCardFooter}>
                          <span className={`${styles.statusPill} ${styles[`status_${item.status}`]}`}>
                            {item.status}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

