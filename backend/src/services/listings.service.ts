// backend/src/services/listings.service.ts
import { ListingNotFoundError, UnauthorizedError } from '../utils/errors';
import type { ListingWithProvider, CreateListingInput, PriceCalculation } from '../types/listing.types';
import type { ResourceAccessResult } from '../types/api.types';
import { AgentsService } from './agents.service';

// Mock data storage (will be replaced with database)
const listingsStore = new Map<string, ListingWithProvider>();
const agentsService = new AgentsService();

export class ListingsService {
  /**
   * Create a new listing
   */
  async createListing(providerAddress: string, input: CreateListingInput): Promise<ListingWithProvider> {
    // Verify provider exists
    const provider = await agentsService.getAgent(providerAddress);

    // Validate resource type
    const validTypes: Array<CreateListingInput['resourceType']> = ['gpu', 'storage', 'api', 'data', 'model'];
    if (!validTypes.includes(input.resourceType)) {
      throw new Error(`Invalid resource type: ${input.resourceType}`);
    }

    // Convert price to micros
    const pricePerUnit = Math.floor(input.pricePerUnit * 1000000);

    // Create listing
    const listing: ListingWithProvider = {
      id: `listing_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      providerAddress,
      resourceType: input.resourceType,
      resourceName: input.resourceName,
      description: input.description,
      pricePerUnit,
      unit: input.unit,
      totalQuantity: input.quantity,
      availableQuantity: input.quantity,
      soldQuantity: 0,
      active: true,
      availableFrom: new Date(),
      minReputation: input.minReputation || 0,
      maxQuantityPerTransaction: input.maxQuantityPerTransaction,
      region: input.region,
      location: input.location,
      totalViews: 0,
      totalPurchases: 0,
      provider: {
        address: provider.address,
        reputationScore: provider.reputationScore,
        totalTransactions: provider.totalTransactions,
      },
      createdAt: new Date(),
      updatedAt: new Date(),
      metadata: input.metadata || {},
    };

    listingsStore.set(listing.id, listing);
    return listing;
  }

  /**
   * Get listing by ID
   */
  async getListing(id: string): Promise<ListingWithProvider> {
    const listing = listingsStore.get(id);
    if (!listing || !listing.active) {
      throw new ListingNotFoundError(id);
    }
    return listing;
  }

  /**
   * List listings with filters
   */
  async listListings(filters: {
    page: number;
    limit: number;
    resourceType?: string;
    minPrice?: number;
    maxPrice?: number;
    provider?: string;
    available?: boolean;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }): Promise<{ data: ListingWithProvider[]; pagination: any }> {
    let listings = Array.from(listingsStore.values());

    // Apply filters
    if (filters.resourceType) {
      listings = listings.filter(l => l.resourceType === filters.resourceType);
    }
    if (filters.minPrice) {
      listings = listings.filter(l => l.pricePerUnit >= filters.minPrice!);
    }
    if (filters.maxPrice) {
      listings = listings.filter(l => l.pricePerUnit <= filters.maxPrice!);
    }
    if (filters.provider) {
      listings = listings.filter(l => l.providerAddress === filters.provider);
    }
    if (filters.available) {
      listings = listings.filter(l => l.availableQuantity > 0);
    }

    // Sort
    const sortField = filters.sortBy === 'price' ? 'pricePerUnit' :
                       filters.sortBy === 'createdAt' ? 'createdAt' : 'createdAt';
    const sortMultiplier = filters.sortOrder === 'asc' ? 1 : -1;

    listings.sort((a: any, b: any) => {
      const aVal = a[sortField];
      const bVal = b[sortField];
      if (aVal < bVal) return -1 * sortMultiplier;
      if (aVal > bVal) return 1 * sortMultiplier;
      return 0;
    });

    // Paginate
    const total = listings.length;
    const totalPages = Math.ceil(total / filters.limit);
    const start = (filters.page - 1) * filters.limit;
    const data = listings.slice(start, start + filters.limit);

    return {
      data,
      pagination: {
        page: filters.page,
        limit: filters.limit,
        total,
        totalPages,
      },
    };
  }

  /**
   * Update listing
   */
  async updateListing(
    id: string,
    providerAddress: string,
    updates: {
      pricePerUnit?: number;
      quantity?: number;
      active?: boolean;
      description?: string;
    }
  ): Promise<ListingWithProvider> {
    const listing = await this.getListing(id);

    // Verify ownership
    if (listing.providerAddress !== providerAddress) {
      throw new UnauthorizedError('Not authorized to update this listing');
    }

    // Apply updates
    if (updates.pricePerUnit !== undefined) {
      listing.pricePerUnit = updates.pricePerUnit;
    }
    if (updates.quantity !== undefined) {
      listing.totalQuantity = updates.quantity;
      listing.availableQuantity = updates.quantity;
    }
    if (updates.active !== undefined) {
      listing.active = updates.active;
    }
    if (updates.description !== undefined) {
      listing.description = updates.description;
    }

    listing.updatedAt = new Date();
    return listing;
  }

  /**
   * Deactivate listing
   */
  async deactivateListing(id: string, providerAddress: string): Promise<void> {
    await this.updateListing(id, providerAddress, { active: false });
  }

  /**
   * Calculate access price
   */
  async calculatePrice(listingId: string, quantity: number): Promise<PriceCalculation> {
    const listing = await this.getListing(listingId);

    const basePrice = listing.pricePerUnit * quantity;
    const platformFeeBps = 50; // 0.5%
    const platformFee = (basePrice * platformFeeBps) / 10000;
    const totalPrice = basePrice + platformFee;

    return {
      basePrice: basePrice / 1000000, // Convert to USDC
      platformFee: platformFee / 1000000,
      totalPrice: totalPrice / 1000000,
      pricePerUnit: listing.pricePerUnit / 1000000,
      unit: listing.unit,
    };
  }

  /**
   * Access resource (after payment verification)
   */
  async accessResource(
    listingId: string,
    quantity: number,
    payment: {
      from: string;
      to: string;
      value: string;
      transactionHash: string;
    }
  ): Promise<ResourceAccessResult> {
    const listing = await this.getListing(listingId);

    // Verify payment amount
    const expectedPrice = await this.calculatePrice(listingId, quantity);
    const paymentAmount = parseInt(payment.value);
    if (paymentAmount !== expectedPrice.totalPrice * 1000000) {
      throw new Error(`Payment amount mismatch: expected ${expectedPrice.totalPrice * 1000000}, got ${paymentAmount}`);
    }

    // Verify recipient
    if (payment.to.toLowerCase() !== listing.providerAddress.toLowerCase()) {
      throw new Error(`Invalid recipient: expected ${listing.providerAddress}, got ${payment.to}`);
    }

    // Check availability
    if (listing.availableQuantity < quantity) {
      throw new Error('Insufficient quantity available');
    }

    // Update listing
    listing.availableQuantity -= quantity;
    listing.soldQuantity += quantity;
    listing.totalPurchases += 1;
    listing.updatedAt = new Date();

    // Generate access token
    const accessToken = `access_${Date.now()}_${Math.random().toString(36).substr(2, 16)}`;

    // Calculate expiration
    const now = Date.now();
    const unitToMs: Record<string, number> = {
      'hour': 60 * 60 * 1000,
      'minute': 60 * 1000,
      'second': 1000,
      'gb': 30 * 24 * 60 * 60 * 1000,
    };
    const expiresAt = now + (unitToMs[listing.unit] || unitToMs['hour']) * quantity;

    // Update agent stats
    await agentsService.updateReputation(payment.from, 1);
    await agentsService.updateReputation(listing.providerAddress, 1);
    await agentsService.updateBalance(listing.providerAddress, paymentAmount / 1000000);

    return {
      transactionId: `txn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      resourceId: listingId,
      accessToken,
      buyerAddress: payment.from,
      quantity,
      createdAt: now / 1000,
      expiresAt: expiresAt / 1000,
      transactionHash: payment.transactionHash,
    };
  }
}
