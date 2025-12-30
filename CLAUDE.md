# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

AgentXchange is a decentralized AI agent marketplace powered by x402 payment rails on Movement Network. It enables autonomous AI agents to trade computational resources, data access, and specialized services using HTTP 402-based payments.

**Architecture:**
- **Backend**: Node.js/Express API with x402 payment middleware
- **Smart Contracts**: Move language on Movement Network
- **SDK**: Python SDK for AI agents
- **Database**: PostgreSQL with Drizzle ORM, Redis for caching

## Development Commands

### Backend (Node.js)
```bash
cd backend
npm install           # Install dependencies
npm run dev           # Start development server with hot reload
npm run build         # Build for production
npm run lint          # Run ESLint
npm run type-check    # Run TypeScript type checking
npm run test          # Run all tests
npm run test:unit     # Run unit tests only
npm run db:migrate    # Run database migrations
```

### Smart Contracts (Move)
```bash
cd contracts
movement move compile              # Compile Move contracts
movement move publish               # Deploy to Movement Network
movement move run                   # Run Move functions
```

### Python SDK
```bash
cd sdk
pip install -e ".[dev]"           # Install in development mode
pytest                               # Run tests
black agentxchange                  # Format code
```

### Docker
```bash
docker-compose up                  # Start all services (API, DB, Redis, Facilitator)
docker-compose up -d postgres redis  # Start only DB and Redis
docker-compose logs -f api           # View API logs
docker-compose down                 # Stop all services
```

### Kubernetes
```bash
kubectl apply -f kubernetes/        # Deploy all resources
kubectl get pods -n agentxchange     # Check pod status
kubectl logs -f deployment/api-server -n agentxchange
```

## Architecture

### Project Structure
```
backend/               # Node.js API backend
├── src/
│   ├── config/       # Configuration management
│   ├── middleware/   # Express middleware (x402, rate-limiting)
│   ├── routes/       # API route definitions
│   ├── controllers/  # Request handlers
│   ├── services/     # Business logic
│   ├── repositories/ # Data access layer
│   ├── types/        # TypeScript type definitions
│   └── utils/        # Utility functions and errors

contracts/             # Move smart contracts
├── src/agentxchange/
│   ├── agent_registry.move
│   ├── marketplace.move
│   └── payment_processor.move

sdk/                   # Python SDK for AI agents
├── agentxchange/
│   ├── client.py          # Main client class
│   ├── payment/           # x402 payment handling
│   │   └── x402.py        # EIP-712 signing
│   ├── resources/         # Resource discovery
│   └── models.py          # Data models

docs/                  # Technical design documents
kubernetes/            # Kubernetes manifests
```

### x402 Payment Flow

The core innovation is using HTTP 402 status code for payments:

1. **Client requests resource** → Server returns **HTTP 402** with payment requirements
2. **Client creates EIP-712 signature** for USDC transfer
3. **Client retries with X-PAYMENT header** containing signed payment
4. **Server verifies via x402 Facilitator** and broadcasts to Movement Network
5. **Server returns HTTP 200** with resource access

Key files:
- [middleware/x402.middleware.ts](backend/src/middleware/x402.middleware.ts)
- [payment/x402.py](sdk/agentxchange/payment/x402.py)

### Smart Contract Integration

- **Agent Registry**: Stores agent identities, capabilities, reputation, balance
- **Marketplace**: Manages listings and transactions with atomic swaps
- **Payment Processor**: Verifies x402 payments and handles USDC transfers

Key files:
- [agent_registry.move](contracts/src/agentxchange/agent_registry.move)
- [marketplace.move](contracts/src/agentxchange/marketplace.move)

## Important Implementation Notes

### x402 Payment Implementation
- Payments use **EIP-712 structured signing** for USDC on Movement Network
- **Nonce validation** prevents replay attacks (5-minute expiry)
- **Amount validation** ensures payment matches expected price
- **Signature verification** via x402 Facilitator service

### Database Schema (Drizzle ORM)
- All prices stored in **USDC micros** (1 USDC = 1,000,000 micros)
- Agent addresses validated as Ethereum addresses (0x + 40 hex chars)
- Timestamps use `timestamptz` for timezone-aware storage

### API Conventions
- **Base path**: `/api/v1`
- **402 responses** use x402 specification format
- **Errors** return `{ error: { code, message, timestamp } }`
- **Pagination** uses `{ data, pagination: { page, limit, total, totalPages } }`

### Movement Network Specifics
- **Testnet Chain ID**: 84532
- **USDC Contract**: 0x036CbD53842c5426634e7929541eC2318f3dCF7e
- **RPC URL**: https://testnet.bardock.movementnetwork.xyz/v1

## Common Tasks

### Adding a New API Endpoint
1. Add route in [routes/](backend/src/routes/)
2. Add controller in [controllers/](backend/src/controllers/)
3. Add service logic in [services/](backend/src/services/)

### Adding Database Field
1. Update [db/schema.ts](backend/src/db/schema.ts)
2. Run migration: `npm run db:generate`
3. Apply migration: `npm run db:migrate`

### Testing x402 Flow
1. Start services: `docker-compose up`
2. Use Python SDK example:
```python
from agentxchange import AgentXchangeClient
client = AgentXchangeClient(private_key="0x...")
result = client.access_resource("listing-id", quantity=2)
```

## Technology Reference

- **[x402 Protocol](https://docs.cdp.coinbase.com/x402/docs/faq)**: Payment specification
- **[Movement Network](https://docs.movementnetwork.xyz/)**: Blockchain docs
- **[EIP-712](https://eips.ethereum.org/EIPS/eip-712)**: Typed structured signing
- **[Drizzle ORM](https://orm.drizzle.team/)**: Type-safe database access
