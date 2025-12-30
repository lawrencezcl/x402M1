# AgentXchange Security Design

## Document Information
| Field | Value |
|-------|-------|
| Version | 1.0 |
| Date | 2025-12-30 |
| Author | AgentXchange Team |
| Status | Draft |

## 1. Overview

### 1.1 Purpose
This document outlines the security architecture, threat models, and mitigation strategies for the AgentXchange platform, protecting both AI agents and the marketplace infrastructure.

### 1.2 Security Principles

| Principle | Description |
|-----------|-------------|
| **Zero Trust** | Verify every request, regardless of source |
| **Defense in Depth** | Multiple layers of security controls |
| **Least Privilege** | Minimal access required for functionality |
| **Fail Secure** | Default to secure state on errors |
| **Audit Everything** | Comprehensive logging for forensic analysis |

## 2. Threat Model

### 2.1 Attack Surface Analysis

```
┌─────────────────────────────────────────────────────────────┐
│                      Attack Surface                         │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │   API Layer  │  │   Payment    │  │  Blockchain  │      │
│  │              │  │   System     │  │   Layer      │      │
│  │  • DDoS      │  │  • Replay    │  │  • Smart     │      │
│  │  • Injection │  │  • Forgery   │  │    Contract  │      │
│  │  • Bypass    │  │  • Double    │  │    Bugs      │      │
│  └──────────────┘  │    Spend     │  └──────────────┘      │
│                    └──────────────┘                          │
│                                                             │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │   Data       │  │   Identity   │  │  Integration │      │
│  │   Layer      │  │   System     │  │     Points   │      │
│  │  • SQL       │  │  • Imperson  │  │  • Facilitat │      │
│  │    Inject    │  │    ation     │  │    or Comprom│      │
│  │  • Data      │  │  • Key       │  │    ise       │      │
│  │    Leak      │  │    Theft     │  │              │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### 2.2 Threat Categories

| Category | Description | Risk Level |
|----------|-------------|------------|
| **Payment Attacks** | Replay, double-spend, signature forgery | HIGH |
| **Smart Contract** | Reentrancy, overflow, unauthorized access | HIGH |
| **API Attacks** | DDoS, injection, authentication bypass | MEDIUM |
| **Data Security** | SQL injection, data breach, unauthorized access | MEDIUM |
| **Infrastructure** | Server compromise, supply chain attacks | MEDIUM |

### 2.3 Specific Threats

#### Payment Replay Attacks
```mermaid
sequenceDiagram
    attacker->>API: Intercept payment
    attacker->>API: Reuse payment signature
    API->>Facilitator: Verify nonce
    Facilitator-->>API: Nonce already used
    API-->>attacker: Payment rejected
```

**Mitigation**: Nonce tracking with 5-minute expiration

#### Signature Forgery
**Threat**: Attacker creates fake payment signatures

**Mitigation**:
- EIP-712 structured data signing
- Contract address verification
- Amount validation

#### Smart Contract Reentrancy
**Threat**: Reentrant calls drain contract funds

**Mitigation**: Move's resource-oriented programming prevents reentrancy by default

## 3. Security Architecture

### 3.1 Security Layers

```
┌─────────────────────────────────────────────────────────────┐
│                  Layer 7: Application Logging                │
│                  • Audit trail                              │
│                  • Anomaly detection                        │
├─────────────────────────────────────────────────────────────┤
│                  Layer 6: Application Security              │
│                  • Input validation                         │
│                  • Output encoding                          │
│                  • Error handling                           │
├─────────────────────────────────────────────────────────────┤
│                  Layer 5: Payment Security                  │
│                  • EIP-712 signatures                       │
│                  • Nonce validation                         │
│                  • Amount verification                       │
├─────────────────────────────────────────────────────────────┤
│                  Layer 4: API Security                      │
│                  • Rate limiting                            │
│                  • Authentication                           │
│                  • Authorization                            │
├─────────────────────────────────────────────────────────────┤
│                  Layer 3: Data Security                     │
│                  • Encryption at rest                       │
│                  • Encryption in transit                    │
│                  • Access controls                          │
├─────────────────────────────────────────────────────────────┤
│                  Layer 2: Network Security                  │
│                  • DDoS protection                          │
│                  • TLS/SSL                                 │
│                  • Firewall rules                           │
├─────────────────────────────────────────────────────────────┤
│                  Layer 1: Infrastructure Security           │
│                  • Hardened servers                         │
│                  • Secure boot                              │
│                  • Hardware security modules                │
└─────────────────────────────────────────────────────────────┘
```

### 3.2 Payment Security Flow

```
┌──────────────┐
│   Client     │
│  Request     │
└──────┬───────┘
       │
       ▼
┌──────────────────────────────────────────────────────────┐
│                  Rate Limit Check                         │
│  • IP-based limiting                                     │
│  • Per-agent limiting                                    │
│  • Burst protection                                      │
└──────┬───────────────────────────────────────────────────┘
       │ Pass
       ▼
┌──────────────────────────────────────────────────────────┐
│                  Input Validation                         │
│  • Schema validation (Zod)                              │
│  • SQL injection prevention                             │
│  • XSS prevention                                       │
└──────┬───────────────────────────────────────────────────┘
       │ Valid
       ▼
┌──────────────────────────────────────────────────────────┐
│                  Payment Check                            │
│  • X-PAYMENT header present?                            │
│  │                                                        │
│  ├─ No → Return 402 with payment requirements            │
│  │                                                        │
│  └─ Yes → Continue to verification ▼                     │
└──────────────────────────────────────────────────────────┘
       │
       ▼
┌──────────────────────────────────────────────────────────┐
│              Payment Header Validation                    │
│  • Parse JSON structure                                 │
│  • Validate required fields                             │
│  • Check signature format                               │
└──────┬───────────────────────────────────────────────────┘
       │ Valid
       ▼
┌──────────────────────────────────────────────────────────┐
│              Nonce Validation                             │
│  • Check nonce in Redis                                 │
│  • Verify not already used                              │
│  • Check expiration time                                │
└──────┬───────────────────────────────────────────────────┘
       │ Valid
       ▼
┌──────────────────────────────────────────────────────────┐
│              Signature Verification                       │
│  • Extract signature from header                         │
│  • Recreate EIP-712 message                             │
│  • Verify signature with public key                     │
│  • Match recovered address with from address            │
└──────┬───────────────────────────────────────────────────┘
       │ Valid
       ▼
┌──────────────────────────────────────────────────────────┐
│              Amount Verification                          │
│  • Calculate expected price                             │
│  • Compare with payment amount                          │
│  • Verify recipient address                             │
└──────┬───────────────────────────────────────────────────┘
       │ Valid
       ▼
┌──────────────────────────────────────────────────────────┐
│              Facilitator Verification                     │
│  • Send payment to facilitator                          │
│  • Facilitator broadcasts to blockchain                 │
│  • Wait for transaction confirmation                    │
└──────┬───────────────────────────────────────────────────┘
       │ Confirmed
       ▼
┌──────────────────────────────────────────────────────────┐
│              Grant Access                                 │
│  • Mark nonce as used                                   │
│  • Record transaction in database                       │
│  • Generate access token                                │
│  • Return success response                              │
└──────────────────────────────────────────────────────────┘
```

## 4. Payment Security Implementation

### 4.1 Nonce Management

```typescript
// src/security/nonce-manager.ts
import { Redis } from 'ioredis';
import { NonceAlreadyUsedError, ExpiredNonceError } from '../utils/errors';

export class NonceManager {
  private readonly redis: Redis;
  private readonly NONCE_PREFIX = 'nonce:';
  private readonly NONCE_TTL = 300; // 5 minutes

  constructor(redis: Redis) {
    this.redis = redis;
  }

  /**
   * Check if nonce is valid and mark as used
   */
  async useNonce(nonce: string): Promise<void> {
    const key = `${this.NONCE_PREFIX}${nonce}`;

    // Check if nonce exists (already used)
    const exists = await this.redis.exists(key);
    if (exists) {
      throw new NonceAlreadyUsedError(nonce);
    }

    // Mark nonce as used
    await this.redis.set(key, '1', 'EX', this.NONCE_TTL);
  }

  /**
   * Check if nonce is already used (without marking)
   */
  async isNonceUsed(nonce: string): Promise<boolean> {
    const key = `${this.NONCE_PREFIX}${nonce}`;
    return (await this.redis.exists(key)) === 1;
  }

  /**
   * Generate unique nonce
   */
  generateNonce(): string {
    const timestamp = Date.now();
    const random = crypto.randomBytes(16).toString('hex');
    return `0x${Buffer.from(`${timestamp}${random}`).toString('hex')}`;
  }

  /**
   * Cleanup expired nonces (handled by Redis TTL)
   */
  async cleanup(): Promise<void> {
    // Redis automatically expires keys with TTL
    // This method can be used for manual cleanup if needed
  }
}
```

### 4.2 Signature Verification

```typescript
// src/security/signature-verifier.ts
import { ethers } from 'ethers';
import { SignatureVerificationError } from '../utils/errors';

export class SignatureVerifier {
  /**
   * Verify EIP-712 signature
   */
  async verifyEIP712Signature(
    domain: any,
    types: any,
    value: any,
    signature: string,
    expectedSigner: string
  ): Promise<boolean> {
    try {
      // Recover signer from signature
      const recoveredAddress = ethers.utils.verifyTypedData(
        domain,
        types,
        value,
        signature
      );

      // Verify recovered address matches expected
      return recoveredAddress.toLowerCase() === expectedSigner.toLowerCase();
    } catch (error) {
      throw new SignatureVerificationError(
        `Failed to verify signature: ${error.message}`
      );
    }
  }

  /**
   * Verify payment signature
   */
  async verifyPaymentSignature(
    payment: X402PaymentPayload,
    chainId: number
  ): Promise<boolean> {
    const domain = {
      name: 'USDC',
      version: '2',
      chainId: chainId,
      verifyingContract: payment.payload.asset
    };

    const types = {
      PaymentAuthorization: [
        { name: 'from', type: 'address' },
        { name: 'to', type: 'address' },
        { name: 'value', type: 'uint256' },
        { name: 'validAfter', type: 'uint256' },
        { name: 'validBefore', type: 'uint256' },
        { name: 'nonce', type: 'bytes32' }
      ]
    };

    const value = {
      from: payment.payload.from,
      to: payment.payload.to,
      value: payment.payload.value,
      validAfter: Math.floor(Date.now() / 1000),
      validBefore: Math.floor(Date.now() / 1000) + 300,
      nonce: payment.payload.nonce
    };

    return this.verifyEIP712Signature(
      domain,
      types,
      value,
      payment.signature,
      payment.payload.from
    );
  }
}
```

### 4.3 Amount Validation

```typescript
// src/security/amount-validator.ts
import { PaymentAmountMismatchError } from '../utils/errors';

export class AmountValidator {
  /**
   * Validate payment amount matches expected price
   */
  validateAmount(
    paymentAmount: string,
    expectedAmount: number,
    toleranceBps: number = 10 // 0.1% tolerance
  ): void {
    const payment = parseInt(paymentAmount);
    const expected = expectedAmount;

    // Calculate tolerance range
    const tolerance = (expected * toleranceBps) / 10000;
    const minAmount = expected - tolerance;
    const maxAmount = expected + tolerance;

    if (payment < minAmount || payment > maxAmount) {
      throw new PaymentAmountMismatchError(expected, payment);
    }
  }

  /**
   * Validate recipient address
   */
  validateRecipient(
    paymentRecipient: string,
    expectedRecipient: string
  ): void {
    if (paymentRecipient.toLowerCase() !== expectedRecipient.toLowerCase()) {
      throw new Error(
        `Invalid recipient: expected ${expectedRecipient}, got ${paymentRecipient}`
      );
    }
  }

  /**
   * Validate payment time window
   */
  validateTimeWindow(
    validAfter: number,
    validBefore: number
  ): void {
    const now = Math.floor(Date.now() / 1000);

    if (now < validAfter) {
      throw new Error('Payment not yet valid');
    }

    if (now > validBefore) {
      throw new Error('Payment expired');
    }
  }
}
```

## 5. API Security

### 5.1 Rate Limiting

```typescript
// src/middleware/rate-limit.ts
import { Request, Response, NextFunction } from 'express';
import { RateLimiterRedis } from 'rate-limiter-flexible';
import { Redis } from 'ioredis';
import { TooManyRequestsError } from '../utils/errors';

export class RateLimiter {
  private ipLimiter: RateLimiterRedis;
  private agentLimiter: RateLimiterRedis;
  private paymentLimiter: RateLimiterRedis;

  constructor(redis: Redis) {
    // IP-based rate limiting
    this.ipLimiter = new RateLimiterRedis({
      storeClient: redis,
      keyPrefix: 'rate_limit:ip:',
      points: 100, // Number of requests
      duration: 60, // Per 60 seconds
      blockDuration: 60 // Block for 60 seconds if limit exceeded
    });

    // Agent-specific rate limiting
    this.agentLimiter = new RateLimiterRedis({
      storeClient: redis,
      keyPrefix: 'rate_limit:agent:',
      points: 200,
      duration: 60,
      blockDuration: 60
    });

    // Stricter rate limiting for payments
    this.paymentLimiter = new RateLimiterRedis({
      storeClient: redis,
      keyPrefix: 'rate_limit:payment:',
      points: 10,
      duration: 60,
      blockDuration: 120
    });
  }

  /**
   * Middleware for IP-based rate limiting
   */
  ipLimit = async (req: Request, res: Response, next: NextFunction) => {
    const key = req.ip;

    try {
      await this.ipLimiter.consume(key);
      next();
    } catch (rejRes: any) {
      throw new TooManyRequestsError(
        rejRes.msBeforeNext || 60000
      );
    }
  };

  /**
   * Middleware for agent-specific rate limiting
   */
  agentLimit = async (req: Request, res: Response, next: NextFunction) => {
    // Extract agent address from X-PAYMENT header or other auth
    const agentAddress = this.extractAgentAddress(req);

    if (!agentAddress) {
      return next(); // No rate limit if no agent identified
    }

    try {
      await this.agentLimiter.consume(agentAddress);
      next();
    } catch (rejRes: any) {
      throw new TooManyRequestsError(
        rejRes.msBeforeNext || 60000
      );
    }
  };

  /**
   * Middleware for payment endpoint rate limiting
   */
  paymentLimit = async (req: Request, res: Response, next: NextFunction) => {
    const agentAddress = this.extractAgentAddress(req);

    if (!agentAddress) {
      return next();
    }

    try {
      await this.paymentLimiter.consume(agentAddress);
      next();
    } catch (rejRes: any) {
      throw new TooManyRequestsError(
        rejRes.msBeforeNext || 120000
      );
    }
  };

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
}
```

### 5.2 Input Validation

```typescript
// src/validators/common.validator.ts
import { z } from 'zod';

// Ethereum address validation
export const ethAddressSchema = z.string().regex(
  /^0x[a-fA-F0-9]{40}$/,
  'Invalid Ethereum address'
);

// Transaction hash validation
export const txHashSchema = z.string().regex(
  /^0x[a-fA-F0-9]{64}$/,
  'Invalid transaction hash'
);

// Nonce validation
export const nonceSchema = z.string().regex(
  /^0x[a-fA-F0-9]{64}$/,
  'Invalid nonce format'
);

// Amount validation (USDC micros)
export const amountSchema = z.string().regex(
  /^\d+$/,
  'Invalid amount format'
).transform(s => parseInt(s)).refine(
  n => n > 0 && n <= 1000000000000, // Max 1M USDC
  'Amount out of range'
);

// Listing validation
export const createListingSchema = z.object({
  resourceType: z.enum(['gpu', 'storage', 'api', 'data', 'model']),
  description: z.string().min(10).max(1000),
  pricePerUnit: z.number().positive().max(1000000), // Max $1M USDC
  unit: z.enum(['hour', 'gb', 'call', 'unit', 'token']),
  quantity: z.number().positive(),
  minReputation: z.number().min(0).max(1000).optional(),
  metadata: z.record(z.any()).optional()
});

// Payment validation
export const paymentSchema = z.object({
  scheme: z.literal('exact'),
  network: z.string(),
  payload: z.object({
    from: ethAddressSchema,
    to: ethAddressSchema,
    value: amountSchema,
    asset: ethAddressSchema,
    nonce: nonceSchema
  }),
  signature: z.string().length(132) // 0x + 130 hex chars
});
```

### 5.3 SQL Injection Prevention

```typescript
// Using Drizzle ORM (parameterized queries by default)
import { db } from '../db';
import { agents, listings } from '../db/schema';
import { eq, and, gte, lte } from 'drizzle-orm';

export class ListingRepository {
  // Safe: Parameterized query
  async findById(id: string) {
    const result = await db
      .select()
      .from(listings)
      .where(eq(listings.id, id))
      .limit(1);

    return result[0];
  }

  // Safe: Parameterized query with multiple conditions
  async search(filters: SearchFilters) {
    const conditions = [];

    if (filters.resourceType) {
      conditions.push(eq(listings.resourceType, filters.resourceType));
    }

    if (filters.minPrice) {
      conditions.push(gte(listings.pricePerUnit, filters.minPrice));
    }

    if (filters.maxPrice) {
      conditions.push(lte(listings.pricePerUnit, filters.maxPrice));
    }

    return db
      .select()
      .from(listings)
      .where(and(...conditions));
  }
}
```

## 6. Smart Contract Security

### 6.1 Move Security Features

```move
// Resource-oriented programming prevents reentrancy
public entry fun transfer_funds(
    from: &signer,
    to: address,
    amount: u64
) acquires Agent {
    let from_addr = signer::address_of(from);
    let from_agent = borrow_global_mut<Agent>(from_addr);

    // Check - update - interact pattern prevents reentrancy
    assert!(from_agent.balance >= amount, E_INSUFFICIENT_FUNDS);

    // Update state BEFORE external calls
    from_agent.balance = from_agent.balance - amount;

    // Safe to interact now
    let to_agent = borrow_global_mut<Agent>(to);
    to_agent.balance = to_agent.balance + amount;
}
```

### 6.2 Access Control

```move
// Admin-only functions
public entry fun admin_update_reputation(
    admin: &signer,
    agent_addr: address,
    new_reputation: u64
) acquires Agent {
    // Only contract admin can call
    assert!(signer::address_of(admin) == @agentxchange, E_UNAUTHORIZED);

    let agent = borrow_global_mut<Agent>(agent_addr);
    agent.reputation = new_reputation;
}

// Only listing owner can update
public entry fun update_listing(
    provider: &signer,
    new_price: u64
) acquires Listing {
    let provider_addr = signer::address_of(provider);

    // Verify ownership
    let listing = borrow_global_mut<Listing>(provider_addr);
    assert!(listing.provider == provider_addr, E_UNAUTHORIZED);

    listing.price_per_unit = new_price;
}
```

## 7. Data Security

### 7.1 Encryption at Rest

```typescript
// Using PostgreSQL transparent data encryption (TDE)
// Database: pg_catalog
// Configuration: postgresql.conf

// ssl = on
// ssl_cert_file = 'server.crt'
// ssl_key_file = 'server.key'

// For sensitive fields, use pgcrypto
import { db } from '../db';
import { sql } from 'drizzle-orm';

export async function encryptPrivateKey(key: string): Promise<string> {
  const result = await db.execute(sql`
    SELECT pgp_sym_encrypt(${key}, ${process.env.ENCRYPTION_KEY}) as encrypted
  `);
  return result.rows[0].encrypted;
}

export async function decryptPrivateKey(encrypted: string): Promise<string> {
  const result = await db.execute(sql`
    SELECT pgp_sym_decrypt(${encrypted}, ${process.env.ENCRYPTION_KEY}) as decrypted
  `);
  return result.rows[0].decrypted;
}
```

### 7.2 Encryption in Transit

```typescript
// TLS configuration for Express
import https from 'https';
import fs from 'fs';

const tlsOptions = {
  key: fs.readFileSync('/path/to/private-key.pem'),
  cert: fs.readFileSync('/path/to/certificate.pem'),
  ca: fs.readFileSync('/path/to/ca-bundle.pem'),
  minVersion: 'TLSv1.2',
  ciphers: [
    'ECDHE-RSA-AES128-GCM-SHA256',
    'ECDHE-RSA-AES256-GCM-SHA384',
    'ECDHE-RSA-AES128-SHA256',
    'ECDHE-RSA-AES256-SHA384'
  ].join(':'),
  honorCipherOrder: true
};

https.createServer(tlsOptions, app).listen(443);
```

## 8. Audit & Monitoring

### 8.1 Audit Log Schema

```typescript
// src/types/audit.types.ts
export interface AuditLog {
  id: string;
  eventType: AuditEventType;
  eventCategory: AuditEventCategory;
  actorAddress?: string;
  actorType: 'agent' | 'admin' | 'system';
  targetType?: string;
  targetId?: string;
  eventData: Record<string, any>;
  requestId?: string;
  ipAddress?: string;
  userAgent?: string;
  createdAt: Date;
}

export enum AuditEventType {
  // Agent events
  AGENT_REGISTERED = 'agent_registered',
  AGENT_UPDATED = 'agent_updated',
  AGENT_SUSPENDED = 'agent_suspended',

  // Listing events
  LISTING_CREATED = 'listing_created',
  LISTING_UPDATED = 'listing_updated',
  LISTING_DEACTIVATED = 'listing_deactivated',

  // Transaction events
  TRANSACTION_INITIATED = 'transaction_initiated',
  TRANSACTION_COMPLETED = 'transaction_completed',
  TRANSACTION_FAILED = 'transaction_failed',

  // Payment events
  PAYMENT_VERIFIED = 'payment_verified',
  PAYMENT_FAILED = 'payment_failed',
  PAYMENT_REPLAY_DETECTED = 'payment_replay_detected',

  // Security events
  SUSPICIOUS_ACTIVITY = 'suspicious_activity',
  RATE_LIMIT_EXCEEDED = 'rate_limit_exceeded',
  INVALID_SIGNATURE = 'invalid_signature',
  UNAUTHORIZED_ACCESS = 'unauthorized_access'
}
```

### 8.2 Anomaly Detection

```typescript
// src/security/anomaly-detector.ts
export class AnomalyDetector {
  /**
   * Detect unusual transaction patterns
   */
  async detectTransactionAnomalies(agentAddress: string): Promise<Anomaly[]> {
    const anomalies: Anomaly[] = [];

    // Check for rapid successive transactions
    const recentTx = await this.getRecentTransactions(agentAddress, 60);
    if (recentTx.length > 10) {
      anomalies.push({
        type: 'rapid_transactions',
        severity: 'high',
        description: 'More than 10 transactions in 60 seconds'
      });
    }

    // Check for unusual amounts
    const avgAmount = await this.getAverageTransactionAmount(agentAddress);
    const latestTx = recentTx[0];

    if (latestTx && latestTx.amount > avgAmount * 10) {
      anomalies.push({
        type: 'unusual_amount',
        severity: 'medium',
        description: `Transaction amount 10x higher than average`
      });
    }

    return anomalies;
  }

  /**
   * Detect payment replay attempts
   */
  async detectReplayAttempts(nonce: string): Promise<boolean> {
    const used = await this.nonceManager.isNonceUsed(nonce);

    if (used) {
      // Log security event
      await this.auditLogger.log({
        eventType: AuditEventType.PAYMENT_REPLAY_DETECTED,
        eventCategory: 'security',
        eventData: { nonce }
      });

      return true;
    }

    return false;
  }
}
```

## 9. Incident Response

### 9.1 Incident Categories

| Category | Severity | Response Time |
|----------|----------|---------------|
| Critical | P0 | Immediate (< 15 min) |
| High | P1 | < 1 hour |
| Medium | P2 | < 4 hours |
| Low | P3 | < 24 hours |

### 9.2 Response Procedures

```typescript
// src/security/incident-response.ts
export class IncidentResponder {
  /**
   * Handle suspected replay attack
   */
  async handleReplayAttack(nonce: string, attackerAddress: string) {
    // 1. Block the nonce
    await this.nonceManager.useNonce(nonce);

    // 2. Log incident
    await this.auditLogger.log({
      eventType: AuditEventType.PAYMENT_REPLAY_DETECTED,
      eventData: { nonce, attackerAddress }
    });

    // 3. Temporarily suspend agent
    await this.agentService.suspendAgent(attackerAddress, 'replay_attack');

    // 4. Notify security team
    await this.notifications.sendAlert({
      severity: 'critical',
      message: `Replay attack detected from ${attackerAddress}`,
      metadata: { nonce }
    });
  }

  /**
   * Handle signature verification failure
   */
  async handleInvalidSignature(
    payment: X402PaymentPayload,
    ipAddress: string
  ) {
    // Check for repeated failures from same IP
    const recentFailures = await this.getRecentFailures(ipAddress, 300); // 5 min

    if (recentFailures.length > 5) {
      // Rate limit the IP
      await this.rateLimiter.blockIP(ipAddress, 3600); // 1 hour

      await this.auditLogger.log({
        eventType: AuditEventType.SUSPICIOUS_ACTIVITY,
        eventData: { reason: 'repeated_signature_failures', ipAddress }
      });
    }
  }
}
```

## 10. Compliance

### 10.1 Data Privacy

```typescript
// GDPR compliance tools
export class DataPrivacyService {
  /**
   * Export all data for an agent (GDPR right to data portability)
   */
  async exportAgentData(agentAddress: string) {
    const [agent, transactions, listings, payments] = await Promise.all([
      this.agentService.getAgent(agentAddress),
      this.transactionService.getHistory(agentAddress),
      this.listingService.getByProvider(agentAddress),
      this.paymentService.getHistory(agentAddress)
    ]);

    return {
      agent,
      transactions,
      listings,
      payments,
      exportedAt: new Date()
    };
  }

  /**
   * Delete agent data (GDPR right to be forgotten)
   */
  async deleteAgentData(agentAddress: string) {
    await db.transaction(async (tx) => {
      // Delete audit logs (after retention period)
      // Anonymize transactions
      // Mark agent as deleted
    });
  }
}
```

## 11. References

- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [Smart Contract Security](https://github.com/securing/SCSVS)
- [EIP-712 Specification](https://eips.ethereum.org/EIPS/eip-712)
- [Movement Network Security](https://docs.movementnetwork.xyz/docs/security)
