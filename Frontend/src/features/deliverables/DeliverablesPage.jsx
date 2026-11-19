import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Layers,
  Plus,
  Search,
  Filter,
  Film,
  Copy,
  Image as ImageIcon,
  Calendar,
  Trash2,
  Edit3,
  RefreshCw,
  ExternalLink,
  Clock,
  CheckCircle,
  FileText,
} from 'lucide-react';
import { usePlannerStore } from '../../store/usePlannerStore';
import PostEditorModal from '../content-planner/editor/PostEditorModal';
import { resolveMediaInfo } from '../../utils/mediaResolver';
import toast from 'react-hot-toast';
import styles from './DeliverablesPage.module.css';

export default function DeliverablesPage() {
  const { brandSlug } = useParams();
  const navigate = useNavigate();

  const {
    brands,
    activeBrandId,
    setActiveBrandId,
    getActiveBrand,
    contentItems,
    assignments,
    openEditor,
    deleteContentItem,
    autoSyncBrandSheet,
    cleanupCorruptItems,
  } = usePlannerStore();

  const [search, setSearch] = useState('');
  const [formatFilter, setFormatFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [isSyncing, setIsSyncing] = useState(false);

  // Auto clean corrupt ghost items
  useEffect(() => {
    if (cleanupCorruptItems) cleanupCorruptItems();
  }, [cleanupCorruptItems]);

  // Find target brand by slug, handle, or ID
  const brand =
    brands.find(
      (b) =>
        b.slug === brandSlug ||
        b.handle?.replace(/^@/, '') === brandSlug ||
        b.id === brandSlug
    ) || getActiveBrand();

  useEffect(() => {
    if (brand && brand.id !== activeBrandId) {
      setActiveBrandId(brand.id);
    }
  }, [brand, activeBrandId, setActiveBrandId]);

  if (!brand) {
    return (
      <div className={styles.pageContainer}>
        <div className={styles.emptyState}>
          <Layers size={48} className={styles.emptyIcon} />
          <h2 className={styles.emptyTitle}>No Brand Selected</h2>
          <p className={styles.emptyDesc}>
            Please select or onboard a client brand to view deliverables inventory.
          </p>
          <button
            className={`${styles.actionBtn} ${styles.primaryBtn}`}
            onClick={() => navigate('/brand-onboard')}
          >
            <Plus size={16} />
            Onboard New Brand
          </button>
        </div>
      </div>
    );
  }

  // Get brand deliverables
  const brandItems = contentItems.filter((ci) => {
    if (ci.brandId !== brand.id) return false;
    if (!ci.title || ci.title === 'undefined' || ci.title === 'null') return false;
    return true;
  });

  // Calculate stats
  const totalCount = brandItems.length;
  const reelsCount = brandItems.filter((i) => i.contentType === 'reel').length;
  const carouselsCount = brandItems.filter((i) => i.contentType === 'carousel').length;
  const imagesCount = brandItems.filter(
    (i) => i.contentType === 'image' || i.contentType === 'single-image'
  ).length;

  const scheduledAssignments = assignments.filter((a) => a.brandId === brand.id && a.scheduledDate);
  const scheduledItemIds = new Set(scheduledAssignments.map((a) => a.contentItemId));
  const scheduledCount = brandItems.filter((i) => scheduledItemIds.has(i.id) || i.status === 'scheduled').length;
  const readyCount = brandItems.filter((i) => !scheduledItemIds.has(i.id) && i.status === 'ready').length;

  // Filter items
  const filteredItems = brandItems.filter((item) => {
    const titleStr = String(item.title || '').toLowerCase();
    const captionStr = String(item.caption || '').toLowerCase();
    const query = search.toLowerCase();
    const matchesSearch = titleStr.includes(query) || captionStr.includes(query);

    const matchesFormat =
      formatFilter === 'all' ||
      item.contentType === formatFilter ||
      (formatFilter === 'image' && (item.contentType === 'image' || item.contentType === 'single-image'));

    const isItemScheduled = scheduledItemIds.has(item.id) || item.status === 'scheduled';
    let matchesStatus = true;
    if (statusFilter === 'scheduled') matchesStatus = isItemScheduled;
    if (statusFilter === 'ready') matchesStatus = !isItemScheduled && item.status === 'ready';
    if (statusFilter === 'draft') matchesStatus = item.status === 'draft';
    if (statusFilter === 'in-review') matchesStatus = item.status === 'in-review';

    return matchesSearch && matchesFormat && matchesStatus;
  });

  const handleSyncSheet = async () => {
    if (!brand.googleSheetLink) {
      toast.error('No Google Sheet linked for this brand. Check Brand Settings.');
      return;
    }
    setIsSyncing(true);
    const toastId = toast.loading('Syncing deliverables from Google Sheet...');
    try {
      await autoSyncBrandSheet(brand.id);
      toast.success('Deliverables synced successfully!', { id: toastId });
    } catch (err) {
      toast.error(err.message || 'Failed to sync Google Sheet', { id: toastId });
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDelete = (itemId, title) => {
    if (window.confirm(`Are you sure you want to delete deliverable "${title}"?`)) {
      deleteContentItem(itemId);
      toast.success('Deliverable deleted');
    }
  };

  const getScheduledDate = (itemId) => {
    const assignment = assignments.find(
      (a) => a.brandId === brand.id && a.contentItemId === itemId && a.scheduledDate
    );
    return assignment ? assignment.scheduledDate : null;
  };

  return (
    <div className={styles.pageContainer}>
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.brandIdentity}>
          {brand.avatar ? (
            <img src={brand.avatar} alt={brand.name} className={styles.brandAvatar} />
          ) : (
            <div className={styles.brandAvatarPlaceholder}>
              {brand.name.charAt(0).toUpperCase()}
            </div>
          )}
          <div>
            <h1 className={styles.pageTitle}>{brand.name} - Deliverables Inventory</h1>
            <div className={styles.pageSubtitle}>
              Monthly deliverables catalog and production status for {brand.handle}
            </div>
          </div>
        </div>

        <div className={styles.headerActions}>
          {brand.googleSheetLink && (
            <button
              className={`${styles.actionBtn} ${styles.secondaryBtn}`}
              onClick={handleSyncSheet}
              disabled={isSyncing}
              title="Pull latest deliverables from Google Sheet"
            >
              <RefreshCw size={15} className={isSyncing ? 'spin' : ''} />
              {isSyncing ? 'Syncing...' : 'Sync Sheet'}
            </button>
          )}

          <button
            className={`${styles.actionBtn} ${styles.secondaryBtn}`}
            onClick={() => navigate(`/${brand.slug || brand.handle.replace(/^@/, '')}/content-planner`)}
          >
            <Calendar size={15} />
            Content Planner
          </button>

          <button
            className={`${styles.actionBtn} ${styles.primaryBtn}`}
            onClick={() => openEditor(null)}
          >
            <Plus size={16} />
            Create Deliverable
          </button>
        </div>
      </div>

      {/* Stats Ribbon */}
      <div className={styles.statsRibbon}>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>
            <Layers size={14} /> Total Deliverables
          </div>
          <div className={styles.statValue}>{totalCount}</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>
            <Film size={14} /> Reels
          </div>
          <div className={styles.statValue}>{reelsCount}</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>
            <Copy size={14} /> Carousels
          </div>
          <div className={styles.statValue}>{carouselsCount}</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>
            <ImageIcon size={14} /> Single Images
          </div>
          <div className={styles.statValue}>{imagesCount}</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>
            <CheckCircle size={14} /> Scheduled
          </div>
          <div className={styles.statValue}>{scheduledCount}</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>
            <Clock size={14} /> Ready to Plan
          </div>
          <div className={styles.statValue}>{readyCount}</div>
        </div>
      </div>

      {/* Controls Bar */}
      <div className={styles.controlsBar}>
        <div className={styles.searchBox}>
          <Search size={15} color="rgba(37,40,36,0.5)" />
          <input
            type="text"
            placeholder="Search deliverables by title or caption..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className={styles.filtersGroup}>
          <select
            className={styles.filterSelect}
            value={formatFilter}
            onChange={(e) => setFormatFilter(e.target.value)}
          >
            <option value="all">All Formats</option>
            <option value="reel">Reels</option>
            <option value="carousel">Carousels</option>
            <option value="image">Single Images</option>
          </select>

          <select
            className={styles.filterSelect}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Statuses</option>
            <option value="ready">Ready to Plan</option>
            <option value="scheduled">Scheduled</option>
            <option value="draft">Draft</option>
            <option value="in-review">In Review</option>
          </select>
        </div>
      </div>

      {/* Grid or Empty */}
      {filteredItems.length === 0 ? (
        <div className={styles.emptyState}>
          <FileText size={44} className={styles.emptyIcon} />
          <h2 className={styles.emptyTitle}>No Deliverables Found</h2>
          <p className={styles.emptyDesc}>
            {totalCount === 0
              ? 'No monthly deliverables have been created or synced for this brand yet.'
              : 'No deliverables match your search and filter criteria.'}
          </p>
          <button
            className={`${styles.actionBtn} ${styles.primaryBtn}`}
            onClick={() => openEditor(null)}
          >
            <Plus size={16} />
            Create New Deliverable
          </button>
        </div>
      ) : (
        <div className={styles.deliverablesGrid}>
          {filteredItems.map((item) => {
            const scheduledDate = getScheduledDate(item.id);
            const isScheduled = Boolean(scheduledDate) || item.status === 'scheduled';
            const media = resolveMediaInfo(item.coverImage || item.mediaUrl, item.contentType);
            const displayMedia = media.thumbnailUrl || media.directUrl;

            return (
              <div key={item.id} className={styles.deliverableCard}>
                <div className={styles.cardMediaPreview}>
                  {displayMedia ? (
                    <img
                      src={displayMedia}
                      alt={item.title}
                      className={styles.mediaImage}
                      onError={(e) => {
                        e.target.style.display = 'none';
                      }}
                    />
                  ) : (
                    <div className={styles.mediaPlaceholder}>
                      {item.contentType === 'reel' && <Film size={32} />}
                      {item.contentType === 'carousel' && <Copy size={32} />}
                      {(item.contentType === 'image' || item.contentType === 'single-image') && (
                        <ImageIcon size={32} />
                      )}
                      <span>{item.contentType?.toUpperCase()}</span>
                    </div>
                  )}

                  <div className={styles.typeBadge}>
                    {item.contentType === 'reel' && <Film size={11} />}
                    {item.contentType === 'carousel' && <Copy size={11} />}
                    {(item.contentType === 'image' || item.contentType === 'single-image') && (
                      <ImageIcon size={11} />
                    )}
                    <span>{item.contentType}</span>
                  </div>

                  <div
                    className={`${styles.statusBadge} ${
                      isScheduled
                        ? styles.statusScheduled
                        : item.status === 'ready'
                        ? styles.statusReady
                        : item.status === 'in-review'
                        ? styles.statusReview
                        : styles.statusDraft
                    }`}
                  >
                    {isScheduled ? 'Scheduled' : item.status || 'Ready'}
                  </div>
                </div>

                <div className={styles.cardBody}>
                  <div className={styles.cardTitle}>{item.title}</div>
                  <div className={styles.cardCaption}>
                    {item.caption || 'No caption specified for this deliverable.'}
                  </div>

                  <div className={styles.cardFooter}>
                    <div className={styles.scheduleInfo}>
                      <Calendar size={13} />
                      {scheduledDate ? (
                        <span>Scheduled: {scheduledDate}</span>
                      ) : (
                        <span>Unscheduled</span>
                      )}
                    </div>

                    <div className={styles.cardActions}>
                      {item.driveFolderUrl && (
                        <a
                          href={item.driveFolderUrl}
                          target="_blank"
                          rel="noreferrer"
                          className={styles.iconBtn}
                          title="Open Drive Assets"
                        >
                          <ExternalLink size={14} />
                        </a>
                      )}
                      <button
                        className={styles.iconBtn}
                        onClick={() => openEditor(item.id)}
                        title="Edit Deliverable Details"
                      >
                        <Edit3 size={14} />
                      </button>
                      <button
                        className={`${styles.iconBtn} ${styles.deleteBtn}`}
                        onClick={() => handleDelete(item.id, item.title)}
                        title="Delete Deliverable"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Editor Modal */}
      <PostEditorModal />
    </div>
  );
}
