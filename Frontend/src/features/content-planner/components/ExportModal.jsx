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
import { API_BASE_URL } from '../../../services/api';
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
    const originalSrcs = new Map();

    try {
      setIsExportingPng(true);

      // Step 1: Pre-process feed images to avoid CORS and Google CDN 429 rate-limiting
      const imgElements = feedContainerRef.current.querySelectorAll('img');
      await Promise.all(
        Array.from(imgElements).map(async (img) => {
          originalSrcs.set(img, img.src);

          // Fast path: If the image is already painted and rendered, convert via in-memory canvas
          try {
            if (img.complete && img.naturalWidth > 0) {
              const canvas = document.createElement('canvas');
              canvas.width = img.naturalWidth;
              canvas.height = img.naturalHeight;
              const ctx = canvas.getContext('2d');
              ctx.drawImage(img, 0, 0);
              const dataUrl = canvas.toDataURL('image/png');
              if (dataUrl && dataUrl.startsWith('data:image')) {
                img.src = dataUrl;
                return;
              }
            }
          } catch (canvasErr) {
            // Canvas tainted or unavailable; fallback to same-origin proxy
          }

          // Fallback: If external Google Drive / usercontent link, proxy through backend to bypass CORS & 429
          if (img.src && (img.src.includes('googleusercontent.com') || img.src.includes('drive.google.com'))) {
            img.src = `${API_BASE_URL}/google/proxy-image?url=${encodeURIComponent(img.src)}`;
          }
        })
      );

      // Step 2: Render PNG with html-to-image with skipFonts and fallback placeholder
      const dataUrl = await toPng(feedContainerRef.current, {
        quality: 0.95,
        backgroundColor: '#131b2e',
        skipFonts: true,
        fontEmbedCSS: '',
        cacheBust: false,
        imagePlaceholder:
          'data:image/svg+xml;charset=utf-8,%3Csvg xmlns="http://www.w3.org/2000/svg" width="300" height="300" fill="%231a233a"%3E%3Crect width="100%25" height="100%25"/%3E%3C/svg%3E',
      });

      const brandName = brand?.name ? brand.name.replace(/\s+/g, '_') : 'Instagram';
      const link = document.createElement('a');
      link.download = `${brandName}_Instagram_Feed_Preview.png`;
      link.href = dataUrl;
      link.click();
      setDownloadSuccess('Instagram Grid PNG downloaded!');
      toast.success('Instagram Grid PNG downloaded!');
      setTimeout(() => setDownloadSuccess(''), 3000);
    } catch (err) {
      console.error('PNG Export failed', err);
      toast.error('Could not capture PNG. ' + (err.message || 'Please check image permissions.'));
    } finally {
      // Step 3: Always restore original image sources
      originalSrcs.forEach((origSrc, img) => {
        img.src = origSrc;
      });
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

