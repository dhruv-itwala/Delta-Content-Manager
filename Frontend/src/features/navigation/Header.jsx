import React from 'react';
import toast from 'react-hot-toast';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Plus,
  Download,
  FolderOpen,
  FileSpreadsheet,
  RefreshCw,
} from 'lucide-react';
import { usePlannerStore } from '../../store/usePlannerStore';
import styles from './Header.module.css';

export default function Header({ onOpenExport }) {
  const {
    getActiveBrand,
    getActivePlan,
    currentView,
    setCurrentView,
    currentDate,
    setCurrentDate,
    openEditor,
    openCreateBrand,
    openImportModal,
    openSheetSyncModal,
    isAutoSyncing,
    isPushingToSheet,
    isLoadingMonthData,
    pushToGoogleSheet,
    autoSyncBrandSheet,
    setActiveModule,
    isInventoryOpen,
    toggleInventory,
    getUnscheduledItems,
    getScheduledItems,
  } = usePlannerStore();

  const brand = getActiveBrand();
  const plan = getActivePlan();
  const unscheduledCount = getUnscheduledItems().length;
  const scheduledCount = getScheduledItems().length;

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const handlePrevMonth = () => {
    const newDate = new Date(currentDate);
    newDate.setMonth(newDate.getMonth() - 1);
    setCurrentDate(newDate);
  };

  const handleNextMonth = () => {
    const newDate = new Date(currentDate);
    newDate.setMonth(newDate.getMonth() + 1);
    setCurrentDate(newDate);
  };

  const handleToday = () => {
    setCurrentDate(new Date());
  };

  return (
    <header className={styles.header}>
      {/* Brand & Plan Context */}
      <div className={styles.leftContext}>
        <div className={styles.brandTitleGroup}>
          <span className={styles.planBreadcrumb}>Brand</span>
          <span className={styles.separator}>/</span>
          {brand ? (
            <>
              <h1 className={styles.brandHeading}>{brand.name}</h1>
              <span className={styles.planBadge}>{plan?.title || 'Active Plan'}</span>
            </>
          ) : (
            <button className={styles.createBrandHeaderBtn} onClick={openCreateBrand}>
              <Plus size={14} />
              <span>Add Brand</span>
            </button>
          )}
        </div>

        {/* Date Navigator */}
        <div className={styles.dateNavigator}>
          <button className={styles.navArrow} onClick={handlePrevMonth} title="Previous Month">
            <ChevronLeft size={16} />
          </button>
          <div className={styles.currentMonthDisplay}>
            {isLoadingMonthData ? (
              <RefreshCw size={14} className={`${styles.calIcon} ${styles.spin}`} />
            ) : (
              <CalendarIcon size={15} className={styles.calIcon} />
            )}
            <span className={styles.monthText}>
              {monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}
            </span>
          </div>
          <button className={styles.navArrow} onClick={handleNextMonth} title="Next Month">
            <ChevronRight size={16} />
          </button>
          <button className={styles.todayBtn} onClick={handleToday}>
            Today
          </button>
        </div>
      </div>

      {/* Middle & Right Controls */}
      <div className={styles.rightControls}>
        {/* Calendar View Switcher */}
        {/* <div className={styles.viewToggleGroup}>
          <button
            className={`${styles.viewBtn} ${currentView === 'month' ? styles.activeView : ''}`}
            onClick={() => setCurrentView('month')}
          >
            Monthly
          </button>
          <button
            className={`${styles.viewBtn} ${currentView === 'week' ? styles.activeView : ''}`}
            onClick={() => setCurrentView('week')}
          >
            Weekly
          </button>
          <button
            className={`${styles.viewBtn} ${currentView === 'today' ? styles.activeView : ''}`}
            onClick={() => setCurrentView('today')}
          >
            Today
          </button>
        </div> */}

        {/* Inventory Tray Toggle */}
        <button
          className={`${styles.inventoryToggleBtn} ${isInventoryOpen ? styles.inventoryOpen : ''}`}
          onClick={toggleInventory}
          title="Toggle Unscheduled Deliverables Tray"
        >
          <FolderOpen size={16} />
          <span>Deliverables</span>
          {unscheduledCount > 0 && (
            <span className={styles.countBadge}>{unscheduledCount}</span>
          )}
        </button>

        {/* Real-Time Google Sheet Sync Pill */}
        {brand?.googleSheetLink ? (
          <div className={styles.autoSyncPillGroup}>
            <button
              className={`${styles.autoSyncPill} ${isAutoSyncing || isPushingToSheet ? styles.isSyncing : ''}`}
              onClick={async () => {
                if (pushToGoogleSheet && brand) {
                  toast.promise(pushToGoogleSheet(brand.id), {
                    loading: 'Saving backup to Google Sheet...',
                    success: (data) => data?.message || 'Google Sheet backup updated successfully!',
                    error: (err) => err?.message || 'Failed to update Google Sheet.',
                  });
                }
              }}
              title="Real-Time Google Sheet Backup is Active. Click to push current calendar deliverables directly to Google Sheet."
            >
              {isAutoSyncing || isPushingToSheet ? (
                <>
                  <RefreshCw size={13} className={styles.spin} />
                  <span>{isPushingToSheet ? 'Updating Sheet...' : 'Syncing...'}</span>
                </>
              ) : (
                <>
                  <span className={styles.liveGreenDot} />
                  <span>Real-Time Sync</span>
                </>
              )}
            </button>
          </div>
        ) : (
          <button
            className={styles.connectSheetBtn}
            onClick={() => setActiveModule('settings')}
            title="Attach Google Sheet in Brand Settings"
            disabled={!brand}
          >
            <FileSpreadsheet size={14} />
            <span>Attach Google Sheet</span>
          </button>
        )}

        {/* Export / Share CTA */}
        <button
          className={styles.exportBtn}
          onClick={onOpenExport}
          title="Export Grid & Calendar"
          disabled={!brand}
        >
          <Download size={15} />
          <span>Export</span>
        </button>

        {/* Create Deliverable CTA */}
        <button
          className={styles.createBtn}
          onClick={() => (brand ? openEditor(null) : openCreateBrand())}
          title="Create New Deliverable"
        >
          <Plus size={16} />
          <span>New Post</span>
        </button>
      </div>
    </header>
  );
}
