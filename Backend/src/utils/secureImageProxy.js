import https from 'node:https';
import dns from 'node:dns';
import net from 'node:net';

// Exact approved hosts for media proxy
export const ALLOWED_PROXY_HOSTS = Object.freeze([
  'lh3.googleusercontent.com',
  'lh4.googleusercontent.com',
  'lh5.googleusercontent.com',
  'lh6.googleusercontent.com',
  'googleusercontent.com',
  'drive.google.com',
  'docs.google.com',
  'scontent.cdninstagram.com',
  'instagram.com',
  'www.instagram.com',
]);

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB limit
const TIMEOUT_MS = 8000; // 8 seconds overall timeout

/**
 * Validates if an IPv4 address is globally routable unicast.
 * Rejects private, loopback, link-local, carrier-grade NAT, multicast, and reserved ranges.
 */
export function isPublicIPv4(ip) {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((p) => isNaN(p) || p < 0 || p > 255)) {
    return false;
  }

  const [b0, b1] = parts;

  // 0.0.0.0/8 (Current network)
  if (b0 === 0) return false;
  // 10.0.0.0/8 (Private)
  if (b0 === 10) return false;
  // 100.64.0.0/10 (Carrier-grade NAT 100.64.0.0 - 100.127.255.255)
  if (b0 === 100 && b1 >= 64 && b1 <= 127) return false;
  // 127.0.0.0/8 (Loopback)
  if (b0 === 127) return false;
  // 169.254.0.0/16 (Link-local & AWS/GCP/Azure Metadata: 169.254.169.254)
  if (b0 === 169 && b1 === 254) return false;
  // 172.16.0.0/12 (Private 172.16.0.0 - 172.31.255.255)
  if (b0 === 172 && b1 >= 16 && b1 <= 31) return false;
  // 192.0.0.0/24 (IETF Protocol Assignments)
  if (b0 === 192 && b1 === 0 && parts[2] === 0) return false;
  // 192.0.2.0/24 (TEST-NET-1)
  if (b0 === 192 && b1 === 0 && parts[2] === 2) return false;
  // 192.168.0.0/16 (Private)
  if (b0 === 192 && b1 === 168) return false;
  // 198.18.0.0/15 (Benchmarking 198.18.0.0 - 198.19.255.255)
  if (b0 === 198 && (b1 === 18 || b1 === 19)) return false;
  // 198.51.100.0/24 (TEST-NET-2)
  if (b0 === 198 && b1 === 51 && parts[2] === 100) return false;
  // 203.0.113.0/24 (TEST-NET-3)
  if (b0 === 203 && b1 === 0 && parts[2] === 113) return false;
  // 224.0.0.0/4 (Multicast 224.0.0.0 - 239.255.255.255)
  if (b0 >= 224 && b0 <= 239) return false;
  // 240.0.0.0/4 (Reserved 240.0.0.0 - 255.255.255.254)
  if (b0 >= 240) return false;

  return true;
}

/**
 * Validates if an IPv6 address is globally routable unicast.
 * Normalizes IPv4-mapped IPv6 to IPv4 before classification.
 */
export function isPublicIPv6(ip) {
  const normalized = ip.toLowerCase().trim();

  // IPv4-mapped IPv6: ::ffff:a.b.c.d
  if (normalized.startsWith('::ffff:') || normalized.startsWith('0:0:0:0:0:ffff:')) {
    const lastColon = normalized.lastIndexOf(':');
    const potentialIpv4 = normalized.substring(lastColon + 1);
    if (net.isIPv4(potentialIpv4)) {
      return isPublicIPv4(potentialIpv4);
    }
    return false;
  }

  // Loopback (::1)
  if (normalized === '::1' || normalized === '0:0:0:0:0:0:0:1') return false;
  // Unspecified (::)
  if (normalized === '::' || normalized === '0:0:0:0:0:0:0:0') return false;
  // Unique Local (fc00::/7 -> starts with fc or fd)
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) return false;
  // Link-Local (fe80::/10 -> starts with fe8, fe9, fea, feb)
  if (
    normalized.startsWith('fe8') ||
    normalized.startsWith('fe9') ||
    normalized.startsWith('fea') ||
    normalized.startsWith('feb')
  ) {
    return false;
  }
  // Multicast (ff00::/8)
  if (normalized.startsWith('ff')) return false;
  // Documentation (2001:db8::/32)
  if (normalized.startsWith('2001:db8') || normalized.startsWith('2001:0db8')) return false;

  return true;
}

/**
 * Resolves hostname and verifies that all resolved addresses are public.
 * Returns the first validated IP address and its family.
 */
export async function resolveAndValidateHostname(hostname) {
  const addresses = await dns.promises.lookup(hostname, { all: true });

  if (!addresses || addresses.length === 0) {
    throw new Error(`DNS resolution failed for ${hostname}`);
  }

  for (const item of addresses) {
    const isPublic = item.family === 4 ? isPublicIPv4(item.address) : isPublicIPv6(item.address);
    if (!isPublic) {
      throw new Error(`SSRF Blocked: Address ${item.address} for host ${hostname} is not a public routable IP.`);
    }
  }

  return addresses[0];
}

/**
 * Validates magic bytes for allowed image formats: PNG, JPEG, WebP, GIF.
 * Strictly rejects SVG and malformed binary files.
 */
export function detectSafeImageType(buffer) {
  if (!buffer || buffer.length < 12) {
    return null;
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // GIF: GIF87a (47 49 46 38 37 61) or GIF89a (47 49 46 38 39 61)
  if (
    buffer[0] === 0x47 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x38 &&
    (buffer[4] === 0x37 || buffer[4] === 0x39) &&
    buffer[5] === 0x61
  ) {
    return 'image/gif';
  }

  // WebP: RIFF....WEBP (52 49 46 46 at 0, 57 45 42 50 at 8)
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return 'image/webp';
  }

  return null;
}

/**
 * Fetches an image securely through a pinned HTTPS socket.
 * Enforces exact allowlist, public IP validation, no redirects, size limits, and magic byte validation.
 */
export async function fetchSecureImage(rawUrl) {
  let parsedUrl;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    throw new Error('Invalid URL format');
  }

  if (parsedUrl.protocol !== 'https:') {
    throw new Error('SSRF Blocked: HTTPS scheme is required');
  }

  if (parsedUrl.port && parsedUrl.port !== '443') {
    throw new Error('SSRF Blocked: Port 443 is required');
  }

  if (parsedUrl.username || parsedUrl.password) {
    throw new Error('SSRF Blocked: Userinfo in URL is forbidden');
  }

  const hostname = parsedUrl.hostname.toLowerCase();

  // Exact allowlist check (no arbitrary suffix matching)
  if (!ALLOWED_PROXY_HOSTS.includes(hostname)) {
    throw new Error(`SSRF Blocked: Host '${hostname}' is not in the approved media allowlist.`);
  }

  // Resolve and validate DNS against private/loopback/cloud-metadata ranges
  const validatedTarget = await resolveAndValidateHostname(hostname);
  const pinnedAddress = validatedTarget.address;
  const addressFamily = validatedTarget.family;

  // Custom Agent that pins socket connection to validated IP while preserving TLS SNI
  const customAgent = new https.Agent({
    keepAlive: false,
    lookup: (host, options, callback) => {
      if (typeof options === 'function') {
        callback = options;
        options = {};
      }
      if (options && options.all) {
        callback(null, [{ address: pinnedAddress, family: addressFamily }]);
      } else {
        callback(null, pinnedAddress, addressFamily);
      }
    },
  });

  return new Promise((resolve, reject) => {
    let timer = null;
    let byteCount = 0;
    const chunks = [];

    const cleanup = () => {
      if (timer) clearTimeout(timer);
      customAgent.destroy();
    };

    const reqOptions = {
      hostname: hostname, // Preserves TLS SNI & Host header
      port: 443,
      path: parsedUrl.pathname + parsedUrl.search,
      method: 'GET',
      agent: customAgent,
      headers: {
        'User-Agent': 'DeltaContentManager/2.1 (SecureImageProxy)',
        Accept: 'image/png,image/jpeg,image/webp,image/gif',
      },
    };

    const clientReq = https.request(reqOptions, (res) => {
      // Disallow HTTP redirects (301, 302, 303, 307, 308) to prevent SSRF bypass
      if (res.statusCode >= 300 && res.statusCode < 400) {
        cleanup();
        clientReq.destroy();
        return reject(new Error(`SSRF Blocked: Upstream attempted HTTP redirect (${res.statusCode})`));
      }

      if (res.statusCode !== 200) {
        cleanup();
        clientReq.destroy();
        return reject(new Error(`Upstream returned HTTP ${res.statusCode}`));
      }

      const contentLengthHeader = res.headers['content-length'];
      if (contentLengthHeader && parseInt(contentLengthHeader, 10) > MAX_IMAGE_BYTES) {
        cleanup();
        clientReq.destroy();
        return reject(new Error(`Image exceeds maximum allowed size of ${MAX_IMAGE_BYTES} bytes`));
      }

      res.on('data', (chunk) => {
        byteCount += chunk.length;
        if (byteCount > MAX_IMAGE_BYTES) {
          cleanup();
          clientReq.destroy();
          return reject(new Error(`Streaming aborted: Image exceeds size limit of ${MAX_IMAGE_BYTES} bytes`));
        }
        chunks.push(chunk);
      });

      res.on('end', () => {
        cleanup();
        const buffer = Buffer.concat(chunks);
        const mimeType = detectSafeImageType(buffer);

        if (!mimeType) {
          return reject(new Error('Rejected: File is not a valid PNG, JPEG, WebP, or GIF image (SVG is strictly blocked).'));
        }

        resolve({
          buffer,
          contentType: mimeType,
          byteLength: buffer.length,
        });
      });

      res.on('error', (err) => {
        cleanup();
        reject(err);
      });
    });

    // Wall-clock deadline timer
    timer = setTimeout(() => {
      cleanup();
      clientReq.destroy(new Error(`Proxy request timed out after ${TIMEOUT_MS}ms`));
    }, TIMEOUT_MS);

    clientReq.on('error', (err) => {
      cleanup();
      reject(err);
    });

    clientReq.end();
  });
}

