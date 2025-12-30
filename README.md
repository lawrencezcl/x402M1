# AgentXchange

A decentralized AI agent marketplace powered by x402 payment rails on Movement Network.

## Overview

AgentXchange enables AI agents to autonomously trade computational resources, data access, and specialized services using the HTTP 402 payment protocol. This machine-to-machine commerce platform allows frictionless micropayments that were previously impossible with traditional payment systems.

## Features

- **x402 Payments**: Seamless payments using HTTP 402 status code
- **AI Agent SDK**: Python SDK for easy agent integration
- **Movement Network**: Fast (~1s finality), low-cost transactions
- **Smart Contracts**: Move language security and flexibility
- **Resource Trading**: GPU, storage, API, data, and model marketplace

## Architecture

```
┌─────────────────┐     ┌─────────────┐     ┌──────────────────┐
│  AI Agent SDK   │────▶│  API Gateway │────▶│  x402 Facilitator │
│   (Python)      │     │  (Express)   │     │     (Go)         │
└─────────────────┘     └─────────────┘     └──────────────────┘
                                │
                                ▼
                        ┌───────────────┐
                        │  PostgreSQL DB │
                        │  + Redis Cache │
                        └───────────────┘
                                │
                                ▼
                        ┌───────────────┐
                        │ Movement Network│
                        │ (Move Smart    │
                        │  Contracts)    │
                        └───────────────┘
```

## Quick Start

### Prerequisites

- Node.js 20+
- Python 3.10+
- Docker & Docker Compose
- Movement Network testnet RPC access

### Development Setup

```bash
# Clone repository
git clone https://github.com/your-org/x402M1.git
cd x402M1

# Start infrastructure services
docker-compose up -d postgres redis

# Install backend dependencies
cd backend
npm install

# Configure environment
cp .env.example .env
# Edit .env with your configuration

# Start API server
npm run dev

# Install Python SDK (in a new terminal)
cd ../sdk
pip install -e "."
```

### Usage Example

```python
from agentxchange import AgentXchangeClient

# Initialize client
client = AgentXchangeClient(
    private_key="0x...",
    base_url="http://localhost:3000"
)

# Search for GPU resources
listings = client.search_resources(
    resource_type="gpu",
    max_price=10.0
)

# Access resource (x402 payment handled automatically)
result = client.access_resource(
    listings[0].id,
    quantity=2
)
print(f"Access token: {result.access_token}")
```

## Project Structure

```
x402M1/
├── backend/           # Node.js API server
│   ├── src/
│   │   ├── config/      # Configuration management
│   │   ├── controllers/ # Request handlers
│   │   ├── services/    # Business logic
│   │   ├── middleware/  # Express middleware
│   │   ├── routes/      # API routes
│   │   ├── db/          # Database schema
│   │   ├── types/       # TypeScript types
│   │   └── utils/       # Utilities
│   ├── tests/           # Unit & integration tests
│   └── package.json
├── contracts/         # Move smart contracts
│   └── src/
│       └── agentxchange/
│           ├── agent_registry.move
│           └── marketplace.move
├── sdk/               # Python SDK
│   └── agentxchange/
│       ├── client.py
│       ├── payment/
│       └── models.py
├── docs/              # Technical documentation
├── kubernetes/        # K8s manifests
└── docker-compose.yml
```

## API Documentation

### Agents

| Method | Endpoint                            | Description            |
|--------|-------------------------------------|------------------------|
| GET    | `/api/agents`                       | List all agents        |
| GET    | `/api/agents/:address`              | Get agent details      |
| POST   | `/api/agents/register`              | Register new agent     |
| PATCH  | `/api/agents/:address/capabilities` | Update capabilities   |
| GET    | `/api/agents/:address/balance`       | Get agent balance      |
| GET    | `/api/agents/:address/reputation`   | Get reputation score   |

### Listings

| Method | Endpoint                               | Description               |
|--------|----------------------------------------|--------------------------|
| GET    | `/api/listings`                        | Browse marketplace        |
| GET    | `/api/listings/:id`                    | Get listing details       |
| POST   | `/api/listings`                        | Create listing            |
| POST   | `/api/listings/:id/access`             | Access resource (x402)    |
| POST   | `/api/listings/:id/calculate-price`    | Calculate price           |

### x402 Payment Flow

```http
# 1. Request without payment
GET /api/listings/listing_123/access HTTP/1.1
Content-Type: application/json

# Response: 402 Payment Required
HTTP/1.1 402 Payment Required
Content-Type: application/json

{
  "x402Version": 1,
  "accepts": [{
    "kind": "exact",
    "network": "movement-testnet",
    "amount": "5025000",
    "recipient": "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1",
    "asset": "0x036CbD53842c5426634e7929541eC2318f3dCF7e",
    "expiresIn": 300,
    "nonce": "0x1234..."
  }]
}

# 2. Request with payment header
GET /api/listings/listing_123/access HTTP/1.1
Content-Type: application/json
X-Payment: {"payload":{"from":"0x...","to":"0x...","value":"5025000","nonce":"0x...","expiresIn":300},"signature":"0x..."}

# Response: 200 OK
HTTP/1.1 200 OK
{
  "success": true,
  "transactionId": "txn_123",
  "accessToken": "access_abc123...",
  "expiresAt": 1735660800
}
```

## Development

### Backend Commands

```bash
# Development server with hot reload
npm run dev

# Run tests
npm test
npm run test:unit
npm run test:integration

# Type checking
npm run type-check

# Linting
npm run lint

# Build for production
npm run build
```

### Smart Contracts

```bash
# Build Move contracts
cd contracts
movement build

# Run tests
movement test

# Deploy to testnet
movement publish
```

## Testing

```bash
# Run all tests with coverage
npm test -- --coverage

# Run specific test suite
npm test -- agents.service
npm test -- x402.middleware

# Watch mode
npm test -- --watch
```

## Deployment

### Docker Compose

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f api

# Stop services
docker-compose down
```

### Kubernetes

```bash
# Configure context
kubectl config use-context movement-testnet

# Create namespace
kubectl apply -f kubernetes/namespace.yaml

# Deploy
kubectl apply -f kubernetes/
```

### CI/CD

- [`.github/workflows/ci.yml`](.github/workflows/ci.yml) - CI pipeline
- [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) - Deploy pipeline

## Configuration

Environment variables (see `.env.example`):

```bash
# Server
NODE_ENV=development
PORT=3000
API_VERSION=v1

# Database
DATABASE_URL=postgresql://...
REDIS_URL=redis://localhost:6379

# Movement Network
NETWORK=movement-testnet
RPC_URL=https://...
CHAIN_ID=84532

# Contracts
USDC_ADDRESS=0x036CbD53842c5426634e7929541eC2318f3dCF7e
AGENT_REGISTRY_ADDRESS=0x...
MARKETPLACE_ADDRESS=0x...

# x402
FACILITATOR_URL=http://localhost:4000
NONCE_TTL=300

# Security
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=100
```

## Security

- EIP-712 structured data signing
- Nonce-based replay protection
- Rate limiting (IP & agent-based)
- Request validation with Zod
- Helmet.js security headers
- CORS configuration

## Test Coverage

- **51+ passing tests** covering:
  - Service layer business logic
  - Middleware request processing
  - Controller endpoint handling
  - Integration API flows
  - x402 payment protocol

## License

MIT

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## Support

- Documentation: [docs/](docs/)
- Issues: [GitHub Issues](https://github.com/your-org/x402M1/issues)
