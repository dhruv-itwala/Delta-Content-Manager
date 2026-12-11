import React from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Plus,
  Download,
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
    isLoadingMonthData,
    isReadOnly,
  } = usePlannerStore();

  const brand = getActiveBrand();
  const plan = getActivePlan();
  const readOnly = isReadOnly ? isReadOnly() : false;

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
              {readOnly && <span className={styles.planBadge}>View Only</span>}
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
        {/* Multi-View Calendar Switcher */}
        <div className={styles.viewToggleGroup}>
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
        </div>

        {/* Local Sheet Import CTA (Owner only) */}
        {!readOnly && brand && openImportModal && (
          <button
            className={styles.connectSheetBtn}
            onClick={openImportModal}
            title="Import Local Excel / CSV Sheet"
          >
            <FileSpreadsheet size={14} />
            <span>Import Sheet</span>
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

        {/* Create Post CTA (Owner only) */}
        {!readOnly && (
          <button
            className={styles.createBtn}
            onClick={() => (brand ? openEditor(null) : openCreateBrand())}
            title="Add New Post with Google Drive Link"
          >
            <Plus size={16} />
            <span>New Post</span>
          </button>
        )}
      </div>
    </header>
  );
}
