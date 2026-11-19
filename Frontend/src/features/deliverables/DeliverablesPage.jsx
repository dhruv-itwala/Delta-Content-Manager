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
  ChevronLeft,
  ChevronRight,
  Trash2,
  Edit3,
  RefreshCw,
  ExternalLink,
  Clock,
  CheckCircle,
  FileText,
  Eye,
} from 'lucide-react';
import { usePlannerStore } from '../../store/usePlannerStore';
import PostEditorModal from '../content-planner/editor/PostEditorModal';
import { resolveMediaInfo } from '../../utils/mediaResolver';
import toast from 'react-hot-toast';
import styles from './DeliverablesPage.module.css';

function DeliverableMediaPreview({ item }) {
  const coverMedia = item.media?.find((m) => m.isCover) || item.media?.[0];
  const rawUrl = coverMedia?.url || item.coverImage || item.mediaUrl || '';
  const media = resolveMediaInfo(rawUrl, item.contentType);
  const [imgFailed, setImgFailed] = useState(false);

  if (rawUrl) {
    if (media.thumbnailUrl && !imgFailed) {
      return (
        <img
          src={media.thumbnailUrl}
          alt={item.title}
          className={styles.mediaImage}
          referrerPolicy="no-referrer"
          onError={(e) => {
            if (media.fallbackThumbnailUrl && e.target.src !== media.fallbackThumbnailUrl) {
              e.target.src = media.fallbackThumbnailUrl;
            } else if (media.directUrl && e.target.src !== media.directUrl) {
              e.target.src = media.directUrl;
            } else {
              setImgFailed(true);
            }
          }}
        />
      );
    }
    if (media.isVideo && (media.directUrl || rawUrl)) {
      const vUrl = media.directUrl || rawUrl;
      return (
        <video
          src={`${vUrl}#t=0.001`}
          className={styles.mediaImage}
          preload="metadata"
          muted
          playsInline
        />
      );
    }
    if (media.directUrl && !imgFailed) {
      return (
        <img
          src={media.directUrl}
          alt={item.title}
          className={styles.mediaImage}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
        />
      );
    }
  }

  return (
    <div className={styles.mediaPlaceholder}>
      {item.contentType === 'reel' && <Film size={32} />}
      {item.contentType === 'carousel' && <Copy size={32} />}
      {(item.contentType === 'image' || item.contentType === 'single-image') && (
        <ImageIcon size={32} />
      )}
      <span>{item.contentType?.toUpperCase()}</span>
    </div>
  );
}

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
    pushToGoogleSheet,
    autoSyncBrandSheet,
    cleanupCorruptItems,
    currentDate,
    setCurrentDate,
    fetchMonthData,
    canCreateContent,
    canDeleteContent,
    canEditBrandSettings,
    isReadOnly,
  } = usePlannerStore();

  const isCreatable = canCreateContent ? canCreateContent() : true;
  const isDeletable = canDeleteContent ? canDeleteContent() : true;
  const isSheetSyncable = canEditBrandSettings ? canEditBrandSettings() : true;

  const [search, setSearch] = useState('');
  const [formatFilter, setFormatFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [isSyncing, setIsSyncing] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(currentDate.getMonth());
  const [selectedYear, setSelectedYear] = useState(currentDate.getFullYear());

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const handlePrevMonth = () => {
    let newM = selectedMonth - 1;
    let newY = selectedYear;
    if (newM < 0) {
      newM = 11;
      newY -= 1;
    }
    setSelectedMonth(newM);
    setSelectedYear(newY);
    setCurrentDate(new Date(newY, newM, 1));
    if (brand) fetchMonthData(brand.id, newM, newY);
  };

  const handleNextMonth = () => {
    let newM = selectedMonth + 1;
    let newY = selectedYear;
    if (newM > 11) {
      newM = 0;
      newY += 1;
    }
    setSelectedMonth(newM);
    setSelectedYear(newY);
    setCurrentDate(new Date(newY, newM, 1));
    if (brand) fetchMonthData(brand.id, newM, newY);
  };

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
    if (brand) {
      fetchMonthData(brand.id, selectedMonth, selectedYear);
    }
  }, [brand, activeBrandId, setActiveBrandId, selectedMonth, selectedYear, fetchMonthData]);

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

  // Get brand deliverables scoped to selected month
  const brandItems = contentItems.filter((ci) => {
    if (ci.brandId !== brand.id && ci.brandId !== brand.id?.toString()) return false;
    if (!ci.title || ci.title === 'undefined' || ci.title === 'null') return false;
    if (selectedMonth !== 'all') {
      if (ci.month !== undefined && ci.month !== selectedMonth) return false;
      if (ci.year !== undefined && ci.year !== selectedYear) return false;
    }
    return true;
  });

  // Calculate stats
  const totalCount = brandItems.length;
  const reelsCount = brandItems.filter((i) => i.contentType === 'reel').length;
  const carouselsCount = brandItems.filter((i) => i.contentType === 'carousel').length;
  const imagesCount = brandItems.filter(
    (i) => i.contentType === 'image' || i.contentType === 'single-image'
  ).length;

  const assignedAssignments = assignments.filter((a) => {
    const matchBrand = a.brandId === brand.id || a.brandId === brand.id?.toString() || a.brandId === brand._id;
    return matchBrand && a.scheduledDate;
  });
  const assignedItemIds = new Set(
    assignedAssignments.map((a) => String(a.contentItemId?._id || a.contentItemId))
  );

  const assignedCount = brandItems.filter((i) => assignedItemIds.has(String(i._id || i.id))).length;
  const unassignedCount = brandItems.length - assignedCount;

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

    const isItemAssigned = assignedItemIds.has(String(item._id || item.id));
    let matchesStatus = true;
    if (statusFilter === 'assigned') matchesStatus = isItemAssigned;
    if (statusFilter === 'unassigned') matchesStatus = !isItemAssigned;

    return matchesSearch && matchesFormat && matchesStatus;
  });

  const handleSyncSheet = async () => {
    if (!brand.googleSheetLink) {
      toast.error('No Google Sheet linked for this brand. Check Brand Settings.');
      return;
    }
    setIsSyncing(true);
    const toastId = toast.loading('Saving backup to Google Sheet...');
    try {
      if (pushToGoogleSheet) {
        await pushToGoogleSheet(brand.id);
      }
      toast.success('Google Sheet backup updated successfully!', { id: toastId });
    } catch (err) {
      toast.error(err.message || 'Failed to update Google Sheet', { id: toastId });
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
          <div className={styles.monthPill}>
            <button
              className={styles.monthNavBtn}
              onClick={handlePrevMonth}
              title="Previous Month"
            >
              <ChevronLeft size={15} />
            </button>
            <span className={styles.monthPillText}>
              {monthNames[selectedMonth]} {selectedYear}
            </span>
            <button
              className={styles.monthNavBtn}
              onClick={handleNextMonth}
              title="Next Month"
            >
              <ChevronRight size={15} />
            </button>
          </div>

          {isSheetSyncable && brand.googleSheetLink && (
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

          {isCreatable && (
            <button
              className={`${styles.actionBtn} ${styles.primaryBtn}`}
              onClick={() => openEditor(null)}
            >
              <Plus size={16} />
              Create Deliverable
            </button>
          )}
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
            <CheckCircle size={14} /> Assigned
          </div>
          <div className={styles.statValue}>{assignedCount}</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>
            <Clock size={14} /> Unassigned
          </div>
          <div className={styles.statValue}>{unassignedCount}</div>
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
            <option value="all">All Deliverables</option>
            <option value="assigned">Assigned to Calendar</option>
            <option value="unassigned">Unassigned (In Tray)</option>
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

            return (
              <div key={item.id} className={styles.deliverableCard}>
                <div className={styles.cardMediaPreview}>
                  <DeliverableMediaPreview item={item} />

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
                      isScheduled ? styles.statusScheduled : styles.statusReady
                    }`}
                  >
                    {isScheduled ? 'Assigned' : 'Unassigned'}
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
                        <span>Assigned: {scheduledDate}</span>
                      ) : (
                        <span>Unassigned (In Tray)</span>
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
                      {isDeletable && (
                        <button
                          className={`${styles.iconBtn} ${styles.deleteBtn}`}
                          onClick={() => handleDelete(item.id, item.title)}
                          title="Delete Deliverable"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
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
