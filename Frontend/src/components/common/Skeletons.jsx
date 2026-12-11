import React from 'react';
import styles from './Skeletons.module.css';

export function SkeletonBlock({ width = '100%', height = 16, radius = 8, className = '', style = {} }) {
  return (
    <div
      className={`${styles.skeleton} ${className}`}
      style={{ width, height, borderRadius: radius, ...style }}
      aria-hidden="true"
    />
  );
}

export function InlineLoader({ label = 'Loading...', size = 16 }) {
  return (
    <span className={styles.inlineLoader} role="status" aria-live="polite">
      <span className={styles.spinner} style={{ width: size, height: size }} />
      {label && <span>{label}</span>}
    </span>
  );
}

export function DashboardSkeleton() {
  return (
    <div className={styles.dashboardSkeleton} aria-busy="true" aria-label="Loading brand workspaces">
      <div className={styles.dashboardHeaderRow}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <SkeletonBlock width={130} height={24} radius={999} />
          <SkeletonBlock width={260} height={32} />
          <SkeletonBlock width={340} height={16} />
        </div>
        <SkeletonBlock width={170} height={42} radius={10} />
      </div>

      <div className={styles.statsRow}>
        {[0, 1, 2].map((idx) => (
          <div key={idx} className={styles.statCard}>
            <SkeletonBlock width={56} height={30} />
            <SkeletonBlock width={120} height={14} />
          </div>
        ))}
      </div>

      <div className={styles.brandsGrid}>
        {[0, 1, 2].map((idx) => (
          <div key={idx} className={styles.brandCard}>
            <div className={styles.brandCardTop}>
              <SkeletonBlock width={48} height={48} radius={999} />
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <SkeletonBlock width="65%" height={18} />
                <SkeletonBlock width="40%" height={13} />
              </div>
            </div>
            <SkeletonBlock width="100%" height={14} />
            <SkeletonBlock width="80%" height={14} />
            <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
              <SkeletonBlock width="50%" height={36} radius={10} />
              <SkeletonBlock width="50%" height={36} radius={10} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function InstagramGridSkeleton({ count = 9 }) {
  return (
    <div className={styles.igGridSkel} aria-busy="true" aria-label="Loading Instagram grid">
      {Array.from({ length: count }).map((_, idx) => (
        <SkeletonBlock key={idx} width="100%" height="auto" className={styles.igTileSkel} radius={4} />
      ))}
    </div>
  );
}

export function CalendarGridSkeleton({ cells = 35 }) {
  return (
    <div className={styles.calendarGridSkel} aria-busy="true" aria-label="Loading calendar schedule">
      {Array.from({ length: cells }).map((_, idx) => (
        <SkeletonBlock key={idx} width="100%" height="100%" className={styles.calendarCellSkel} radius={10} />
      ))}
    </div>
  );
}

export function PlannerWorkspaceSkeleton() {
  return (
    <div className={styles.plannerSkeleton} aria-busy="true" aria-label="Loading workspace">
      <div className={styles.plannerHeaderSkel}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <SkeletonBlock width={36} height={36} radius={10} />
          <SkeletonBlock width={180} height={22} />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <SkeletonBlock width={110} height={36} radius={10} />
          <SkeletonBlock width={110} height={36} radius={10} />
        </div>
      </div>

      <div className={styles.plannerBodySkel}>
        <div className={styles.feedPanelSkel}>
          <div className={styles.igProfileRow}>
            <SkeletonBlock width={68} height={68} radius={999} />
            <div className={styles.igStatsGroup}>
              <SkeletonBlock height={36} />
              <SkeletonBlock height={36} />
              <SkeletonBlock height={36} />
            </div>
          </div>
          <SkeletonBlock width="55%" height={16} />
          <SkeletonBlock width="85%" height={13} />
          <InstagramGridSkeleton count={9} />
        </div>

        <div className={styles.calendarPanelSkel}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <SkeletonBlock width={160} height={24} />
            <SkeletonBlock width={200} height={32} radius={10} />
          </div>
          <CalendarGridSkeleton cells={35} />
        </div>
      </div>
    </div>
  );
}

export function FormPageSkeleton() {
  return (
    <div className={styles.formPageSkel} aria-busy="true" aria-label="Loading page">
      <SkeletonBlock width={220} height={28} />
      <SkeletonBlock width={320} height={16} />
      <div className={styles.formCardSkel}>
        <SkeletonBlock width="40%" height={16} />
        <SkeletonBlock width="100%" height={42} radius={10} />
        <SkeletonBlock width="35%" height={16} />
        <SkeletonBlock width="100%" height={42} radius={10} />
        <SkeletonBlock width="45%" height={16} />
        <SkeletonBlock width="100%" height={96} radius={10} />
        <SkeletonBlock width="100%" height={46} radius={10} />
      </div>
    </div>
  );
}
