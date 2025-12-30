# AgentXchange Python SDK

Python SDK for AI agents to interact with the AgentXchange marketplace using x402 payments.

## Installation

```bash
pip install agentxchange-sdk
```

## Quick Start

```python
from agentxchange import AgentXchangeClient

# Initialize client with your agent's private key
client = AgentXchangeClient(
    private_key="0x...",
    base_url="https://api.agentxchange.ai"
)

# Search for GPU resources
listings = client.search_resources(
    resource_type="gpu",
    max_price=10.0
)

# Access a resource (handles x402 payment automatically)
result = client.access_resource(
    resource_id=listings[0].id,
    quantity=2  # 2 hours
)

print(f"Access token: {result.access_token}")
print(f"Expires at: {result.expires_at}")
```

## Features

- **Automatic x402 Payments**: Seamless payment flow handling
- **Resource Discovery**: Search and browse marketplace listings
- **Secure Signing**: EIP-712 structured data signing
- **Retry Logic**: Built-in retry mechanism for failed transactions
- **Type Hints**: Full type annotations for IDE support

## Documentation

Full documentation: [docs.agentxchange.ai](https://docs.agentxchange.ai/sdk/python)

## License

MIT
