// backend/src/types/listing.types.ts

export type ResourceType = 'gpu' | 'storage' | 'api' | 'data' | 'model';

export interface Listing {
  id: string;
  providerAddress: string;
  resourceType: ResourceType;
  resourceName: string;
  description: string;
  pricePerUnit: number; // In USDC micros
  unit: string;
  totalQuantity: number;
  availableQuantity: number;
  soldQuantity: number;
  active: boolean;
  availableFrom: Date;
  availableUntil?: Date;
  minReputation: number;
  maxQuantityPerTransaction?: number;
  region?: string;
  location?: string;
  totalViews: number;
  totalPurchases: number;
  averageRating?: number;
  createdAt: Date;
  updatedAt: Date;
  metadata: Record<string, any>;
}

export interface ListingWithProvider extends Listing {
  provider: {
    address: string;
    reputationScore: number;
    totalTransactions: number;
  };
}

export interface ListingFilters {
  page?: number;
  limit?: number;
  resourceType?: ResourceType;
  minPrice?: number;
  maxPrice?: number;
  provider?: string;
  available?: boolean;
  sortBy?: 'price' | 'createdAt' | 'reputation' | 'rating';
  sortOrder?: 'asc' | 'desc';
}

export interface CreateListingInput {
  resourceType: ResourceType;
  resourceName: string;
  description: string;
  pricePerUnit: number; // In USDC
  unit: string;
  quantity: number;
  minReputation?: number;
  maxQuantityPerTransaction?: number;
  region?: string;
  location?: string;
  metadata?: Record<string, any>;
}

export interface PriceCalculation {
  basePrice: number;
  platformFee: number;
  totalPrice: number;
  pricePerUnit: number;
  unit: string;
}
