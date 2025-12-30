// backend/tests/unit/controllers/listings.controller.test.ts
import { ListingsController } from '../../../src/controllers/listings.controller';
import { ListingsService } from '../../../src/services/listings.service';
import { Request, Response, NextFunction } from 'express';

// Mock the service
jest.mock('../../../src/services/listings.service');

describe('ListingsController', () => {
  let controller: ListingsController;
  let mockReq: Partial<Request>;
  let mockRes: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    controller = new ListingsController();
    mockReq = {
      params: {},
      query: {},
      body: {},
      x402Payment: undefined,
    };
    mockRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
      send: jest.fn().mockReturnThis(),
    };
    mockNext = jest.fn();
    jest.clearAllMocks();
  });

  describe('listListings', () => {
    it('should return paginated list of listings', async () => {
      const mockListings = {
        data: [
          {
            id: 'listing_001',
            resourceType: 'gpu',
            resourceName: 'NVIDIA H100',
            pricePerUnit: 10_000_000,
          },
        ],
        pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
      };

      (ListingsService.prototype.listListings as jest.Mock).mockResolvedValue(mockListings);

      await controller.listListings(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.json).toHaveBeenCalledWith(mockListings);
    });

    it('should parse query parameters correctly', async () => {
      mockReq.query = {
        page: '2',
        limit: '10',
        resourceType: 'gpu',
        minPrice: '5.0',
        maxPrice: '20.0',
        provider: '0x1234567890123456789012345678901234567890',
        available: 'true',
        sortBy: 'price',
        sortOrder: 'asc',
      };

      (ListingsService.prototype.listListings as jest.Mock).mockResolvedValue({
        data: [],
        pagination: { page: 2, limit: 10, total: 0, totalPages: 0 },
      });

      await controller.listListings(mockReq as Request, mockRes as Response, mockNext);

      expect(ListingsService.prototype.listListings).toHaveBeenCalledWith({
        page: 2,
        limit: 10,
        resourceType: 'gpu',
        minPrice: 5_000_000,
        maxPrice: 20_000_000,
        provider: '0x1234567890123456789012345678901234567890',
        available: true,
        sortBy: 'price',
        sortOrder: 'asc',
      });
    });

    it('should convert prices to micros', async () => {
      mockReq.query = { minPrice: '5.5', maxPrice: '10.25' };

      (ListingsService.prototype.listListings as jest.Mock).mockResolvedValue({
        data: [],
        pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
      });

      await controller.listListings(mockReq as Request, mockRes as Response, mockNext);

      expect(ListingsService.prototype.listListings).toHaveBeenCalledWith(
        expect.objectContaining({
          minPrice: 5_500_000,
          maxPrice: 10_250_000,
        })
      );
    });
  });

  describe('getListing', () => {
    it('should return listing by id', async () => {
      const mockListing = {
        id: 'listing_001',
        resourceType: 'gpu',
        resourceName: 'NVIDIA H100',
      };

      mockReq.params = { id: 'listing_001' };
      (ListingsService.prototype.getListing as jest.Mock).mockResolvedValue(mockListing);

      await controller.getListing(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.json).toHaveBeenCalledWith(mockListing);
    });
  });

  describe('createListing', () => {
    it('should create listing with x402 payment address', async () => {
      const mockListing = {
        id: 'listing_001',
        providerAddress: '0x1234567890123456789012345678901234567890',
        resourceType: 'gpu',
      };

      mockReq.x402Payment = {
        from: '0x1234567890123456789012345678901234567890',
        to: '0x0000000000000000000000000000000000000000',
        value: '0',
        transactionHash: '0xtxn123',
      };
      mockReq.body = {
        resourceType: 'gpu',
        resourceName: 'NVIDIA H100',
        description: 'High-end GPU',
        pricePerUnit: 10.0,
        unit: 'hour',
        quantity: 100,
      };

      (ListingsService.prototype.createListing as jest.Mock).mockResolvedValue(mockListing);

      await controller.createListing(mockReq as Request, mockRes as Response, mockNext);

      expect(ListingsService.prototype.createListing).toHaveBeenCalledWith(
        '0x1234567890123456789012345678901234567890',
        expect.objectContaining({ resourceType: 'gpu' })
      );
      expect(mockRes.status).toHaveBeenCalledWith(201);
    });

    it('should return 400 when provider address is missing', async () => {
      mockReq.body = {
        resourceType: 'gpu',
        resourceName: 'NVIDIA H100',
      };

      await controller.createListing(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: {
          code: 'MISSING_PROVIDER',
          message: 'Provider address is required',
        },
      });
    });
  });

  describe('updateListing', () => {
    it('should update listing details', async () => {
      const mockListing = {
        id: 'listing_001',
        pricePerUnit: 15_000_000,
      };

      mockReq.params = { id: 'listing_001' };
      mockReq.x402Payment = {
        from: '0x1234567890123456789012345678901234567890',
        to: '0x0000000000000000000000000000000000000000',
        value: '0',
        transactionHash: '0xtxn123',
      };
      mockReq.body = {
        pricePerUnit: 15.0,
        quantity: 150,
      };

      (ListingsService.prototype.updateListing as jest.Mock).mockResolvedValue(mockListing);

      await controller.updateListing(mockReq as Request, mockRes as Response, mockNext);

      expect(ListingsService.prototype.updateListing).toHaveBeenCalledWith(
        'listing_001',
        '0x1234567890123456789012345678901234567890',
        expect.objectContaining({
          pricePerUnit: 15_000_000,
          quantity: 150,
        })
      );
    });

    it('should convert price to micros when updating', async () => {
      const mockListing = { id: 'listing_001', pricePerUnit: 12_500_000 };

      mockReq.params = { id: 'listing_001' };
      mockReq.x402Payment = {
        from: '0x1234567890123456789012345678901234567890',
        to: '0x0000000000000000000000000000000000000000',
        value: '0',
        transactionHash: '0xtxn123',
      };
      mockReq.body = { pricePerUnit: 12.5 };

      (ListingsService.prototype.updateListing as jest.Mock).mockResolvedValue(mockListing);

      await controller.updateListing(mockReq as Request, mockRes as Response, mockNext);

      expect(ListingsService.prototype.updateListing).toHaveBeenCalledWith(
        'listing_001',
        '0x1234567890123456789012345678901234567890',
        expect.objectContaining({ pricePerUnit: 12_500_000 })
      );
    });

    it('should return 400 when provider address is missing', async () => {
      mockReq.params = { id: 'listing_001' };
      mockReq.body = { pricePerUnit: 15.0 };

      await controller.updateListing(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: {
          code: 'MISSING_PROVIDER',
          message: 'Provider address is required',
        },
      });
    });
  });

  describe('deactivateListing', () => {
    it('should deactivate listing', async () => {
      mockReq.params = { id: 'listing_001' };
      mockReq.x402Payment = {
        from: '0x1234567890123456789012345678901234567890',
        to: '0x0000000000000000000000000000000000000000',
        value: '0',
        transactionHash: '0xtxn123',
      };

      (ListingsService.prototype.deactivateListing as jest.Mock).mockResolvedValue(undefined);

      await controller.deactivateListing(mockReq as Request, mockRes as Response, mockNext);

      expect(ListingsService.prototype.deactivateListing).toHaveBeenCalledWith(
        'listing_001',
        '0x1234567890123456789012345678901234567890'
      );
      expect(mockRes.status).toHaveBeenCalledWith(204);
      expect(mockRes.send).toHaveBeenCalled();
    });

    it('should return 400 when provider address is missing', async () => {
      mockReq.params = { id: 'listing_001' };

      await controller.deactivateListing(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: {
          code: 'MISSING_PROVIDER',
          message: 'Provider address is required',
        },
      });
    });
  });

  describe('accessResource', () => {
    it('should grant access with valid payment', async () => {
      const mockAccessResult = {
        transactionId: 'txn_001',
        resourceId: 'listing_001',
        accessToken: 'access_token_123',
        buyerAddress: '0x1234567890123456789012345678901234567890',
        quantity: 2,
        createdAt: Date.now() / 1000,
        expiresAt: (Date.now() + 7200000) / 1000,
        transactionHash: '0xtxn123',
      };

      mockReq.params = { id: 'listing_001' };
      mockReq.body = { quantity: '2' };
      mockReq.x402Payment = {
        from: '0x1234567890123456789012345678901234567890',
        to: '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199',
        value: '10050000',
        transactionHash: '0xtxn123',
      };

      (ListingsService.prototype.accessResource as jest.Mock).mockResolvedValue(mockAccessResult);

      await controller.accessResource(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.json).toHaveBeenCalledWith({
        success: true,
        message: 'Resource access granted',
        transactionHash: '0xtxn123',
        resource: mockAccessResult,
      });
    });

    it('should parse quantity from body', async () => {
      const mockAccessResult = {
        transactionId: 'txn_001',
        resourceId: 'listing_001',
        accessToken: 'access_token_123',
        buyerAddress: '0x1234567890123456789012345678901234567890',
        quantity: 5,
        createdAt: Date.now() / 1000,
        expiresAt: (Date.now() + 18000000) / 1000,
        transactionHash: '0xtxn123',
      };

      mockReq.params = { id: 'listing_001' };
      mockReq.body = { quantity: '5' };
      mockReq.x402Payment = {
        from: '0x1234567890123456789012345678901234567890',
        to: '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199',
        value: '25125000',
        transactionHash: '0xtxn123',
      };

      (ListingsService.prototype.accessResource as jest.Mock).mockResolvedValue(mockAccessResult);

      await controller.accessResource(mockReq as Request, mockRes as Response, mockNext);

      expect(ListingsService.prototype.accessResource).toHaveBeenCalledWith(
        'listing_001',
        5,
        expect.any(Object)
      );
    });

    it('should default quantity to 1 when not provided', async () => {
      const mockAccessResult = {
        transactionId: 'txn_001',
        resourceId: 'listing_001',
        quantity: 1,
      };

      mockReq.params = { id: 'listing_001' };
      mockReq.body = {};
      mockReq.x402Payment = {
        from: '0x1234567890123456789012345678901234567890',
        to: '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199',
        value: '5025000',
        transactionHash: '0xtxn123',
      };

      (ListingsService.prototype.accessResource as jest.Mock).mockResolvedValue(mockAccessResult);

      await controller.accessResource(mockReq as Request, mockRes as Response, mockNext);

      expect(ListingsService.prototype.accessResource).toHaveBeenCalledWith(
        'listing_001',
        1,
        expect.any(Object)
      );
    });

    it('should return 402 when x402 payment is missing', async () => {
      mockReq.params = { id: 'listing_001' };
      mockReq.body = { quantity: '2' };
      mockReq.x402Payment = undefined;

      await controller.accessResource(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(402);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: {
          code: 'PAYMENT_REQUIRED',
          message: 'x402 payment is required to access this resource',
        },
      });
    });
  });

  describe('calculatePrice', () => {
    it('should return price calculation', async () => {
      const mockPriceCalc = {
        basePrice: 10.0,
        platformFee: 0.05,
        totalPrice: 10.05,
        pricePerUnit: 5.0,
        unit: 'hour',
      };

      mockReq.params = { id: 'listing_001' };
      mockReq.body = { quantity: '2' };

      (ListingsService.prototype.calculatePrice as jest.Mock).mockResolvedValue(mockPriceCalc);

      await controller.calculatePrice(mockReq as Request, mockRes as Response, mockNext);

      expect(ListingsService.prototype.calculatePrice).toHaveBeenCalledWith('listing_001', 2);
      expect(mockRes.json).toHaveBeenCalledWith(mockPriceCalc);
    });

    it('should default quantity to 1 when not provided', async () => {
      const mockPriceCalc = {
        basePrice: 5.0,
        platformFee: 0.025,
        totalPrice: 5.025,
        pricePerUnit: 5.0,
        unit: 'hour',
      };

      mockReq.params = { id: 'listing_001' };
      mockReq.body = {};

      (ListingsService.prototype.calculatePrice as jest.Mock).mockResolvedValue(mockPriceCalc);

      await controller.calculatePrice(mockReq as Request, mockRes as Response, mockNext);

      expect(ListingsService.prototype.calculatePrice).toHaveBeenCalledWith('listing_001', 1);
    });
  });
});
