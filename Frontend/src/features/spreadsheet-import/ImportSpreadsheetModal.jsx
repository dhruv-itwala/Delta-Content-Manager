import React, { useState } from 'react';
import {
  FileSpreadsheet,
  Upload,
  Check,
  AlertCircle,
  X,
  HardDrive,
  Calendar,
  Film,
  Copy,
  Image,
  Layers,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import { usePlannerStore } from '../../store/usePlannerStore';
import { parseSpreadsheetWorkbook } from '../../utils/spreadsheetParser';
import styles from './ImportSpreadsheetModal.module.css';

export default function ImportSpreadsheetModal({ isOpen, onClose }) {
  const {
    getActiveBrand,
    getActivePlan,
    createContentItem,
    scheduleItem,
    setCurrentDate,
    openSheetSyncModal,
    plans,
    activeOrgId,
  } = usePlannerStore();

  const brand = getActiveBrand();
  const activePlan = getActivePlan();

  const [activeTabIdx, setActiveTabIdx] = useState(0);
  const [parsedTabs, setParsedTabs] = useState([]);
  const [isParsing, setIsParsing] = useState(false);
  const [parseError, setParseError] = useState('');
  const [importSuccess, setImportSuccess] = useState('');
  const [autoSchedule, setAutoSchedule] = useState(false);

  if (!isOpen) return null;

  // Handle local Excel file upload
  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsParsing(true);
    setParseError('');
    setImportSuccess('');

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const buffer = event.target?.result;
        const tabs = parseSpreadsheetWorkbook(buffer);

        if (!tabs || tabs.length === 0 || tabs.every((t) => t.items.length === 0)) {
          setParseError(
            'Could not find any post rows in the workbook. Ensure columns include: date | day | content type | link | caption | hashtags'
          );
          setParsedTabs([]);
        } else {
          setParsedTabs(tabs);
          setActiveTabIdx(0);
        }
      } catch (err) {
        console.error('Error parsing spreadsheet:', err);
        setParseError(`Failed to parse file: ${err.message}`);
      } finally {
        setIsParsing(false);
      }
    };

    reader.onerror = () => {
      setParseError('Failed to read file from disk.');
      setIsParsing(false);
    };

    reader.readAsArrayBuffer(file);
  };

  // Perform import into the store
  const handleExecuteImport = () => {
    if (!brand) {
      alert('Please select or create an active brand first.');
      return;
    }

    const currentTab = parsedTabs[activeTabIdx];
    if (!currentTab || currentTab.items.length === 0) return;

    let importedCount = 0;

    // Find or target plan for tab's month & year
    const targetPlan = plans.find(
      (p) => p.brandId === brand.id && p.month === currentTab.month && p.year === currentTab.year
    ) || activePlan;

    // Update calendar view date to match the imported tab
    if (currentTab.year && currentTab.month !== undefined) {
      setCurrentDate(new Date(currentTab.year, currentTab.month, 1));
    }

    for (const row of currentTab.items) {
      // 1. Create deliverable content item scoped to this tab's month & year
      const item = createContentItem({
        title: row.title,
        contentType: row.contentType,
        caption: row.caption,
        hashtags: row.hashtags,
        mediaUrl: row.mediaUrl,
        suggestedDate: row.scheduledDate,
        month: currentTab.month,
        year: currentTab.year,
        calendarPlanId: targetPlan?.id,
        status: 'ready',
      });

      // 2. Only schedule if user explicitly checked autoSchedule
      if (autoSchedule && row.scheduledDate && targetPlan) {
        scheduleItem(item.id, row.scheduledDate, '12:00');
      }

      importedCount++;
    }

    setImportSuccess(
      `Successfully imported ${importedCount} posts from "${currentTab.tabName}" into ${brand.name}!`
    );

    setTimeout(() => {
      onClose();
    }, 2000);
  };

  const selectedTab = parsedTabs[activeTabIdx];

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.titleGroup}>
            <div className={styles.iconBadge}>
              <FileSpreadsheet size={20} />
            </div>
            <div>
              <h3 className={styles.title}>Import Spreadsheet Data</h3>
              <p className={styles.subTitle}>
                Import historic or client content schedules from Excel or Google Sheets.
              </p>
            </div>
          </div>
          <button className={styles.closeBtn} onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {/* Brand context indicator */}
        <div className={styles.brandBanner}>
          <span className={styles.targetLabel}>Target Brand Workspace:</span>
          <span className={styles.targetBrandName}>{brand?.name || 'No Brand Selected'}</span>
          <span className={styles.targetHandle}>{brand?.handle}</span>
          {brand?.googleSheetLink && (
            <button
              type="button"
              className={styles.attachedSheetLink}
              onClick={() => {
                onClose();
                openSheetSyncModal('pull');
              }}
              title="Open Google Sheets 2-Way Sync"
            >
              <ExternalLink size={13} />
              <span>Sync from Online Google Sheet</span>
            </button>
          )}
        </div>

        {/* Expected Format Notice */}
        <div className={styles.formatInfoBox}>
          <strong>Expected Tab & Column Format:</strong>
          <div className={styles.formatChips}>
            <span>Tabs = Month Year (e.g. "January 2027")</span>
            <span>Columns: date | day | content type | link (Google Drive) | caption | hashtags</span>
          </div>
        </div>

        {parseError && (
          <div className={styles.errorAlert}>
            <AlertCircle size={16} />
            <span>{parseError}</span>
          </div>
        )}

        {importSuccess && (
          <div className={styles.successAlert}>
            <Check size={16} />
            <span>{importSuccess}</span>
          </div>
        )}

        {/* File Drop / Upload Area */}
        {parsedTabs.length === 0 ? (
          <div className={styles.uploadArea}>
            <input
              type="file"
              accept=".xlsx, .xls, .csv"
              id="spreadsheet-file-input"
              className={styles.fileInput}
              onChange={handleFileUpload}
            />
            <label htmlFor="spreadsheet-file-input" className={styles.uploadDropZone}>
              <Upload size={32} className={styles.uploadIcon} />
              <div className={styles.uploadText}>
                {isParsing ? 'Parsing Excel Workbook...' : 'Click to upload Excel or CSV file'}
              </div>
              <span className={styles.uploadSubtext}>Supports .xlsx, .xls, and .csv with multiple month tabs</span>
            </label>
          </div>
        ) : (
          <div className={styles.previewSection}>
            {/* Tabs Row */}
            <div className={styles.tabsHeader}>
              <span className={styles.tabsLabel}>Detected Month Tabs:</span>
              <div className={styles.tabsList}>
                {parsedTabs.map((tab, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className={`${styles.tabBtn} ${activeTabIdx === idx ? styles.activeTabBtn : ''}`}
                    onClick={() => setActiveTabIdx(idx)}
                  >
                    <span>{tab.tabName}</span>
                    <span className={styles.tabCountPill}>{tab.items.length} posts</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Rows Preview Table */}
            <div className={styles.tableWrapper}>
              <table className={styles.previewTable}>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Date</th>
                    <th>Day</th>
                    <th>Format</th>
                    <th>Google Drive Media</th>
                    <th>Caption Preview</th>
                    <th>Hashtags</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedTab?.items.map((item, idx) => (
                    <tr key={idx}>
                      <td className={styles.numCell}>{idx + 1}</td>
                      <td className={styles.dateCell}>{item.scheduledDate || '-'}</td>
                      <td className={styles.dayCell}>{item.day || '-'}</td>
                      <td>
                        <span className={`${styles.formatBadge} ${styles[`format_${item.contentType}`]}`}>
                          {item.contentType === 'reel' && <Film size={11} />}
                          {item.contentType === 'carousel' && <Copy size={11} />}
                          {item.contentType === 'single' && <Image size={11} />}
                          <span>{item.contentType}</span>
                        </span>
                      </td>
                      <td>
                        {item.mediaUrl ? (
                          <div className={styles.driveThumbWrapper}>
                            <img src={item.mediaUrl} alt="" className={styles.driveThumb} />
                            <span className={styles.driveBadge}>Drive Linked</span>
                          </div>
                        ) : (
                          <span className={styles.noMedia}>No link</span>
                        )}
                      </td>
                      <td className={styles.captionCell} title={item.caption}>
                        {item.caption || '-'}
                      </td>
                      <td className={styles.tagsCell}>
                        {item.hashtags?.length ? `#${item.hashtags.join(' #')}` : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Options & Action Footer */}
            <div className={styles.actionsFooter}>
              <label className={styles.scheduleCheckbox}>
                <input
                  type="checkbox"
                  checked={autoSchedule}
                  onChange={(e) => setAutoSchedule(e.target.checked)}
                />
                <span>Auto-schedule posts directly into the Calendar & Instagram Grid</span>
              </label>

              <div className={styles.buttonGroup}>
                <button
                  type="button"
                  className={styles.resetBtn}
                  onClick={() => setParsedTabs([])}
                >
                  Choose Different File
                </button>
                <button
                  type="button"
                  className={styles.importBtn}
                  onClick={handleExecuteImport}
                >
                  <Sparkles size={16} />
                  <span>Import {selectedTab?.items.length} Posts from {selectedTab?.tabName}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

