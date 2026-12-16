import React, { useState, useEffect } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  rectSortingStrategy,
} from '@dnd-kit/sortable';
import {
  Grid3X3,
  ListOrdered,
  Info,
  Plus,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import InstagramIcon from '../../../components/common/InstagramIcon';
import { usePlannerStore } from '../../../store/usePlannerStore';
import InstagramFeedCard from './InstagramFeedCard';
import InstagramPostModal from './InstagramPostModal';
import { InstagramGridSkeleton, InlineLoader } from '../../../components/common/Skeletons';
import { resolveAvatarUrl } from '../../../utils/mediaResolver';
import api from '../../../services/api';
import toast from 'react-hot-toast';
import styles from './InstagramGrid.module.css';

export default function InstagramFeed({ feedContainerRef }) {
  const {
    getActiveBrand,
    feedMode,
    setFeedMode,
    getFeedItems,
    isLoadingMonthData,
    reorderFeedAssignments,
    openEditor,
    openCreateBrand,
    updateBrand,
    canSchedule,
    canCreateContent,
  } = usePlannerStore();

  const isFeedSortable = canSchedule ? canSchedule() : true;
  const isCreatable = canCreateContent ? canCreateContent() : false;

  const brand = getActiveBrand();
  const feedItems = getFeedItems();
  const [selectedFeedItem, setSelectedFeedItem] = useState(null);
  const [isSyncingStats, setIsSyncingStats] = useState(false);

  // Normalize Instagram handle and construct valid profile URL
  const rawHandle = brand?.handle || '';
  const cleanHandle = rawHandle
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, '')
    .replace(/^@/, '')
    .replace(/\/+$/, '')
    .trim();
  const instagramUrl = cleanHandle ? `https://www.instagram.com/${cleanHandle}/` : '';
  const displayHandle = cleanHandle ? `@${cleanHandle}` : '';

  // Real-time Instagram Live Stats Fetch
  const handleSyncLiveStats = async (isAuto = false) => {
    if (!cleanHandle || !brand) return;
    setIsSyncingStats(true);
    let toastId = null;
    if (!isAuto) {
      toastId = toast.loading(`Fetching live stats for @${cleanHandle}...`);
    }

    try {
      const res = await api.instagram.syncPublic(brand._id || brand.id);
      if (res.data?.success && res.data?.data) {
        const { stats, brand: updatedBrand } = res.data.data;
        if (updatedBrand) {
          await updateBrand(brand._id || brand.id, updatedBrand);
        } else if (stats) {
          await updateBrand(brand._id || brand.id, {
            followers: stats.followers,
            followingCount: stats.following,
            postsCount: stats.posts,
          });
        }
        if (!isAuto) {
          toast.success(`Synced live stats: ${stats?.followers || '0'} followers!`, { id: toastId });
        }
      } else if (!isAuto) {
        toast.error('Could not fetch live Instagram stats.', { id: toastId });
      }
    } catch (err) {
      if (!isAuto) {
        toast.error(err.response?.data?.message || 'Failed to sync live stats from Instagram.', { id: toastId });
      }
    } finally {
      setIsSyncingStats(false);
    }
  };

  useEffect(() => {
    // If brand has never synced real followers, auto-fetch once quietly on load
    if (cleanHandle && (!brand?.followers || brand.followers === '0')) {
      handleSyncLiveStats(true);
    }
  }, [cleanHandle, brand?.id]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      reorderFeedAssignments(active.id, over.id);
    }
  };

  const itemIds = feedItems.map((item) => item.assignment.id);

  if (!brand) {
    return (
      <section className={styles.feedSection} aria-label="Instagram Feed Planner">
        <div className={styles.emptyBrandContainer}>
          <InstagramIcon size={36} className={styles.emptyBrandIcon} />
          <h3 className={styles.emptyBrandTitle}>No Brand Selected</h3>
          <p className={styles.emptyBrandDesc}>
            Create your first brand workspace to plan and preview its visual Instagram feed.
          </p>
          <button className={styles.createBrandActionBtn} onClick={openCreateBrand}>
            <Plus size={16} />
            <span>Create Brand Workspace</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className={styles.feedSection} aria-label="Instagram Feed Planner">
      {/* Feed Panel Header */}
      <div className={styles.panelHeader}>
        <div className={styles.panelTitleRow}>
          <div className={styles.iconTitle}>
            <InstagramIcon size={18} className={styles.igIcon} />
            <h2 className={styles.panelTitle}>Instagram Feed</h2>
            {isLoadingMonthData && feedItems.length > 0 && (
              <InlineLoader label="" size={13} />
            )}
          </div>
          <button
                className={styles.syncStatsBtn}
                onClick={() => handleSyncLiveStats(false)}
                disabled={isSyncingStats}
                title="Fetch real-time followers, following & posts from Instagram"
              >
                <RefreshCw size={10} className={isSyncingStats ? 'spin' : ''} />
                <span>{isSyncingStats ? 'Syncing...' : 'Sync Live'}</span>
              </button>
          {/* <span className={styles.plannedBadge}>
            {isLoadingMonthData ? (
              <>
                <RefreshCw size={11} className="spin" style={{ display: 'inline', marginRight: 4 }} />
                <span>Loading...</span>
              </>
            ) : (
              `${feedItems.length} planned`
            )}
          </span> */}
        </div>

        {/* Dual Mode Switcher Tabs */}
        {/* <div className={styles.modeTabs}> */}
          {/* <button
            className={`${styles.modeTab} ${feedMode === 'publishing' ? styles.activeTab : ''}`}
            onClick={() => setFeedMode('publishing')}
            title="Show in chronological publishing order (1 → N)"
          >
            <ListOrdered size={14} />
            <span>Publishing Order</span>
          </button> */}
          {/* <button
            className={`${styles.modeTab} ${feedMode === 'profile' ? styles.activeTab : ''}`}
            onClick={() => setFeedMode('profile')}
            title="Show as live Instagram profile (newest post top-left)"
          >
            <Grid3X3 size={14} />
            <span>Profile Preview</span>
          </button>
        </div> */}

      </div>

      {/* Instagram Mock Profile Frame */}
      <div className={styles.feedScrollArea} ref={feedContainerRef}>
        <div className={styles.profileContainer}>
          {/* Profile Header */}
          <div className={styles.profileHeader}>
            <div className={styles.profileAvatarWrapper}>
              {brand.avatar ? (
                <img
                  src={resolveAvatarUrl(brand.avatar, brand.handle)}
                  alt={brand.name}
                  className={styles.profileAvatar}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                    if (e.currentTarget.nextSibling) {
                      e.currentTarget.nextSibling.style.display = 'flex';
                    }
                  }}
                />
              ) : null}
              <div
                className={styles.profileAvatarPlaceholder}
                style={{
                  backgroundColor: 'var(--charcoal, #252824)',
                  display: brand.avatar ? 'none' : 'flex',
                }}
              >
                {brand.name.charAt(0).toUpperCase()}
              </div>
              <div className={styles.storyRing} style={{ borderColor: 'var(--terracotta, #B66B45)' }} />
            </div>

            <div className={styles.profileStats}>
              <div
                className={styles.statItem}
                title={
                  brand.postsCount
                    ? `${brand.postsCount} live posts on Instagram (${feedItems.length} planned in calendar)`
                    : `${feedItems.length} planned posts`
                }
              >
                <span className={styles.statNumber}>{brand.postsCount || feedItems.length}</span>
                <span className={styles.statLabel}>posts</span>
              </div>
              <div className={styles.statItem} title={`${brand.followers || '0'} followers`}>
                <span className={styles.statNumber}>{brand.followers || '0'}</span>
                <span className={styles.statLabel}>followers</span>
              </div>
              <div className={styles.statItem} title={`${brand.followingCount || '0'} following`}>
                <span className={styles.statNumber}>{brand.followingCount || '0'}</span>
                <span className={styles.statLabel}>following</span>
              </div>
              
            </div>
          </div>

          {/* Profile Bio */}
          <div className={styles.profileBio}>
            <div className={styles.bioName}>{brand.name}</div>
            {brand.tagline && <div className={styles.bioCategory}>{brand.tagline}</div>}
            {brand.bio && <p className={styles.bioText}>{brand.bio}</p>}
            {displayHandle && (
              <a
                href={instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.bioLink}
                title={`Open ${displayHandle} on Instagram`}
              >
                <span className={styles.bioHandle}>{displayHandle}</span>
              </a>
            )}
          </div>

          {/* Grid Tab Bar */}
          <div className={styles.gridTabBar}>
            <div className={`${styles.gridTabItem} ${styles.activeGridTab}`}>
              <Grid3X3 size={15} />
            </div>
            <div className={styles.gridTabItem}>
              <InstagramIcon size={15} />
            </div>
          </div>

          {/* 3-Column Instagram Grid (minimum 9 slots / 3x3) */}
          <div className={styles.gridWrapper}>
            {isLoadingMonthData && feedItems.length === 0 ? (
              <InstagramGridSkeleton count={9} />
            ) : (
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
                <SortableContext items={itemIds} strategy={rectSortingStrategy}>
                  <div className={styles.photoGrid}>
                    {feedItems.map((item, index) => (
                      <InstagramFeedCard
                        key={item.assignment.id}
                        item={item}
                        index={index}
                        feedMode={feedMode}
                        onClick={() => setSelectedFeedItem(item)}
                        isSortable={isFeedSortable}
                      />
                    ))}
                    {Array.from({ length: Math.max(0, 9 - feedItems.length) }).map((_, emptyIdx) => (
                      <button
                        key={`empty-slot-${emptyIdx}`}
                        type="button"
                        className={styles.emptyGridSlot}
                        onClick={() => isCreatable && openEditor(null)}
                        disabled={!isCreatable}
                        title={isCreatable ? 'Click to add post' : 'Empty grid slot'}
                      >
                        {isCreatable ? (
                          <Plus size={18} className={styles.emptySlotIcon} />
                        ) : (
                          <span className={styles.emptySlotDash} />
                        )}
                      </button>
                    ))}
                  </div>
                </SortableContext>
              </DndContext>
            )}
          </div>
        </div>
      </div>

      {/* Instagram Post Detail Modal (Download Deliverable, Copy Captions, Copy Hashtags) */}
      {selectedFeedItem && (
        <InstagramPostModal
          item={selectedFeedItem}
          brand={brand}
          onClose={() => setSelectedFeedItem(null)}
          onEditInCalendar={(itemId) => {
            setSelectedFeedItem(null);
            openEditor(itemId);
          }}
        />
      )}
    </section>
  );
}
