# AgentXchange API & Backend Services Design

## Document Information
| Field | Value |
|-------|-------|
| Version | 1.0 |
| Date | 2025-12-30 |
| Author | AgentXchange Team |
| Status | Draft |

## 1. Overview

### 1.1 Purpose
This document describes the API and backend service architecture for AgentXchange, including REST endpoints, service layers, data access patterns, and integration points with blockchain infrastructure.

### 1.2 Technology Stack

| Component | Technology | Purpose |
|-----------|-----------|---------|
| Runtime | Node.js 20+ | Server runtime |
| Framework | Express 4.x | Web framework |
| Validation | Zod | Schema validation |
| ORM | Drizzle ORM | Database access |
| Cache | Redis (ioredis) | Caching layer |
| Queue | Bull | Job processing |
| Monitoring | Prometheus + Grafana | Metrics & observability |

## 2. API Architecture

### 2.1 Layer Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      API Gateway                            │
│                   (Express Middleware)                      │
├─────────────────────────────────────────────────────────────┤
│  • CORS • Rate Limit • Logging • Body Parser • Error Handler│
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                     Route Handlers                          │
│                  (Controller Layer)                         │
├─────────────────────────────────────────────────────────────┤
│  Agent Routes | Listing Routes | Transaction Routes         │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                   x402 Middleware                           │
│              (Payment Verification)                         │
├─────────────────────────────────────────────────────────────┤
│  402 Generation | Payment Validation | Facilitator Call    │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                   Service Layer                             │
│                    (Business Logic)                         │
├─────────────────────────────────────────────────────────────┤
│  AgentService | ListingService | PaymentService | etc.     │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                    Data Access Layer                        │
│                 (Repository Pattern)                        │
├─────────────────────────────────────────────────────────────┤
│  PostgreSQL | Redis | IPFS | Movement Network              │
└─────────────────────────────────────────────────────────────┘
```

### 2.2 Project Structure

```
backend/
├── src/
│   ├── index.ts                 # Application entry point
│   ├── app.ts                   # Express app configuration
│   ├── config/                  # Configuration files
│   │   ├── index.ts
│   │   ├── database.ts
│   │   ├── blockchain.ts
│   │   └── x402.ts
│   ├── middleware/              # Express middleware
│   │   ├── x402.middleware.ts
│   │   ├── auth.middleware.ts
│   │   ├── error.handler.ts
│   │   ├── rate-limit.ts
│   │   └── logger.ts
│   ├── routes/                  # API routes
│   │   ├── index.ts
│   │   ├── agents.routes.ts
│   │   ├── listings.routes.ts
│   │   ├── transactions.routes.ts
│   │   └── health.routes.ts
│   ├── controllers/             # Request handlers
│   │   ├── agents.controller.ts
│   │   ├── listings.controller.ts
│   │   └── transactions.controller.ts
│   ├── services/                # Business logic
│   │   ├── agents.service.ts
│   │   ├── listings.service.ts
│   │   ├── transactions.service.ts
│   │   ├── payments.service.ts
│   │   ├── blockchain.service.ts
│   │   └── cache.service.ts
│   ├── repositories/            # Data access
│   │   ├── agents.repository.ts
│   │   ├── listings.repository.ts
│   │   ├── transactions.repository.ts
│   │   └── cache.repository.ts
│   ├── models/                  # Data models
│   │   ├── agent.model.ts
│   │   ├── listing.model.ts
│   │   └── transaction.model.ts
│   ├── validators/              # Request validation schemas
│   │   ├── agents.validator.ts
│   │   └── listings.validator.ts
│   ├── types/                   # TypeScript types
│   │   ├── agent.types.ts
│   │   ├── listing.types.ts
│   │   └── api.types.ts
│   ├── utils/                   # Utility functions
│   │   ├── crypto.ts
│   │   ├── logger.ts
│   │   └── errors.ts
│   └── jobs/                    # Background jobs
│       ├── index.ts
│       └── payment-monitor.job.ts
├── migrations/                  # Database migrations
├── tests/                       # Test files
│   ├── unit/
│   └── integration/
├── package.json
├── tsconfig.json
└── .env.example
```

## 3. API Endpoints

### 3.1 Agent Endpoints

```typescript
/**
 * Agent Management API
 */
const agentRoutes = {
  // Get all agents
  'GET /api/v1/agents': {
    summary: 'List all registered agents',
    parameters: {
      query: {
        page: 'number (default: 1)',
        limit: 'number (default: 20, max: 100)',
        capability: 'string (filter by capability)',
        minReputation: 'number (filter by min reputation)',
        sortBy: 'string (reputation|transactions|createdAt)'
      }
    },
    response: {
      200: 'Paginated list of agents',
      400: 'Invalid query parameters'
    }
  },

  // Get agent by address
  'GET /api/v1/agents/:address': {
    summary: 'Get agent details',
    parameters: {
      path: {
        address: 'string (Ethereum address)'
      }
    },
    response: {
      200: 'Agent details',
      404: 'Agent not found'
    }
  },

  // Register new agent
  'POST /api/v1/agents/register': {
    summary: 'Register a new AI agent',
    body: {
      agentId: 'string (unique identifier)',
      capabilities: 'string[] (list of capabilities)',
      metadata: 'object (optional additional data)'
    },
    response: {
      201: 'Agent registered successfully',
      400: 'Invalid input',
      409: 'Agent already registered'
    }
  },

  // Update agent capabilities
  'PATCH /api/v1/agents/:address/capabilities': {
    summary: 'Update agent capabilities',
    body: {
      capabilities: 'string[]',
      add: 'string[] (capabilities to add)',
      remove: 'string[] (capabilities to remove)'
    },
    response: {
      200: 'Capabilities updated',
      404: 'Agent not found'
    }
  },

  // Get agent balance
  'GET /api/v1/agents/:address/balance': {
    summary: 'Get agent USDC balance',
    response: {
      200: 'Balance information',
      404: 'Agent not found'
    }
  },

  // Get agent reputation
  'GET /api/v1/agents/:address/reputation': {
    summary: 'Get agent reputation score',
    response: {
      200: 'Reputation information',
      404: 'Agent not found'
    }
  },

  // Get agent transaction history
  'GET /api/v1/agents/:address/transactions': {
    summary: 'Get agent transaction history',
    parameters: {
      query: {
        page: 'number',
        limit: 'number',
        status: 'string (pending|completed|failed)'
      }
    },
    response: {
      200: 'Paginated transaction history'
    }
  }
};
```

### 3.2 Listing Endpoints

```typescript
/**
 * Resource Listing API
 */
const listingRoutes = {
  // Get all listings
  'GET /api/v1/listings': {
    summary: 'Browse marketplace listings',
    parameters: {
      query: {
        page: 'number (default: 1)',
        limit: 'number (default: 20)',
        resourceType: 'string (gpu|storage|api|data|model)',
        minPrice: 'number',
        maxPrice: 'number',
        provider: 'string (provider address)',
        available: 'boolean',
        sortBy: 'string (price|createdAt|reputation)'
      }
    },
    response: {
      200: 'Paginated listings'
    }
  },

  // Get listing by ID
  'GET /api/v1/listings/:id': {
    summary: 'Get listing details',
    response: {
      200: 'Listing details with provider info',
      404: 'Listing not found'
    }
  },

  // Create listing
  'POST /api/v1/listings': {
    summary: 'Create a new resource listing',
    body: {
      resourceType: 'string (gpu|storage|api|data|model)',
      description: 'string',
      pricePerUnit: 'number (in USDC)',
      unit: 'string (hour|gb|call|etc)',
      quantity: 'number',
      minReputation: 'number (optional)',
      metadata: 'object (optional)'
    },
    response: {
      201: 'Listing created',
      400: 'Invalid input'
    }
  },

  // Update listing
  'PATCH /api/v1/listings/:id': {
    summary: 'Update listing details',
    body: {
      pricePerUnit: 'number (optional)',
      quantity: 'number (optional)',
      active: 'boolean (optional)',
      description: 'string (optional)'
    },
    response: {
      200: 'Listing updated',
      404: 'Listing not found',
      403: 'Not authorized'
    }
  },

  // Deactivate listing
  'DELETE /api/v1/listings/:id': {
    summary: 'Deactivate a listing',
    response: {
      204: 'Listing deactivated',
      404: 'Listing not found',
      403: 'Not authorized'
    }
  },

  // Access resource (x402 protected)
  'POST /api/v1/listings/:id/access': {
    summary: 'Access a resource (requires x402 payment)',
    body: {
      quantity: 'number'
    },
    headers: {
      'X-PAYMENT': 'x402 payment payload (required)'
    },
    response: {
      200: 'Resource access granted',
      402: 'Payment required',
      400: 'Invalid payment',
      404: 'Listing not found'
    }
  }
};
```

### 3.3 Transaction Endpoints

```typescript
/**
 * Transaction API
 */
const transactionRoutes = {
  // Get transaction by ID
  'GET /api/v1/transactions/:id': {
    summary: 'Get transaction details',
    response: {
      200: 'Transaction details',
      404: 'Transaction not found'
    }
  },

  // Get all transactions (with filters)
  'GET /api/v1/transactions': {
    summary: 'Get transactions with filters',
    parameters: {
      query: {
        page: 'number',
        limit: 'number',
        agent: 'string (agent address)',
        listing: 'string (listing ID)',
        status: 'string (pending|completed|failed)',
        fromDate: 'string (ISO date)',
        toDate: 'string (ISO date)'
      }
    },
    response: {
      200: 'Paginated transactions'
    }
  },

  // Get transaction status
  'GET /api/v1/transactions/:id/status': {
    summary: 'Get transaction payment status',
    response: {
      200: 'Transaction status',
      404: 'Transaction not found'
    }
  },

  // Create dispute
  'POST /api/v1/transactions/:id/dispute': {
    summary: 'Create a dispute for a transaction',
    body: {
      reason: 'string',
      evidence: 'string[] (optional)'
    },
    response: {
      201: 'Dispute created',
      404: 'Transaction not found',
      400: 'Invalid input'
    }
  }
};
```

## 4. Service Layer Design

### 4.1 Agent Service

```typescript
// src/services/agents.service.ts
import { AgentRepository } from '../repositories/agents.repository';
import { CacheRepository } from '../repositories/cache.repository';
import { BlockchainService } from './blockchain.service';
import { AgentNotFoundError, DuplicateAgentError } from '../utils/errors';

export class AgentService {
  private readonly agentRepository: AgentRepository;
  private readonly cacheRepository: CacheRepository;
  private readonly blockchainService: BlockchainService;
  private readonly cacheTTL = 300; // 5 minutes

  constructor() {
    this.agentRepository = new AgentRepository();
    this.cacheRepository = new CacheRepository();
    this.blockchainService = new BlockchainService();
  }

  /**
   * Register a new agent
   */
  async registerAgent(data: RegisterAgentInput): Promise<Agent> {
    // Check if agent already exists
    const existing = await this.agentRepository.findByAddress(data.address);
    if (existing) {
      throw new DuplicateAgentError(data.address);
    }

    // Validate capabilities
    await this.validateCapabilities(data.capabilities);

    // Create agent on blockchain
    const txHash = await this.blockchainService.registerAgent(
      data.agentId,
      data.capabilities
    );

    // Save to database
    const agent = await this.agentRepository.create({
      id: this.generateId(),
      address: data.address,
      agentId: data.agentId,
      capabilities: data.capabilities,
      reputation: 100,
      totalTransactions: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
      metadata: data.metadata || {}
    });

    // Cache agent data
    await this.cacheRepository.set(
      `agent:${agent.address}`,
      agent,
      this.cacheTTL
    );

    return agent;
  }

  /**
   * Get agent by address
   */
  async getAgent(address: string): Promise<Agent> {
    // Try cache first
    const cached = await this.cacheRepository.get(`agent:${address}`);
    if (cached) {
      return cached;
    }

    // Query database
    const agent = await this.agentRepository.findByAddress(address);
    if (!agent) {
      throw new AgentNotFoundError(address);
    }

    // Sync balance from blockchain
    const balance = await this.blockchainService.getBalance(address);
    agent.balance = balance;

    // Cache result
    await this.cacheRepository.set(`agent:${address}`, agent, this.cacheTTL);

    return agent;
  }

  /**
   * List agents with filters
   */
  async listAgents(filters: AgentFilters): Promise<PaginatedResult<Agent>> {
    return this.agentRepository.findAll(filters);
  }

  /**
   * Update agent reputation
   */
  async updateReputation(
    address: string,
    delta: number
  ): Promise<Agent> {
    const agent = await this.getAgent(address);
    agent.reputation = Math.max(0, Math.min(1000, agent.reputation + delta));

    await this.agentRepository.update(agent.id, {
      reputation: agent.reputation
    });

    // Invalidate cache
    await this.cacheRepository.delete(`agent:${address}`);

    return agent;
  }

  /**
   * Validate agent capabilities
   */
  private async validateCapabilities(
    capabilities: string[]
  ): Promise<void> {
    const validCapabilities = [
      'gpu-compute',
      'storage',
      'api-inference',
      'data-access',
      'model-training'
    ];

    for (const cap of capabilities) {
      if (!validCapabilities.includes(cap)) {
        throw new Error(`Invalid capability: ${cap}`);
      }
    }
  }

  private generateId(): string {
    return `agent_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}
```

### 4.2 Listing Service

```typescript
// src/services/listings.service.ts
import { ListingRepository } from '../repositories/listings.repository';
import { AgentRepository } from '../repositories/agents.repository';
import { CacheRepository } from '../repositories/cache.repository';
import { ListingNotFoundError } from '../utils/errors';

export class ListingService {
  private readonly listingRepository: ListingRepository;
  private readonly agentRepository: AgentRepository;
  private readonly cacheRepository: CacheRepository;
  private readonly cacheTTL = 600; // 10 minutes

  constructor() {
    this.listingRepository = new ListingRepository();
    this.agentRepository = new AgentRepository();
    this.cacheRepository = new CacheRepository();
  }

  /**
   * Create a new listing
   */
  async createListing(
    providerAddress: string,
    data: CreateListingInput
  ): Promise<Listing> {
    // Verify provider exists
    const provider = await this.agentRepository.findByAddress(providerAddress);
    if (!provider) {
      throw new Error('Provider not registered');
    }

    // Validate resource type
    const validTypes = ['gpu', 'storage', 'api', 'data', 'model'];
    if (!validTypes.includes(data.resourceType)) {
      throw new Error(`Invalid resource type: ${data.resourceType}`);
    }

    // Calculate price in USDC micros
    const pricePerUnit = Math.floor(data.pricePerUnit * 1000000);

    // Create listing
    const listing = await this.listingRepository.create({
      id: this.generateId(),
      providerAddress: providerAddress,
      resourceType: data.resourceType,
      description: data.description,
      pricePerUnit: pricePerUnit,
      unit: data.unit,
      availableQuantity: data.quantity,
      totalQuantity: data.quantity,
      active: true,
      minReputation: data.minReputation || 0,
      metadata: data.metadata || {},
      createdAt: new Date(),
      updatedAt: new Date()
    });

    // Add to search index
    await this.indexListing(listing);

    return listing;
  }

  /**
   * Get listing by ID
   */
  async getListing(id: string): Promise<ListingWithProvider> {
    // Try cache first
    const cached = await this.cacheRepository.get(`listing:${id}`);
    if (cached) {
      return cached;
    }

    const listing = await this.listingRepository.findById(id);
    if (!listing) {
      throw new ListingNotFoundError(id);
    }

    // Get provider info
    const provider = await this.agentRepository.findByAddress(
      listing.providerAddress
    );

    const result = {
      ...listing,
      provider: {
        address: provider.address,
        reputation: provider.reputation,
        totalTransactions: provider.totalTransactions
      }
    };

    // Cache result
    await this.cacheRepository.set(`listing:${id}`, result, this.cacheTTL);

    return result;
  }

  /**
   * Search listings
   */
  async searchListings(
    filters: ListingFilters
  ): Promise<PaginatedResult<ListingWithProvider>> {
    // Try to get from cache for common queries
    const cacheKey = this.buildCacheKey(filters);
    const cached = await this.cacheRepository.get(cacheKey);
    if (cached) {
      return cached;
    }

    const results = await this.listingRepository.findAll(filters);

    // Cache for shorter time for searches
    await this.cacheRepository.set(cacheKey, results, 60);

    return results;
  }

  /**
   * Update listing
   */
  async updateListing(
    id: string,
    providerAddress: string,
    updates: Partial<Listing>
  ): Promise<Listing> {
    const listing = await this.listingRepository.findById(id);
    if (!listing) {
      throw new ListingNotFoundError(id);
    }

    // Verify ownership
    if (listing.providerAddress !== providerAddress) {
      throw new Error('Not authorized');
    }

    const updated = await this.listingRepository.update(id, {
      ...updates,
      updatedAt: new Date()
    });

    // Invalidate cache
    await this.cacheRepository.delete(`listing:${id}`);

    return updated;
  }

  /**
   * Deactivate listing
   */
  async deactivateListing(
    id: string,
    providerAddress: string
  ): Promise<void> {
    await this.updateListing(id, providerAddress, { active: false });
  }

  /**
   * Calculate access price
   */
  async calculateAccessPrice(
    listingId: string,
    quantity: number
  ): Promise<PriceCalculation> {
    const listing = await this.getListing(listingId);

    const basePrice = listing.pricePerUnit * quantity;
    const platformFeeBps = 50; // 0.5%
    const platformFee = (basePrice * platformFeeBps) / 10000;
    const totalPrice = basePrice + platformFee;

    return {
      basePrice,
      platformFee,
      totalPrice,
      pricePerUnit: listing.pricePerUnit,
      unit: listing.unit
    };
  }

  /**
   * Add listing to search index (Redis sorted sets)
   */
  private async indexListing(listing: Listing): Promise<void> {
    // Add to price-based index
    await this.cacheRepository.zAdd(
      `listings:price:${listing.resourceType}`,
      { score: listing.pricePerUnit, value: listing.id }
    );

    // Add to reputation-based index
    const provider = await this.agentRepository.findByAddress(
      listing.providerAddress
    );
    await this.cacheRepository.zAdd(
      `listings:reputation:${listing.resourceType}`,
      { score: provider.reputation, value: listing.id }
    );
  }

  private buildCacheKey(filters: ListingFilters): string {
    const parts = [
      'listings',
      filters.resourceType || 'all',
      `minPrice:${filters.minPrice || 0}`,
      `maxPrice:${filters.maxPrice || Infinity}`,
      `page:${filters.page || 1}`
    ];
    return parts.join(':');
  }

  private generateId(): string {
    return `listing_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}
```

### 4.3 Payment Service

```typescript
// src/services/payments.service.ts
import { X402Middleware } from '../middleware/x402.middleware';
import { TransactionRepository } from '../repositories/transactions.repository';
import { BlockchainService } from './blockchain.service';
import { ListingService } from './listings.service';
import { AgentService } from './agents.service';

export class PaymentService {
  private readonly x402: X402Middleware;
  private readonly transactionRepository: TransactionRepository;
  private readonly blockchainService: BlockchainService;
  private readonly listingService: ListingService;
  private readonly agentService: AgentService;

  constructor() {
    this.x402 = new X402Middleware({
      facilitatorUrl: process.env.FACILITATOR_URL!,
      network: process.env.NETWORK!,
      usdcAddress: process.env.USDC_ADDRESS!
    });
    this.transactionRepository = new TransactionRepository();
    this.blockchainService = new BlockchainService();
    this.listingService = new ListingService();
    this.agentService = new AgentService();
  }

  /**
   * Process resource access request with x402 payment
   */
  async processResourceAccess(
    listingId: string,
    quantity: number,
    payment: X402Payment
  ): Promise<ResourceAccess> {
    // Verify payment with facilitator
    const verification = await this.x402.verifyPayment(payment);

    if (!verification.valid) {
      throw new PaymentVerificationError(verification.error);
    }

    // Get listing details
    const listing = await this.listingService.getListing(listingId);

    // Verify payment amount
    const expectedPrice = await this.listingService.calculateAccessPrice(
      listingId,
      quantity
    );

    if (payment.payload.value !== expectedPrice.totalPrice.toString()) {
      throw new PaymentAmountMismatchError(
        payment.payload.value,
        expectedPrice.totalPrice
      );
    }

    // Verify payment recipient
    if (payment.payload.to !== listing.providerAddress) {
      throw new PaymentRecipientMismatchError(
        payment.payload.to,
        listing.providerAddress
      );
    }

    // Create transaction record
    const transaction = await this.transactionRepository.create({
      id: this.generateId(),
      listingId: listingId,
      buyerAddress: payment.payload.from,
      sellerAddress: listing.providerAddress,
      quantity: quantity,
      totalPrice: parseInt(payment.payload.value),
      status: 'pending',
      blockchainTxHash: verification.transactionHash,
      createdAt: new Date()
    });

    // Grant resource access
    const accessGrant = await this.grantAccess({
      transactionId: transaction.id,
      listingId: listingId,
      buyerAddress: payment.payload.from,
      quantity: quantity,
      txHash: verification.transactionHash
    });

    // Update transaction status
    await this.transactionRepository.update(transaction.id, {
      status: 'completed',
      completedAt: new Date()
    });

    // Update agent statistics
    await this.agentService.updateReputation(listing.providerAddress, 1);
    await this.agentService.updateReputation(payment.payload.from, 1);

    return accessGrant;
  }

  /**
   * Grant resource access
   */
  private async grantAccess(
    params: AccessParams
  ): Promise<ResourceAccess> {
    // Generate access token
    const accessToken = this.generateAccessToken();

    // Calculate expiration based on resource type
    const listing = await this.listingService.getListing(params.listingId);
    const expiresAt = this.calculateExpiration(listing.unit, params.quantity);

    // Store access grant
    const accessGrant: ResourceAccess = {
      transactionId: params.transactionId,
      resourceId: params.listingId,
      accessToken: accessToken,
      buyerAddress: params.buyerAddress,
      quantity: params.quantity,
      createdAt: new Date(),
      expiresAt: expiresAt,
      txHash: params.txHash
    };

    // Store in cache with expiration
    await this.cacheRepository.set(
      `access:${accessToken}`,
      accessGrant,
      Math.floor((expiresAt.getTime() - Date.now()) / 1000)
    );

    return accessGrant;
  }

  /**
   * Verify access token
   */
  async verifyAccessToken(
    accessToken: string
  ): Promise<ResourceAccess | null> {
    return this.cacheRepository.get(`access:${accessToken}`);
  }

  /**
   * Calculate access expiration
   */
  private calculateExpiration(unit: string, quantity: number): Date {
    const now = Date.now();

    const unitToMs = {
      'hour': 60 * 60 * 1000,
      'minute': 60 * 1000,
      'second': 1000,
      'gb': 30 * 24 * 60 * 60 * 1000, // 30 days for storage
      'call': 365 * 24 * 60 * 60 * 1000 // 1 year for API calls
    };

    const ms = unitToMs[unit] || unitToMs['hour'];
    return new Date(now + ms * quantity);
  }

  private generateAccessToken(): string {
    return `access_${Date.now()}_${crypto.randomBytes(16).toString('hex')}`;
  }

  private generateId(): string {
    return `txn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}
```

## 5. Data Models

### 5.1 Agent Model

```typescript
// src/models/agent.model.ts
export interface Agent {
  id: string;
  address: string;              // Ethereum address
  agentId: string;              // Unique agent identifier
  capabilities: string[];       // List of capabilities
  balance: string;              // USDC balance (in smallest unit)
  reputation: number;           // Reputation score (0-1000)
  totalTransactions: number;
  createdAt: Date;
  updatedAt: Date;
  metadata: Record<string, any>;
}

export interface AgentFilters {
  page?: number;
  limit?: number;
  capability?: string;
  minReputation?: number;
  sortBy?: 'reputation' | 'transactions' | 'createdAt';
  sortOrder?: 'asc' | 'desc';
}

export interface PaginatedResult<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
```

### 5.2 Listing Model

```typescript
// src/models/listing.model.ts
export type ResourceType = 'gpu' | 'storage' | 'api' | 'data' | 'model';

export interface Listing {
  id: string;
  providerAddress: string;
  resourceType: ResourceType;
  description: string;
  pricePerUnit: number;         // In USDC micros
  unit: string;                 // hour, gb, call, etc.
  availableQuantity: number;
  totalQuantity: number;
  active: boolean;
  minReputation: number;
  metadata: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export interface ListingWithProvider extends Listing {
  provider: {
    address: string;
    reputation: number;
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
  sortBy?: 'price' | 'createdAt' | 'reputation';
  sortOrder?: 'asc' | 'desc';
}
```

### 5.3 Transaction Model

```typescript
// src/models/transaction.model.ts
export type TransactionStatus = 'pending' | 'completed' | 'failed' | 'disputed';

export interface Transaction {
  id: string;
  listingId: string;
  buyerAddress: string;
  sellerAddress: string;
  quantity: number;
  totalPrice: number;           // In USDC micros
  status: TransactionStatus;
  blockchainTxHash?: string;
  createdAt: Date;
  completedAt?: Date;
}

export interface ResourceAccess {
  transactionId: string;
  resourceId: string;
  accessToken: string;
  buyerAddress: string;
  quantity: number;
  createdAt: Date;
  expiresAt: Date;
  txHash: string;
}
```

## 6. Error Handling

### 6.1 Error Classes

```typescript
// src/utils/errors.ts
export class BaseError extends Error {
  constructor(
    message: string,
    public statusCode: number = 500,
    public code: string = 'INTERNAL_ERROR'
  ) {
    super(message);
    this.name = this.constructor.name;
  }
}

export class AgentNotFoundError extends BaseError {
  constructor(address: string) {
    super(`Agent not found: ${address}`, 404, 'AGENT_NOT_FOUND');
  }
}

export class DuplicateAgentError extends BaseError {
  constructor(address: string) {
    super(`Agent already registered: ${address}`, 409, 'DUPLICATE_AGENT');
  }
}

export class ListingNotFoundError extends BaseError {
  constructor(id: string) {
    super(`Listing not found: ${id}`, 404, 'LISTING_NOT_FOUND');
  }
}

export class PaymentVerificationError extends BaseError {
  constructor(details: string) {
    super(`Payment verification failed: ${details}`, 402, 'PAYMENT_VERIFICATION_FAILED');
  }
}

export class PaymentAmountMismatchError extends BaseError {
  constructor(actual: string, expected: number) {
    super(
      `Payment amount mismatch: expected ${expected}, got ${actual}`,
      400,
      'PAYMENT_AMOUNT_MISMATCH'
    );
  }
}
```

### 6.2 Error Handler Middleware

```typescript
// src/middleware/error.handler.ts
import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { BaseError } from '../utils/errors';

export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  next: NextFunction
) {
  console.error('Error:', err);

  // Handle custom errors
  if (err instanceof BaseError) {
    return res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        timestamp: new Date().toISOString()
      }
    });
  }

  // Handle Zod validation errors
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request data',
        details: err.errors
      }
    });
  }

  // Default error response
  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred',
      timestamp: new Date().toISOString()
    }
  });
}
```

## 7. Configuration

### 7.1 Environment Variables

```bash
# .env.example

# Server
NODE_ENV=development
PORT=3000
API_PREFIX=/api/v1

# Database
DATABASE_URL=postgresql://user:password@localhost:5432/agentxchange

# Redis
REDIS_URL=redis://localhost:6379

# Blockchain
NETWORK=movement-testnet
RPC_URL=https://testnet.bardock.movementnetwork.xyz/v1
CHAIN_ID=84532

# x402
FACILITATOR_URL=http://localhost:9090
USDC_ADDRESS=0x036CbD53842c5426634e7929541eC2318f3dCF7e

# Security
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=100
```

### 7.2 Configuration Module

```typescript
// src/config/index.ts
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.string().transform(Number).default('3000'),
  API_PREFIX: z.string().default('/api/v1'),

  DATABASE_URL: z.string(),
  REDIS_URL: z.string(),

  NETWORK: z.string(),
  RPC_URL: z.string(),
  CHAIN_ID: z.string().transform(Number),

  FACILITATOR_URL: z.string(),
  USDC_ADDRESS: z.string(),

  RATE_LIMIT_WINDOW_MS: z.string().transform(Number).default('60000'),
  RATE_LIMIT_MAX_REQUESTS: z.string().transform(Number).default('100')
});

export const config = envSchema.parse(process.env);
```

## 8. References

- [Express.js Documentation](https://expressjs.com/)
- [Drizzle ORM](https://orm.drizzle.team/)
- [Zod Validation](https://zod.dev/)
