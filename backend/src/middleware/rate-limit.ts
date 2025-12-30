// backend/src/middleware/rate-limit.ts
import { Request, Response, NextFunction } from 'express';
import { TooManyRequestsError } from '../utils/errors';
import { config } from '../config';

// Simple in-memory rate limiter (for production, use Redis-based solution)
interface RateLimitEntry {
  count: number;
  resetTime: number;
}

const ipStore = new Map<string, RateLimitEntry>();
const agentStore = new Map<string, RateLimitEntry>();

export class RateLimiter {
  private readonly windowMs: number;
  private readonly maxRequests: number;

  constructor() {
    this.windowMs = config.RATE_LIMIT_WINDOW_MS;
    this.maxRequests = config.RATE_LIMIT_MAX_REQUESTS;
  }

  /**
   * Cleanup expired entries
   */
  private cleanup(store: Map<string, RateLimitEntry>): void {
    const now = Date.now();
    for (const [key, entry] of store.entries()) {
      if (now > entry.resetTime) {
        store.delete(key);
      }
    }
  }

  /**
   * Check and update rate limit
   */
  private checkLimit(
    store: Map<string, RateLimitEntry>,
    key: string,
    maxRequests?: number
  ): void {
    this.cleanup(store);

    const now = Date.now();
    const entry = store.get(key);

    if (!entry || now > entry.resetTime) {
      store.set(key, {
        count: 1,
        resetTime: now + this.windowMs,
      });
      return;
    }

    const max = maxRequests || this.maxRequests;
    if (entry.count >= max) {
      const retryAfter = entry.resetTime - now;
      throw new TooManyRequestsError(retryAfter);
    }

    entry.count++;
  }

  /**
   * IP-based rate limiting middleware
   */
  ipLimit = (maxRequests?: number) => {
    return (req: Request, res: Response, next: NextFunction): void => {
      try {
        const ip = req.ip || req.socket.remoteAddress || 'unknown';
        this.checkLimit(ipStore, ip, maxRequests);
        next();
      } catch (error) {
        if (error instanceof TooManyRequestsError) {
          const retryAfter = error.retryAfter ?? 0;
          res.setHeader('Retry-After', Math.ceil(retryAfter / 1000).toString());
          res.status(429).json({
            error: {
              code: 'TOO_MANY_REQUESTS',
              message: error.message,
              retryAfter,
            },
          });
        } else {
          next(error);
        }
      }
    };
  };

  /**
   * Extract agent address from request
   */
  private extractAgentAddress(req: Request): string | null {
    // Try to get from payment header
    if (req.headers['x-payment']) {
      try {
        const payment = JSON.parse(req.headers['x-payment'] as string);
        return payment.payload?.from || null;
      } catch {
        return null;
      }
    }

    // Try other auth methods
    return null;
  }

  /**
   * Agent-specific rate limiting middleware
   */
  agentLimit = (maxRequests?: number) => {
    return (req: Request, res: Response, next: NextFunction): void => {
      const agentAddress = this.extractAgentAddress(req);

      if (!agentAddress) {
        return next(); // No rate limit if no agent identified
      }

      try {
        this.checkLimit(agentStore, agentAddress, maxRequests);
        next();
      } catch (error) {
        if (error instanceof TooManyRequestsError) {
          const retryAfter = error.retryAfter ?? 0;
          res.setHeader('Retry-After', Math.ceil(retryAfter / 1000).toString());
          res.status(429).json({
            error: {
              code: 'TOO_MANY_REQUESTS',
              message: error.message,
              retryAfter,
            },
          });
        } else {
          next(error);
        }
      }
    };
  };

  /**
   * Stricter rate limiting for payment endpoints
   */
  paymentLimit = (maxRequests: number = 10) => {
    return this.agentLimit(maxRequests);
  };
}

// Export singleton instance
export const rateLimiter = new RateLimiter();
