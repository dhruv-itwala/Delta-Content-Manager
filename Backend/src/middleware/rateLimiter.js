const memoryStore = new Map();

/**
 * Sliding Window Rate Limiter for Authentication Endpoints.
 * Default: 5 failed attempts per 15 minutes window per IP + identifier.
 */
export function createLoginRateLimiter(options = {}) {
  const windowSeconds = options.windowSeconds || 900;
  const maxAttempts = options.maxAttempts || 5;

  return async (req, res, next) => {
    const ip = req.ip || req.connection?.remoteAddress || '127.0.0.1';
    const identifier = String(req.body?.email || req.body?.username || req.body?.refreshToken || 'global').toLowerCase();
    const key = `ratelimit:login:${ip}:${identifier}`;

    const entry = memoryStore.get(key);
    const now = Date.now();
    if (entry && now < entry.expiresAt) {
      if (entry.count >= maxAttempts) {
        const retryAfter = Math.ceil((entry.expiresAt - now) / 1000);
        res.setHeader('Retry-After', retryAfter);
        return res.status(429).json({
          success: false,
          message: `Too many login attempts. Account temporarily locked for security. Please try again in ${Math.ceil(retryAfter / 60)} minutes.`,
          retryAfterSeconds: retryAfter,
        });
      }
    }

    const originalJson = res.json.bind(res);
    res.json = function (data) {
      if (res.statusCode === 401 || res.statusCode === 403) {
        const cur = memoryStore.get(key);
        const count = cur && Date.now() < cur.expiresAt ? cur.count + 1 : 1;
        memoryStore.set(key, { count, expiresAt: Date.now() + windowSeconds * 1000 });
      } else if (res.statusCode === 200) {
        memoryStore.delete(key);
      }
      return originalJson(data);
    };

    next();
  };
}

export const loginRateLimiter = createLoginRateLimiter({ maxAttempts: 5, windowSeconds: 900 });
export default loginRateLimiter;
