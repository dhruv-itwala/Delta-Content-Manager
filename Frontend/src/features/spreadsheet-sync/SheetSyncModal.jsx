import React, { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import {
  FileSpreadsheet,
  ArrowDownToLine,
  ArrowUpFromLine,
  RefreshCw,
  ExternalLink,
  Copy,
  Check,
  Calendar,
  Layers,
  Film,
  Image as ImageIcon,
  AlertCircle,
  X,
  Code,
  CheckCircle2,
  ChevronDown,
  Download,
  Link,
  Sparkles,
  Info,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { usePlannerStore } from '../../store/usePlannerStore';
import { api } from '../../services/api';
import styles from './SheetSyncModal.module.css';

export default function SheetSyncModal() {
  const {
    isSheetSyncModalOpen,
    sheetSyncTab,
    closeSheetSyncModal,
    setSheetSyncTab,
    getActiveBrand,
    getActivePlan,
    currentDate,
    setCurrentDate,
    assignments,
    contentItems,
    createContentItem,
    scheduleItem,
    updateBrand,
    plans,
    activeOrgId,
  } = usePlannerStore();

  const brand = getActiveBrand();
  const plan = getActivePlan();

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const defaultTabName = `${monthNames[currentDate.getMonth()]} ${currentDate.getFullYear()}`;

  const [activeTab, setActiveTab] = useState(sheetSyncTab || 'pull');
  const [targetTabName, setTargetTabName] = useState(defaultTabName);
  const [sheetUrlInput, setSheetUrlInput] = useState('');
  const [webhookUrlInput, setWebhookUrlInput] = useState('');
  const [availableTabs, setAvailableTabs] = useState([]);
  const [isDetectingTabs, setIsDetectingTabs] = useState(false);

  // Pull state
  const [isPulling, setIsPulling] = useState(false);
  const [pullError, setPullError] = useState('');
  const [pullSuccess, setPullSuccess] = useState('');
  const [previewItems, setPreviewItems] = useState([]);
  const [autoSchedule, setAutoSchedule] = useState(true);

  // Push state
  const [isPushing, setIsPushing] = useState(false);
  const [pushError, setPushError] = useState('');
  const [pushSuccess, setPushSuccess] = useState('');
  const [copiedTsv, setCopiedTsv] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [showScriptDetails, setShowScriptDetails] = useState(false);

  // Sync inputs with brand
  useEffect(() => {
    if (brand) {
      setSheetUrlInput(brand.googleSheetLink || '');
      setWebhookUrlInput(brand.googleWebhookUrl || '');
    }
  }, [brand]);

  useEffect(() => {
    setActiveTab(sheetSyncTab);
  }, [sheetSyncTab]);

  if (!isSheetSyncModalOpen || !brand) return null;

  // Active brand planned assignments for current month
  const currentMonth = currentDate.getMonth();
  const currentYear = currentDate.getFullYear();

  const brandAssignments = assignments.filter((a) => {
    if (a.brandId !== brand.id) return false;
    if (!a.scheduledDate) return false;
    const d = new Date(a.scheduledDate);
    return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
  });

  // Prepare table data for push preview
  const pushRows = brandAssignments.map((a) => {
    const item = contentItems.find((ci) => ci.id === a.contentItemId) || {};
    const mediaUrl = item.media?.[0]?.url || item.rawLink || '';

    let formatLabel = 'Single Image Post';
    if (item.contentType === 'reel') formatLabel = 'Instagram Reel';
    else if (item.contentType === 'carousel') formatLabel = 'Carousel Post (Multiple Slides)';

    const d = new Date(a.scheduledDate);
    const dayName = !isNaN(d.getTime()) ? d.toLocaleDateString('en-US', { weekday: 'long' }) : '';
    const tags = (item.hashtags || []).map((t) => (t.startsWith('#') ? t : `#${t}`)).join(' ');

    return {
      date: a.scheduledDate,
      day: dayName,
      contentType: formatLabel,
      link: mediaUrl,
      caption: item.caption || '',
      hashtags: tags,
      title: item.title,
    };
  });

  // Save updated sheet / webhook URL to Brand
  const handleSaveBrandLinks = () => {
    updateBrand(brand.id, {
      googleSheetLink: sheetUrlInput.trim(),
      googleWebhookUrl: webhookUrlInput.trim(),
    });
    alert('Brand Google Sheet links updated successfully!');
  };

  // Detect available tabs from Google Sheet
  const handleDetectTabs = async () => {
    const url = sheetUrlInput.trim() || brand.googleSheetLink;
    if (!url) {
      setPullError('Please enter a Google Sheet URL first.');
      return;
    }

    setIsDetectingTabs(true);
    setPullError('');
    try {
      const res = await api.google.tabs({ sheetUrl: url, apiKey: brand.googleApiKey });
      const json = res.data;
      if (json.success && json.data?.tabs?.length > 0) {
        setAvailableTabs(json.data.tabs);
        if (json.data.tabs.includes(defaultTabName)) {
          setTargetTabName(defaultTabName);
        } else {
          setTargetTabName(json.data.tabs[0]);
        }
      }
    } catch (err) {
      console.warn('Could not auto-detect tabs:', err);
    } finally {
      setIsDetectingTabs(false);
    }
  };

  // PULL: Fetch posts from Google Sheet
  const handleFetchFromSheet = async () => {
    const url = sheetUrlInput.trim() || brand.googleSheetLink;
    if (!url) {
      setPullError('Please enter or attach a Google Sheet link in Brand Settings.');
      return;
    }

    setIsPulling(true);
    setPullError('');
    setPullSuccess('');
    setPreviewItems([]);

    try {
      const res = await api.google.pull({
        brandId: brand.id,
        sheetUrl: url,
        apiKey: brand.googleApiKey,
        tabName: targetTabName.trim(),
      });

      const json = res.data;
      if (!json || !json.success) {
        throw new Error(json?.message || 'Failed to fetch data from Google Sheet.');
      }

      const items = json.data?.items || [];
      if (items.length === 0) {
        const msg = `No content rows found in tab "${targetTabName}". Ensure the tab contains the 6 columns: date | day | content type | link | caption | hashtags`;
        setPullError(msg);
        toast.error(msg);
      } else {
        setPreviewItems(items);
        const successMsg = `Retrieved ${items.length} posts from tab "${targetTabName}"!`;
        setPullSuccess(`${successMsg} Review below and click "Apply to Calendar".`);
        toast.success(successMsg);
      }
    } catch (err) {
      const errMsg = err.response?.data?.message || err.message || 'Failed to fetch data from Google Sheet.';
      setPullError(errMsg);
      toast.error(errMsg);
    } finally {
      setIsPulling(false);
    }
  };

  // PULL: Apply fetched rows into store & calendar
  const handleApplyToCalendar = () => {
    if (previewItems.length === 0) return;

    let appliedCount = 0;
    const targetPlan = plans.find((p) => p.brandId === brand.id && p.month === currentMonth && p.year === currentYear) || plan;

    for (const row of previewItems) {
      // 1. Create content item deliverable
      const item = createContentItem({
        title: row.title,
        contentType: row.contentType,
        caption: row.caption,
        hashtags: row.hashtags,
        mediaUrl: row.mediaUrl,
        status: 'ready',
      });

      // 2. Schedule if autoSchedule is on and date is provided
      if (autoSchedule && row.scheduledDate && targetPlan) {
        scheduleItem(item.id, row.scheduledDate, '12:00');
      }

      appliedCount++;
    }

    updateBrand(brand.id, {
      lastSyncedFromSheetAt: new Date().toISOString(),
      sheetSyncStatus: 'synced',
    });

    const successMsg = `🎉 Successfully applied ${appliedCount} posts to your Content Calendar!`;
    setPullSuccess(successMsg);
    toast.success(`Applied ${appliedCount} posts to calendar!`);
    setTimeout(() => {
      closeSheetSyncModal();
    }, 1200);
  };

  // PUSH: Automated push to Sheet via Webhook
  const handlePushToSheet = async () => {
    const url = sheetUrlInput.trim() || brand.googleSheetLink;
    const webhook = webhookUrlInput.trim() || brand.googleWebhookUrl;

    if (!webhook) {
      const errMsg = 'No Webhook URL configured. Please paste your Google Apps Script Webhook URL below, or use the "Copy TSV" button to paste manually.';
      setPushError(errMsg);
      toast.error('No Webhook URL configured. Use "Copy TSV" or configure Webhook.');
      return;
    }

    setIsPushing(true);
    setPushError('');
    setPushSuccess('');
    toast.loading('Pushing updates to Google Sheet...', { id: 'push-sheet' });

    try {
      const res = await api.google.push({
        brandId: brand.id,
        brandName: brand.name,
        sheetUrl: url,
        webhookUrl: webhook,
        tabName: targetTabName.trim(),
        assignments: brandAssignments.map((a) => {
          const item = contentItems.find((ci) => ci.id === a.contentItemId) || {};
          return {
            scheduledDate: a.scheduledDate,
            contentItemId: item,
          };
        }),
      });

      const json = res.data;
      if (!json || !json.success) {
        throw new Error(json?.message || 'Failed to update Google Sheet.');
      }

      updateBrand(brand.id, {
        lastUpdatedSheetAt: new Date().toISOString(),
        sheetSyncStatus: 'synced',
      });

      const msg = json.message || 'Google Sheet updated successfully!';
      setPushSuccess(`✅ ${msg}`);
      toast.success(msg, { id: 'push-sheet' });
    } catch (err) {
      setPushError(err.message);
      toast.error(err.message || 'Failed to push to Google Sheet', { id: 'push-sheet' });
    } finally {
      setIsPushing(false);
    }
  };

  // PUSH: Copy TSV to clipboard for direct 1-click Ctrl+V paste into Google Sheet
  const handleCopyTsv = () => {
    const headers = ['date', 'day', 'content type', 'Link (google drive link)', 'caption', 'Hashtags'];
    const rows = pushRows.map((r) => [
      r.date,
      r.day,
      r.contentType,
      r.link,
      r.caption,
      r.hashtags,
    ]);

    const fullGrid = [headers, ...rows];
    const tsvString = fullGrid.map((row) => row.join('\t')).join('\n');

    navigator.clipboard.writeText(tsvString);
    setCopiedTsv(true);
    toast.success('Spreadsheet rows copied to clipboard!');
    setTimeout(() => setCopiedTsv(false), 2500);
  };

  // PUSH: Download XLSX workbook matching tab
  const handleDownloadXlsx = () => {
    const headers = ['date', 'day', 'content type', 'Link (google drive link)', 'caption', 'Hashtags'];
    const rows = pushRows.map((r) => [
      r.date,
      r.day,
      r.contentType,
      r.link,
      r.caption,
      r.hashtags,
    ]);

    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, targetTabName || 'Content Schedule');

    XLSX.writeFile(wb, `${brand.handle}_${targetTabName.replace(/\s+/g, '_')}_Schedule.xlsx`);
  };

  // Copy Apps Script template
  const appsScriptCode = `function doPost(e) {
  try {
    var payload = JSON.parse(e.postData.contents);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var tabName = payload.tabName || "Content Schedule";
    var sheet = ss.getSheetByName(tabName) || ss.insertSheet(tabName);
    
    sheet.clear();
    var rows = payload.rows;
    if (rows && rows.length > 0) {
      sheet.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
      sheet.getRange(1, 1, 1, rows[0].length)
           .setFontWeight("bold")
           .setBackground("#4f46e5")
           .setFontColor("#ffffff");
      for (var i = 1; i <= rows[0].length; i++) {
        sheet.autoResizeColumn(i);
      }
    }
    return ContentService.createTextOutput(JSON.stringify({ status: "success", rows: rows.length }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ status: "error", error: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}`;

  const handleCopyScript = () => {
    navigator.clipboard.writeText(appsScriptCode);
    setCopiedScript(true);
    setTimeout(() => setCopiedScript(false), 2500);
  };

  return (
    <div className={styles.overlay} onClick={closeSheetSyncModal}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.titleGroup}>
            <div className={styles.iconBadge} style={{ background: 'rgba(182, 107, 69, 0.12)', color: 'var(--terracotta, #B66B45)' }}>
              <FileSpreadsheet size={22} />
            </div>
            <div>
              <div className={styles.topRow}>
                <h3 className={styles.title}>Google Sheets 2-Way Sync</h3>
                <span className={styles.brandBadge} style={{ borderColor: 'rgba(37, 40, 36, 0.2)', color: 'var(--charcoal, #252824)' }}>
                  {brand.name}
                </span>
              </div>
              <p className={styles.subTitle}>
                Bidirectional synchronization between your Google Sheet and Delta Content Manager.
              </p>
            </div>
          </div>
          <button className={styles.closeBtn} onClick={closeSheetSyncModal}>
            <X size={18} />
          </button>
        </div>

        {/* Sync Mode Switcher */}
        <div className={styles.modeTabs}>
          <button
            className={`${styles.modeTab} ${activeTab === 'pull' ? styles.activeTab : ''}`}
            onClick={() => {
              setActiveTab('pull');
              setSheetSyncTab('pull');
            }}
          >
            <ArrowDownToLine size={16} />
            <span>Sync from Sheet (Pull)</span>
          </button>
          <button
            className={`${styles.modeTab} ${activeTab === 'push' ? styles.activeTab : ''}`}
            onClick={() => {
              setActiveTab('push');
              setSheetSyncTab('push');
            }}
          >
            <ArrowUpFromLine size={16} />
            <span>Update Sheet (Push)</span>
            {pushRows.length > 0 && <span className={styles.postCountBadge}>{pushRows.length}</span>}
          </button>
        </div>

        {/* Body Content */}
        <div className={styles.body}>
          {/* Sheet Connection Bar */}
          <div className={styles.connectionCard}>
            <div className={styles.connectionRow}>
              <div className={styles.urlInputWrapper}>
                <label className={styles.fieldLabel}>Google Sheet Link</label>
                <div className={styles.inputWithIcon}>
                  <Link size={14} className={styles.inputIcon} />
                  <input
                    type="url"
                    className={styles.input}
                    placeholder="https://docs.google.com/spreadsheets/d/..."
                    value={sheetUrlInput}
                    onChange={(e) => setSheetUrlInput(e.target.value)}
                  />
                </div>
              </div>

              <div className={styles.tabInputWrapper}>
                <div className={styles.labelRow}>
                  <label className={styles.fieldLabel}>Tab Name (Month Year)</label>
                  {availableTabs.length === 0 && (
                    <button
                      className={styles.detectBtn}
                      onClick={handleDetectTabs}
                      disabled={isDetectingTabs}
                      title="Inspect tabs from Sheet"
                    >
                      {isDetectingTabs ? <RefreshCw size={11} className={styles.spin} /> : 'Detect Tabs'}
                    </button>
                  )}
                </div>

                {availableTabs.length > 0 ? (
                  <select
                    className={styles.select}
                    value={targetTabName}
                    onChange={(e) => setTargetTabName(e.target.value)}
                  >
                    {availableTabs.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    className={styles.input}
                    placeholder="e.g. January 2027"
                    value={targetTabName}
                    onChange={(e) => setTargetTabName(e.target.value)}
                  />
                )}
              </div>

              <div className={styles.connActions}>
                {sheetUrlInput && (
                  <a
                    href={sheetUrlInput}
                    target="_blank"
                    rel="noreferrer"
                    className={styles.openSheetLink}
                    title="Open sheet in new tab"
                  >
                    <ExternalLink size={14} />
                    <span>Open Sheet</span>
                  </a>
                )}
                {sheetUrlInput !== brand.googleSheetLink && (
                  <button className={styles.saveConnBtn} onClick={handleSaveBrandLinks}>
                    Save Link
                  </button>
                )}
              </div>
            </div>

            {/* Timestamps */}
            {(brand.lastSyncedFromSheetAt || brand.lastUpdatedSheetAt) && (
              <div className={styles.syncMetaRow}>
                {brand.lastSyncedFromSheetAt && (
                  <span className={styles.syncMetaItem}>
                    <ArrowDownToLine size={12} /> Last Synced: {new Date(brand.lastSyncedFromSheetAt).toLocaleString()}
                  </span>
                )}
                {brand.lastUpdatedSheetAt && (
                  <span className={styles.syncMetaItem}>
                    <ArrowUpFromLine size={12} /> Last Updated: {new Date(brand.lastUpdatedSheetAt).toLocaleString()}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* TAB 1: PULL FROM SHEET */}
          {activeTab === 'pull' && (
            <div className={styles.tabContent}>
              {/* Trigger Bar */}
              <div className={styles.actionBanner}>
                <div className={styles.bannerInfo}>
                  <h4 className={styles.bannerHeading}>Pull Latest Content into Calendar</h4>
                  <p className={styles.bannerSub}>
                    Reads rows from tab <strong>"{targetTabName}"</strong> and maps Google Drive links directly to preview images.
                  </p>
                </div>
                <button
                  className={styles.primaryActionBtn}
                  onClick={handleFetchFromSheet}
                  disabled={isPulling}
                >
                  <RefreshCw size={15} className={isPulling ? styles.spin : ''} />
                  <span>{isPulling ? 'Fetching...' : 'Fetch from Google Sheet'}</span>
                </button>
              </div>

              {pullError && (
                <div className={styles.alertError}>
                  <AlertCircle size={16} />
                  <span>{pullError}</span>
                </div>
              )}

              {pullSuccess && (
                <div className={styles.alertSuccess}>
                  <CheckCircle2 size={16} />
                  <span>{pullSuccess}</span>
                </div>
              )}

              {/* Preview Table */}
              {previewItems.length > 0 && (
                <div className={styles.previewSection}>
                  <div className={styles.previewHeader}>
                    <div className={styles.previewCount}>
                      <span>Found <strong>{previewItems.length}</strong> posts in Sheet</span>
                    </div>
                    <div className={styles.scheduleOptions}>
                      <label className={styles.checkboxLabel}>
                        <input
                          type="checkbox"
                          checked={autoSchedule}
                          onChange={(e) => setAutoSchedule(e.target.checked)}
                        />
                        <span>Auto-schedule on calendar dates</span>
                      </label>
                      <button className={styles.applyBtn} onClick={handleApplyToCalendar}>
                        <Check size={15} />
                        <span>Apply to Calendar & Feed ({previewItems.length})</span>
                      </button>
                    </div>
                  </div>

                  <div className={styles.tableScroll}>
                    <table className={styles.dataTable}>
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Day</th>
                          <th>Format</th>
                          <th>Preview / Drive</th>
                          <th>Caption</th>
                          <th>Hashtags</th>
                        </tr>
                      </thead>
                      <tbody>
                        {previewItems.map((item, idx) => (
                          <tr key={idx}>
                            <td className={styles.dateCell}>{item.scheduledDate || '-'}</td>
                            <td className={styles.dayCell}>{item.day || '-'}</td>
                            <td>
                              <span
                                className={`${styles.typeBadge} ${
                                  item.contentType === 'reel'
                                    ? styles.typeReel
                                    : item.contentType === 'carousel'
                                    ? styles.typeCarousel
                                    : styles.typeSingle
                                }`}
                              >
                                {item.contentType === 'reel' ? (
                                  <>
                                    <Film size={11} /> Reel
                                  </>
                                ) : item.contentType === 'carousel' ? (
                                  <>
                                    <Layers size={11} /> Carousel
                                  </>
                                ) : (
                                  <>
                                    <ImageIcon size={11} /> Post
                                  </>
                                )}
                              </span>
                            </td>
                            <td>
                              {item.mediaUrl ? (
                                <div className={styles.mediaThumb}>
                                  <img
                                    src={item.mediaUrl}
                                    alt="Preview"
                                    onError={(e) => {
                                      e.target.style.display = 'none';
                                    }}
                                  />
                                  <span className={styles.driveTag}>Drive</span>
                                </div>
                              ) : (
                                <span className={styles.noMedia}>No Link</span>
                              )}
                            </td>
                            <td className={styles.captionCell}>{item.caption || item.title || '-'}</td>
                            <td className={styles.tagsCell}>
                              {(item.hashtags || []).map((t, ti) => (
                                <span key={ti} className={styles.tagChip}>
                                  #{t}
                                </span>
                              ))}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: PUSH TO SHEET */}
          {activeTab === 'push' && (
            <div className={styles.tabContent}>
              {/* Push Action Controls */}
              <div className={styles.actionBanner}>
                <div className={styles.bannerInfo}>
                  <h4 className={styles.bannerHeading}>
                    Push {pushRows.length} Posts to Google Sheet
                  </h4>
                  <p className={styles.bannerSub}>
                    Updates tab <strong>"{targetTabName}"</strong> with the exact columns: date | day | content type | Drive link | caption | Hashtags.
                  </p>
                </div>

                <div className={styles.pushButtons}>
                  <button
                    className={styles.copyTsvBtn}
                    onClick={handleCopyTsv}
                    title="Copy formatted spreadsheet data to clipboard"
                  >
                    {copiedTsv ? <Check size={15} /> : <Copy size={15} />}
                    <span>{copiedTsv ? 'Copied to Clipboard!' : 'Copy TSV (Ctrl+V)'}</span>
                  </button>

                  <button
                    className={styles.downloadBtn}
                    onClick={handleDownloadXlsx}
                    title="Download Excel file"
                  >
                    <Download size={15} />
                    <span>Download .xlsx</span>
                  </button>

                  <button
                    className={styles.primaryActionBtn}
                    onClick={handlePushToSheet}
                    disabled={isPushing || pushRows.length === 0}
                  >
                    <ArrowUpFromLine size={15} className={isPushing ? styles.spin : ''} />
                    <span>{isPushing ? 'Updating...' : 'Push to Google Sheet'}</span>
                  </button>
                </div>
              </div>

              {pushError && (
                <div className={styles.alertError}>
                  <AlertCircle size={16} />
                  <span>{pushError}</span>
                </div>
              )}

              {pushSuccess && (
                <div className={styles.alertSuccess}>
                  <CheckCircle2 size={16} />
                  <span>{pushSuccess}</span>
                </div>
              )}

              {/* Webhook Configuration Drawer */}
              <div className={styles.webhookCard}>
                <div className={styles.webhookHeader}>
                  <div className={styles.webhookTitle}>
                    <Sparkles size={16} className={styles.sparkleIcon} />
                    <span>Automated 2-Way Sync (Google Apps Script Webhook)</span>
                  </div>
                  <button
                    className={styles.toggleScriptBtn}
                    onClick={() => setShowScriptDetails(!showScriptDetails)}
                  >
                    <Code size={13} />
                    <span>{showScriptDetails ? 'Hide Setup' : '1-Min Setup Guide'}</span>
                  </button>
                </div>

                <div className={styles.webhookInputRow}>
                  <input
                    type="url"
                    className={styles.webhookInput}
                    placeholder="Paste Google Apps Script Web App URL (https://script.google.com/macros/s/.../exec)"
                    value={webhookUrlInput}
                    onChange={(e) => setWebhookUrlInput(e.target.value)}
                  />
                  {webhookUrlInput !== brand.googleWebhookUrl && (
                    <button className={styles.saveWebhookBtn} onClick={handleSaveBrandLinks}>
                      Save Webhook
                    </button>
                  )}
                </div>

                {showScriptDetails && (
                  <div className={styles.scriptGuide}>
                    <p className={styles.guideStep}>
                      1. In your Google Sheet, click <strong>Extensions &gt; Apps Script</strong>.
                    </p>
                    <p className={styles.guideStep}>
                      2. Paste the snippet below, then click <strong>Deploy &gt; New deployment &gt; Web app</strong>.
                    </p>
                    <p className={styles.guideStep}>
                      3. Set <em>Execute as: Me</em> and <em>Who has access: Anyone</em>. Copy the Web App URL into the box above!
                    </p>
                    <div className={styles.codeBox}>
                      <button className={styles.copyCodeBtn} onClick={handleCopyScript}>
                        {copiedScript ? <Check size={12} /> : <Copy size={12} />}
                        <span>{copiedScript ? 'Copied' : 'Copy Script'}</span>
                      </button>
                      <pre><code>{appsScriptCode}</code></pre>
                    </div>
                  </div>
                )}
              </div>

              {/* Push Preview Table */}
              <div className={styles.previewSection}>
                <div className={styles.previewHeader}>
                  <span className={styles.previewCount}>
                    Columns to be written to tab <strong>"{targetTabName}"</strong>:
                  </span>
                  {sheetUrlInput && (
                    <a
                      href={sheetUrlInput}
                      target="_blank"
                      rel="noreferrer"
                      className={styles.quickOpenLink}
                    >
                      <ExternalLink size={13} />
                      <span>Open Sheet to Paste</span>
                    </a>
                  )}
                </div>

                {pushRows.length === 0 ? (
                  <div className={styles.emptyPushState}>
                    <Calendar size={28} />
                    <p>No posts are scheduled yet for {monthNames[currentMonth]} {currentYear}.</p>
                    <span>Schedule posts on the calendar or feed first, then come here to update your sheet.</span>
                  </div>
                ) : (
                  <div className={styles.tableScroll}>
                    <table className={styles.dataTable}>
                      <thead>
                        <tr>
                          <th>date</th>
                          <th>day</th>
                          <th>content type</th>
                          <th>Link (google drive link)</th>
                          <th>caption</th>
                          <th>Hashtags</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pushRows.map((r, idx) => (
                          <tr key={idx}>
                            <td className={styles.dateCell}>{r.date}</td>
                            <td className={styles.dayCell}>{r.day}</td>
                            <td>
                              <span className={styles.typeBadgePlain}>{r.contentType}</span>
                            </td>
                            <td className={styles.linkCell}>
                              {r.link ? (
                                <span className={styles.linkText} title={r.link}>
                                  {r.link.substring(0, 35)}...
                                </span>
                              ) : (
                                '-'
                              )}
                            </td>
                            <td className={styles.captionCell}>{r.caption || r.title || '-'}</td>
                            <td className={styles.tagsCell}>
                              <span className={styles.tagChipPlain}>{r.hashtags || '-'}</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

