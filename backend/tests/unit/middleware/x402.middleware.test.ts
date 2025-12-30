// backend/tests/unit/middleware/x402.middleware.test.ts
import { X402Middleware } from '../../../src/middleware/x402.middleware';
import { Request, Response, NextFunction } from 'express';
import axios from 'axios';

// Mock axios
jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

// Mock config
jest.mock('../../../src/config', () => ({
  config: {
    FACILITATOR_URL: 'http://localhost:4000',
    NETWORK: 'movement-testnet',
    USDC_ADDRESS: '0x036CbD53842c5426634e7929541eC2318f3dCF7e',
  },
}));

describe('X402Middleware', () => {
  let middleware: X402Middleware;
  let mockReq: Partial<Request>;
  let mockRes: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    middleware = new X402Middleware();
    mockReq = {
      params: {},
      body: {},
      headers: {},
    };
    mockRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
    mockNext = jest.fn();
    jest.clearAllMocks();
  });

  describe('requirePayment', () => {
    it('should send 402 response when payment header is missing', async () => {
      mockReq.params = { id: 'listing_123' };
      mockReq.body = { quantity: '2' };

      await middleware.requirePayment(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(402);
      expect(mockRes.json).toHaveBeenCalled();
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should call next when payment is verified successfully', async () => {
      const paymentPayload = {
        payload: {
          from: '0x1234567890123456789012345678901234567890',
          to: '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199',
          value: '10050000',
          nonce: '0x123',
          expiresIn: 300,
        },
        signature: '0xabc123',
      };

      mockReq.headers = {
        'x-payment': JSON.stringify(paymentPayload),
      };

      mockedAxios.post.mockResolvedValueOnce({
        data: {
          valid: true,
          transactionHash: '0xtxn123',
        },
      });

      await middleware.requirePayment(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockReq.x402Payment).toEqual({
        from: paymentPayload.payload.from,
        to: paymentPayload.payload.to,
        value: paymentPayload.payload.value,
        transactionHash: '0xtxn123',
      });
    });

    it('should return 402 when payment verification fails', async () => {
      const paymentPayload = {
        payload: {
          from: '0x1234567890123456789012345678901234567890',
          to: '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199',
          value: '10050000',
          nonce: '0x123',
          expiresIn: 300,
        },
        signature: '0xabc123',
      };

      mockReq.headers = {
        'x-payment': JSON.stringify(paymentPayload),
      };

      mockedAxios.post.mockResolvedValueOnce({
        data: {
          valid: false,
          error: 'Invalid signature',
        },
      });

      await middleware.requirePayment(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(402);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: 'Payment verification failed',
        details: 'Invalid signature',
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return 402 when facilitator is unavailable', async () => {
      const paymentPayload = {
        payload: {
          from: '0x1234567890123456789012345678901234567890',
          to: '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199',
          value: '10050000',
          nonce: '0x123',
          expiresIn: 300,
        },
        signature: '0xabc123',
      };

      mockReq.headers = {
        'x-payment': JSON.stringify(paymentPayload),
      };

      mockedAxios.post.mockRejectedValueOnce({
        response: {
          data: {
            message: 'Facilitator timeout',
          },
        },
      });

      await middleware.requirePayment(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(402);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: 'Payment verification failed',
        details: 'Verification failed',
      });
    });

    it('should return 402 for invalid payment format', async () => {
      mockReq.headers = {
        'x-payment': 'invalid-json{',
      };

      await middleware.requirePayment(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(402);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: 'Invalid payment format',
      });
    });

    it('should include payment requirements in 402 response', async () => {
      mockReq.params = { id: 'listing_123' };
      mockReq.body = { quantity: '2' };

      await middleware.requirePayment(mockReq as Request, mockRes as Response, mockNext);

      const responseArg = (mockRes.json as jest.Mock).mock.calls[0][0];
      expect(responseArg).toMatchObject({
        x402Version: 1,
        accepts: expect.arrayContaining([
          expect.objectContaining({
            kind: 'exact',
            network: 'movement-testnet',
            asset: '0x036CbD53842c5426634e7929541eC2318f3dCF7e',
            expiresIn: 300,
          }),
        ]),
      });
    });

    it('should calculate price based on quantity', async () => {
      mockReq.params = { id: 'listing_123' };
      mockReq.body = { quantity: '5' };

      await middleware.requirePayment(mockReq as Request, mockRes as Response, mockNext);

      const responseArg = (mockRes.json as jest.Mock).mock.calls[0][0];
      const accepts = responseArg.accepts[0];

      // Base: $10 * 5 = $50, fee: $0.25, total: $50.25 in micros
      const expectedAmount = 50.25 * 1000000;
      expect(parseInt(accepts.amount)).toBeCloseTo(expectedAmount, -3);
    });
  });

  describe('send402Response', () => {
    it('should generate unique nonce for each request', async () => {
      mockReq.params = { id: 'listing_123' };
      mockReq.body = { quantity: '1' };

      await middleware.requirePayment(mockReq as Request, mockRes as Response, mockNext);

      const response1 = (mockRes.json as jest.Mock).mock.calls[0][0];
      const nonce1 = response1.accepts[0].nonce;

      mockRes.json = jest.fn().mockReturnThis();
      await middleware.requirePayment(mockReq as Request, mockRes as Response, mockNext);

      const response2 = (mockRes.json as jest.Mock).mock.calls[0][0];
      const nonce2 = response2.accepts[0].nonce;

      expect(nonce1).not.toBe(nonce2);
    });

    it('should include metadata in payment requirements', async () => {
      mockReq.params = { id: 'listing_123' };
      mockReq.body = { quantity: '3' };

      await middleware.requirePayment(mockReq as Request, mockRes as Response, mockNext);

      const responseArg = (mockRes.json as jest.Mock).mock.calls[0][0];
      const metadata = responseArg.accepts[0].metadata;

      expect(metadata).toEqual({
        resourceId: 'listing_123',
        quantity: 3,
        unit: 'hour',
        basePrice: expect.any(Number),
        platformFee: expect.any(Number),
      });
    });
  });

  describe('calculatePrice', () => {
    it('should throw error when resource ID is missing', async () => {
      mockReq.params = {};
      mockReq.body = { quantity: '2' };

      await middleware.requirePayment(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(500);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: 'Failed to generate payment requirements',
      });
    });
  });

  describe('verifyPayment', () => {
    it('should call facilitator verify endpoint', async () => {
      const paymentPayload = {
        payload: {
          from: '0x1234567890123456789012345678901234567890',
          to: '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199',
          value: '10050000',
          nonce: '0x123',
          expiresIn: 300,
        },
        signature: '0xabc123',
      };

      mockReq.headers = {
        'x-payment': JSON.stringify(paymentPayload),
      };

      mockedAxios.post.mockResolvedValueOnce({
        data: {
          valid: true,
          transactionHash: '0xtxn456',
        },
      });

      await middleware.requirePayment(mockReq as Request, mockRes as Response, mockNext);

      expect(mockedAxios.post).toHaveBeenCalledWith(
        'http://localhost:4000/api/v1/verify',
        {
          payment: paymentPayload,
          signature: paymentPayload.signature,
        },
        { timeout: 10000 }
      );
    });

    it('should handle axios errors gracefully', async () => {
      const paymentPayload = {
        payload: {
          from: '0x1234567890123456789012345678901234567890',
          to: '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199',
          value: '10050000',
          nonce: '0x123',
          expiresIn: 300,
        },
        signature: '0xabc123',
      };

      mockReq.headers = {
        'x-payment': JSON.stringify(paymentPayload),
      };

      mockedAxios.post.mockRejectedValueOnce(new Error('Network error'));

      await middleware.requirePayment(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(402);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: 'Payment verification failed',
        details: 'Verification failed',
      });
    });
  });

  describe('generateNonce', () => {
    it('should generate nonce with 0x prefix', async () => {
      mockReq.params = { id: 'listing_123' };
      mockReq.body = { quantity: '1' };

      await middleware.requirePayment(mockReq as Request, mockRes as Response, mockNext);

      const responseArg = (mockRes.json as jest.Mock).mock.calls[0][0];
      const nonce = responseArg.accepts[0].nonce;

      expect(nonce).toMatch(/^0x/);
    });

    it('should generate unique nonces over time', async () => {
      mockReq.params = { id: 'listing_123' };
      mockReq.body = { quantity: '1' };

      const nonces: string[] = [];
      for (let i = 0; i < 10; i++) {
        mockRes.json = jest.fn().mockReturnThis();
        await middleware.requirePayment(mockReq as Request, mockRes as Response, mockNext);
        const responseArg = (mockRes.json as jest.Mock).mock.calls[0][0];
        nonces.push(responseArg.accepts[0].nonce);
        await new Promise(resolve => setTimeout(resolve, 10)); // Small delay
      }

      const uniqueNonces = new Set(nonces);
      expect(uniqueNonces.size).toBe(10);
    });
  });
});
