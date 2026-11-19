import mongoose from 'mongoose';
import express from 'express';
import { googleService } from '../services/googleService.js';
import { CalendarAssignment } from '../models/CalendarAssignment.js';
import { Brand } from '../models/Brand.js';
import { contentService } from '../services/contentService.js';
import { calendarService } from '../services/calendarService.js';
import { optionalAuthenticate } from '../middleware/auth.js';

const router = express.Router();

router.use(optionalAuthenticate);

// Image proxy endpoint to bypass CORS and CDN rate-limits for exports and thumbnails
router.get('/proxy-image', async (req, res) => {
  try {
    const { url, fileId } = req.query;
    let targetUrl = url;
    if (!targetUrl && fileId) {
      targetUrl = `https://lh3.googleusercontent.com/d/${fileId}=w1000`;
    }
    if (!targetUrl) {
      return res.status(400).send('Missing url or fileId');
    }

    const driveParsed = googleService.parseDriveUrl(targetUrl);
    if (driveParsed && driveParsed.fileId) {
      targetUrl = `https://lh3.googleusercontent.com/d/${driveParsed.fileId}=w1000`;
    }

    // SSRF Prevention: Enforce strict whitelist of allowed Google Media hostnames
    let parsedUrl;
    try {
      parsedUrl = new URL(targetUrl);
    } catch {
      return res.status(400).send('Invalid URL format');
    }

    const allowedHosts = [
      'googleusercontent.com',
      'drive.google.com',
      'docs.google.com',
      'instagram.com',
      'cdninstagram.com',
    ];
    const isAllowedHost = allowedHosts.some(
      (h) => parsedUrl.hostname === h || parsedUrl.hostname.endsWith(`.${h}`)
    );
    if (!isAllowedHost) {
      return res.status(403).send('Forbidden: Proxy is restricted to verified Google & CDN media hosts.');
    }

    const response = await fetch(targetUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
    });

    if (!response.ok) {
      if (driveParsed && driveParsed.fileId) {
        const fallbackUrl = `https://drive.google.com/thumbnail?id=${driveParsed.fileId}&sz=w1000`;
        const fbRes = await fetch(fallbackUrl);
        if (fbRes.ok) {
          const contentType = fbRes.headers.get('content-type') || 'image/png';
          res.setHeader('Content-Type', contentType);
          res.setHeader('Cache-Control', 'public, max-age=86400');
          const buffer = Buffer.from(await fbRes.arrayBuffer());
          return res.send(buffer);
        }
      }
      return res.status(response.status).send('Failed to fetch image');
    }

    const contentType = response.headers.get('content-type') || 'image/png';
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    const buffer = Buffer.from(await response.arrayBuffer());
    return res.send(buffer);
  } catch (err) {
    console.error('[Image Proxy Error]', err.message);
    res.status(500).send('Image proxy error: ' + err.message);
  }
});

// Parse Google Drive URL into direct preview URL & high-res thumbnail
router.post('/drive/parse-url', async (req, res) => {
  try {
    const { url, apiKey } = req.body;
    if (!url) {
      return res.status(400).json({ message: 'Google Drive URL is required.' });
    }

    const parsed = await googleService.resolveDriveFile({ url, apiKey });
    if (!parsed) {
      return res.status(400).json({
        message: 'Could not extract Google Drive File ID. Please ensure the link is a valid shareable Google Drive link.',
      });
    }

    res.status(200).json({ success: true, data: parsed });
  } catch (error) {
    res.status(500).json({ message: 'Error parsing Google Drive URL.', error: error.message });
  }
});

// Prepare Google Sheets rows from an active calendar plan
router.get('/sheets/export/:calendarPlanId', async (req, res) => {
  try {
    const { calendarPlanId } = req.params;
    let assignments = [];

    // Safely check if calendarPlanId is a valid 24-char ObjectId
    if (mongoose.Types.ObjectId.isValid(calendarPlanId)) {
      assignments = await CalendarAssignment.find({ calendarPlanId })
        .populate('contentItemId')
        .sort({ scheduledDate: 1, sequencePosition: 1 });
    }

    let brand = null;
    if (assignments.length > 0 && mongoose.Types.ObjectId.isValid(assignments[0].brandId)) {
      brand = await Brand.findById(assignments[0].brandId);
    }

    const sheetsGrid = googleService.formatAssignmentsForSheets(brand?.name || 'Brand', assignments);

    res.status(200).json({
      success: true,
      data: {
        brandName: brand?.name || 'Brand',
        totalRows: Math.max(0, sheetsGrid.length - 1),
        grid: sheetsGrid,
      },
    });
  } catch (error) {
    console.error('[Google Sheets Export Error]', error);
    res.status(500).json({ message: 'Failed to format Google Sheets data.', error: error.message });
  }
});

// Format client-provided assignments directly for Google Sheets
router.post('/sheets/format', (req, res) => {
  try {
    const { brandName, assignments } = req.body;
    const sheetsGrid = googleService.formatAssignmentsForSheets(brandName || 'Brand', assignments || []);

    res.status(200).json({
      success: true,
      data: {
        brandName: brandName || 'Brand',
        totalRows: Math.max(0, sheetsGrid.length - 1),
        grid: sheetsGrid,
      },
    });
  } catch (error) {
    console.error('[Google Sheets Format Error]', error);
    res.status(500).json({ message: 'Failed to format Google Sheets data.', error: error.message });
  }
});

// Get available tabs in a Google Sheet
router.post('/sheets/tabs', async (req, res) => {
  try {
    const { sheetUrl, apiKey } = req.body;
    if (!sheetUrl) {
      return res.status(400).json({ message: 'Google Sheet URL is required.' });
    }

    const tabs = await googleService.getSpreadsheetTabs({ sheetUrl, apiKey });
    res.status(200).json({ success: true, data: { tabs } });
  } catch (error) {
    console.error('[Google Sheets Tabs Error]', error);
    res.status(500).json({ message: 'Failed to inspect Google Sheet tabs.', error: error.message });
  }
});

// Test Service Account connection and permissions
router.post('/sheets/test-connection', async (req, res) => {
  try {
    const { sheetUrl, serviceAccount, serviceAccountJson, googleServiceAccountJson, brandId } = req.body;
    if (!sheetUrl) {
      return res.status(400).json({ message: 'Google Sheet URL is required.' });
    }

    let saCreds = serviceAccount || serviceAccountJson || googleServiceAccountJson;

    if (!saCreds && brandId) {
      const query = mongoose.Types.ObjectId.isValid(brandId)
        ? { $or: [{ _id: brandId }, { slug: brandId }, { handle: brandId }] }
        : { $or: [{ slug: brandId }, { handle: brandId }] };
      const brand = await Brand.findOne(query);
      if (brand?.googleServiceAccountJson) {
        saCreds = brand.googleServiceAccountJson;
      }
    }

    const result = await googleService.testServiceAccountAccess({
      sheetUrl,
      serviceAccount: saCreds,
    });

    res.status(200).json({
      success: true,
      message: `Connected successfully to "${result.title}"! Service Account has verified read/write access.`,
      sheetTitle: result.title,
      tabCount: (result.sheets || []).length,
      data: result,
    });
  } catch (error) {
    console.error('[Service Account Test Connection Error]', error);
    res.status(400).json({
      success: false,
      message: error.message || 'Failed to connect to Google Sheet via Service Account.',
    });
  }
});

// Write planned posts directly to Google Sheet via Google Service Account
router.post('/sheets/write', async (req, res) => {
  try {
    const { brandId, sheetUrl, serviceAccount, serviceAccountJson, googleServiceAccountJson, tabName, assignments, brandName } = req.body;
    let sUrl = sheetUrl;
    let saCreds = serviceAccount || serviceAccountJson || googleServiceAccountJson;
    let bName = brandName || 'Brand';
    let brandDoc = null;

    if (brandId) {
      const query = mongoose.Types.ObjectId.isValid(brandId)
        ? { $or: [{ _id: brandId }, { slug: brandId }, { handle: brandId }] }
        : { $or: [{ slug: brandId }, { handle: brandId }] };
      brandDoc = await Brand.findOne(query);
      if (brandDoc) {
        if (!sUrl && brandDoc.googleSheetLink) sUrl = brandDoc.googleSheetLink;
        if (!saCreds && brandDoc.googleServiceAccountJson) {
          saCreds = brandDoc.googleServiceAccountJson;
        }
        bName = brandDoc.name;
      }
    }

    if (!sUrl) {
      return res.status(400).json({ message: 'Google Sheet URL is required.' });
    }

    let finalAssignments = assignments || [];
    // If assignments is empty, load all scheduled assignments for this brand from MongoDB
    if ((!finalAssignments || finalAssignments.length === 0) && brandDoc) {
      finalAssignments = await CalendarAssignment.find({
        $or: [{ brandId: brandDoc._id }, { brandId: brandDoc._id.toString() }, { brandId: brandDoc.slug }],
      })
        .populate('contentItemId')
        .sort({ scheduledDate: 1, sequencePosition: 1 });
    }

    const result = await googleService.writeToGoogleSheet({
      sheetUrl: sUrl,
      serviceAccount: saCreds,
      tabName: tabName || 'Content Schedule',
      assignments: finalAssignments,
      brandName: bName,
    });

    if (brandDoc) {
      await Brand.findByIdAndUpdate(brandDoc._id, {
        lastUpdatedSheetAt: new Date(),
        sheetSyncStatus: 'synced',
      });
    }

    res.status(200).json({
      success: true,
      message: `Updated Google Sheet tab "${result.tabName}" with ${result.totalRows} posts in real time!`,
      data: result,
    });
  } catch (error) {
    console.error('[Service Account Write Error]', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to update Google Sheet.',
    });
  }
});

// Auto-sync posts from Google Sheet with smart tab resolution
router.post('/sheets/auto-sync', async (req, res) => {
  try {
    const { brandId, sheetUrl, apiKey, month, year, tabName, serviceAccount, serviceAccountJson, googleServiceAccountJson } = req.body;
    if (!sheetUrl) {
      return res.status(400).json({ message: 'Google Sheet URL is required.' });
    }

    let saCreds = serviceAccount || serviceAccountJson || googleServiceAccountJson;
    if (!saCreds && brandId) {
      const query = mongoose.Types.ObjectId.isValid(brandId)
        ? { $or: [{ _id: brandId }, { slug: brandId }, { handle: brandId }] }
        : { $or: [{ slug: brandId }, { handle: brandId }] };
      const brand = await Brand.findOne(query);
      if (brand?.googleServiceAccountJson) {
        saCreds = brand.googleServiceAccountJson;
      }
    }

    const result = await googleService.autoSyncSheet({
      sheetUrl,
      apiKey,
      month,
      year,
      tabName,
      serviceAccount: saCreds,
    });

    if (brandId && mongoose.Types.ObjectId.isValid(brandId)) {
      await Brand.findByIdAndUpdate(brandId, {
        lastSyncedFromSheetAt: new Date(),
        sheetSyncStatus: 'synced',
      });
    }

    res.status(200).json({
      success: true,
      message: `Auto-synced ${result.items.length} posts from Google Sheet tab "${result.tabName}"!`,
      data: result,
    });
  } catch (error) {
    console.error('[Google Sheets Auto-Sync Error]', error);
    res.status(500).json({ message: 'Auto-sync failed.', error: error.message });
  }
});

// Pull posts directly from an online Google Sheet
router.post('/sheets/pull', async (req, res) => {
  try {
    const { brandId, sheetUrl, apiKey, tabName, calendarPlanId, organizationId, autoCommit } = req.body;
    if (!sheetUrl) {
      return res.status(400).json({ message: 'Google Sheet URL is required.' });
    }

    const pullResult = await googleService.pullGoogleSheet({ sheetUrl, apiKey, tabName });

    // If brandId is provided and valid, update Brand status
    if (brandId && mongoose.Types.ObjectId.isValid(brandId)) {
      await Brand.findByIdAndUpdate(brandId, {
        lastSyncedFromSheetAt: new Date(),
        sheetSyncStatus: 'synced',
      });
    }

    // If autoCommit is true and we have valid DB identifiers, persist directly to MongoDB
    let savedItems = [];
    if (autoCommit && brandId && mongoose.Types.ObjectId.isValid(brandId)) {
      for (const item of pullResult.items) {
        const deliverable = await contentService.createDeliverable({
          organizationId: organizationId || req.user.organizationId,
          brandId,
          data: {
            title: item.title,
            contentType: item.contentType,
            caption: item.caption,
            hashtags: item.hashtags,
            status: item.status,
            media: item.mediaUrl ? [{ url: item.mediaUrl, type: 'image', isCover: true }] : [],
          },
          userId: req.user._id,
        });

        if (item.scheduledDate && calendarPlanId && mongoose.Types.ObjectId.isValid(calendarPlanId)) {
          await calendarService.scheduleDeliverable({
            organizationId: organizationId || req.user.organizationId,
            brandId,
            calendarPlanId,
            contentItemId: deliverable._id,
            scheduledDate: item.scheduledDate,
            publishTime: item.publishTime || '12:00',
            userId: req.user._id,
          });
        }
        savedItems.push(deliverable);
      }
    }

    res.status(200).json({
      success: true,
      message: `Successfully fetched ${pullResult.items.length} posts from tab "${pullResult.tabName}".`,
      data: {
        ...pullResult,
        savedToDatabase: savedItems.length > 0,
        savedCount: savedItems.length,
      },
    });
  } catch (error) {
    console.error('[Google Sheets Pull Error]', error);
    res.status(500).json({ message: 'Failed to pull from Google Sheets.', error: error.message });
  }
});

// Push/Update content deliverables back to Google Sheet
router.post('/sheets/push', async (req, res) => {
  try {
    const { brandId, sheetUrl, webhookUrl, tabName, assignments, brandName } = req.body;

    const pushResult = await googleService.pushGoogleSheet({
      webhookUrl,
      sheetUrl,
      tabName,
      assignments: assignments || [],
      brandName: brandName || 'Brand',
    });

    // If brandId is valid, update brand's last updated timestamp
    if (brandId && mongoose.Types.ObjectId.isValid(brandId)) {
      await Brand.findByIdAndUpdate(brandId, {
        lastUpdatedSheetAt: new Date(),
        sheetSyncStatus: pushResult.webhookStatus.success ? 'synced' : 'pending_manual',
      });
    }

    res.status(200).json({
      success: true,
      message: pushResult.webhookStatus.success
        ? `Successfully pushed ${pushResult.totalRows} posts directly to Google Sheet tab "${pushResult.tabName}" via Webhook!`
        : `Prepared ${pushResult.totalRows} posts for Google Sheet tab "${pushResult.tabName}".`,
      data: pushResult,
    });
  } catch (error) {
    console.error('[Google Sheets Push Error]', error);
    res.status(500).json({ message: 'Failed to push to Google Sheet.', error: error.message });
  }
});

// Get Apps Script Webhook Template code
router.get('/sheets/apps-script-template', (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      templateCode: googleService.getAppsScriptTemplate(),
      instructions: [
        '1. Open your Google Sheet in your browser.',
        '2. Click Extensions > Apps Script.',
        '3. Delete any default code and paste this script.',
        '4. Click Deploy > New Deployment.',
        '5. Select Web App, set "Execute as: Me" and "Who has access: Anyone".',
        '6. Click Deploy, copy the Web App URL, and paste it into Brand Settings > Google Apps Script Webhook URL.',
      ],
    },
  });
});

// Import deliverables from Google Sheets 2D array or CSV payload
router.post('/sheets/import', async (req, res) => {
  try {
    const { brandId, calendarPlanId, organizationId, rows } = req.body;
    if (!brandId || !rows || !Array.isArray(rows)) {
      return res.status(400).json({ message: 'brandId and rows (2D array) are required.' });
    }

    const parsedItems = googleService.parseSheetsData(rows);
    const createdItems = [];

    for (const item of parsedItems) {
      const deliverable = await contentService.createDeliverable({
        organizationId,
        brandId,
        data: {
          title: item.title,
          contentType: item.contentType,
          caption: item.caption,
          hashtags: item.hashtags,
          status: item.status,
          media: item.mediaUrl ? [{ url: item.mediaUrl, type: 'image', isCover: true }] : [],
        },
        userId: req.user._id,
      });

      // If scheduled date is present and calendarPlanId provided, schedule it
      if (item.scheduledDate && calendarPlanId) {
        await calendarService.scheduleDeliverable({
          organizationId,
          brandId,
          calendarPlanId,
          contentItemId: deliverable._id,
          scheduledDate: item.scheduledDate,
          publishTime: item.publishTime || '12:00',
          userId: req.user._id,
        });
      }

      createdItems.push(deliverable);
    }

    res.status(201).json({
      success: true,
      message: `Successfully imported ${createdItems.length} deliverables from Google Sheet.`,
      count: createdItems.length,
      data: createdItems,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to import from Google Sheets.', error: error.message });
  }
});

export default router;

