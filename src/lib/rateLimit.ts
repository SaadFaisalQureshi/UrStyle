import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { logServerError } from "./apiErrorCore.ts";

// Sliding-window rate limiter for sensitive API routes.
// Uses Upstash Redis when UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are set;
// falls back to an in-memory store for local/single-instance environments.

interface RateLimitRecord {
  timestamps: number[];
}

const rateLimitStore = new Map<string, RateLimitRecord>();
const upstashLimiters = new Map<string, Ratelimit>();

// Clean up stale in-memory entries every 5 minutes
if (typeof setInterval !== "undefined") {
  const cleanup = setInterval(() => {
    const now = Date.now();
    rateLimitStore.forEach((record: RateLimitRecord, key: string) => {
      record.timestamps = record.timestamps.filter((ts: number) => now - ts < 60_000);
      if (record.timestamps.length === 0) {
        rateLimitStore.delete(key);
      }
    });
  }, 300_000);
  cleanup.unref?.();
}

export interface RateLimitOptions {
  limit: number;    // Maximum allowed requests
  windowMs: number; // Window in milliseconds (e.g. 60,000 for 1 minute)
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetMs: number;
}

function getUpstashLimiter(options: RateLimitOptions): Ratelimit | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    return null;
  }

  const windowSec = Math.max(1, Math.ceil(options.windowMs / 1000));
  const cacheKey = `${options.limit}:${windowSec}`;
  const existing = upstashLimiters.get(cacheKey);
  if (existing) {
    return existing;
  }

  const redis = new Redis({ url, token });
  const limiter = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(options.limit, `${windowSec} s`),
    prefix: "styleos:ratelimit",
  });
  upstashLimiters.set(cacheKey, limiter);
  return limiter;
}

function checkInMemoryRateLimit(
  identifier: string,
  options: RateLimitOptions
): RateLimitResult {
  const now = Date.now();
  const record = rateLimitStore.get(identifier) || { timestamps: [] };

  record.timestamps = record.timestamps.filter((ts: number) => now - ts < options.windowMs);

  if (record.timestamps.length >= options.limit) {
    const oldest = record.timestamps[0];
    const resetMs = options.windowMs - (now - oldest);
    return { allowed: false, remaining: 0, resetMs: Math.max(0, resetMs) };
  }

  record.timestamps.push(now);
  rateLimitStore.set(identifier, record);

  return {
    allowed: true,
    remaining: options.limit - record.timestamps.length,
    resetMs: options.windowMs,
  };
}

export async function checkRateLimit(
  identifier: string,
  options: RateLimitOptions = { limit: 30, windowMs: 60_000 }
): Promise<RateLimitResult> {
  const upstash = getUpstashLimiter(options);
  if (upstash) {
    try {
      const res = await upstash.limit(identifier);
      return {
        allowed: res.success,
        remaining: res.remaining,
        resetMs: Math.max(0, res.reset - Date.now()),
      };
    } catch (err) {
      logServerError("Distributed rate limit check failed", err);
    }
  }

  return checkInMemoryRateLimit(identifier, options);
}
