import type { Request, Response, NextFunction } from 'express';

interface Bucket {
  count: number;
  resetAt: number;
}

/**
 * Memory-bounded fixed-window rate limiter suitable for single-instance protection
 * alongside upstream Cloud Armor / CDN rate limiting at 200k+ scale.
 */
export function createRateLimiter(opts: {
  windowMs: number;
  max: number;
  maxBuckets?: number;
  message?: string;
}) {
  const maxBuckets = opts.maxBuckets ?? 50000;
  const buckets = new Map<string, Bucket>();

  const prune = (now: number) => {
    for (const [k, b] of buckets) {
      if (now >= b.resetAt) buckets.delete(k);
    }
    if (buckets.size > maxBuckets) {
      const drop = buckets.size - maxBuckets;
      let removed = 0;
      for (const k of buckets.keys()) {
        buckets.delete(k);
        if (++removed >= drop) break;
      }
    }
  };

  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    if (buckets.size > maxBuckets * 0.9) prune(now);

    const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    const key = forwarded || req.ip || 'unknown';
    const existing = buckets.get(key);

    if (!existing || now >= existing.resetAt) {
      buckets.set(key, { count: 1, resetAt: now + opts.windowMs });
      res.setHeader('X-RateLimit-Limit', String(opts.max));
      res.setHeader('X-RateLimit-Remaining', String(opts.max - 1));
      next();
      return;
    }

    existing.count += 1;
    res.setHeader('X-RateLimit-Limit', String(opts.max));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, opts.max - existing.count)));

    if (existing.count > opts.max) {
      const retryAfter = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfter));
      res.status(429).json({
        error: opts.message || 'Too many requests. Please wait a moment and try again.',
      });
      return;
    }

    next();
  };
}
