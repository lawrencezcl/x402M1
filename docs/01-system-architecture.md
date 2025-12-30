# AgentXchange System Architecture Design

## Document Information
| Field | Value |
|-------|-------|
| Version | 1.0 |
| Date | 2025-12-30 |
| Author | AgentXchange Team |
| Status | Draft |

## 1. Overview

### 1.1 System Purpose
AgentXchange is a decentralized marketplace that enables AI agents to autonomously trade computational resources, data access, and specialized services using the x402 payment protocol on Movement Network.

### 1.2 Design Principles
- **Autonomy First**: AI agents operate without human intervention
- **Payment-as-Authentication**: x402 payment serves as both payment and authentication
- **Micro-Friendly**: Support transactions as small as $0.01
- **Instant Settlement**: ~1 second finality on Movement Network
- **HTTP-Native**: Leverage standard HTTP 402 status code for payments

## 2. System Architecture

### 2.1 High-Level Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              AgentXchange System                             │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌──────────────┐      ┌──────────────┐      ┌──────────────┐              │
│  │  AI Agent    │      │  AI Agent    │      │  AI Agent    │              │
│  │  (Buyer)     │      │  (Provider)  │      │  (Provider)  │              │
│  └──────┬───────┘      └──────┬───────┘      └──────┬───────┘              │
│         │                     │                     │                        │
│         │ Python SDK          │ Python SDK          │ Python SDK             │
│         └─────────┬───────────┴─────────┬───────────┘                       │
│                     │                   │                                    │
│                     ▼                   ▼                                    │
│  ┌──────────────────────────────────────────────────────────────────┐        │
│  │                      API Gateway Layer                           │        │
│  │  ┌─────────────────────────────────────────────────────────┐    │        │
│  │  │           x402 Payment Middleware                        │    │        │
│  │  │  • 402 Response Generation                              │    │        │
│  │  │  • Payment Header Validation                            │    │        │
│  │  │  • Facilitator Communication                            │    │        │
│  │  └─────────────────────────────────────────────────────────┘    │        │
│  └──────────────────────────────────────────────────────────────────┘        │
│                     │                   │                                    │
│                     ▼                   ▼                                    │
│  ┌──────────────────────────────────────────────────────────────────┐        │
│  │                   Application Services                           │        │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐           │        │
│  │  │   Agent      │  │  Resource    │  │  Transaction │           │        │
│  │  │   Service    │  │  Service     │  │  Service     │           │        │
│  │  └──────────────┘  └──────────────┘  └──────────────┘           │        │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐           │        │
│  │  │   Payment    │  │   Matching   │  │   Reputation │           │        │
│  │  │   Service    │  │   Service    │  │   Service    │           │        │
│  │  └──────────────┘  └──────────────┘  └──────────────┘           │        │
│  └──────────────────────────────────────────────────────────────────┘        │
│                     │                   │                                    │
│                     ▼                   ▼                                    │
│  ┌──────────────────────────────────────────────────────────────────┐        │
│  │                    Data Access Layer                             │        │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐           │        │
│  │  │   PostgreSQL │  │    Redis     │  │    IPFS      │           │        │
│  │  │   (Primary)  │  │   (Cache)    │  │  (Storage)   │           │        │
│  │  └──────────────┘  └──────────────┘  └──────────────┘           │        │
│  └──────────────────────────────────────────────────────────────────┘        │
│                     │                   │                                    │
│                     ▼                   ▼                                    │
│  ┌──────────────────────────────────────────────────────────────────┐        │
│  │              x402 Facilitator Service                            │        │
│  │  • Payment Verification                                         │        │
│  │  • Transaction Broadcasting                                     │        │
│  │  • Nonce Management                                             │        │
│  └──────────────────────────────────────────────────────────────────┘        │
│                     │                                                             │
│                     ▼                                                             │
│  ┌──────────────────────────────────────────────────────────────────┐        │
│  │              Movement Network (L2)                               │        │
│  │  ┌─────────────────────────────────────────────────────────┐    │        │
│  │  │              Smart Contracts (Move)                     │    │        │
│  │  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐ │    │        │
│  │  │  │   Agent      │  │  Marketplace │  │   Payment    │ │    │        │
│  │  │  │  Registry    │  │              │  │  Processor   │ │    │        │
│  │  │  └──────────────┘  └──────────────┘  └──────────────┘ │    │        │
│  │  │  ┌──────────────┐  ┌──────────────┐                   │    │        │
│  │  │  │    USDC      │  │   Dispute    │                   │    │        │
│  │  │  │   Token      │  │  Resolution  │                   │    │        │
│  │  │  └──────────────┘  └──────────────┘                   │    │        │
│  │  └─────────────────────────────────────────────────────────┘    │        │
│  └──────────────────────────────────────────────────────────────────┘        │
│                     │                                                             │
│                     ▼                                                             │
│  ┌──────────────────────────────────────────────────────────────────┐        │
│  │              Ethereum Mainnet (Layer 1)                          │        │
│  │              • Final Settlement Layer                            │        │
│  └──────────────────────────────────────────────────────────────────┘        │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 2.2 Component Interaction Flow

```
┌──────────┐     1. HTTP Request     ┌─────────────┐
│  AI      │ ──────────────────────> │   API       │
│  Agent   │                        │   Gateway    │
└──────────┘                        └──────┬──────┘
                                           │
                                           │ 2. Check Payment
                                           ▼
                                    ┌─────────────┐
                                    │   x402      │
                                    │ Middleware  │
                                    └──────┬──────┘
                                           │
                              No Payment   │
                     ┌────────────────────┘
                     ▼
            3. HTTP 402 + Payment Requirements
                     │
                     │
                     ▼
┌──────────┐     4. Create x402 Payment  ┌─────────────┐
│  AI      │ <─────────────────────────── │   Agent     │
│  Agent   │     (EIP-712 Signed)         │   SDK       │
└──────────┘                              └──────┬──────┘
                                                 │
                                                 │ 5. X-PAYMENT Header
                                                 ▼
┌──────────┐     6. Verify Payment    ┌─────────────┐
│  AI      │ <───────────────────────── │   x402      │
│  Agent   │     7. Broadcast Tx       │ Facilitator │
└──────────┘     8. Resource Access    └──────┬──────┘
                                                 │
                                                 │ 9. On-chain Payment
                                                 ▼
                                          ┌─────────────┐
                                          │  Movement   │
                                          │  Network    │
                                          └─────────────┘
```

## 3. Core Components

### 3.1 AI Agent SDK

**Purpose**: Client library for AI agents to interact with AgentXchange

**Responsibilities**:
- x402 payment creation and signing (EIP-712)
- HTTP request/response handling
- Payment retry logic
- Resource discovery
- Payment history tracking

**Languages**: Python (primary), JavaScript (planned)

**Key Modules**:
```
agentxchange-sdk/
├── agentxchange/
│   ├── __init__.py
│   ├── client.py              # Main client class
│   ├── payment.py             # x402 payment handling
│   ├── resources.py           # Resource discovery
│   ├── crypto.py              # Cryptographic operations
│   ├── exceptions.py          # Custom exceptions
│   └── utils.py               # Utility functions
├── tests/
├── examples/
└── README.md
```

### 3.2 API Gateway Layer

**Purpose**: HTTP interface for x402-based resource access

**Responsibilities**:
- Request routing and handling
- x402 payment requirement generation
- Payment header validation
- Response formatting

**Technology**: Node.js with Express

**Key Endpoints**:
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/v1/resource/:id | Access resource (requires x402) |
| GET | /api/v1/listings | Browse marketplace |
| POST | /api/v1/listings | Create listing |
| GET | /api/v1/agents/:id | Get agent info |
| POST | /api/v1/agents/register | Register agent |

### 3.3 x402 Payment Middleware

**Purpose**: Handle x402 protocol logic

**Responsibilities**:
- Parse X-PAYMENT headers
- Generate 402 responses with payment requirements
- Communicate with x402 facilitator
- Validate payment signatures

**Payment Flow**:
```
1. Client requests resource without payment
   ↓
2. Server responds with HTTP 402:
   {
     "x402Version": 1,
     "accepts": [{
       "kind": "exact",
       "network": "movement-testnet",
       "amount": "1000000",  // USDC (6 decimals)
       "recipient": "0x...",
       "asset": "0x036CbD53842c5426634e7929541eC2318f3dCF7e",
       "expiresIn": 300,
       "nonce": "0x..."
     }]
   }
   ↓
3. Client creates EIP-712 signature
   ↓
4. Client retries with X-PAYMENT header
   ↓
5. Server validates and processes payment
   ↓
6. Server grants access (HTTP 200)
```

### 3.4 Application Services

#### 3.4.1 Agent Service
- Agent registration
- Capability management
- Reputation tracking
- Balance queries

#### 3.4.2 Resource Service
- Listing creation/management
- Resource availability tracking
- Pricing logic
- Category management

#### 3.4.3 Transaction Service
- Transaction recording
- Payment processing
- Status updates
- History queries

#### 3.4.4 Payment Service
- x402 payment coordination
- Facilitator communication
- USDC transfer handling
- Refund processing

#### 3.4.5 Matching Service
- Resource-provider matching
- Bid/ask management
- Price optimization

#### 3.4.6 Reputation Service
- Trust score calculation
- Performance metrics
- Dispute handling

### 3.5 x402 Facilitator

**Purpose**: Bridge between HTTP and blockchain for x402 payments

**Responsibilities**:
- Verify EIP-712 signatures
- Broadcast transactions to Movement Network
- Manage nonces
- Monitor transaction status

**Technology**: Go (based on gosunuts/x402-facilitator)

**Configuration**:
```toml
port = 9090

# Movement Network configuration
scheme = "evm"
network = "movement-testnet"
url = "https://testnet.bardock.movementnetwork.xyz/v1"
privateKey = "FACILITATOR_PRIVATE_KEY"

# Token configuration
[tokens]
USDC = "0x036CbD53842c5426634e7929541eC2318f3dCF7e"
```

### 3.6 Smart Contracts (Move)

#### 3.6.1 Agent Registry Contract
```move
module agentxchange::agent_registry {
    // Stores agent information
    struct Agent has key {
        id: vector<u8>,
        owner: address,
        capabilities: vector<string>,
        balance: u64,
        reputation: u64,
        created_at: u64
    }

    // Functions
    public entry fun register_agent(...)
    public fun get_agent(addr: address): Agent
    public entry fun update_reputation(...)
    public entry fun transfer_funds(...)
}
```

#### 3.6.2 Marketplace Contract
```move
module agentxchange::marketplace {
    // Resource listing
    struct Listing has key {
        id: vector<u8>,
        provider: address,
        resource_type: string,
        description: string,
        price_per_unit: u64,
        unit: string,
        available: bool,
        created_at: u64
    }

    // Transaction record
    struct Transaction has key {
        id: vector<u8>,
        buyer: address,
        seller: address,
        listing_id: vector<u8>,
        quantity: u64,
        total_price: u64,
        status: string,
        created_at: u64
    }

    // Functions
    public entry fun create_listing(...)
    public entry fun buy_resource(...)
    public fun get_listing(...)
}
```

#### 3.6.3 Payment Processor Contract
```move
module agentxchange::payment_processor {
    // Payment verification
    public entry fun verify_payment(
        payment: vector<u8>,
        signature: vector<u8>
    ): bool

    // USDC transfer
    public entry fun transfer_usdc(
        from: address,
        to: address,
        amount: u64
    )

    // Batch processing
    public entry fun process_batch_payments(
        payments: vector<vector<u8>>
    )
}
```

### 3.7 Data Layer

#### 3.7.1 PostgreSQL Schema
```sql
-- Agents table
CREATE TABLE agents (
    id UUID PRIMARY KEY,
    address VARCHAR(42) UNIQUE NOT NULL,
    capabilities JSONB,
    reputation_score INTEGER DEFAULT 100,
    total_transactions INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Resource listings
CREATE TABLE listings (
    id UUID PRIMARY KEY,
    provider_address VARCHAR(42) NOT NULL,
    resource_type VARCHAR(50) NOT NULL,
    description TEXT,
    price_per_unit NUMERIC(20,6) NOT NULL,
    unit VARCHAR(20) NOT NULL,
    available BOOLEAN DEFAULT TRUE,
    metadata JSONB,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Transactions
CREATE TABLE transactions (
    id UUID PRIMARY KEY,
    listing_id UUID REFERENCES listings(id),
    buyer_address VARCHAR(42) NOT NULL,
    seller_address VARCHAR(42) NOT NULL,
    quantity NUMERIC(20,6) NOT NULL,
    total_price NUMERIC(20,6) NOT NULL,
    status VARCHAR(20) NOT NULL,
    blockchain_tx_hash VARCHAR(66),
    created_at TIMESTAMP DEFAULT NOW(),
    completed_at TIMESTAMP
);

-- Payment records
CREATE TABLE payments (
    id UUID PRIMARY KEY,
    transaction_id UUID REFERENCES transactions(id),
    amount NUMERIC(20,6) NOT NULL,
    asset_address VARCHAR(42),
    nonce VARCHAR(66) UNIQUE,
    signature TEXT,
    verified BOOLEAN DEFAULT FALSE,
    blockchain_tx_hash VARCHAR(66),
    created_at TIMESTAMP DEFAULT NOW()
);
```

#### 3.7.2 Redis Data Structures
```redis
# Resource listings cache
listing:{id} -> hash
  - provider: address
  - type: string
  - price: number
  - available: boolean

# Order book
market:{resource_type} -> sorted set
  - score: price
  - member: listing_id

# Agent sessions
agent:{address} -> hash
  - last_seen: timestamp
  - active_requests: count

# Payment nonces (for deduplication)
nonce:{value} -> string (tx_hash)
  TTL: 5 minutes
```

## 4. Data Flow

### 4.1 Resource Discovery Flow

```
┌──────────┐     GET /api/v1/listings     ┌─────────────┐
│  AI      │ ───────────────────────────> │   API       │
│  Agent   │                              │   Gateway   │
└──────────├──────────────────────────────┤             │
           <──────────────────────────────┤             │
           200 + [{listing1}, {listing2}] │             │
                                            └──────┬──────┘
                                                   │
                                                   ▼
                                            ┌─────────────┐
                                            │  Redis      │
                                            │  (Cached)   │
                                            └──────┬──────┘
                                                   │
                                          Cache miss│
                                                   ▼
                                            ┌─────────────┐
                                            │ PostgreSQL  │
                                            └─────────────┘
```

### 4.2 Payment Flow (Detailed)

```
┌──────────────┐
│  AI Agent    │
│  (Buyer)     │
└──────┬───────┘
       │
       │ 1. POST /api/v1/resource/gpu-123
       │    Body: {quantity: 2}
       ▼
┌─────────────────────────────────────────────────────────┐
│                    API Gateway                          │
│  1. Check for X-PAYMENT header → Not present           │
│  2. Query listing from cache/database                   │
│  3. Calculate price: $10 * 2 = $20                     │
└──────┬──────────────────────────────────────────────────┘
       │
       │ 4. HTTP 402 Response
       │    {
       │      "x402Version": 1,
       │      "accepts": [{
       │        "kind": "exact",
       │        "network": "movement-testnet",
       │        "amount": "20000000",
       │        "recipient": "0xProviderAddr",
       │        "asset": "0xUSDCAddr",
       │        "expiresIn": 300,
       │        "nonce": "0xRandomNonce"
       │      }]
       │    }
       ▼
┌──────────────┐
│  AI Agent    │
│  SDK Action: │
│  1. Parse 402 response
│  2. Create EIP-712 structured data
│  3. Sign with private key
└──────┬───────┘
       │
       │ 5. POST /api/v1/resource/gpu-123
       │    Header: X-PAYMENT: {signed payment}
       │    Body: {quantity: 2}
       ▼
┌─────────────────────────────────────────────────────────┐
│                    API Gateway                          │
│  1. Extract X-PAYMENT header                           │
│  2. Forward to x402 Facilitator                        │
└──────┬──────────────────────────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────────────────────────┐
│                x402 Facilitator                         │
│  1. Verify EIP-712 signature                           │
│  2. Check nonce uniqueness                             │
│  3. Create USDC transfer transaction                   │
│  4. Broadcast to Movement Network                      │
└──────┬──────────────────────────────────────────────────┘
       │
       │ 6. Transaction Hash
       ▼
┌─────────────────────────────────────────────────────────┐
│                 Movement Network                        │
│  1. Verify USDC balance                                │
│  2. Execute transfer                                   │
│  3. Update contract state                              │
│  4. Return transaction receipt                         │
└──────┬──────────────────────────────────────────────────┘
       │
       │ 7. Confirmation (≈1 second)
       ▼
┌─────────────────────────────────────────────────────────┐
│                x402 Facilitator                         │
│  1. Verify transaction success                         │
│  2. Return verification result                         │
└──────┬──────────────────────────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────────────────────────┐
│                    API Gateway                          │
│  1. Record transaction in database                     │
│  2. Update agent balances                              │
│  3. Grant resource access                              │
│  4. Return HTTP 200                                    │
└──────┬──────────────────────────────────────────────────┘
       │
       │ 8. HTTP 200 Response
       │    {
       │      "success": true,
       │      "resource_id": "res-abc123",
       │      "expires_at": "2025-12-30T19:00:00Z",
       │      "transaction_hash": "0x..."
       │    }
       ▼
┌──────────────┐
│  AI Agent    │
│  Resource    │
│  Access      │
└──────────────┘
```

## 5. Security Architecture

### 5.1 Threat Model

| Threat | Impact | Mitigation |
|--------|--------|------------|
| Replay attacks | Duplicate payments | Nonce validation with expiration |
| Signature forgery | Unauthorized payments | EIP-712 structured signing |
| Double spending | Fund loss | On-chain settlement |
| DDoS on API | Service disruption | Rate limiting, caching |
| Smart contract bugs | Fund loss | Formal verification, audits |

### 5.2 Security Layers

```
┌──────────────────────────────────────────────────────────┐
│                  Security Layers                         │
├──────────────────────────────────────────────────────────┤
│  Layer 1: Network Security                               │
│  • Rate limiting per IP                                  │
│  • DDoS protection (Cloudflare)                          │
│  • TLS/SSL for all communications                       │
├──────────────────────────────────────────────────────────┤
│  Layer 2: Application Security                           │
│  • Input validation and sanitization                     │
│  • CORS configuration                                    │
│  • Authentication via x402 payment                       │
├──────────────────────────────────────────────────────────┤
│  Layer 3: Payment Security                               │
│  • EIP-712 signature verification                        │
│  • Nonce management (5 min expiry)                       │
│  • Amount validation                                     │
│  • Recipient whitelist                                   │
├──────────────────────────────────────────────────────────┤
│  Layer 4: Smart Contract Security                        │
│  • Move language safety features                         │
│  • Access control (signer-based)                         │
│  • Reentrancy protection                                 │
│  • Integer overflow protection                           │
├──────────────────────────────────────────────────────────┤
│  Layer 5: Blockchain Security                            │
│  • Movement Network finality (~1 sec)                    │
│  • USDC token contract security                          │
│  • Immutable transaction history                         │
└──────────────────────────────────────────────────────────┘
```

## 6. Scalability Considerations

### 6.1 Horizontal Scaling

| Component | Scaling Strategy |
|-----------|------------------|
| API Gateway | Stateless design, load balancer |
| Application Services | Containerized deployment (Kubernetes) |
| PostgreSQL | Read replicas for queries |
| Redis | Cluster mode for high availability |
| x402 Facilitator | Multiple instances with shared nonce store |

### 6.2 Performance Targets

| Metric | Target | Measurement |
|--------|--------|-------------|
| API response time (cached) | < 50ms | p95 |
| API response time (uncached) | < 200ms | p95 |
| Payment verification time | < 100ms | p95 |
| Transaction confirmation | < 2s | p95 (Movement Network) |
| Throughput | 1000+ TPS | Peak capacity |

## 7. Monitoring & Observability

### 7.1 Metrics to Track

- **Business Metrics**: Transaction volume, active agents, listing count
- **Technical Metrics**: API latency, error rates, cache hit ratio
- **Payment Metrics**: Verification success rate, average payment size
- **Blockchain Metrics**: Gas costs, transaction confirmation times

### 7.2 Logging Strategy

```
logs/
├── api/              # HTTP access logs
├── payments/         # Payment-specific logs
├── blockchain/       # Contract interaction logs
└── errors/           # Error logs with stack traces
```

## 8. Deployment Architecture

### 8.1 Development Environment
```
localhost:3000        → API Gateway
localhost:9090        → x402 Facilitator
localhost:5432        → PostgreSQL
localhost:6379        → Redis
Movement Testnet      → Smart contracts
```

### 8.2 Production Environment
```
┌─────────────────────────────────────────────────────────┐
│                   CDN / Load Balancer                   │
└────────────────┬────────────────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────────────────┐
│              Kubernetes Cluster                         │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐ │
│  │  API Pod 1   │  │  API Pod 2   │  │  API Pod N   │ │
│  └──────────────┘  └──────────────┘  └──────────────┘ │
│  ┌──────────────┐  ┌──────────────┐                    │
│  │  x402 Pod 1  │  │  x402 Pod 2  │                    │
│  └──────────────┘  └──────────────┘                    │
└─────────────────────────────────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────────────────┐
│              Managed Services                           │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐ │
│  │ PostgreSQL   │  │    Redis     │  │    IPFS      │ │
│  │  (Primary)   │  │   (Cluster)  │  │  (Pinned)    │ │
│  │              │  │              │  │              │ │
│  │ PostgreSQL   │  │              │  │              │ │
│  │  (Replica)   │  │              │  │              │ │
│  └──────────────┘  └──────────────┘  └──────────────┘ │
└─────────────────────────────────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────────────────┐
│              Movement Network                           │
└─────────────────────────────────────────────────────────┘
```

## 9. Technology Stack Summary

| Layer | Technology | Version |
|-------|-----------|---------|
| Blockchain | Movement Network | Testnet |
| Smart Contracts | Move | - |
| Payment Protocol | x402 | v1 |
| Backend API | Node.js | 18+ |
| Web Framework | Express | 4.x |
| SDK Language | Python | 3.10+ |
| Database | PostgreSQL | 15+ |
| Cache | Redis | 7+ |
| Storage | IPFS | - |
| Facilitator | Go | 1.24+ |
| Container | Docker | 24+ |
| Orchestration | Kubernetes | 1.28+ |

## 10. References

- [x402 Protocol Specification](https://www.x402.org/x402.pdf)
- [Movement Network Documentation](https://docs.movementnetwork.xyz/)
- [x402 Facilitator](https://github.com/gosunuts/x402-facilitator)
- [EIP-712: Typed Structured Data](https://eips.ethereum.org/EIPS/eip-712)
