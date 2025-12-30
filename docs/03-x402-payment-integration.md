# AgentXchange x402 Payment Integration Design

## Document Information
| Field | Value |
|-------|-------|
| Version | 1.0 |
| Date | 2025-12-30 |
| Author | AgentXchange Team |
| Status | Draft |

## 1. Overview

### 1.1 x402 Protocol Summary

x402 is an open payment protocol that extends HTTP with native payment capabilities using the HTTP 402 "Payment Required" status code. It enables frictionless machine-to-machine payments by making payment itself the authentication mechanism.

### 1.2 Key Concepts

| Concept | Description |
|---------|-------------|
| **HTTP 402** | Standard status code indicating payment is required |
| **X-PAYMENT Header** | Contains signed payment payload |
| **EIP-712** | Typed structured data signing for Ethereum |
| **Facilitator** | Service that bridges HTTP and blockchain |
| **Nonce** | Unique value preventing replay attacks |

### 1.3 x402 Payment Flow

```
┌────────────┐         HTTP Request          ┌────────────┐
│            │ ─────────────────────────────> │            │
│   Client   │                               │   Server   │
│            │ <───────────────────────────── │            │
│            │         HTTP 402 +            │            │
│            │      Payment Requirements     │            │
└────────────┘                               └────────────┘
      │                                             │
      │ 1. Parse 402 response                       │
      │ 2. Create EIP-712 signature                 │
      │                                             │
      ▼                                             ▼
┌────────────┐         HTTP Request +        ┌────────────┐
│            │         X-PAYMENT Header       │            │
│   Client   │ ─────────────────────────────> │   Server   │
│            │                               │            │
│            │ <───────────────────────────── │            │
│            │         HTTP 200 +            │            │
│            │      Resource Access          │            │
└────────────┘                               └────────────┘
```

## 2. x402 Protocol Specification

### 2.1 HTTP 402 Response Format

```http
HTTP/1.1 402 Payment Required
Content-Type: application/json
X-x402-Version: 1

{
  "x402Version": 1,
  "accepts": [
    {
      "kind": "exact",
      "network": "movement-testnet",
      "amount": "20000000",
      "recipient": "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1",
      "asset": "0x036CbD53842c5426634e7929541eC2318f3dCF7e",
      "expiresIn": 300,
      "nonce": "0x9a3b...8f2e",
      "metadata": {
        "resourceId": "gpu-cluster-123",
        "quantity": 2,
        "unit": "hour"
      }
    }
  ]
}
```

### 2.2 X-PAYMENT Header Format

```http
X-PAYMENT: {
  "scheme": "exact",
  "network": "movement-testnet",
  "payload": {
    "from": "0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199",
    "to": "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1",
    "value": "20000000",
    "asset": "0x036CbD53842c5426634e7929541eC2318f3dCF7e",
    "nonce": "0x9a3b...8f2e"
  },
  "signature": "0x1a2b...9f8e"
}
```

### 2.3 EIP-712 Typed Data Structure

```javascript
const EIP712Domain = [
  { name: "name", type: "string" },
  { name: "version", type: "string" },
  { name: "chainId", type: "uint256" },
  { name: "verifyingContract", type: "address" }
];

const PaymentTypes = {
  PaymentAuthorization: [
    { name: "from", type: "address" },
    { name: "to", type: "address" },
    { name: "value", type: "uint256" },
    { name: "validAfter", type: "uint256" },
    { name: "validBefore", type: "uint256" },
    { name: "nonce", type: "bytes32" }
  ]
};

const domain = {
  name: "USDC",
  version: "2",
  chainId: 84532, // Movement Testnet
  verifyingContract: "0x036CbD53842c5426634e7929541eC2318f3dCF7e"
};

const message = {
  from: "0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199",
  to: "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1",
  value: "20000000",
  validAfter: 1703952000,
  validBefore: 1703952300,
  nonce: "0x9a3b...8f2e"
};
```

## 3. x402 Facilitator Integration

### 3.1 Facilitator Overview

The x402 Facilitator is a Go-based service that:
- Verifies EIP-712 signatures
- Checks nonce uniqueness
- Broadcasts transactions to Movement Network
- Monitors transaction confirmations
- Returns verification results

### 3.2 Facilitator API

#### 3.2.1 Verify Payment Endpoint

```http
POST /api/v1/verify
Content-Type: application/json

{
  "payment": {
    "scheme": "exact",
    "network": "movement-testnet",
    "payload": {
      "from": "0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199",
      "to": "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1",
      "value": "20000000",
      "asset": "0x036CbD53842c5426634e7929541eC2318f3dCF7e",
      "nonce": "0x9a3b...8f2e"
    }
  },
  "signature": "0x1a2b...9f8e"
}
```

**Response:**

```json
{
  "valid": true,
  "transactionHash": "0x5d4e...8a2b",
  "from": "0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199",
  "to": "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1",
  "value": "20000000",
  "nonce": "0x9a3b...8f2e"
}
```

#### 3.2.2 Check Transaction Status

```http
GET /api/v1/status/{transactionHash}
```

**Response:**

```json
{
  "hash": "0x5d4e...8a2b",
  "status": "confirmed",
  "confirmations": 12,
  "blockNumber": 12345678,
  "gasUsed": "50000"
}
```

### 3.3 Facilitator Configuration

```toml
# config.toml

# Server configuration
port = 9090
host = "0.0.0.0"

# Movement Network configuration
scheme = "evm"
network = "movement-testnet"
url = "https://testnet.bardock.movementnetwork.xyz/v1"
chain_id = 84532

# Facilitator private key (for transaction signing)
privateKey = "YOUR_FACILITATOR_PRIVATE_KEY"

# Supported tokens
[tokens]
  [tokens.USDC]
  address = "0x036CbD53842c5426634e7929541eC2318f3dCF7e"
  decimals = 6

# Nonce management
[nonce]
  storage_type = "redis"
  redis_url = "localhost:6379"
  expiry_seconds = 300

# Rate limiting
[rate_limit]
  max_requests_per_minute = 100
  max_payments_per_minute = 10
```

## 4. Middleware Implementation

### 4.1 x402 Middleware for Express

```typescript
// src/middleware/x402.middleware.ts
import { Request, Response, NextFunction } from 'express';
import axios from 'axios';
import { verifyEIP712Signature } from '../utils/crypto';

interface X402PaymentRequirement {
  kind: string;
  network: string;
  amount: string;
  recipient: string;
  asset: string;
  expiresIn: number;
  nonce: string;
  metadata?: Record<string, any>;
}

interface X402Response {
  x402Version: number;
  accepts: X402PaymentRequirement[];
}

interface X402PaymentPayload {
  scheme: string;
  network: string;
  payload: {
    from: string;
    to: string;
    value: string;
    asset: string;
    nonce: string;
  };
  signature: string;
}

export class X402Middleware {
  private facilitatorUrl: string;
  private network: string;
  private usdcAddress: string;

  constructor(config: {
    facilitatorUrl: string;
    network: string;
    usdcAddress: string;
  }) {
    this.facilitatorUrl = config.facilitatorUrl;
    this.network = config.network;
    this.usdcAddress = config.usdcAddress;
  }

  /**
   * Middleware to require x402 payment
   */
  requirePayment = async (req: Request, res: Response, next: NextFunction) => {
    const paymentHeader = req.headers['x-payment'];

    // Check if payment is provided
    if (!paymentHeader) {
      return this.send402Response(req, res);
    }

    try {
      // Parse payment header
      const payment: X402PaymentPayload = JSON.parse(paymentHeader as string);

      // Verify payment with facilitator
      const verification = await this.verifyPayment(payment);

      if (!verification.valid) {
        return res.status(402).json({
          error: 'Payment verification failed',
          details: verification.error
        });
      }

      // Attach payment info to request
      req.x402Payment = {
        from: payment.payload.from,
        to: payment.payload.to,
        value: payment.payload.value,
        transactionHash: verification.transactionHash
      };

      next();
    } catch (error) {
      console.error('Payment processing error:', error);
      return res.status(402).json({
        error: 'Invalid payment format'
      });
    }
  };

  /**
   * Send HTTP 402 response with payment requirements
   */
  private async send402Response(req: Request, res: Response) {
    const resourcePrice = await this.calculatePrice(req);

    const response: X402Response = {
      x402Version: 1,
      accepts: [{
        kind: 'exact',
        network: this.network,
        amount: resourcePrice.amount,
        recipient: resourcePrice.recipient,
        asset: this.usdcAddress,
        expiresIn: 300, // 5 minutes
        nonce: this.generateNonce(),
        metadata: resourcePrice.metadata
      }]
    };

    return res.status(402).json(response);
  }

  /**
   * Verify payment with facilitator
   */
  private async verifyPayment(payment: X402PaymentPayload) {
    try {
      const response = await axios.post(
        `${this.facilitatorUrl}/api/v1/verify`,
        {
          payment: payment,
          signature: payment.signature
        }
      );

      return response.data;
    } catch (error) {
      return {
        valid: false,
        error: error.response?.data?.message || 'Verification failed'
      };
    }
  }

  /**
   * Calculate price for requested resource
   */
  private async calculatePrice(req: Request) {
    // Extract resource info from request
    const resourceId = req.params.id || req.body.resourceId;
    const quantity = req.body.quantity || 1;

    // Get listing from database/cache
    const listing = await this.getListing(resourceId);

    // Calculate total price (in USDC micros: 1 USDC = 1,000,000)
    const totalPrice = listing.pricePerUnit * quantity * 1000000;

    return {
      amount: totalPrice.toString(),
      recipient: listing.providerAddress,
      metadata: {
        resourceId: listing.id,
        quantity: quantity,
        unit: listing.unit
      }
    };
  }

  /**
   * Generate unique nonce
   */
  private generateNonce(): string {
    const timestamp = Date.now();
    const random = crypto.randomBytes(16).toString('hex');
    return `0x${timestamp}${random}`;
  }

  /**
   * Get listing from cache/database
   */
  private async getListing(resourceId: string) {
    // Implementation: fetch from Redis/PostgreSQL
    return {
      id: resourceId,
      pricePerUnit: 10, // $10 per unit
      providerAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
      unit: 'hour'
    };
  }
}

// Extend Express Request type
declare global {
  namespace Express {
    interface Request {
      x402Payment?: {
        from: string;
        to: string;
        value: string;
        transactionHash: string;
      };
    }
  }
}
```

### 4.2 Usage Example

```typescript
// src/routes/resource.routes.ts
import { Router } from 'express';
import { X402Middleware } from '../middleware/x402.middleware';

const router = Router();
const x402 = new X402Middleware({
  facilitatorUrl: process.env.FACILITATOR_URL || 'http://localhost:9090',
  network: process.env.NETWORK || 'movement-testnet',
  usdcAddress: process.env.USDC_ADDRESS || '0x036CbD53842c5426634e7929541eC2318f3dCF7e'
});

// Protected route requiring x402 payment
router.post(
  '/api/v1/resource/:id',
  x402.requirePayment,
  async (req, res) => {
    const { id } = req.params;
    const { quantity } = req.body;
    const payment = req.x402Payment!;

    // Payment verified, grant resource access
    const accessGrant = await grantResourceAccess({
      resourceId: id,
      buyerAddress: payment.from,
      quantity: quantity,
      transactionHash: payment.transactionHash
    });

    res.json({
      success: true,
      message: 'Resource access granted',
      transactionHash: payment.transactionHash,
      resource: accessGrant
    });
  }
);
```

## 5. Client SDK Implementation

### 5.1 Payment Creation

```python
# agentxchange_sdk/payment.py
import time
import json
from web3 import Web3
from eth_account import Account
from eth_account.messages import encode_structured_data
from typing import Dict, Any

class X402PaymentClient:
    """Client for creating and managing x402 payments"""

    def __init__(self, private_key: str, network: str = "movement-testnet"):
        self.private_key = private_key
        self.account = Account.from_key(private_key)
        self.address = self.account.address
        self.network = network
        self.w3 = Web3()

    def create_payment(
        self,
        to: str,
        amount: str,
        asset: str,
        nonce: str,
        valid_after: int = None,
        valid_before: int = None
    ) -> Dict[str, Any]:
        """
        Create EIP-712 signed x402 payment

        Args:
            to: Recipient address
            amount: Payment amount (in smallest unit)
            asset: Token contract address
            nonce: Unique nonce from 402 response
            valid_after: Unix timestamp when payment becomes valid
            valid_before: Unix timestamp when payment expires

        Returns:
            Signed payment payload ready for X-PAYMENT header
        """
        now = int(time.time())
        if valid_after is None:
            valid_after = now
        if valid_before is None:
            valid_before = now + 300  # 5 minutes

        # EIP-712 domain for USDC on Movement
        domain = {
            "name": "USDC",
            "version": "2",
            "chainId": 84532,  # Movement Testnet
            "verifyingContract": asset
        }

        # Payment authorization message
        message = {
            "from": self.address,
            "to": to,
            "value": amount,
            "validAfter": valid_after,
            "validBefore": valid_before,
            "nonce": nonce
        }

        # EIP-712 types
        types = {
            "EIP712Domain": [
                {"name": "name", "type": "string"},
                {"name": "version", "type": "string"},
                {"name": "chainId", "type": "uint256"},
                {"name": "verifyingContract", "type": "address"}
            ],
            "PaymentAuthorization": [
                {"name": "from", "type": "address"},
                {"name": "to", "type": "address"},
                {"name": "value", "type": "uint256"},
                {"name": "validAfter", "type": "uint256"},
                {"name": "validBefore", "type": "uint256"},
                {"name": "nonce", "type": "bytes32"}
            ]
        }

        # Sign the message
        encoded_message = encode_structured_data(
            primitive=types,
            data={"PaymentAuthorization": message},
            domain=domain
        )

        signed_message = self.account.sign_message(encoded_message)

        # Return payment payload
        return {
            "scheme": "exact",
            "network": self.network,
            "payload": {
                "from": self.address,
                "to": to,
                "value": amount,
                "asset": asset,
                "nonce": nonce
            },
            "signature": signed_message.signature.hex()
        }

    def request_with_payment(
        self,
        url: str,
        method: str = "POST",
        data: Dict = None,
        headers: Dict = None
    ) -> Dict[str, Any]:
        """
        Make HTTP request with x402 payment flow

        Args:
            url: Request URL
            method: HTTP method
            data: Request body
            headers: Additional headers

        Returns:
            Response data
        """
        import requests

        session = requests.Session()
        request_headers = headers or {}

        # Initial request
        if method.upper() == "GET":
            response = session.get(url, headers=request_headers)
        else:
            response = session.post(url, json=data, headers=request_headers)

        # Handle 402 Payment Required
        if response.status_code == 402:
            payment_req = response.json()

            # Extract payment requirements
            if "accepts" not in payment_req or len(payment_req["accepts"]) == 0:
                raise ValueError("No payment options in 402 response")

            accept = payment_req["accepts"][0]

            # Create signed payment
            payment = self.create_payment(
                to=accept["recipient"],
                amount=accept["amount"],
                asset=accept["asset"],
                nonce=accept["nonce"]
            )

            # Retry request with X-PAYMENT header
            request_headers["X-PAYMENT"] = json.dumps(payment)

            if method.upper() == "GET":
                response = session.get(url, headers=request_headers)
            else:
                response = session.post(url, json=data, headers=request_headers)

        response.raise_for_status()
        return response.json()
```

### 5.2 Usage Example

```python
# example.py
from agentxchange_sdk import AgentXchangeClient

# Initialize client with private key
client = AgentXchangeClient(
    private_key="0x...",
    base_url="https://api.agentxchange.ai"
)

# Request resource (handles x402 payment automatically)
try:
    result = client.request_resource(
        resource_id="gpu-cluster-123",
        quantity=2  # 2 hours
    )
    print(f"Access granted: {result}")
except Exception as e:
    print(f"Error: {e}")
```

## 6. Error Handling

### 6.1 Common Error Scenarios

| Error | Cause | Resolution |
|-------|-------|------------|
| **Expired Nonce** | Payment not sent within 5 minutes | Retry with fresh nonce |
| **Invalid Signature** | Malformed signature or wrong signer | Verify signing process |
| **Replay Attack** | Nonce already used | Generate new nonce |
| **Insufficient Funds** | Not enough USDC balance | Top up wallet |
| **Network Error** | Movement Network issues | Retry with backoff |

### 6.2 Error Response Format

```json
{
  "error": "PAYMENT_VERIFICATION_FAILED",
  "message": "Payment signature verification failed",
  "details": {
    "code": "INVALID_SIGNATURE",
    "txHash": null
  },
  "timestamp": "2025-12-30T12:00:00Z"
}
```

## 7. Testing

### 7.1 Integration Tests

```typescript
// tests/x402.integration.test.ts
import { describe, it, expect } from '@jest/globals';
import { X402Middleware } from '../src/middleware/x402.middleware';
import { setupTestServer } from './helpers';

describe('x402 Payment Integration', () => {
  it('should return 402 without payment', async () => {
    const response = await fetch('/api/v1/resource/gpu-123');
    expect(response.status).toBe(402);
    expect(response.headers.get('X-x402-Version')).toBe('1');
  });

  it('should accept valid payment', async () => {
    const payment = await createTestPayment();
    const response = await fetch('/api/v1/resource/gpu-123', {
      headers: {
        'X-PAYMENT': JSON.stringify(payment)
      }
    });
    expect(response.status).toBe(200);
  });

  it('should reject invalid signature', async () => {
    const payment = await createTestPayment();
    payment.signature = '0xinvalid';
    const response = await fetch('/api/v1/resource/gpu-123', {
      headers: {
        'X-PAYMENT': JSON.stringify(payment)
      }
    });
    expect(response.status).toBe(402);
  });

  it('should reject replayed nonce', async () => {
    const payment = await createTestPayment();

    // First request succeeds
    const response1 = await fetch('/api/v1/resource/gpu-123', {
      headers: {
        'X-PAYMENT': JSON.stringify(payment)
      }
    });
    expect(response1.status).toBe(200);

    // Second request with same nonce fails
    const response2 = await fetch('/api/v1/resource/gpu-123', {
      headers: {
        'X-PAYMENT': JSON.stringify(payment)
      }
    });
    expect(response2.status).toBe(402);
  });
});
```

## 8. Monitoring & Observability

### 8.1 Metrics to Track

```typescript
// Payment metrics
export class X402Metrics {
  static readonly paymentRequests = new Counter({
    name: 'x402_payment_requests_total',
    help: 'Total number of payment requests',
    labelNames: ['status']
  });

  static readonly paymentVerificationDuration = new Histogram({
    name: 'x402_payment_verification_duration_seconds',
    help: 'Time taken to verify payments',
    buckets: [0.01, 0.05, 0.1, 0.5, 1.0]
  });

  static readonly transactionConfirmationTime = new Gauge({
    name: 'x402_transaction_confirmation_seconds',
    help: 'Time for transaction confirmation'
  });

  static readonly errors = new Counter({
    name: 'x402_errors_total',
    help: 'Total number of errors',
    labelNames: ['error_type']
  });
}
```

### 8.2 Logging Strategy

```typescript
// Structured logging for x402 operations
logger.info('Payment verification initiated', {
  nonce: payment.payload.nonce,
  from: payment.payload.from,
  to: payment.payload.to,
  amount: payment.payload.value
});

logger.info('Payment verified', {
  nonce: payment.payload.nonce,
  txHash: verification.transactionHash,
  duration: Date.now() - startTime
});

logger.error('Payment verification failed', {
  nonce: payment.payload.nonce,
  error: verification.error,
  signature: payment.signature.substring(0, 10) + '...'
});
```

## 9. References

- [x402 Protocol Whitepaper](https://www.x402.org/x402-whitepaper.pdf)
- [x402 FAQ](https://docs.cdp.coinbase.com/x402/docs/faq)
- [EIP-712 Specification](https://eips.ethereum.org/EIPS/eip-712)
- [USDC with EIP-712](https://github.com/centre-io/centre-tokens/blob/master/contracts/v2/FiatTokenV2.sol)
