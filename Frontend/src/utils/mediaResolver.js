/**
 * Universal Media & Google Drive Link Resolver
 * Handles Drive file IDs, dynamic video auto-thumbnails, and responsive preview embeds
 */

export function parseDriveFileId(url) {
  if (!url || typeof url !== 'string' || url === 'undefined' || url === 'null') return null;
  const trimmed = url.trim();

  // Pattern 1: /file/d/FILE_ID
  const match1 = trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (match1 && match1[1]) return match1[1];

  // Pattern 2: id=FILE_ID
  const match2 = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (match2 && match2[1]) return match2[1];

  // Pattern 3: googleusercontent.com/d/FILE_ID
  const match3 = trimmed.match(/googleusercontent\.com\/d\/([a-zA-Z0-9_-]+)/);
  if (match3 && match3[1]) return match3[1];

  // Pattern 4: drive.google.com/open?id=FILE_ID
  const match4 = trimmed.match(/\/open\?id=([a-zA-Z0-9_-]+)/);
  if (match4 && match4[1]) return match4[1];

  return null;
}

export function getDownloadUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const fileId = parseDriveFileId(rawUrl.trim());
  if (fileId) {
    return `https://drive.google.com/uc?export=download&id=${fileId}`;
  }
  return rawUrl.trim();
}

export function resolveMediaInfo(rawUrl, contentType = 'single') {
  if (!rawUrl || typeof rawUrl !== 'string' || rawUrl === 'undefined' || rawUrl === 'null' || !rawUrl.trim()) {
    return {
      hasMedia: false,
      url: '',
      thumbnailUrl: '',
      directUrl: '',
      embedUrl: '',
      isDrive: false,
      fileId: null,
      isVideo: contentType === 'reel',
      isCarousel: contentType === 'carousel',
    };
  }

  const trimmed = rawUrl.trim();
  const fileId = parseDriveFileId(trimmed);

  const isVideo =
    contentType === 'reel' ||
    trimmed.toLowerCase().endsWith('.mp4') ||
    trimmed.toLowerCase().endsWith('.mov') ||
    trimmed.toLowerCase().endsWith('.webm') ||
    trimmed.toLowerCase().includes('video');

  const isCarousel = contentType === 'carousel';

  if (fileId) {
    return {
      hasMedia: true,
      url: trimmed,
      fileId,
      isDrive: true,
      // High-performance direct Google CDN image stream (lh3 with size constraint)
      // Eliminates 302 redirects, cross-origin blocks, and Drive login cookies
      thumbnailUrl: `https://lh3.googleusercontent.com/d/${fileId}=w1000`,
      directUrl: `https://lh3.googleusercontent.com/d/${fileId}`,
      embedUrl: `https://drive.google.com/file/d/${fileId}/preview`,
      fallbackThumbnailUrl: `https://drive.google.com/thumbnail?id=${fileId}&sz=w1000`,
      isVideo,
      isCarousel,
    };
  }

  // Standard web URL (Unsplash, direct MP4, or cloud hosting)
  return {
    hasMedia: true,
    url: trimmed,
    fileId: null,
    isDrive: false,
    thumbnailUrl: isVideo ? '' : trimmed,
    directUrl: trimmed,
    embedUrl: trimmed,
    isVideo,
    isCarousel,
  };
}


/**
 * Resolves brand avatar URLs, routing hotlink-protected / expiring Instagram CDN URLs
 * through the Backend image proxy with automatic unavatar.io fallback.
 */
export function resolveAvatarUrl(avatarUrl, handle = '') {
  const cleanHandle = String(handle || '').replace(/^@+/, '').trim();
  const trimmed = typeof avatarUrl === 'string' ? avatarUrl.trim() : '';
  const shouldProxy =
    !trimmed || /cdninstagram\.com|fbcdn\.net|unavatar\.io/i.test(trimmed);

  if (shouldProxy && (trimmed || cleanHandle)) {
    const backendBase = (import.meta.env.VITE_BACKEND_URL || import.meta.env.VITE_API_URL || '')
      .trim()
      .replace(/\/+$/, '');
    const apiBase = backendBase
      ? backendBase.endsWith('/api')
        ? backendBase
        : `${backendBase}/api`
      : import.meta.env.PROD
      ? '/api'
      : 'http://localhost:5000/api';
    const params = new URLSearchParams();
    if (trimmed) params.set('url', trimmed);
    if (cleanHandle) params.set('handle', cleanHandle);
    return `${apiBase}/instagram/image-proxy?${params.toString()}`;
  }
  return trimmed;
}
