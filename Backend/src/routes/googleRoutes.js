import express from 'express';
import { optionalAuthenticate } from '../middleware/auth.js';
import { fetchSecureImage } from '../utils/secureImageProxy.js';

const router = express.Router();

router.use(optionalAuthenticate);

function parseGoogleDriveFileId(url) {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  const patterns = [
    /\/file\/d\/([a-zA-Z0-9_-]+)/,
    /\/d\/([a-zA-Z0-9_-]+)/,
    /[?&]id=([a-zA-Z0-9_-]+)/,
  ];
  for (const pattern of patterns) {
    const match = trimmed.match(pattern);
    if (match && match[1]) {
      return match[1];
    }
  }
  return null;
}

// Socket-pinned anti-SSRF image proxy endpoint for Drive previews and PNG exports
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

    const extractedId = parseGoogleDriveFileId(targetUrl);
    if (extractedId) {
      targetUrl = `https://lh3.googleusercontent.com/d/${extractedId}=w1000`;
    }

    const { buffer, contentType } = await fetchSecureImage(targetUrl);

    res.setHeader('Content-Type', contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    return res.send(buffer);
  } catch (err) {
    const isSecurityError = err.message && err.message.includes('SSRF Blocked');
    const statusCode = isSecurityError ? 403 : 500;
    return res.status(statusCode).send(err.message || 'Image proxy failed');
  }
});

// Parse Google Drive URL into direct preview URL & high-res thumbnail (no API key needed)
router.post('/drive/parse-url', async (req, res) => {
  try {
    const { url } = req.body;
    if (!url) {
      return res.status(400).json({ message: 'Google Drive URL is required.' });
    }

    const fileId = parseGoogleDriveFileId(url);
    if (!fileId) {
      return res.status(400).json({
        message: 'Could not extract Google Drive File ID. Please ensure the link is a valid shareable Google Drive link.',
      });
    }

    res.status(200).json({
      success: true,
      data: {
        fileId,
        directUrl: `https://lh3.googleusercontent.com/d/${fileId}=w1000`,
        thumbnailUrl: `https://drive.google.com/thumbnail?id=${fileId}&sz=w1000`,
        previewUrl: `https://drive.google.com/file/d/${fileId}/preview`,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Error parsing Google Drive URL.', error: error.message });
  }
});

export default router;
