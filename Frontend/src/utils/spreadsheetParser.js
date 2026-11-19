import * as XLSX from 'xlsx';
import { format, parse, isValid } from 'date-fns';

// Helper to convert Google Drive share links into direct preview image URLs
export function convertGoogleDriveUrl(url) {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();

  // Pattern 1: https://drive.google.com/file/d/FILE_ID/view...
  const match1 = trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (match1 && match1[1]) {
    return `https://lh3.googleusercontent.com/d/${match1[1]}`;
  }

  // Pattern 2: id=FILE_ID
  const match2 = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (match2 && match2[1]) {
    return `https://lh3.googleusercontent.com/d/${match2[1]}`;
  }

  // Pattern 3: Already direct or web image
  return trimmed;
}

// Normalize content type string
export function normalizeContentType(rawType) {
  if (!rawType || typeof rawType !== 'string') return 'single';
  const lower = rawType.toLowerCase();

  if (lower.includes('reel') || lower.includes('video') || lower.includes('short')) {
    return 'reel';
  }
  if (lower.includes('carousel') || lower.includes('slide') || lower.includes('multiple')) {
    return 'carousel';
  }
  return 'single';
}

// Parse month and year from tab name, e.g. "January 2027", "Jan 2027", "01-2027"
export function parseTabMonthYear(tabName) {
  const monthNames = [
    'january', 'february', 'march', 'april', 'may', 'june',
    'july', 'august', 'september', 'october', 'november', 'december'
  ];

  const now = new Date();
  let month = now.getMonth();
  let year = now.getFullYear();

  if (!tabName) return { month, year };

  const cleaned = tabName.toLowerCase().trim();

  // Find month by name
  for (let i = 0; i < monthNames.length; i++) {
    const fullName = monthNames[i];
    const shortName = fullName.substring(0, 3);
    if (cleaned.includes(fullName) || cleaned.includes(shortName)) {
      month = i;
      break;
    }
  }

  // Find 4-digit year e.g. 2026, 2027
  const yearMatch = cleaned.match(/\b(20\d{2})\b/);
  if (yearMatch) {
    year = parseInt(yearMatch[1], 10);
  }

  return { month, year };
}

// Convert Excel date or date string into YYYY-MM-DD
export function normalizeScheduledDate(rawDate, tabMonth, tabYear) {
  if (!rawDate) return '';

  // If rawDate is Excel serial date number (e.g. 46390)
  if (typeof rawDate === 'number') {
    try {
      const parsedDate = XLSX.SSF.parse_date_code(rawDate);
      if (parsedDate) {
        const m = String(parsedDate.m).padStart(2, '0');
        const d = String(parsedDate.d).padStart(2, '0');
        return `${parsedDate.y}-${m}-${d}`;
      }
    } catch (e) {
      // fallback
    }
  }

  const str = String(rawDate).trim();

  // If it's just a day number like "5" or "15"
  if (/^\d{1,2}$/.test(str)) {
    const dayNum = parseInt(str, 10);
    const m = String(tabMonth + 1).padStart(2, '0');
    const d = String(dayNum).padStart(2, '0');
    return `${tabYear}-${m}-${d}`;
  }

  // Check if standard YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return str;
  }

  // Try parsing formats
  const parsed = new Date(str);
  if (isValid(parsed) && parsed.getFullYear() > 2000) {
    return format(parsed, 'yyyy-MM-dd');
  }

  return '';
}

// Parse entire workbook
export function parseSpreadsheetWorkbook(arrayBuffer) {
  const workbook = XLSX.read(arrayBuffer, { type: 'array' });
  const results = [];

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;

    const { month, year } = parseTabMonthYear(sheetName);

    // Convert sheet to array of rows
    const rows = XLSX.utils.sheet_to_json(sheet, { header: 1 });
    if (!rows || rows.length < 2) continue;

    // Find header row (usually row 0 or 1)
    let headerRowIdx = 0;
    let colMap = null;

    for (let r = 0; r < Math.min(rows.length, 5); r++) {
      const candidateRow = rows[r];
      if (!Array.isArray(candidateRow)) continue;

      const lowerHeaders = candidateRow.map((c) => String(c || '').toLowerCase().trim());
      const hasDate = lowerHeaders.some((h) => h.includes('date'));
      const hasType = lowerHeaders.some((h) => h.includes('content') || h.includes('type'));
      const hasLink = lowerHeaders.some((h) => h.includes('link') || h.includes('drive'));

      if (hasDate || hasType || hasLink) {
        headerRowIdx = r;
        colMap = {
          date: lowerHeaders.findIndex((h) => h.includes('date')),
          day: lowerHeaders.findIndex((h) => h.includes('day')),
          type: lowerHeaders.findIndex((h) => h.includes('content') || h.includes('type')),
          link: lowerHeaders.findIndex((h) => h.includes('link') || h.includes('drive') || h.includes('url')),
          caption: lowerHeaders.findIndex((h) => h.includes('caption') || h.includes('text') || h.includes('copy')),
          hashtags: lowerHeaders.findIndex((h) => h.includes('hashtag') || h.includes('tag')),
        };
        break;
      }
    }

    // Default fallback colMap if headers not found by name
    if (!colMap) {
      colMap = { date: 0, day: 1, type: 2, link: 3, caption: 4, hashtags: 5 };
    }

    const items = [];

    for (let i = headerRowIdx + 1; i < rows.length; i++) {
      const row = rows[i];
      if (!row || !Array.isArray(row) || row.every((c) => c === undefined || c === '')) {
        continue; // skip empty rows
      }

      const rawDate = colMap.date >= 0 ? row[colMap.date] : '';
      const rawDay = colMap.day >= 0 ? row[colMap.day] : '';
      const rawType = colMap.type >= 0 ? row[colMap.type] : '';
      const rawLink = colMap.link >= 0 ? row[colMap.link] : '';
      const rawCaption = colMap.caption >= 0 ? row[colMap.caption] : '';
      const rawTags = colMap.hashtags >= 0 ? row[colMap.hashtags] : '';

      const scheduledDate = normalizeScheduledDate(rawDate, month, year);
      const contentType = normalizeContentType(rawType);
      const mediaUrl = convertGoogleDriveUrl(rawLink);

      // Clean hashtags
      let hashtags = [];
      if (rawTags) {
        hashtags = String(rawTags)
          .split(/[\s,]+/)
          .map((t) => t.trim().replace(/^#/, ''))
          .filter(Boolean);
      }

      // Generate a title from caption or day/date
      let title = '';
      if (rawCaption) {
        title = String(rawCaption).split('\n')[0].substring(0, 50).trim();
      }
      if (!title) {
        title = `${contentType === 'reel' ? 'Reel' : contentType === 'carousel' ? 'Carousel' : 'Post'} ${scheduledDate || rawDay || `Item ${i}`}`;
      }

      items.push({
        rowIndex: i + 1,
        title,
        scheduledDate,
        day: rawDay ? String(rawDay).trim() : '',
        contentType,
        caption: rawCaption ? String(rawCaption).trim() : '',
        hashtags,
        mediaUrl,
        rawLink: String(rawLink || ''),
      });
    }

    results.push({
      tabName: sheetName,
      month,
      year,
      items,
    });
  }

  return results;
}

