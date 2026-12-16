import express from 'express';
import { Brand } from '../models/Brand.js';
import { authenticate, optionalAuthenticate } from '../middleware/auth.js';
import { requireBrandWorkspace, requireCapability } from '../middleware/tenantIsolation.js';
import { TENANT_CAPABILITIES } from '../config/permissions.js';

const router = express.Router();

function decodeHtmlEntities(str) {
  if (!str) return '';
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&#064;/g, '@')
    .replace(/&#x2022;/g, '•')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      try {
        return String.fromCodePoint(parseInt(hex, 16));
      } catch (e) {
        return '';
      }
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      try {
        return String.fromCodePoint(parseInt(dec, 10));
      } catch (e) {
        return '';
      }
    });
}

function extractInstagramHandle(input) {
  if (!input || typeof input !== 'string') return '';
  let str = input.trim();
  str = str.split('?')[0].replace(/\/+$/, '');

  // 1. If it contains instagram.com/
  const igMatch = str.match(/instagram\.com\/@?([a-zA-Z0-9._]+)/i);
  if (igMatch && igMatch[1]) {
    return igMatch[1].replace(/^@+/, '');
  }

  // 2. If it's @username or plain username
  const clean = str.replace(/^https?:\/\//i, '').replace(/^@+/, '').split('/')[0];
  return clean;
}

// Scrape public Instagram profile details from URL or Handle
router.post('/scrape-profile', optionalAuthenticate, async (req, res) => {
  try {
    const { url, handle } = req.body;
    const rawInput = url || handle;

    if (!rawInput || typeof rawInput !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Please provide an Instagram profile URL or handle (e.g. https://www.instagram.com/acmestudio).',
      });
    }

    const cleanHandle = extractInstagramHandle(rawInput);
    if (!cleanHandle) {
      return res.status(400).json({
        success: false,
        message: 'Invalid Instagram URL or handle.',
      });
    }

    let html = '';
    const userAgents = [
      'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
      'Twitterbot/1.0',
    ];

    for (const ua of userAgents) {
      try {
        const response = await fetch(`https://www.instagram.com/${cleanHandle}/`, {
          headers: {
            'User-Agent': ua,
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.9',
          },
          signal: AbortSignal.timeout(6000),
        });

        if (response.ok) {
          html = await response.text();
          if (html.includes('og:title') || html.includes('og:image') || html.includes('on Instagram:')) {
            break;
          }
        }
      } catch (fetchErr) {
        // try next user agent
      }
    }

    // Extraction helpers
    const getMeta = (prop) => {
      const re = new RegExp(`<meta\\s+(?:property|name)=["'](?:og:)?${prop}["']\\s+content=["']([\\s\\S]*?)["']`, 'i');
      const match = html.match(re);
      if (match) return match[1];
      const re2 = new RegExp(`<meta\\s+content=["']([\\s\\S]*?)["']\\s+(?:property|name)=["'](?:og:)?${prop}["']`, 'i');
      const match2 = html.match(re2);
      return match2 ? match2[1] : '';
    };

    const rawImage = getMeta('image');
    const rawTitle = getMeta('title');
    const rawDesc = getMeta('description');

    const decodedTitle = decodeHtmlEntities(rawTitle);
    const decodedDesc = decodeHtmlEntities(rawDesc);
    const avatar = decodeHtmlEntities(rawImage);

    // 1. Name (ignore Instagram login-wall titles like "Login • Instagram")
    let name = '';
    if (decodedTitle) {
      const nameMatch = decodedTitle.match(/^([^(@•]+)/);
      if (nameMatch && nameMatch[1]) {
        const candidate = nameMatch[1].trim();
        if (!/^(login|log\s*in|instagram|sign\s*up|welcome|error)$/i.test(candidate)) {
          name = candidate;
        }
      }
    }
    if (!name) {
      name = cleanHandle
        .split(/[._]/)
        .filter(Boolean)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
    }

    // 2. Bio
    let bio = '';
    const bioMatch = html.match(/on Instagram:\s*(?:&quot;|["“])([\s\S]*?)(?:&quot;|["”])/i);
    if (bioMatch && bioMatch[1]) {
      bio = decodeHtmlEntities(bioMatch[1]).trim();
    } else if (decodedDesc) {
      const parts = decodedDesc.split(' - ');
      if (parts.length > 1) {
        bio = parts.slice(1).join(' - ').replace(/^[^:]*:\s*/, '').replace(/["”]/g, '').trim();
      }
    }

    // 3. Tagline
    let tagline = '';
    if (bio) {
      const lines = bio.split('\n').map((l) => l.trim()).filter(Boolean);
      tagline = lines[0] || '';
    }
    if (!tagline) {
      tagline = `${name} | Visual Content & Lifestyle`;
    }

    // 4. Stats
    const followersMatch = decodedDesc.match(/([0-9.,KkMm]+)\s+Followers/i);
    const followingMatch = decodedDesc.match(/([0-9.,KkMm]+)\s+Following/i);
    const postsMatch = decodedDesc.match(/([0-9.,KkMm]+)\s+Posts/i);

    return res.status(200).json({
      success: true,
      message: `Profile data retrieved for @${cleanHandle}`,
      data: {
        name,
        handle: `@${cleanHandle}`,
        avatar: avatar || `https://unavatar.io/instagram/${cleanHandle}`,
        tagline,
        bio: bio || `Welcome to the official Instagram profile for @${cleanHandle}`,
        stats: {
          followers: followersMatch ? followersMatch[1] : '',
          following: followingMatch ? followingMatch[1] : '',
          posts: postsMatch ? postsMatch[1] : '',
        },
      },
    });
  } catch (error) {
    console.error('[Instagram Scraper Error]', error);
    const cleanHandle = extractInstagramHandle(req.body?.url || req.body?.handle || 'brand');
    const fallbackName = cleanHandle
      .split(/[._]/)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');

    return res.status(200).json({
      success: true,
      message: `Basic profile generated for @${cleanHandle}`,
      data: {
        name: fallbackName,
        handle: `@${cleanHandle}`,
        avatar: `https://unavatar.io/instagram/${cleanHandle}`,
        tagline: `${fallbackName} | Official Instagram Profile`,
        bio: `Visual content and social updates for @${cleanHandle}`,
        stats: { followers: '', following: '', posts: '' },
      },
    });
  }
});

// Sync public Instagram profile (Scoped to authorized brand)
router.post(
  '/sync-public/:brandId',
  authenticate,
  requireBrandWorkspace,
  requireCapability(TENANT_CAPABILITIES.EDIT_BRAND_SETTINGS),
  async (req, res) => {
  try {
    const { brandId } = req.params;
    const brand = await Brand.findById(brandId);

    if (!brand) {
      return res.status(404).json({ message: 'Brand not found.' });
    }

    const cleanHandle = extractInstagramHandle(brand.handle || '');
    if (!cleanHandle) {
      return res.status(400).json({ message: 'No valid handle found for this brand.' });
    }

    // Scrape real-time public Instagram profile
    let html = '';
    const userAgents = [
      'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
      'Twitterbot/1.0',
    ];

    for (const ua of userAgents) {
      try {
        const response = await fetch(`https://www.instagram.com/${cleanHandle}/`, {
          headers: {
            'User-Agent': ua,
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.9',
          },
          signal: AbortSignal.timeout(7000),
        });

        if (response.ok) {
          html = await response.text();
          if (html.includes('og:title') || html.includes('og:image') || html.includes('on Instagram:')) {
            break;
          }
        }
      } catch (e) {}
    }

    const getMeta = (prop) => {
      const re = new RegExp(`<meta\\s+(?:property|name)=["'](?:og:)?${prop}["']\\s+content=["']([\\s\\S]*?)["']`, 'i');
      const match = html.match(re);
      if (match) return match[1];
      const re2 = new RegExp(`<meta\\s+content=["']([\\s\\S]*?)["']\\s+(?:property|name)=["'](?:og:)?${prop}["']`, 'i');
      const match2 = html.match(re2);
      return match2 ? match2[1] : '';
    };

    const rawImage = getMeta('image');
    const rawDesc = getMeta('description');
    const decodedDesc = decodeHtmlEntities(rawDesc);
    const avatar = decodeHtmlEntities(rawImage);

    const followersMatch = decodedDesc.match(/([0-9.,KkMm]+)\s+Followers/i);
    const followingMatch = decodedDesc.match(/([0-9.,KkMm]+)\s+Following/i);
    const postsMatch = decodedDesc.match(/([0-9.,KkMm]+)\s+Posts/i);

    const updateFields = {
      lastSyncedAt: new Date().toISOString(),
      syncStatus: 'active',
    };

    if (followersMatch && followersMatch[1]) {
      updateFields.followers = followersMatch[1];
    }
    if (followingMatch && followingMatch[1]) {
      updateFields.followingCount = parseInt(followingMatch[1].replace(/,/g, ''), 10) || 0;
    }
    if (postsMatch && postsMatch[1]) {
      updateFields.postsCount = parseInt(postsMatch[1].replace(/,/g, ''), 10) || 0;
    }
    if (avatar && (!brand.avatar || brand.avatar.includes('unavatar.io'))) {
      updateFields.avatar = avatar;
    }

    const updatedBrand = await Brand.findByIdAndUpdate(
      brandId,
      { $set: updateFields },
      { new: true }
    );

    res.status(200).json({
      success: true,
      message: `Successfully synchronized live Instagram stats for @${cleanHandle}`,
      data: {
        brand: updatedBrand,
        stats: {
          followers: updateFields.followers || brand.followers || '0',
          following: updateFields.followingCount ?? brand.followingCount ?? 0,
          posts: updateFields.postsCount ?? brand.postsCount ?? 0,
        },
        syncedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Public Instagram sync failed.', error: error.message });
  }
});

/**
 * GET /api/instagram/image-proxy?url=...&handle=...
 * Proxies Instagram CDN profile images (avoiding browser 403 hotlink/expiry errors)
 * and falls back to unavatar.io when an Instagram CDN token expires.
 */
router.get('/image-proxy', async (req, res) => {
  const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
  const rawHandle = typeof req.query.handle === 'string' ? req.query.handle.trim().replace(/^@/, '') : '';

  const isAllowedHost = (targetUrl) => {
    try {
      const parsed = new URL(targetUrl);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
      const host = parsed.hostname.toLowerCase();
      return (
        host.endsWith('cdninstagram.com') ||
        host.endsWith('fbcdn.net') ||
        host.endsWith('instagram.com') ||
        host.endsWith('unavatar.io') ||
        host.endsWith('googleusercontent.com')
      );
    } catch {
      return false;
    }
  };

  const candidates = [];
  if (rawUrl && isAllowedHost(rawUrl)) candidates.push(rawUrl);
  if (rawHandle) candidates.push(`https://unavatar.io/instagram/${encodeURIComponent(rawHandle)}`);

  if (candidates.length === 0) {
    return res.status(400).json({ message: 'Invalid or disallowed image URL' });
  }

  for (const target of candidates) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const upstream = await fetch(target, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          Referer: 'https://www.instagram.com/',
          Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
        },
      });
      if (upstream.ok) {
        const contentType = upstream.headers.get('content-type') || 'image/jpeg';
        const buffer = Buffer.from(await upstream.arrayBuffer());
        res.setHeader('Content-Type', contentType);
        res.setHeader('Cache-Control', 'public, max-age=3600');
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
        return res.status(200).send(buffer);
      }
    } catch {
      // Try next fallback candidate
    } finally {
      clearTimeout(timer);
    }
  }

  const safeInitial = (rawHandle || 'B').replace(/[^a-zA-Z0-9]/g, '').charAt(0).toUpperCase() || 'B';
  const fallbackSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><rect width="160" height="160" rx="80" fill="#14213D"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#FCA311" font-family="Arial, sans-serif" font-weight="800" font-size="68">${safeInitial}</text></svg>`;
  res.setHeader('Content-Type', 'image/svg+xml');
  res.setHeader('Cache-Control', 'public, max-age=1800');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  return res.status(200).send(fallbackSvg);
});

export default router;

