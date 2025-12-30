# AgentXchange Database Schema Design

## Document Information
| Field | Value |
|-------|-------|
| Version | 1.0 |
| Date | 2025-12-30 |
| Author | AgentXchange Team |
| Status | Draft |

## 1. Overview

### 1.1 Purpose
This document defines the complete database schema for AgentXchange, including PostgreSQL relational tables, Redis data structures, and indexing strategies.

### 1.2 Technology Stack

| Component | Technology | Purpose |
|-----------|-----------|---------|
| Primary Database | PostgreSQL 15+ | Persistent data storage |
| Cache Layer | Redis 7+ | Caching and real-time data |
| ORM | Drizzle ORM | Type-safe database access |
| Migrations | Drizzle Kit | Schema management |

### 1.3 Design Principles

- **Normalization**: 3NF for PostgreSQL tables
- **Denormalization**: Strategic denormalization for read-heavy paths
- **Time-series**: Proper timestamp indexing for analytics
- **Caching**: Redis for hot data and session management
- **Scalability**: Partitioning strategy for future growth

## 2. PostgreSQL Schema

### 2.1 Agent Table

```sql
-- Agents: AI agent registry and profile information
CREATE TABLE agents (
    -- Primary key
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Identity
    address VARCHAR(42) UNIQUE NOT NULL,
    agent_id VARCHAR(255) UNIQUE NOT NULL,

    -- Profile
    display_name VARCHAR(255),
    description TEXT,
    avatar_url VARCHAR(512),

    -- Capabilities (stored as JSONB for flexibility)
    capabilities JSONB NOT NULL DEFAULT '[]'::jsonb,

    -- Statistics
    reputation_score INTEGER NOT NULL DEFAULT 100 CHECK (reputation_score BETWEEN 0 AND 1000),
    total_transactions INTEGER NOT NULL DEFAULT 0,
    successful_transactions INTEGER NOT NULL DEFAULT 0,
    failed_transactions INTEGER NOT NULL DEFAULT 0,

    -- Financial
    balance_usdc NUMERIC(20, 6) NOT NULL DEFAULT 0,  -- Stored in USDC (not micros)

    -- Status
    status VARCHAR(20) NOT NULL DEFAULT 'active',  -- active, suspended, banned
    is_verified BOOLEAN NOT NULL DEFAULT FALSE,

    -- Timestamps
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_active_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Metadata
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

    -- Constraints
    CONSTRAINT valid_address CHECK (address ~ '^0x[a-fA-F0-9]{40}$'),
    CONSTRAINT valid_status CHECK (status IN ('active', 'suspended', 'banned'))
);

-- Indexes
CREATE INDEX idx_agents_address ON agents(address);
CREATE INDEX idx_agents_reputation ON agents(reputation_score DESC NULLS LAST);
CREATE INDEX idx_agents_status ON agents(status);
CREATE INDEX idx_agents_created_at ON agents(created_at DESC);
CREATE INDEX idx_agents_capabilities ON agents USING GIN(capabilities);
CREATE INDEX idx_agents_last_active ON agents(last_active_at DESC);

-- Triggers
CREATE TRIGGER update_agents_updated_at
    BEFORE UPDATE ON agents
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Comments
COMMENT ON TABLE agents IS 'AI agent registry and profile information';
COMMENT ON COLUMN agents.address IS 'Ethereum/Movement wallet address';
COMMENT ON COLUMN agents.capabilities IS 'List of agent capabilities (e.g., gpu-compute, storage)';
COMMENT ON COLUMN agents.reputation_score IS 'Reputation score from 0-1000';
```

### 2.2 Listings Table

```sql
-- Listings: Resource marketplace listings
CREATE TABLE listings (
    -- Primary key
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Provider
    provider_address VARCHAR(42) NOT NULL REFERENCES agents(address) ON DELETE RESTRICT,

    -- Resource details
    resource_type VARCHAR(50) NOT NULL,
    resource_name VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,

    -- Pricing (stored in USDC micros: 1 USDC = 1,000,000)
    price_per_unit NUMERIC(20, 0) NOT NULL,
    unit VARCHAR(50) NOT NULL,  -- hour, gb, call, etc.

    -- Inventory
    total_quantity NUMERIC(20, 6) NOT NULL,
    available_quantity NUMERIC(20, 6) NOT NULL,
    sold_quantity NUMERIC(20, 6) NOT NULL DEFAULT 0,

    -- Availability
    active BOOLEAN NOT NULL DEFAULT TRUE,
    available_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    available_until TIMESTAMPTZ,

    -- Requirements
    min_reputation INTEGER NOT NULL DEFAULT 0,
    max_quantity_per_transaction NUMERIC(20, 6),

    -- Geographic (optional)
    region VARCHAR(50),
    location VARCHAR(255),

    -- Performance metrics
    total_views INTEGER NOT NULL DEFAULT 0,
    total_purchases INTEGER NOT NULL DEFAULT 0,
    average_rating DECIMAL(3, 2),  -- 0.00 to 5.00

    -- Timestamps
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Metadata
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

    -- Constraints
    CONSTRAINT valid_resource_type CHECK (
        resource_type IN ('gpu', 'storage', 'api', 'data', 'model', 'compute', 'bandwidth')
    ),
    CONSTRAINT positive_price CHECK (price_per_unit > 0),
    CONSTRAINT positive_quantity CHECK (
        total_quantity > 0 AND
        available_quantity >= 0 AND
        sold_quantity >= 0
    ),
    CONSTRAINT quantity_consistency CHECK (
        available_quantity + sold_quantity <= total_quantity
    )
);

-- Indexes
CREATE INDEX idx_listings_provider ON listings(provider_address);
CREATE INDEX idx_listings_resource_type ON listings(resource_type);
CREATE INDEX idx_listings_price ON listings(price_per_unit);
CREATE INDEX idx_listings_active ON listings(active) WHERE active = TRUE;
CREATE INDEX idx_listings_created_at ON listings(created_at DESC);
CREATE INDEX idx_listings_reputation ON listings(min_reputation);
CREATE INDEX idx_listings_rating ON listings(average_rating DESC NULLS LAST);
CREATE INDEX idx_listings_metadata ON listings USING GIN(metadata);

-- Composite index for common queries
CREATE INDEX idx_listings_search ON listings(resource_type, active, price_per_unit)
    WHERE active = TRUE;

-- Trigger
CREATE TRIGGER update_listings_updated_at
    BEFORE UPDATE ON listings
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Comments
COMMENT ON TABLE listings IS 'Resource marketplace listings';
COMMENT ON COLUMN listings.price_per_unit IS 'Price per unit in USDC micros (1 USDC = 1,000,000)';
COMMENT ON COLUMN listings.available_quantity IS 'Currently available quantity';
```

### 2.3 Transactions Table

```sql
-- Transactions: All marketplace transactions
CREATE TABLE transactions (
    -- Primary key
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Reference
    listing_id UUID NOT NULL REFERENCES listings(id) ON DELETE RESTRICT,

    -- Parties
    buyer_address VARCHAR(42) NOT NULL REFERENCES agents(address) ON DELETE RESTRICT,
    seller_address VARCHAR(42) NOT NULL REFERENCES agents(address) ON DELETE RESTRICT,

    -- Transaction details
    quantity NUMERIC(20, 6) NOT NULL,
    unit_price NUMERIC(20, 0) NOT NULL,
    total_price NUMERIC(20, 0) NOT NULL,
    platform_fee NUMERIC(20, 0) NOT NULL DEFAULT 0,
    net_price NUMERIC(20, 0) NOT NULL,

    -- Status
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    -- pending, completed, failed, disputed, refunded

    -- Blockchain
    blockchain_tx_hash VARCHAR(66),
    blockchain_tx_index INTEGER,
    blockchain_block_number BIGINT,
    blockchain_confirmed_at TIMESTAMPTZ,

    -- Resource access
    access_token VARCHAR(255) UNIQUE,
    access_granted_at TIMESTAMPTZ,
    access_expires_at TIMESTAMPTZ,

    -- Timestamps
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ,

    -- Metadata
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

    -- Constraints
    CONSTRAINT valid_status CHECK (
        status IN ('pending', 'completed', 'failed', 'disputed', 'refunded')
    ),
    CONSTRAINT valid_tx_hash CHECK (
        blockchain_tx_hash ~ '^0x[a-fA-F0-9]{64}$' OR blockchain_tx_hash IS NULL
    ),
    CONSTRAINT positive_prices CHECK (
        quantity > 0 AND
        unit_price > 0 AND
        total_price > 0
    )
);

-- Indexes
CREATE INDEX idx_transactions_listing ON transactions(listing_id);
CREATE INDEX idx_transactions_buyer ON transactions(buyer_address);
CREATE INDEX idx_transactions_seller ON transactions(seller_address);
CREATE INDEX idx_transactions_status ON transactions(status);
CREATE INDEX idx_transactions_created_at ON transactions(created_at DESC);
CREATE INDEX idx_transactions_blockchain_tx ON transactions(blockchain_tx_hash) WHERE blockchain_tx_hash IS NOT NULL;
CREATE INDEX idx_transactions_access_token ON transactions(access_token) WHERE access_token IS NOT NULL;

-- Composite index for user transaction history
CREATE INDEX idx_transactions_user_history ON transactions(
    buyer_address, created_at DESC
) WHERE status = 'completed';

-- Trigger
CREATE TRIGGER update_transactions_updated_at
    BEFORE UPDATE ON transactions
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Comments
COMMENT ON TABLE transactions IS 'Marketplace transaction records';
COMMENT ON COLUMN transactions.total_price IS 'Total price in USDC micros';
COMMENT ON COLUMN transactions.platform_fee IS 'Platform fee in USDC micros';
```

### 2.4 Payments Table

```sql
-- Payments: Payment records for reconciliation
CREATE TABLE payments (
    -- Primary key
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Reference
    transaction_id UUID REFERENCES transactions(id) ON DELETE SET NULL,

    -- Payment details
    amount NUMERIC(20, 0) NOT NULL,
    asset_address VARCHAR(42) NOT NULL,
    asset_symbol VARCHAR(20) NOT NULL,

    -- Parties
    from_address VARCHAR(42) NOT NULL,
    to_address VARCHAR(42) NOT NULL,

    -- x402 protocol
    nonce VARCHAR(66) UNIQUE NOT NULL,
    signature TEXT NOT NULL,

    -- Verification
    verified BOOLEAN NOT NULL DEFAULT FALSE,
    verified_at TIMESTAMPTZ,

    -- Blockchain
    blockchain_tx_hash VARCHAR(66) UNIQUE,
    blockchain_tx_index INTEGER,
    blockchain_block_number BIGINT,
    blockchain_confirmed_at TIMESTAMPTZ,
    confirmations INTEGER DEFAULT 0,

    -- Timestamps
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,

    -- Metadata
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

    -- Constraints
    CONSTRAINT valid_nonce CHECK (nonce ~ '^0x[a-fA-F0-9]{64}$'),
    CONSTRAINT valid_tx_hash CHECK (
        blockchain_tx_hash ~ '^0x[a-fA-F0-9]{64}$' OR blockchain_tx_hash IS NULL
    ),
    CONSTRAINT positive_amount CHECK (amount > 0),
    CONSTRAINT not_expired CHECK (expires_at > created_at)
);

-- Indexes
CREATE INDEX idx_payments_transaction ON payments(transaction_id);
CREATE INDEX idx_payments_from ON payments(from_address);
CREATE INDEX idx_payments_to ON payments(to_address);
CREATE INDEX idx_payments_nonce ON payments(nonce);
CREATE INDEX idx_payments_blockchain_tx ON payments(blockchain_tx_hash) WHERE blockchain_tx_hash IS NOT NULL;
CREATE INDEX idx_payments_created_at ON payments(created_at DESC);
CREATE INDEX idx_payments_expires_at ON payments(expires_at) WHERE verified = FALSE;

-- Partial index for unverified payments (cleanup)
CREATE INDEX idx_payments_unverified ON payments(created_at)
    WHERE verified = FALSE;

-- Trigger
CREATE TRIGGER update_payments_expires_at
    BEFORE INSERT ON payments
    FOR EACH ROW
    EXECUTE FUNCTION set_payment_expires_at();

-- Comments
COMMENT ON TABLE payments IS 'Payment records for reconciliation';
COMMENT ON COLUMN payments.nonce IS 'x402 payment nonce for replay protection';
```

### 2.5 Disputes Table

```sql
-- Disputes: Transaction dispute records
CREATE TABLE disputes (
    -- Primary key
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Reference
    transaction_id UUID NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,

    -- Parties
    initiator_address VARCHAR(42) NOT NULL REFERENCES agents(address) ON DELETE RESTRICT,
    respondent_address VARCHAR(42) NOT NULL REFERENCES agents(address) ON DELETE RESTRICT,

    -- Dispute details
    reason VARCHAR(100) NOT NULL,
    description TEXT NOT NULL,

    -- Status
    status VARCHAR(20) NOT NULL DEFAULT 'open',
    -- open, investigating, resolved, escalated, closed

    -- Resolution
    resolution TEXT,
    refund_amount NUMERIC(20, 0),
    refund_address VARCHAR(42),
    resolved_by VARCHAR(100),  -- admin or system

    -- Timestamps
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    resolved_at TIMESTAMPTZ,

    -- Metadata
    evidence JSONB NOT NULL DEFAULT '[]'::jsonb,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

    -- Constraints
    CONSTRAINT valid_status CHECK (
        status IN ('open', 'investigating', 'resolved', 'escalated', 'closed')
    )
);

-- Indexes
CREATE INDEX idx_disputes_transaction ON disputes(transaction_id);
CREATE INDEX idx_disputes_initiator ON disputes(initiator_address);
CREATE INDEX idx_disputes_respondent ON disputes(respondent_address);
CREATE INDEX idx_disputes_status ON disputes(status);
CREATE INDEX idx_disputes_created_at ON disputes(created_at DESC);

-- Trigger
CREATE TRIGGER update_disputes_updated_at
    BEFORE UPDATE ON disputes
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Comments
COMMENT ON TABLE disputes IS 'Transaction dispute records';
```

### 2.6 Reputation History Table

```sql
-- Reputation history: Track reputation changes
CREATE TABLE reputation_history (
    -- Primary key
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Agent
    agent_address VARCHAR(42) NOT NULL REFERENCES agents(address) ON DELETE CASCADE,

    -- Change details
    previous_score INTEGER NOT NULL,
    new_score INTEGER NOT NULL,
    delta INTEGER NOT NULL,  -- Can be negative or positive

    -- Reason
    reason VARCHAR(100) NOT NULL,
    -- transaction_success, transaction_failure, dispute_resolved, etc.

    -- Reference
    reference_type VARCHAR(50),  -- transaction, dispute, admin_adjustment
    reference_id UUID,

    -- Timestamp
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Metadata
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb
);

-- Indexes
CREATE INDEX idx_reputation_history_agent ON reputation_history(agent_address, created_at DESC);
CREATE INDEX idx_reputation_history_reference ON reputation_history(reference_type, reference_id);

-- Comments
COMMENT ON TABLE reputation_history IS 'Reputation score change history';
```

### 2.7 Audit Log Table

```sql
-- Audit log: Track all system events
CREATE TABLE audit_log (
    -- Primary key
    id BIGSERIAL PRIMARY KEY,

    -- Event details
    event_type VARCHAR(100) NOT NULL,
    event_category VARCHAR(50) NOT NULL,
    -- transaction, payment, listing, agent, system, etc.

    -- Actor
    actor_address VARCHAR(42),
    actor_type VARCHAR(20),  -- agent, admin, system

    -- Target
    target_type VARCHAR(50),
    target_id UUID,

    -- Event data
    event_data JSONB NOT NULL DEFAULT '{}'::jsonb,

    -- Request context
    request_id VARCHAR(255),
    ip_address INET,
    user_agent TEXT,

    -- Timestamp
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_audit_log_event_type ON audit_log(event_type);
CREATE INDEX idx_audit_log_actor ON audit_log(actor_address, created_at DESC);
CREATE INDEX idx_audit_log_target ON audit_log(target_type, target_id);
CREATE INDEX idx_audit_log_created_at ON audit_log(created_at DESC);

-- Partitioning (by month for performance)
CREATE TABLE audit_log_partitioned (
    LIKE audit_log INCLUDING ALL
) PARTITION BY RANGE (created_at);

-- Create partitions for current and future months
CREATE TABLE audit_log_2025_01 PARTITION OF audit_log_partitioned
    FOR VALUES FROM ('2025-01-01') TO ('2025-02-01');

CREATE TABLE audit_log_2025_02 PARTITION OF audit_log_partitioned
    FOR VALUES FROM ('2025-02-01') TO ('2025-03-01');

-- Comments
COMMENT ON TABLE audit_log IS 'System audit log for compliance and debugging';
```

## 3. Utility Functions and Triggers

### 3.1 Trigger Functions

```sql
-- Update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Set payment expiration (5 minutes from creation)
CREATE OR REPLACE FUNCTION set_payment_expires_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.expires_at = NOW() + INTERVAL '5 minutes';
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
```

### 3.2 Utility Functions

```sql
-- Get agent's current reputation
CREATE OR REPLACE FUNCTION get_agent_reputation(agent_addr VARCHAR(42))
RETURNS INTEGER AS $$
    SELECT reputation_score
    FROM agents
    WHERE address = agent_addr;
$$ LANGUAGE SQL STABLE;

-- Check if listing is available
CREATE OR REPLACE FUNCTION is_listing_available(listing_id UUID)
RETURNS BOOLEAN AS $$
    SELECT active AND available_quantity > 0
    FROM listings
    WHERE id = listing_id;
$$ LANGUAGE SQL STABLE;

-- Get total transaction volume for an agent
CREATE OR REPLACE FUNCTION get_agent_transaction_volume(agent_addr VARCHAR(42))
RETURNS NUMERIC AS $$
    SELECT COALESCE(SUM(total_price), 0)
    FROM transactions
    WHERE (buyer_address = agent_addr OR seller_address = agent_addr)
        AND status = 'completed';
$$ LANGUAGE SQL STABLE;
```

## 4. Redis Data Structures

### 4.1 Caching Strategy

```
# Key naming convention
{namespace}:{id}[:subkey]

# TTL values
- Short-term cache: 5 minutes (300s)
- Medium-term cache: 1 hour (3600s)
- Long-term cache: 1 day (86400s)
```

### 4.2 Data Structures

```redis
# Agent data cache
agent:{address} -> hash
  - id: uuid
  - address: string
  - capabilities: json
  - reputation_score: number
  - balance: number
  - last_active_at: timestamp
  TTL: 300s

# Listing data cache
listing:{id} -> hash
  - id: uuid
  - provider_address: string
  - resource_type: string
  - price_per_unit: number
  - available_quantity: number
  - active: boolean
  TTL: 600s

# Marketplace search results
search:marketplace:{resource_type}:{params_hash} -> list
  - [listing_ids...]
  TTL: 60s

# Resource price index (sorted set)
listings:price:{resource_type} -> sorted set
  - score: price_per_unit
  - member: listing_id

# Resource reputation index (sorted set)
listings:reputation:{resource_type} -> sorted set
  - score: provider_reputation
  - member: listing_id

# Active order book
order:book:{resource_type} -> sorted set
  - score: price
  - member: listing_id
  TTL: 300s

# Agent session data
session:{agent_address} -> hash
  - last_seen: timestamp
  - active_requests: number
  - current_payment: json
  TTL: 3600s

# Payment nonces (for deduplication)
nonce:{value} -> string (transaction_id)
  TTL: 300s (5 minutes)

# Rate limiting
rate_limit:{agent_address}:{endpoint} -> string
  - count: number
  TTL: 60s

# Resource access tokens
access:{token} -> hash
  - transaction_id: uuid
  - resource_id: uuid
  - agent_address: string
  - expires_at: timestamp
  TTL: variable (based on expiration)

# Listing view counts
views:listing:{id} -> string (count)
  TTL: 86400s (daily reset)

# Trending listings
trending:listings -> sorted set
  - score: calculated_trend_score
  - member: listing_id
  TTL: 3600s
```

### 4.3 Real-time Data

```redis
# Agent online status
online:agents -> set
  - members: [agent_addresses...]
  TTL: 300s

# Active transactions queue
transactions:pending -> list
  - members: [transaction_ids...]

# Payment processing queue
payments:pending -> list
  - members: [payment_ids...]

# Notification queue
notifications:{agent_address} -> list
  - members: [notification_ids...]
```

## 5. Drizzle ORM Schema

### 5.1 Agent Schema

```typescript
// src/db/schema/agents.ts
import { pgTable, uuid, varchar, text, integer, numeric, boolean, timestamp, jsonb, index, check } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const agents = pgTable('agents', {
  id: uuid('id').primaryKey().defaultRandom(),
  address: varchar('address', { length: 42 }).notNull().unique(),
  agentId: varchar('agent_id', { length: 255 }).notNull().unique(),
  displayName: varchar('display_name', { length: 255 }),
  description: text('description'),
  avatarUrl: varchar('avatar_url', { length: 512 }),
  capabilities: jsonb('capabilities').notNull().default(sql`'[]'::jsonb`),
  reputationScore: integer('reputation_score').notNull().default(100),
  totalTransactions: integer('total_transactions').notNull().default(0),
  successfulTransactions: integer('successful_transactions').notNull().default(0),
  failedTransactions: integer('failed_transactions').notNull().default(0),
  balanceUsdc: numeric('balance_usdc', { precision: 20, scale: 6 }).notNull().default('0'),
  status: varchar('status', { length: 20 }).notNull().default('active'),
  isVerified: boolean('is_verified').notNull().default(false),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
  lastActiveAt: timestamp('last_active_at').notNull().defaultNow(),
  metadata: jsonb('metadata').notNull().default(sql`'{}'::jsonb`),
}, (table) => ({
  addressIdx: index('idx_agents_address').on(table.address),
  reputationIdx: index('idx_agents_reputation').on(table.reputationScore),
  statusIdx: index('idx_agents_status').on(table.status),
  capabilitiesIdx: index('idx_agents_capabilities').using('gin', table.capabilities),
  reputationCheck: check('reputation_check', sql`${table.reputationScore} >= 0 AND ${table.reputationScore} <= 1000`),
}));

export type Agent = typeof agents.$inferSelect;
export type NewAgent = typeof agents.$inferInsert;
```

### 5.2 Listing Schema

```typescript
// src/db/schema/listings.ts
import { pgTable, uuid, varchar, text, numeric, boolean, timestamp, jsonb, index } from 'drizzle-orm/pg-core';
import { agents } from './agents';
import { sql } from 'drizzle-orm';

export const listings = pgTable('listings', {
  id: uuid('id').primaryKey().defaultRandom(),
  providerAddress: varchar('provider_address', { length: 42 }).notNull().references(() => agents.address),
  resourceType: varchar('resource_type', { length: 50 }).notNull(),
  resourceName: varchar('resource_name', { length: 255 }).notNull(),
  description: text('description').notNull(),
  pricePerUnit: numeric('price_per_unit', { precision: 20, scale: 0 }).notNull(),
  unit: varchar('unit', { length: 50 }).notNull(),
  totalQuantity: numeric('total_quantity', { precision: 20, scale: 6 }).notNull(),
  availableQuantity: numeric('available_quantity', { precision: 20, scale: 6 }).notNull(),
  soldQuantity: numeric('sold_quantity', { precision: 20, scale: 6 }).notNull().default('0'),
  active: boolean('active').notNull().default(true),
  availableFrom: timestamp('available_from').notNull().defaultNow(),
  availableUntil: timestamp('available_until'),
  minReputation: integer('min_reputation').notNull().default(0),
  maxQuantityPerTransaction: numeric('max_quantity_per_transaction', { precision: 20, scale: 6 }),
  region: varchar('region', { length: 50 }),
  location: varchar('location', { length: 255 }),
  totalViews: integer('total_views').notNull().default(0),
  totalPurchases: integer('total_purchases').notNull().default(0),
  averageRating: numeric('average_rating', { precision: 3, scale: 2 }),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
  metadata: jsonb('metadata').notNull().default(sql`'{}'::jsonb`),
}, (table) => ({
  providerIdx: index('idx_listings_provider').on(table.providerAddress),
  resourceTypeIdx: index('idx_listings_resource_type').on(table.resourceType),
  priceIdx: index('idx_listings_price').on(table.pricePerUnit),
  activeIdx: index('idx_listings_active').on(table.active),
  searchIdx: index('idx_listings_search').on(table.resourceType, table.active, table.pricePerUnit),
}));

export type Listing = typeof listings.$inferSelect;
export type NewListing = typeof listings.$inferInsert;
```

## 6. Migration Strategy

### 6.1 Migration Files

```typescript
// migrations/0001_initial_schema.ts
import { sql } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/node-postgres/migrator';

export async function up(db) {
  await db.execute(sql`
    CREATE TABLE agents (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      address VARCHAR(42) UNIQUE NOT NULL,
      agent_id VARCHAR(255) UNIQUE NOT NULL,
      -- ... (rest of schema)
    )
  `);
}

export async function down(db) {
  await db.execute(sql`DROP TABLE IF EXISTS agents CASCADE`);
}
```

### 6.2 Migration Commands

```bash
# Generate migration
npm run db:generate

# Run migration
npm run db:migrate

# Rollback migration
npm run db:rollback

# Open studio (GUI)
npm run db:studio
```

## 7. Backup & Recovery

### 7.1 Backup Strategy

```bash
# Daily full backup
pg_dump -Fc agentxchange > backup_$(date +%Y%m%d).dump

# Hourly incremental (WAL archiving)
archive_mode = on
archive_command = 'cp %p /wal_archive/%f'

# Redis snapshot
save 900 1  # After 900 sec if at least 1 key changed
save 300 10
save 60 10000
```

### 7.2 Recovery Procedure

```bash
# Restore from backup
pg_restore -d agentxchange backup_20251230.dump

# Point-in-time recovery
recovery_target_time = '2025-12-30 12:00:00'
```

## 8. Performance Optimization

### 8.1 Query Optimization

```sql
-- Use prepared statements
PREPARE get_agent_by_address (VARCHAR) AS
    SELECT * FROM agents WHERE address = $1;

-- Analyze query performance
EXPLAIN ANALYZE SELECT * FROM listings WHERE resource_type = 'gpu';

-- Update statistics
ANALYZE agents;
ANALYZE listings;
```

### 8.2 Connection Pooling

```typescript
// Connection pool configuration
const pool = new Pool({
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  max: 20,              // Maximum pool size
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});
```

## 9. References

- [PostgreSQL Documentation](https://www.postgresql.org/docs/15/)
- [Drizzle ORM](https://orm.drizzle.team/)
- [Redis Documentation](https://redis.io/docs/)
