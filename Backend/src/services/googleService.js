import { google } from 'googleapis';
import * as XLSX from 'xlsx';
import fs from 'fs';
import path from 'path';
import { decryptJson, decryptString, isEncrypted } from './encryptionService.js';

export const googleService = {
  // Parse and resolve Service Account credentials from JSON string, object, file, or environment
  getServiceAccountAuth(customCredentials = null) {
    let creds = null;

    if (customCredentials) {
      let raw = customCredentials;

      // If wrapped inside an object
      if (typeof raw === 'object' && raw !== null) {
        if (raw.client_email && raw.private_key) {
          creds = raw;
        } else {
          raw =
            raw.googleServiceAccountJson ||
            raw.serviceAccountJson ||
            raw.serviceAccount ||
            raw.credentials ||
            raw;
        }
      }

      if (typeof raw === 'string') {
        let payload = raw.trim();

        // Strip markdown code fences if pasted like ```json ... ```
        if (payload.startsWith('```')) {
          payload = payload.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
        }

        // Strip outer quotes if enclosed in quotes
        if (
          (payload.startsWith('"') && payload.endsWith('"')) ||
          (payload.startsWith("'") && payload.endsWith("'"))
        ) {
          try {
            payload = JSON.parse(payload);
          } catch {}
        }

        // If encrypted via delta-encrypt-decrypt, decrypt it securely
        if (typeof payload === 'string' && isEncrypted(payload)) {
          payload = decryptString(payload);
        }

        if (typeof payload === 'string') {
          try {
            let parsed = JSON.parse(payload);
            // Handle double-stringified JSON or encrypted string inside JSON
            if (typeof parsed === 'string') {
              if (isEncrypted(parsed)) {
                parsed = decryptString(parsed);
              }
              try {
                parsed = JSON.parse(parsed);
              } catch {}
            }
            if (typeof parsed === 'object' && parsed !== null) {
              creds = parsed;
            }
          } catch (e) {
            if (fs.existsSync(raw)) {
              try {
                creds = JSON.parse(fs.readFileSync(raw, 'utf8'));
              } catch (err) {}
            }
          }
        } else if (typeof payload === 'object' && payload !== null) {
          creds = payload;
        }
      } else if (typeof raw === 'object' && raw !== null) {
        creds = raw;
      }
    }

    // Fallback 1: Local server file service-account.json
    if (!creds) {
      const localFile = path.resolve('service-account.json');
      if (fs.existsSync(localFile)) {
        try {
          creds = JSON.parse(fs.readFileSync(localFile, 'utf8'));
        } catch (e) {}
      }
    }

    // Fallback 2: Environment variables
    if (!creds && process.env.GOOGLE_SERVICE_ACCOUNT_JSON) {
      try {
        creds = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
      } catch (e) {}
    }

    if (!creds && process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL && process.env.GOOGLE_SERVICE_ACCOUNT_KEY) {
      creds = {
        client_email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
        private_key: process.env.GOOGLE_SERVICE_ACCOUNT_KEY.replace(/\\n/g, '\n'),
      };
    }

    if (!creds || !creds.client_email || !creds.private_key) {
      return null;
    }

    const auth = new google.auth.JWT({
      email: creds.client_email,
      key: creds.private_key.replace(/\\n/g, '\n'),
      scopes: [
        'https://www.googleapis.com/auth/spreadsheets',
        'https://www.googleapis.com/auth/drive.readonly',
      ],
    });

    return {
      auth,
      email: creds.client_email,
      projectId: creds.project_id,
    };
  },

  // Test Service Account connection to Google Sheet
  async testServiceAccountAccess({ sheetUrl, serviceAccount }) {
    const spreadsheetId = this.extractSpreadsheetId(sheetUrl);
    if (!spreadsheetId) {
      throw new Error('Invalid Google Sheet URL.');
    }

    const authInfo = this.getServiceAccountAuth(serviceAccount);
    if (!authInfo) {
      throw new Error(
        'Service Account credentials invalid. Please paste the JSON key file containing client_email and private_key.'
      );
    }

    const sheets = google.sheets({ version: 'v4', auth: authInfo.auth });
    const meta = await sheets.spreadsheets.get({ spreadsheetId });

    return {
      success: true,
      title: meta.data.properties.title,
      email: authInfo.email,
      sheets: (meta.data.sheets || []).map((s) => s.properties.title),
    };
  },

  // Write and auto-update Google Sheet directly using Google Service Account
  async writeToGoogleSheet({ sheetUrl, serviceAccount, tabName = 'Content Schedule', assignments = [], brandName = 'Brand' }) {
    const spreadsheetId = this.extractSpreadsheetId(sheetUrl);
    if (!spreadsheetId) {
      throw new Error('Invalid Google Sheet URL. Could not extract spreadsheet ID.');
    }

    const authInfo = this.getServiceAccountAuth(serviceAccount);
    if (!authInfo) {
      throw new Error(
        'Google Service Account credentials missing or invalid. Please configure the service account key.'
      );
    }

    const sheets = google.sheets({ version: 'v4', auth: authInfo.auth });
    const grid = this.formatAssignmentsForSheets(brandName, assignments);

    // 1. Inspect existing sheets in the spreadsheet
    const meta = await sheets.spreadsheets.get({ spreadsheetId });
    const existingSheets = meta.data.sheets || [];

    // Find matching tab:
    // A. Exact case-insensitive match on tabName
    let targetSheet = existingSheets.find(
      (s) => s.properties.title.toLowerCase() === tabName.toLowerCase()
    );

    // B. Substring match (e.g. tabName is "November 2026" and tab is "November" or vice versa)
    if (!targetSheet) {
      const lowerTab = tabName.toLowerCase();
      targetSheet = existingSheets.find((s) => {
        const titleLower = s.properties.title.toLowerCase();
        return titleLower.includes(lowerTab) || lowerTab.includes(titleLower);
      });
    }

    // C. If the spreadsheet only has 1 tab (e.g. "Sheet1" or primary tab), write to that tab directly
    if (!targetSheet && existingSheets.length === 1) {
      targetSheet = existingSheets[0];
    }

    let sheetId = null;
    let actualTabName = tabName;

    // 2. If tab does not exist, create it automatically
    if (!targetSheet) {
      const addRes = await sheets.spreadsheets.batchUpdate({
        spreadsheetId,
        requestBody: {
          requests: [
            {
              addSheet: {
                properties: {
                  title: tabName,
                },
              },
            },
          ],
        },
      });
      sheetId = addRes.data.replies?.[0]?.addSheet?.properties?.sheetId;
    } else {
      sheetId = targetSheet.properties.sheetId;
      actualTabName = targetSheet.properties.title;
    }

    // 3. Clear existing data in the tab
    await sheets.spreadsheets.values.clear({
      spreadsheetId,
      range: `'${actualTabName}'!A1:Z`,
    });

    // 4. Write all rows (date | day | title | content type | link | caption | hashtags | deliverableId)
    const updateRes = await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: `'${actualTabName}'!A1`,
      valueInputOption: 'USER_ENTERED',
      requestBody: {
        values: grid,
      },
    });

    // 5. Polish formatting (bold indigo header + auto-resize columns)
    const numCols = grid[0] ? grid[0].length : 8;
    try {
      if (sheetId !== null) {
        await sheets.spreadsheets.batchUpdate({
          spreadsheetId,
          requestBody: {
            requests: [
              {
                repeatCell: {
                  range: {
                    sheetId,
                    startRowIndex: 0,
                    endRowIndex: 1,
                    startColumnIndex: 0,
                    endColumnIndex: numCols,
                  },
                  cell: {
                    userEnteredFormat: {
                      backgroundColor: { red: 0.31, green: 0.27, blue: 0.9 }, // #4f46e5 indigo
                      textFormat: {
                        foregroundColor: { red: 1, green: 1, blue: 1 },
                        bold: true,
                      },
                    },
                  },
                  fields: 'userEnteredFormat(backgroundColor,textFormat)',
                },
              },
              {
                autoResizeDimensions: {
                  dimensions: {
                    sheetId,
                    dimension: 'COLUMNS',
                    startIndex: 0,
                    endIndex: numCols,
                  },
                },
              },
            ],
          },
        });
      }
    } catch (fmtErr) {
      console.warn('[Format Sheet Notice]', fmtErr.message);
    }

    return {
      success: true,
      spreadsheetId,
      tabName: actualTabName,
      totalRows: Math.max(0, grid.length - 1),
      updatedCells: updateRes.data.updatedCells,
      serviceAccountEmail: authInfo.email,
    };
  },
  // Convert any Google Drive sharing link into a direct high-speed embed/preview URL
  parseDriveUrl(url) {
    if (!url || typeof url !== 'string') return null;
    const trimmed = url.trim();

    // Pattern 1: https://drive.google.com/file/d/FILE_ID/view...
    const match1 = trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (match1 && match1[1]) {
      const fileId = match1[1];
      return {
        fileId,
        directUrl: `https://lh3.googleusercontent.com/d/${fileId}`,
        thumbnailUrl: `https://drive.google.com/thumbnail?id=${fileId}&sz=w1000`,
        embedUrl: `https://drive.google.com/file/d/${fileId}/preview`,
      };
    }

    // Pattern 2: https://drive.google.com/open?id=FILE_ID or id=FILE_ID
    const match2 = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
    if (match2 && match2[1]) {
      const fileId = match2[1];
      return {
        fileId,
        directUrl: `https://lh3.googleusercontent.com/d/${fileId}`,
        thumbnailUrl: `https://drive.google.com/thumbnail?id=${fileId}&sz=w1000`,
        embedUrl: `https://drive.google.com/file/d/${fileId}/preview`,
      };
    }

    // Pattern 3: Already direct lh3 URL or standard web URL
    if (trimmed.includes('googleusercontent.com') || trimmed.startsWith('http')) {
      return {
        fileId: null,
        directUrl: trimmed,
        thumbnailUrl: trimmed,
        embedUrl: trimmed,
      };
    }

    return null;
  },

  // Resolve Google Drive file metadata & high-res thumbnail with optional API key
  async resolveDriveFile({ url, apiKey }) {
    const parsed = this.parseDriveUrl(url);
    if (!parsed || !parsed.fileId) return parsed;

    const fileId = parsed.fileId;
    let metadata = {
      ...parsed,
      name: '',
      mimeType: '',
      isVideo: false,
      isImage: false,
    };

    const isValidApiKey =
      typeof apiKey === 'string' &&
      apiKey.trim().startsWith('AIzaSy') &&
      apiKey.trim().length >= 35 &&
      !apiKey.includes('...');

    if (isValidApiKey) {
      try {
        const driveApiUrl = `https://www.googleapis.com/drive/v3/files/${fileId}?fields=id,name,mimeType,thumbnailLink,webContentLink,webViewLink,hasThumbnail,videoMediaMetadata&key=${apiKey.trim()}`;
        const res = await fetch(driveApiUrl);
        if (res.ok) {
          const data = await res.json();
          const isVideo = (data.mimeType || '').startsWith('video/');
          const isImage = (data.mimeType || '').startsWith('image/');

          let highResThumb = data.thumbnailLink || parsed.thumbnailUrl;
          if (highResThumb && highResThumb.includes('=s')) {
            highResThumb = highResThumb.replace(/=s\d+/, '=s1200');
          }

          metadata = {
            ...metadata,
            name: data.name || '',
            mimeType: data.mimeType || '',
            thumbnailUrl: highResThumb,
            directUrl: data.webContentLink || parsed.directUrl,
            embedUrl: parsed.embedUrl,
            isVideo,
            isImage,
          };
        }
      } catch (err) {
        console.warn('[Drive API File Resolve Notice]', err.message);
      }
    }

    return metadata;
  },

  // Extract Spreadsheet ID from any Google Sheet URL
  extractSpreadsheetId(sheetUrl) {
    if (!sheetUrl || typeof sheetUrl !== 'string') return null;
    const match = sheetUrl.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    return match ? match[1] : null;
  },

  // Format assignments matching user's exact specification:
  // date | day | content type (Instagram Reel , Carousel Post (Multiple Slides) , Single Image Post ) | Link (google drive link) | caption | Hashtags
  formatAssignmentsForSheets(brandName, assignments = []) {
    const headers = [
      'date',
      'day',
      'title',
      'content type',
      'Link (google drive link)',
      'caption',
      'Hashtags',
      'deliverableId',
    ];

    const rows = assignments.map((item) => {
      const ci = item.contentItemId || item;
      const mediaUrls = (ci.media && ci.media.length > 0)
        ? ci.media.map((m) => (typeof m === 'string' ? m : m.url)).filter(Boolean)
        : (item.rawLink ? [item.rawLink] : (ci.mediaUrl ? [ci.mediaUrl] : []));
      const mediaUrl = mediaUrls.join(',\n');
      const deliverableId = ci._id || ci.id || '';

      let formatLabel = 'Single Image Post';
      if (ci.contentType === 'reel') formatLabel = 'Instagram Reel';
      else if (ci.contentType === 'carousel') formatLabel = 'Carousel Post (Multiple Slides)';

      const scheduledDate = item.scheduledDate || item.assignment?.scheduledDate || '';
      let dayName = item.day || '';
      if (!dayName && scheduledDate) {
        const d = new Date(scheduledDate);
        if (!isNaN(d.getTime())) {
          dayName = d.toLocaleDateString('en-US', { weekday: 'long' });
        }
      }

      const tags = (ci.hashtags || []).map((t) => (t.startsWith('#') ? t : `#${t}`)).join(' ');

      return [
        scheduledDate,
        dayName,
        ci.title || '',
        formatLabel,
        mediaUrl,
        ci.caption || '',
        tags,
        deliverableId ? String(deliverableId) : '',
      ];
    });

    return [headers, ...rows];
  },

  // Extract list of tab names from a Google Spreadsheet
  async getSpreadsheetTabs({ sheetUrl, apiKey, serviceAccount }) {
    const spreadsheetId = this.extractSpreadsheetId(sheetUrl);
    if (!spreadsheetId) {
      throw new Error('Invalid Google Sheet URL. Could not extract spreadsheet ID.');
    }

    // Method 0: Official Google Sheets API v4 using Service Account
    const saAuth = this.getServiceAccountAuth(serviceAccount);
    if (saAuth) {
      try {
        const sheets = google.sheets({ version: 'v4', auth: saAuth.auth });
        const meta = await sheets.spreadsheets.get({ spreadsheetId });
        const tabNames = (meta.data.sheets || []).map((s) => s.properties?.title).filter(Boolean);
        if (tabNames.length > 0) return tabNames;
      } catch (e) {
        console.warn('[Get Sheets Tabs SA Notice]', e.message);
      }
    }

    // Method 1: Google Sheets API v4 with valid API Key
    const isValidApiKey =
      typeof apiKey === 'string' &&
      apiKey.trim().startsWith('AIzaSy') &&
      apiKey.trim().length >= 35 &&
      !apiKey.includes('...');

    if (isValidApiKey) {
      try {
        const metaUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?key=${apiKey.trim()}`;
        const metaRes = await fetch(metaUrl);
        if (metaRes.ok) {
          const metaJson = await metaRes.json();
          const tabNames = (metaJson.sheets || []).map((s) => s.properties?.title).filter(Boolean);
          if (tabNames.length > 0) return tabNames;
        }
      } catch (err) {
        console.warn('[Get Sheets Tabs API]', err.message);
      }
    }

    // Method 2: Fetch htmlview to extract tab names without API key
    try {
      const htmlUrl = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/htmlview`;
      const htmlRes = await fetch(htmlUrl);
      if (htmlRes.ok) {
        const html = await htmlRes.text();
        const tabMatches = [...html.matchAll(/class="sheet-button"[^>]*>([^<]+)</gi)];
        if (tabMatches.length > 0) {
          return tabMatches.map((m) => m[1].trim()).filter(Boolean);
        }

        // Secondary regex pattern for embedded sheet items
        const nameMatches = [...html.matchAll(/name:\s*"([^"]+)"/gi)];
        if (nameMatches.length > 0) {
          const names = Array.from(new Set(nameMatches.map((m) => m[1].trim()))).filter(
            (n) => !['Arial', 'Roboto', 'Calibri', 'Times New Roman'].includes(n)
          );
          if (names.length > 0) return names;
        }
      }
    } catch (err) {
      console.warn('[Get Sheets Tabs HTML]', err.message);
    }

    // Fallback: Current and surrounding months as smart suggestions
    const now = new Date();
    const months = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];
    return [
      `${months[now.getMonth()]} ${now.getFullYear()}`,
      `${months[(now.getMonth() + 1) % 12]} ${now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear()}`,
      'Sheet1',
    ];
  },

  // Pull data from Google Sheet using Service Account, API Key, or CSV export
  async pullGoogleSheet({ sheetUrl, apiKey, tabName, serviceAccount }) {
    const spreadsheetId = this.extractSpreadsheetId(sheetUrl);
    if (!spreadsheetId) {
      throw new Error('Invalid Google Sheet URL. Could not extract spreadsheet ID.');
    }

    let rawRows = [];
    let resolvedTab = tabName || '';
    let saError = null;

    // Method 0: If Service Account is provided, read using official Google Sheets API v4
    const saAuth = this.getServiceAccountAuth(serviceAccount);
    if (saAuth) {
      try {
        const sheets = google.sheets({ version: 'v4', auth: saAuth.auth });
        if (!resolvedTab) {
          const meta = await sheets.spreadsheets.get({ spreadsheetId });
          resolvedTab = meta.data.sheets?.[0]?.properties?.title || 'Sheet1';
        }
        const range = `'${resolvedTab.replace(/'/g, "\\'")}'!A1:Z`;
        const res = await sheets.spreadsheets.values.get({ spreadsheetId, range });
        rawRows = res.data.values || [];
      } catch (saErr) {
        saError = saErr;
        console.warn('[Service Account Read Notice]', saErr.message);
      }
    }

    // Method 1: If API Key is provided and structurally valid, use Google Sheets API v4
    const isValidApiKey =
      typeof apiKey === 'string' &&
      apiKey.trim().startsWith('AIzaSy') &&
      apiKey.trim().length >= 35 &&
      !apiKey.includes('...');

    if ((!rawRows || rawRows.length === 0) && isValidApiKey) {
      try {
        if (!resolvedTab) {
          const metaUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?key=${apiKey.trim()}`;
          const metaRes = await fetch(metaUrl);
          if (metaRes.ok) {
            const metaJson = await metaRes.json();
            const firstSheet = metaJson.sheets?.[0]?.properties?.title;
            if (firstSheet) resolvedTab = firstSheet;
          }
        }

        const range = resolvedTab ? `'${resolvedTab.replace(/'/g, "\\'")}'!A1:Z` : 'A1:Z';
        const apiUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(range)}?key=${apiKey.trim()}`;
        const response = await fetch(apiUrl);
        if (response.ok) {
          const json = await response.json();
          rawRows = json.values || [];
        } else {
          const errData = await response.json().catch(() => ({}));
          console.warn('[Google Sheets API HTTP Error]', response.status, errData);
        }
      } catch (err) {
        console.warn('[Google Sheets API Fallback]', err.message);
      }
    }

    // Method 2: Fallback to Google Visualization / CSV endpoint
    if (!rawRows || rawRows.length === 0) {
      const sheetParam = resolvedTab ? `&sheet=${encodeURIComponent(resolvedTab)}` : '';
      const csvUrl = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv${sheetParam}`;

      const response = await fetch(csvUrl);
      if (!response.ok) {
        // If Service Account had failed earlier, give the precise reason from Google
        if (saError) {
          const msg = saError.message || '';
          if (msg.includes('The caller does not have permission') || msg.includes('403')) {
            throw new Error(
              `Google Service Account (${saAuth?.email}) does not have permission to access the sheet. Please open your Google Sheet, click Share, and add "${saAuth?.email}" as Editor.`
            );
          }
          if (msg.includes('has not been used in project') || msg.includes('it is disabled')) {
            throw new Error(
              `Google Sheets API is disabled in your Google Cloud Project. Please enable the Google Sheets API in Google Cloud Console for project "${saAuth?.projectId}".`
            );
          }
          if (msg.includes('Requested entity was not found') || msg.includes('404')) {
            throw new Error(
              `Google Sheet not found or private. Please ensure the link is correct and that "${saAuth?.email}" is invited with Editor access.`
            );
          }
          throw new Error(`Google Service Account access failed: ${saError.message}`);
        }

        throw new Error(
          'Google Sheet is private. Please share your Google Sheet with your Service Account email as Editor, provide a valid Google Cloud API key, or set General Access to "Anyone with the link can view".'
        );
      }

      const csvText = await response.text();
      const workbook = XLSX.read(csvText, { type: 'string' });
      const firstSheetName = workbook.SheetNames[0];
      const sheetObj = workbook.Sheets[firstSheetName];
      rawRows = XLSX.utils.sheet_to_json(sheetObj, { header: 1 });
      if (!resolvedTab) resolvedTab = firstSheetName;
    }

    const items = this.parseSheetsData(rawRows);
    return {
      spreadsheetId,
      tabName: resolvedTab || 'Sheet1',
      rawRowsCount: rawRows.length,
      itemsCount: items.length,
      items,
      rawRows,
    };
  },

  // Auto-sync spreadsheet with smart month-tab resolution
  async autoSyncSheet({ sheetUrl, apiKey, month, year, tabName, serviceAccount }) {
    const spreadsheetId = this.extractSpreadsheetId(sheetUrl);
    if (!spreadsheetId) {
      throw new Error('Invalid Google Sheet URL. Could not extract spreadsheet ID.');
    }

    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];

    let targetTab = tabName || '';

    // If no tabName is explicitly passed, determine the best tab from the sheet
    if (!targetTab) {
      let tabs = [];
      const saAuth = this.getServiceAccountAuth(serviceAccount);
      if (saAuth) {
        try {
          const sheets = google.sheets({ version: 'v4', auth: saAuth.auth });
          const meta = await sheets.spreadsheets.get({ spreadsheetId });
          tabs = (meta.data.sheets || []).map((s) => s.properties?.title).filter(Boolean);
        } catch (e) {}
      }

      if (tabs.length === 0) {
        tabs = await this.getSpreadsheetTabs({ sheetUrl, apiKey }).catch(() => []);
      }
      
      if (month !== undefined && year !== undefined && tabs.length > 0) {
        const fullMonthName = monthNames[month]?.toLowerCase() || '';
        const shortMonthName = fullMonthName.slice(0, 3);
        const yearStr = String(year);

        // Find tab matching e.g. "January 2027" or "Jan 2027" or "January"
        const matched = tabs.find((t) => {
          const lower = t.toLowerCase();
          return (lower.includes(fullMonthName) || lower.includes(shortMonthName)) && lower.includes(yearStr);
        }) || tabs.find((t) => {
          const lower = t.toLowerCase();
          return lower.includes(fullMonthName) || lower.includes(shortMonthName);
        });

        if (matched) {
          targetTab = matched;
        } else {
          targetTab = tabs[0];
        }
      } else if (tabs.length > 0) {
        targetTab = tabs[0];
      }
    }

    return await this.pullGoogleSheet({ sheetUrl, apiKey, tabName: targetTab, serviceAccount });
  },

  // Push content deliverables to Google Sheet
  async pushGoogleSheet({ webhookUrl, sheetUrl, tabName, assignments = [], brandName = 'Brand' }) {
    const spreadsheetId = this.extractSpreadsheetId(sheetUrl);
    const grid = this.formatAssignmentsForSheets(brandName, assignments);

    const tsv = grid.map((r) => r.join('\t')).join('\n');
    const csv = grid
      .map((r) => r.map((c) => `"${String(c || '').replace(/"/g, '""')}"`).join(','))
      .join('\n');

    let webhookStatus = { attempted: false, success: false, message: 'No webhook configured' };

    if (webhookUrl) {
      webhookStatus.attempted = true;
      try {
        const response = await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            spreadsheetId,
            sheetUrl,
            tabName: tabName || 'Content Schedule',
            rows: grid,
          }),
        });

        if (response.ok) {
          const resData = await response.json().catch(() => ({}));
          webhookStatus.success = true;
          webhookStatus.message = 'Successfully updated Google Sheet directly via Webhook!';
          webhookStatus.data = resData;
        } else {
          const errText = await response.text().catch(() => 'Unknown error');
          webhookStatus.message = `Webhook responded with status ${response.status}: ${errText}`;
        }
      } catch (err) {
        webhookStatus.message = `Webhook network error: ${err.message}`;
      }
    }

    return {
      success: true,
      grid,
      tsv,
      csv,
      totalRows: Math.max(0, grid.length - 1),
      tabName: tabName || 'Content Schedule',
      spreadsheetId,
      webhookStatus,
    };
  },

  getAppsScriptTemplate() {
    return `// ====================================================================
// Delta Content Manager - Google Apps Script 2-Way Sync Webhook
// Paste this in Extensions > Apps Script in your Google Sheet, then:
// Deploy > New Deployment > Web App > Execute as: Me > Who has access: Anyone
// Then copy the Web App URL and paste it into Brand Settings in Delta Content Manager!
// ====================================================================

function doPost(e) {
  try {
    var payload = JSON.parse(e.postData.contents);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var tabName = payload.tabName || "Content Schedule";
    var sheet = ss.getSheetByName(tabName);
    
    if (!sheet) {
      sheet = ss.insertSheet(tabName);
    }
    
    // Clear old data
    sheet.clear();
    
    var rows = payload.rows;
    if (rows && rows.length > 0) {
      var numRows = rows.length;
      var numCols = rows[0].length;
      var range = sheet.getRange(1, 1, numRows, numCols);
      range.setValues(rows);
      
      // Polish header styling
      var headerRange = sheet.getRange(1, 1, 1, numCols);
      headerRange.setFontWeight("bold")
                 .setBackground("#4f46e5")
                 .setFontColor("#ffffff");
      
      // Auto-resize columns
      for (var i = 1; i <= numCols; i++) {
        sheet.autoResizeColumn(i);
      }
    }
    
    return ContentService.createTextOutput(JSON.stringify({
      status: "success",
      message: "Sheet updated successfully",
      tab: tabName,
      rowsCount: rows ? rows.length - 1 : 0
    })).setMimeType(ContentService.MimeType.JSON);
    
  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({
      status: "error",
      message: error.toString()
    })).setMimeType(ContentService.MimeType.JSON);
  }
}
`;
  },

  // Parse Google Sheets 2D array into deliverables matching user's columns
  parseSheetsData(rows = []) {
    if (!rows || rows.length < 2) return [];

    const headers = rows[0].map((h) => String(h || '').trim().toLowerCase());
    const dateIdx = headers.findIndex((h) => h.includes('date'));
    const dayIdx = headers.findIndex((h) => h.includes('day'));
    const titleIdx = headers.findIndex((h) => h.includes('title') || h.includes('topic') || h.includes('name'));
    const idIdx = headers.findIndex((h) => h.includes('deliverable') || h.includes('itemid') || h === 'id');
    const typeIdx = headers.findIndex((h) => h.includes('content') || h.includes('type') || h.includes('format'));
    const linkIdx = headers.findIndex((h) => h.includes('link') || h.includes('drive') || h.includes('url'));
    const captionIdx = headers.findIndex((h) => h.includes('caption') || h.includes('text') || h.includes('copy'));
    const tagsIdx = headers.findIndex((h) => h.includes('hashtag') || h.includes('tag'));

    const items = [];

    const cleanCell = (val) => {
      if (val === null || val === undefined) return '';
      const s = String(val).trim();
      return s === 'undefined' || s === 'null' ? '' : s;
    };

    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      if (!row || !Array.isArray(row)) continue;

      const rawDate = dateIdx >= 0 ? cleanCell(row[dateIdx]) : '';
      const rawDay = dayIdx >= 0 ? cleanCell(row[dayIdx]) : '';
      const rawTitle = titleIdx >= 0 ? cleanCell(row[titleIdx]) : '';
      const rawId = idIdx >= 0 ? cleanCell(row[idIdx]) : '';
      const rawType = typeIdx >= 0 ? cleanCell(row[typeIdx]).toLowerCase() : 'single';
      const rawLink = linkIdx >= 0 ? cleanCell(row[linkIdx]) : '';
      const rawCaption = captionIdx >= 0 ? cleanCell(row[captionIdx]) : '';
      const rawTags = tagsIdx >= 0 ? cleanCell(row[tagsIdx]) : '';

      // Skip blank or ghost rows (must have at least a caption, drive link, title, or scheduled date)
      if (!rawCaption && !rawLink && !rawDate && !rawTitle) {
        continue;
      }

      // Normalize content type
      let contentType = 'single';
      if (rawType.includes('reel') || rawType.includes('video') || rawType.includes('short')) {
        contentType = 'reel';
      } else if (rawType.includes('carousel') || rawType.includes('slide') || rawType.includes('multiple')) {
        contentType = 'carousel';
      }

      // Convert Google Drive link or multiple carousel slide links
      let media = [];
      let mediaUrl = '';
      if (rawLink) {
        const linkParts = rawLink.split(/[\r\n,]+/).map((l) => l.trim()).filter(Boolean);
        linkParts.forEach((lp, idx) => {
          const driveParsed = this.parseDriveUrl(lp);
          const direct = driveParsed ? driveParsed.directUrl : lp;
          media.push({
            url: direct,
            type: contentType === 'reel' ? 'video' : 'image',
            isCover: idx === 0,
          });
        });
        mediaUrl = media[0]?.url || rawLink;
      }

      // Extract hashtags
      const hashtags = rawTags
        ? rawTags.split(/[\s,]+/).map((t) => t.replace(/^#/, '').trim()).filter(Boolean)
        : [];

      // Generate clean, readable title
      let title = rawTitle;
      if (!title && rawCaption) {
        title = rawCaption.split('\n')[0].substring(0, 50).trim();
      }
      if (!title || title === 'undefined') {
        const typeLabel = contentType === 'reel' ? 'Reel' : contentType === 'carousel' ? 'Carousel' : 'Post';
        title = `${typeLabel} ${rawDate || rawDay || `Item ${i}`}`;
      }

      items.push({
        deliverableId: rawId,
        title,
        scheduledDate: rawDate,
        day: rawDay,
        contentType,
        caption: rawCaption,
        hashtags,
        media,
        mediaUrl,
        rawLink,
        status: rawDate ? 'assigned' : 'unassigned',
      });
    }

    return items;
  },
};
