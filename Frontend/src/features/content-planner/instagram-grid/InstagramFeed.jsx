import React from 'react';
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
} from 'lucide-react';
import InstagramIcon from '../../../components/common/InstagramIcon';
import { usePlannerStore } from '../../../store/usePlannerStore';
import InstagramFeedCard from './InstagramFeedCard';
import InstagramPostModal from './InstagramPostModal';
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
  } = usePlannerStore();

  const brand = getActiveBrand();
  const feedItems = getFeedItems();
  const [selectedFeedItem, setSelectedFeedItem] = React.useState(null);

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
          </div>
          <span className={styles.plannedBadge}>
            {isLoadingMonthData ? (
              <>
                <RefreshCw size={11} className="spin" style={{ display: 'inline', marginRight: 4 }} />
                <span>Loading...</span>
              </>
            ) : (
              `${feedItems.length} planned`
            )}
          </span>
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
                  src={brand.avatar}
                  alt={brand.name}
                  className={styles.profileAvatar}
                />
              ) : (
                <div
                  className={styles.profileAvatarPlaceholder}
                  style={{ backgroundColor: 'var(--charcoal, #252824)' }}
                >
                  {brand.name.charAt(0).toUpperCase()}
                </div>
              )}
              <div className={styles.storyRing} style={{ borderColor: 'var(--terracotta, #B66B45)' }} />
            </div>

            <div className={styles.profileStats}>
              <div className={styles.statItem}>
                <span className={styles.statNumber}>{feedItems.length}</span>
                <span className={styles.statLabel}>posts</span>
              </div>
              <div className={styles.statItem}>
                <span className={styles.statNumber}>{brand.followers || '0'}</span>
                <span className={styles.statLabel}>followers</span>
              </div>
              <div className={styles.statItem}>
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
            <a style={{textDecoration: "none"}} href={`https://www.instagram.com/${brand.handle}`} target="_blank" rel="noopener noreferrer"><span className={styles.bioHandle}>{brand.handle}</span></a>
          {console.log("brand",brand)}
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

          {/* 3-Column Instagram Grid */}
          <div className={styles.gridWrapper}>
            {feedItems.length === 0 ? (
              <div className={styles.emptyGridState}>
                <p>No deliverables scheduled yet.</p>
                <span>Drag items from the Deliverables tray onto calendar dates or click "New Post" above!</span>
              </div>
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
                        isSortable={true}
                      />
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
