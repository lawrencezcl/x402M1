// backend/tests/unit/middleware/rate-limit.test.ts
import { RateLimiter } from '../../../src/middleware/rate-limit';
import { Request, Response, NextFunction } from 'express';

describe('RateLimiter', () => {
  let rateLimiter: RateLimiter;
  let mockReq: Partial<Request>;
  let mockRes: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    rateLimiter = new RateLimiter();
    mockReq = {
      ip: '192.168.1.1',
      headers: {},
    };
    mockRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
      setHeader: jest.fn(),
    };
    mockNext = jest.fn();
  });

  describe('ipLimit', () => {
    it('should allow requests within limit', async () => {
      const middleware = rateLimiter.ipLimit(5);

      for (let i = 0; i < 5; i++) {
        await middleware(mockReq as Request, mockRes as Response, mockNext);
      }

      expect(mockNext).toHaveBeenCalledTimes(5);
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should block requests exceeding limit', async () => {
      const middleware = rateLimiter.ipLimit(3);

      // Allow first 3 requests
      for (let i = 0; i < 3; i++) {
        await middleware(mockReq as Request, mockRes as Response, mockNext);
      }

      // 4th request should be blocked
      await middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(429);
      expect(mockNext).toHaveBeenCalledTimes(3);
    });

    it('should track different IPs separately', async () => {
      const middleware = rateLimiter.ipLimit(2);

      const req1: Partial<Request> = { ip: '192.168.1.1', headers: {} };
      const req2: Partial<Request> = { ip: '192.168.1.2', headers: {} };

      const res2: Partial<Response> = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn().mockReturnThis(),
        setHeader: jest.fn(),
      };
      const next2 = jest.fn();

      // IP1 makes 2 requests
      await middleware(req1 as Request, mockRes as Response, mockNext);
      await middleware(req1 as Request, mockRes as Response, mockNext);

      // IP2 should still be allowed
      await middleware(req2 as Request, res2 as Response, next2);

      expect(mockNext).toHaveBeenCalledTimes(2);
      expect(next2).toHaveBeenCalledTimes(1);
    });

    it('should include retry-after header when blocked', async () => {
      const middleware = rateLimiter.ipLimit(2);

      await middleware(mockReq as Request, mockRes as Response, mockNext);
      await middleware(mockReq as Request, mockRes as Response, mockNext);
      await middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.setHeader).toHaveBeenCalledWith(
        'Retry-After',
        expect.any(String)
      );
    });
  });

  describe('agentLimit', () => {
    beforeEach(() => {
      mockReq = {
        ip: '192.168.1.1',
        headers: {
          'x-payment': JSON.stringify({
            payload: {
              from: '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199',
              to: '0x0000000000000000000000000000000000000000',
              value: '0',
              nonce: '0x123',
              expiresIn: 300,
            },
            signature: '0xabc',
          }),
        },
      };
    });

    it('should allow requests within limit for agent', async () => {
      const middleware = rateLimiter.agentLimit(10);

      for (let i = 0; i < 10; i++) {
        await middleware(mockReq as Request, mockRes as Response, mockNext);
      }

      expect(mockNext).toHaveBeenCalledTimes(10);
    });

    it('should block requests exceeding limit for agent', async () => {
      const middleware = rateLimiter.agentLimit(3);

      for (let i = 0; i < 3; i++) {
        await middleware(mockReq as Request, mockRes as Response, mockNext);
      }

      await middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(429);
      expect(mockNext).toHaveBeenCalledTimes(3);
    });

    it('should fall back to no limit when agent address is missing', async () => {
      const middleware = rateLimiter.agentLimit(2);

      delete (mockReq.headers as any)['x-payment'];

      await middleware(mockReq as Request, mockRes as Response, mockNext);
      await middleware(mockReq as Request, mockRes as Response, mockNext);
      await middleware(mockReq as Request, mockRes as Response, mockNext);

      // Should allow all requests when no agent is identified
      expect(mockNext).toHaveBeenCalledTimes(3);
    });

    it('should track different agents separately', async () => {
      const middleware = rateLimiter.agentLimit(2);

      const req1: Partial<Request> = {
        ip: '192.168.1.1',
        headers: {
          'x-payment': JSON.stringify({
            payload: {
              from: '0x1111111111111111111111111111111111111111',
              to: '0x0000000000000000000000000000000000000000',
              value: '0',
              nonce: '0x123',
              expiresIn: 300,
            },
            signature: '0xabc',
          }),
        },
      };
      const req2: Partial<Request> = {
        ip: '192.168.1.1',
        headers: {
          'x-payment': JSON.stringify({
            payload: {
              from: '0x2222222222222222222222222222222222222222',
              to: '0x0000000000000000000000000000000000000000',
              value: '0',
              nonce: '0x123',
              expiresIn: 300,
            },
            signature: '0xabc',
          }),
        },
      };

      const res2: Partial<Response> = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn().mockReturnThis(),
        setHeader: jest.fn(),
      };
      const next2 = jest.fn();

      await middleware(req1 as Request, mockRes as Response, mockNext);
      await middleware(req1 as Request, mockRes as Response, mockNext);
      await middleware(req2 as Request, res2 as Response, next2);

      expect(mockNext).toHaveBeenCalledTimes(2);
      expect(next2).toHaveBeenCalledTimes(1);
    });
  });

  describe('paymentLimit', () => {
    it('should use agentLimit with default of 10 requests', async () => {
      const middleware = rateLimiter.paymentLimit();

      mockReq.headers = {
        'x-payment': JSON.stringify({
          payload: {
            from: '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199',
            to: '0x0000000000000000000000000000000000000000',
            value: '0',
            nonce: '0x123',
            expiresIn: 300,
          },
          signature: '0xabc',
        }),
      };

      for (let i = 0; i < 10; i++) {
        await middleware(mockReq as Request, mockRes as Response, mockNext);
      }

      expect(mockNext).toHaveBeenCalledTimes(10);
    });

    it('should allow custom max requests', async () => {
      const middleware = rateLimiter.paymentLimit(5);

      mockReq.headers = {
        'x-payment': JSON.stringify({
          payload: {
            from: '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199',
            to: '0x0000000000000000000000000000000000000000',
            value: '0',
            nonce: '0x123',
            expiresIn: 300,
          },
          signature: '0xabc',
        }),
      };

      for (let i = 0; i < 5; i++) {
        await middleware(mockReq as Request, mockRes as Response, mockNext);
      }

      expect(mockNext).toHaveBeenCalledTimes(5);
    });
  });
});
