import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { toPng } from 'html-to-image';
import JSZip from 'jszip';
import {
  X,
  Download,
  FileImage,
  FileSpreadsheet,
  FileArchive,
  Check,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { usePlannerStore } from '../../../store/usePlannerStore';
import styles from './ExportModal.module.css';

export default function ExportModal({ isOpen, onClose, feedContainerRef }) {
  const { getActiveBrand, getActivePlan, getScheduledItems, getFeedItems } = usePlannerStore();
  const [isExportingPng, setIsExportingPng] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState('');

  if (!isOpen) return null;

  const brand = getActiveBrand();
  const plan = getActivePlan();
  const scheduledItems = getScheduledItems();

  // Export 1: High-Res PNG Grid
  const handleExportPng = async () => {
    if (!feedContainerRef?.current) return;
    try {
      setIsExportingPng(true);
      const dataUrl = await toPng(feedContainerRef.current, {
        quality: 0.95,
        backgroundColor: '#131b2e',
      });
      const link = document.createElement('a');
      link.download = `${brand.name.replace(/\s+/g, '_')}_Instagram_Feed_Preview.png`;
      link.href = dataUrl;
      link.click();
      setDownloadSuccess('Instagram Grid PNG downloaded!');
      toast.success('Instagram Grid PNG downloaded!');
      setTimeout(() => setDownloadSuccess(''), 3000);
    } catch (err) {
      console.error('PNG Export failed', err);
      toast.error('Could not capture PNG. Please check image permissions.');
    } finally {
      setIsExportingPng(false);
    }
  };

  // Export 2: CSV Schedule
  const handleExportCsv = () => {
    const headers = ['Sequence', 'Title', 'Content Type', 'Scheduled Date', 'Publish Time', 'Status', 'Caption', 'Hashtags'];
    const rows = scheduledItems.map((item) => [
      item.assignment.sequencePosition,
      `"${(item.title || '').replace(/"/g, '""')}"`,
      item.contentType,
      item.assignment.scheduledDate,
      item.assignment.publishTime,
      item.status,
      `"${(item.caption || '').replace(/"/g, '""')}"`,
      `"${(item.hashtags || []).join(' ')}"`,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${brand.name.replace(/\s+/g, '_')}_Content_Schedule.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setDownloadSuccess('Calendar CSV schedule downloaded!');
    toast.success('Calendar CSV schedule downloaded!');
    setTimeout(() => setDownloadSuccess(''), 3000);
  };

  // Export 3: Complete JSON Plan
  const handleExportJson = () => {
    const exportData = {
      brand: {
        name: brand.name,
        handle: brand.handle,
      },
      plan: {
        title: plan.title,
        month: plan.month,
        year: plan.year,
      },
      items: scheduledItems,
      exportedAt: new Date().toISOString(),
    };

    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(exportData, null, 2));
    const link = document.createElement('a');
    link.setAttribute('href', dataStr);
    link.setAttribute('download', `${brand.name.replace(/\s+/g, '_')}_Plan_Backup.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setDownloadSuccess('Complete Plan JSON downloaded!');
    toast.success('Complete Plan JSON downloaded!');
    setTimeout(() => setDownloadSuccess(''), 3000);
  };

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <div className={styles.titleRow}>
            <Download size={18} className={styles.downloadIcon} />
            <h3 className={styles.title}>Export Deliverables & Feed</h3>
          </div>
          <button className={styles.closeBtn} onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className={styles.body}>
          <p className={styles.desc}>
            Export your planned visual deliverables, Instagram profile mockups, and client scheduling calendar.
          </p>

          {downloadSuccess && (
            <div className={styles.successAlert}>
              <Check size={16} />
              <span>{downloadSuccess}</span>
            </div>
          )}

          <div className={styles.exportOptions}>
            {/* Option 1: High-Res PNG */}
            <div className={styles.exportCard} onClick={handleExportPng}>
              <div className={styles.cardIconBadge}>
                <FileImage size={24} className={styles.iconPink} />
              </div>
              <div className={styles.cardInfo}>
                <h4 className={styles.cardTitle}>Instagram Grid Mockup (PNG)</h4>
                <p className={styles.cardSub}>
                  Render high-resolution graphic of the current 3-column feed with brand bio.
                </p>
              </div>
              <button className={styles.actionBtn} disabled={isExportingPng}>
                {isExportingPng ? <Loader2 size={16} className={styles.spin} /> : 'Download PNG'}
              </button>
            </div>

            {/* Option 2: CSV Schedule */}
            <div className={styles.exportCard} onClick={handleExportCsv}>
              <div className={styles.cardIconBadge}>
                <FileSpreadsheet size={24} className={styles.iconGreen} />
              </div>
              <div className={styles.cardInfo}>
                <h4 className={styles.cardTitle}>Client Calendar Schedule (CSV)</h4>
                <p className={styles.cardSub}>
                  Publishing dates, times, captions, hashtags, and status formatted for Excel / Sheets.
                </p>
              </div>
              <button className={styles.actionBtn}>Download CSV</button>
            </div>

            {/* Option 3: JSON Backup */}
            <div className={styles.exportCard} onClick={handleExportJson}>
              <div className={styles.cardIconBadge}>
                <FileArchive size={24} className={styles.iconViolet} />
              </div>
              <div className={styles.cardInfo}>
                <h4 className={styles.cardTitle}>Full Planning Data (JSON)</h4>
                <p className={styles.cardSub}>
                  Complete machine-readable JSON backup with all assets and sequences.
                </p>
              </div>
              <button className={styles.actionBtn}>Download JSON</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

