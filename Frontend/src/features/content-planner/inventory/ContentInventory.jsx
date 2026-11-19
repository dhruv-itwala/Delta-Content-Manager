import React, { useState } from 'react';
import {
  FolderOpen,
  Search,
  Plus,
  X,
  Filter,
  Film,
  Copy,
  Image,
  Layers,
  RefreshCw,
} from 'lucide-react';
import { usePlannerStore } from '../../../store/usePlannerStore';
import InventoryCard from './InventoryCard';
import styles from './Inventory.module.css';

export default function ContentInventory() {
  const {
    isInventoryOpen,
    toggleInventory,
    isLoadingMonthData,
    getUnscheduledItems,
    openEditor,
    cleanupCorruptItems,
    canCreateContent,
    canSchedule,
  } = usePlannerStore();

  const isCreatable = canCreateContent ? canCreateContent() : true;
  const isSchedulable = canSchedule ? canSchedule() : true;

  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('all');

  // Self-heal store by pruning corrupt ghost items if any exist
  React.useEffect(() => {
    if (cleanupCorruptItems) {
      cleanupCorruptItems();
    }
  }, [cleanupCorruptItems]);

  const unscheduledItems = getUnscheduledItems().filter(
    (item) => item && item.title && item.title !== 'undefined' && item.title !== 'null'
  );

  const filteredItems = unscheduledItems.filter((item) => {
    const titleStr = String(item?.title || '');
    const matchesSearch = titleStr.toLowerCase().includes(search.toLowerCase());
    const matchesType = filterType === 'all' || item.contentType === filterType;
    return matchesSearch && matchesType;
  });

  if (!isInventoryOpen) return null;

  return (
    <aside className={styles.inventoryDrawer} aria-label="Unscheduled Content Deliverables">
      {/* Header */}
      <div className={styles.drawerHeader}>
        {/* <div className={styles.titleRow}>
          <div className={styles.iconHeading}>
            <FolderOpen size={17} className={styles.folderIcon} />
          </div>
          <span className={styles.itemCount}>{unscheduledItems.length} unscheduled</span>
          <button
            className={styles.closeBtn}
            onClick={toggleInventory}
            title="Collapse Deliverables Tray"
          >
            <X size={16} />
          </button>
        </div> */}

        {/* Search & Quick Add */}
        <div className={styles.searchRow}>
          <div className={styles.searchBox}>
            <Search size={14} className={styles.searchIcon} />
            <input
              type="text"
              placeholder="Search deliverables..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={styles.searchInput}
            />
          </div>
          {isCreatable && (
            <button
              className={styles.quickAddBtn}
              onClick={() => openEditor(null)}
              title="Create new deliverable"
            >
              <Plus size={15} />
            </button>
          )}
        </div>

        {/* Filter Chips */}
        {/* <div className={styles.filterChips}>
          <button
            className={`${styles.chip} ${filterType === 'all' ? styles.activeChip : ''}`}
            onClick={() => setFilterType('all')}
          >
            All
          </button>
          <button
            className={`${styles.chip} ${filterType === 'reel' ? styles.activeChip : ''}`}
            onClick={() => setFilterType('reel')}
          >
            <Film size={11} />
            Reels
          </button>
          <button
            className={`${styles.chip} ${filterType === 'carousel' ? styles.activeChip : ''}`}
            onClick={() => setFilterType('carousel')}
          >
            <Copy size={11} />
            Carousels
          </button>
          <button
            className={`${styles.chip} ${filterType === 'single' ? styles.activeChip : ''}`}
            onClick={() => setFilterType('single')}
          >
            <Image size={11} />
            Images
          </button>
        </div> */}
      </div>

      {/* Cards List */}
      <div className={styles.cardsList}>
        {isLoadingMonthData && filteredItems.length === 0 ? (
          <div className={styles.emptyState}>
            <RefreshCw size={24} className="spin" style={{ color: 'var(--terracotta, #B66B45)', margin: '0 auto 0.5rem' }} />
            <p>Loading deliverables...</p>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className={styles.emptyState}>
            <Layers size={32} className={styles.emptyIcon} />
            <p>No unscheduled deliverables</p>
            <span>All assets are currently placed on the calendar, or try resetting filters!</span>
            {isCreatable && (
              <button
                className={styles.createEmptyBtn}
                onClick={() => openEditor(null)}
              >
                <Plus size={14} />
                <span>Create New Asset</span>
              </button>
            )}
          </div>
        ) : (
          filteredItems.map((item) => (
            <InventoryCard key={item.id} item={item} onClick={openEditor} canDrag={isSchedulable} />
          ))
        )}
      </div>
    </aside>
  );
}

