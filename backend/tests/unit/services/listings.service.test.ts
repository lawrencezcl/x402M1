// backend/tests/unit/services/listings.service.test.ts
import { ListingsService } from '../../../src/services/listings.service';
import { AgentsService } from '../../../src/services/agents.service';
import { ListingNotFoundError, UnauthorizedError } from '../../../src/utils/errors';
import type { CreateListingInput } from '../../../src/types/listing.types';

describe('ListingsService', () => {
  let listingsService: ListingsService;
  let agentsService: AgentsService;
  let providerAddress: string;

  beforeEach(async () => {
    listingsService = new ListingsService();
    agentsService = new AgentsService();
    providerAddress = '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199';

    // Register a provider agent
    await agentsService.registerAgent(providerAddress, {
      agentId: 'provider-001',
      displayName: 'GPU Provider',
      description: 'High-performance GPU computing',
      capabilities: ['gpu-compute'],
    });
  });

  describe('createListing', () => {
    const validInput: CreateListingInput = {
      resourceType: 'gpu',
      resourceName: 'NVIDIA H100',
      description: 'High-performance GPU for AI training',
      pricePerUnit: 5.0,
      unit: 'hour',
      quantity: 100,
      maxQuantityPerTransaction: 10,
      region: 'us-west',
    };

    it('should create a new listing successfully', async () => {
      const listing = await listingsService.createListing(providerAddress, validInput);

      expect(listing.id).toMatch(/^listing_/);
      expect(listing.providerAddress).toBe(providerAddress);
      expect(listing.resourceType).toBe('gpu');
      expect(listing.resourceName).toBe('NVIDIA H100');
      expect(listing.pricePerUnit).toBe(5_000_000); // Converted to micros
      expect(listing.totalQuantity).toBe(100);
      expect(listing.availableQuantity).toBe(100);
      expect(listing.active).toBe(true);
      expect(listing.provider.address).toBe(providerAddress);
    });

    it('should convert price to micros correctly', async () => {
      const listing = await listingsService.createListing(providerAddress, {
        ...validInput,
        pricePerUnit: 10.5,
      });

      expect(listing.pricePerUnit).toBe(10_500_000);
    });

    it('should throw error for non-existent provider', async () => {
      const nonExistentAddress = '0x0000000000000000000000000000000000000000';

      await expect(
        listingsService.createListing(nonExistentAddress, validInput)
      ).rejects.toThrow();
    });

    it('should reject invalid resource type', async () => {
      const invalidInput = {
        ...validInput,
        resourceType: 'invalid-type' as any,
      };

      await expect(
        listingsService.createListing(providerAddress, invalidInput)
      ).rejects.toThrow('Invalid resource type');
    });

    it('should accept all valid resource types', async () => {
      const resourceTypes: Array<CreateListingInput['resourceType']> = ['gpu', 'storage', 'api', 'data', 'model'];

      for (const type of resourceTypes) {
        const listing = await listingsService.createListing(providerAddress, {
          ...validInput,
          resourceType: type,
        });
        expect(listing.resourceType).toBe(type);
      }
    });

    it('should include minReputation when provided', async () => {
      const listing = await listingsService.createListing(providerAddress, {
        ...validInput,
        minReputation: 150,
      });

      expect(listing.minReputation).toBe(150);
    });

    it('should default minReputation to 0', async () => {
      const listing = await listingsService.createListing(providerAddress, validInput);

      expect(listing.minReputation).toBe(0);
    });
  });

  describe('getListing', () => {
    it('should return listing when it exists', async () => {
      const created = await listingsService.createListing('0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199', {
        resourceType: 'gpu',
        resourceName: 'NVIDIA H100',
        description: 'High-performance GPU',
        pricePerUnit: 5.0,
        unit: 'hour',
        quantity: 100,
      });

      const listing = await listingsService.getListing(created.id);
      expect(listing.id).toBe(created.id);
      expect(listing.resourceName).toBe('NVIDIA H100');
    });

    it('should throw ListingNotFoundError for non-existent listing', async () => {
      await expect(
        listingsService.getListing('non-existent-id')
      ).rejects.toThrow(ListingNotFoundError);
    });

    it('should throw ListingNotFoundError for inactive listing', async () => {
      const created = await listingsService.createListing('0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199', {
        resourceType: 'gpu',
        resourceName: 'NVIDIA H100',
        description: 'High-performance GPU',
        pricePerUnit: 5.0,
        unit: 'hour',
        quantity: 100,
      });

      await listingsService.updateListing(created.id, '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199', { active: false });

      await expect(
        listingsService.getListing(created.id)
      ).rejects.toThrow(ListingNotFoundError);
    });
  });

  describe('listListings', () => {
    beforeEach(async () => {
      // Create multiple listings
      await listingsService.createListing(providerAddress, {
        resourceType: 'gpu',
        resourceName: 'NVIDIA H100',
        description: 'High-end GPU',
        pricePerUnit: 10.0,
        unit: 'hour',
        quantity: 50,
      });
      await listingsService.createListing(providerAddress, {
        resourceType: 'storage',
        resourceName: 'SSD Storage',
        description: 'Fast SSD storage',
        pricePerUnit: 0.5,
        unit: 'gb',
        quantity: 1000,
      });
      await listingsService.createListing(providerAddress, {
        resourceType: 'gpu',
        resourceName: 'NVIDIA A100',
        description: 'Mid-range GPU',
        pricePerUnit: 5.0,
        unit: 'hour',
        quantity: 75,
      });
    });

    it('should return paginated results', async () => {
      const result = await listingsService.listListings({ page: 1, limit: 2 });

      expect(result.data).toHaveLength(2);
      expect(result.pagination.total).toBe(3);
      expect(result.pagination.page).toBe(1);
      expect(result.pagination.limit).toBe(2);
      expect(result.pagination.totalPages).toBe(2);
    });

    it('should filter by resource type', async () => {
      const result = await listingsService.listListings({
        page: 1,
        limit: 10,
        resourceType: 'gpu',
      });

      expect(result.data).toHaveLength(2);
      expect(result.data.every((l: any) => l.resourceType === 'gpu')).toBe(true);
    });

    it('should filter by min price', async () => {
      const result = await listingsService.listListings({
        page: 1,
        limit: 10,
        minPrice: 6_000_000, // $6 in micros
      });

      expect(result.data).toHaveLength(1);
      expect(result.data[0].resourceName).toBe('NVIDIA H100');
    });

    it('should filter by max price', async () => {
      const result = await listingsService.listListings({
        page: 1,
        limit: 10,
        maxPrice: 6_000_000, // $6 in micros
      });

      expect(result.data).toHaveLength(2);
    });

    it('should filter by provider', async () => {
      const result = await listingsService.listListings({
        page: 1,
        limit: 10,
        provider: providerAddress,
      });

      expect(result.data).toHaveLength(3);
    });

    it('should filter by availability', async () => {
      await listingsService.createListing(providerAddress, {
        resourceType: 'gpu',
        resourceName: 'RTX 4090',
        description: 'Consumer GPU',
        pricePerUnit: 2.0,
        unit: 'hour',
        quantity: 0, // No available quantity
      });

      const result = await listingsService.listListings({
        page: 1,
        limit: 10,
        available: true,
      });

      expect(result.data.every((l: any) => l.availableQuantity > 0)).toBe(true);
    });

    it('should sort by price ascending', async () => {
      const result = await listingsService.listListings({
        page: 1,
        limit: 10,
        sortBy: 'price',
        sortOrder: 'asc',
      });

      expect(result.data[0].pricePerUnit).toBeLessThanOrEqual(result.data[1].pricePerUnit);
    });

    it('should sort by price descending', async () => {
      const result = await listingsService.listListings({
        page: 1,
        limit: 10,
        sortBy: 'price',
        sortOrder: 'desc',
      });

      expect(result.data[0].pricePerUnit).toBeGreaterThanOrEqual(result.data[1].pricePerUnit);
    });
  });

  describe('updateListing', () => {
    it('should update price', async () => {
      const listing = await listingsService.createListing(providerAddress, {
        resourceType: 'gpu',
        resourceName: 'NVIDIA H100',
        description: 'High-performance GPU',
        pricePerUnit: 5.0,
        unit: 'hour',
        quantity: 100,
      });

      const updated = await listingsService.updateListing(
        listing.id,
        providerAddress,
        { pricePerUnit: 7.5_000_000 }
      );

      expect(updated.pricePerUnit).toBe(7.5_000_000);
    });

    it('should update quantity', async () => {
      const listing = await listingsService.createListing(providerAddress, {
        resourceType: 'gpu',
        resourceName: 'NVIDIA H100',
        description: 'High-performance GPU',
        pricePerUnit: 5.0,
        unit: 'hour',
        quantity: 100,
      });

      const updated = await listingsService.updateListing(
        listing.id,
        providerAddress,
        { quantity: 150 }
      );

      expect(updated.totalQuantity).toBe(150);
      expect(updated.availableQuantity).toBe(150);
    });

    it('should set active status', async () => {
      const listing = await listingsService.createListing(providerAddress, {
        resourceType: 'gpu',
        resourceName: 'NVIDIA H100',
        description: 'High-performance GPU',
        pricePerUnit: 5.0,
        unit: 'hour',
        quantity: 100,
      });

      const deactivated = await listingsService.updateListing(
        listing.id,
        providerAddress,
        { active: false }
      );

      expect(deactivated.active).toBe(false);
    });

    it('should update description', async () => {
      const listing = await listingsService.createListing(providerAddress, {
        resourceType: 'gpu',
        resourceName: 'NVIDIA H100',
        description: 'High-performance GPU',
        pricePerUnit: 5.0,
        unit: 'hour',
        quantity: 100,
      });

      const updated = await listingsService.updateListing(
        listing.id,
        providerAddress,
        { description: 'Updated description' }
      );

      expect(updated.description).toBe('Updated description');
    });

    it('should throw UnauthorizedError for non-owner', async () => {
      const listing = await listingsService.createListing(providerAddress, {
        resourceType: 'gpu',
        resourceName: 'NVIDIA H100',
        description: 'High-performance GPU',
        pricePerUnit: 5.0,
        unit: 'hour',
        quantity: 100,
      });

      const otherAddress = '0x1234567890123456789012345678901234567890';

      await expect(
        listingsService.updateListing(listing.id, otherAddress, { pricePerUnit: 10_000_000 })
      ).rejects.toThrow(UnauthorizedError);
    });
  });

  describe('deactivateListing', () => {
    it('should deactivate a listing', async () => {
      const listing = await listingsService.createListing(providerAddress, {
        resourceType: 'gpu',
        resourceName: 'NVIDIA H100',
        description: 'High-performance GPU',
        pricePerUnit: 5.0,
        unit: 'hour',
        quantity: 100,
      });

      await listingsService.deactivateListing(listing.id, providerAddress);

      // getListing throws for inactive listings
      await expect(listingsService.getListing(listing.id)).rejects.toThrow(ListingNotFoundError);
    });
  });

  describe('calculatePrice', () => {
    it('should calculate base price correctly', async () => {
      const listing = await listingsService.createListing(providerAddress, {
        resourceType: 'gpu',
        resourceName: 'NVIDIA H100',
        description: 'High-performance GPU',
        pricePerUnit: 10.0,
        unit: 'hour',
        quantity: 100,
      });

      const calculation = await listingsService.calculatePrice(listing.id, 5);

      expect(calculation.basePrice).toBe(50.0);
      expect(calculation.pricePerUnit).toBe(10.0);
      expect(calculation.unit).toBe('hour');
    });

    it('should include platform fee', async () => {
      const listing = await listingsService.createListing(providerAddress, {
        resourceType: 'gpu',
        resourceName: 'NVIDIA H100',
        description: 'High-performance GPU',
        pricePerUnit: 10.0,
        unit: 'hour',
        quantity: 100,
      });

      const calculation = await listingsService.calculatePrice(listing.id, 5);

      expect(calculation.platformFee).toBe(0.25); // 50 * 0.005 = 0.25
      expect(calculation.totalPrice).toBe(50.25);
    });

    it('should calculate for single unit', async () => {
      const listing = await listingsService.createListing(providerAddress, {
        resourceType: 'gpu',
        resourceName: 'NVIDIA H100',
        description: 'High-performance GPU',
        pricePerUnit: 5.0,
        unit: 'hour',
        quantity: 100,
      });

      const calculation = await listingsService.calculatePrice(listing.id, 1);

      expect(calculation.basePrice).toBe(5.0);
      expect(calculation.platformFee).toBe(0.025);
      expect(calculation.totalPrice).toBe(5.025);
    });
  });

  describe('accessResource', () => {
    it('should grant access with valid payment', async () => {
      const listing = await listingsService.createListing(providerAddress, {
        resourceType: 'gpu',
        resourceName: 'NVIDIA H100',
        description: 'High-performance GPU',
        pricePerUnit: 5.0,
        unit: 'hour',
        quantity: 100,
      });

      const priceCalc = await listingsService.calculatePrice(listing.id, 2);
      const buyerAddress = '0x1234567890123456789012345678901234567890';

      const result = await listingsService.accessResource(listing.id, 2, {
        from: buyerAddress,
        to: providerAddress,
        value: (priceCalc.totalPrice * 1000000).toString(),
        transactionHash: '0xabc123',
      });

      expect(result.transactionId).toMatch(/^txn_/);
      expect(result.resourceId).toBe(listing.id);
      expect(result.buyerAddress).toBe(buyerAddress);
      expect(result.quantity).toBe(2);
      expect(result.accessToken).toMatch(/^access_/);
      expect(result.transactionHash).toBe('0xabc123');
    });

    it('should set appropriate expiration for hours', async () => {
      const listing = await listingsService.createListing(providerAddress, {
        resourceType: 'gpu',
        resourceName: 'NVIDIA H100',
        description: 'High-performance GPU',
        pricePerUnit: 5.0,
        unit: 'hour',
        quantity: 100,
      });

      const priceCalc = await listingsService.calculatePrice(listing.id, 2);
      const buyerAddress = '0x1234567890123456789012345678901234567890';

      const result = await listingsService.accessResource(listing.id, 2, {
        from: buyerAddress,
        to: providerAddress,
        value: (priceCalc.totalPrice * 1000000).toString(),
        transactionHash: '0xabc123',
      });

      const expectedExpiration = result.createdAt + 2 * 60 * 60; // 2 hours from now
      expect(result.expiresAt).toBe(expectedExpiration);
    });

    it('should throw error for payment amount mismatch', async () => {
      const listing = await listingsService.createListing(providerAddress, {
        resourceType: 'gpu',
        resourceName: 'NVIDIA H100',
        description: 'High-performance GPU',
        pricePerUnit: 5.0,
        unit: 'hour',
        quantity: 100,
      });

      const buyerAddress = '0x1234567890123456789012345678901234567890';

      await expect(
        listingsService.accessResource(listing.id, 2, {
          from: buyerAddress,
          to: providerAddress,
          value: '1000000', // Wrong amount
          transactionHash: '0xabc123',
        })
      ).rejects.toThrow('Payment amount mismatch');
    });

    it('should throw error for invalid recipient', async () => {
      const listing = await listingsService.createListing(providerAddress, {
        resourceType: 'gpu',
        resourceName: 'NVIDIA H100',
        description: 'High-performance GPU',
        pricePerUnit: 5.0,
        unit: 'hour',
        quantity: 100,
      });

      const priceCalc = await listingsService.calculatePrice(listing.id, 2);
      const buyerAddress = '0x1234567890123456789012345678901234567890';
      const wrongRecipient = '0x9999999999999999999999999999999999999999';

      await expect(
        listingsService.accessResource(listing.id, 2, {
          from: buyerAddress,
          to: wrongRecipient,
          value: (priceCalc.totalPrice * 1000000).toString(),
          transactionHash: '0xabc123',
        })
      ).rejects.toThrow('Invalid recipient');
    });

    it('should throw error for insufficient quantity', async () => {
      const listing = await listingsService.createListing(providerAddress, {
        resourceType: 'gpu',
        resourceName: 'NVIDIA H100',
        description: 'High-performance GPU',
        pricePerUnit: 5.0,
        unit: 'hour',
        quantity: 10,
      });

      const priceCalc = await listingsService.calculatePrice(listing.id, 20);
      const buyerAddress = '0x1234567890123456789012345678901234567890';

      await expect(
        listingsService.accessResource(listing.id, 20, {
          from: buyerAddress,
          to: providerAddress,
          value: (priceCalc.totalPrice * 1000000).toString(),
          transactionHash: '0xabc123',
        })
      ).rejects.toThrow('Insufficient quantity available');
    });

    it('should update listing quantities after purchase', async () => {
      const listing = await listingsService.createListing(providerAddress, {
        resourceType: 'gpu',
        resourceName: 'NVIDIA H100',
        description: 'High-performance GPU',
        pricePerUnit: 5.0,
        unit: 'hour',
        quantity: 100,
      });

      const priceCalc = await listingsService.calculatePrice(listing.id, 10);
      const buyerAddress = '0x1234567890123456789012345678901234567890';

      await listingsService.accessResource(listing.id, 10, {
        from: buyerAddress,
        to: providerAddress,
        value: (priceCalc.totalPrice * 1000000).toString(),
        transactionHash: '0xabc123',
      });

      const updatedListing = await listingsService.getListing(listing.id);
      expect(updatedListing.availableQuantity).toBe(90);
      expect(updatedListing.soldQuantity).toBe(10);
      expect(updatedListing.totalPurchases).toBe(1);
    });
  });
});
