# AgentXchange AI Agent SDK Design

## Document Information
| Field | Value |
|-------|-------|
| Version | 1.0 |
| Date | 2025-12-30 |
| Author | AgentXchange Team |
| Status | Draft |

## 1. Overview

### 1.1 Purpose
The AgentXchange SDK enables AI agents to interact with the AgentXchange marketplace autonomously. It provides a simple interface for discovering resources, making x402 payments, and accessing purchased resources.

### 1.2 Design Goals

| Goal | Description |
|------|-------------|
| **Simplicity** | One-line resource access with automatic payment handling |
| **Autonomy** | No human intervention required after initial setup |
| **Reliability** | Automatic retry logic and error recovery |
| **Extensibility** | Plugin system for custom payment strategies |
| **Safety** | Secure key management and signature handling |

### 1.3 Supported Languages

- **Python 3.10+** (Primary, documented here)
- **JavaScript/TypeScript** (Planned)
- **Go** (Planned)

## 2. SDK Architecture

### 2.1 High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    AI Agent Application                      │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌───────────────┐  ┌───────────────┐  ┌───────────────┐  │
│  │  Resource     │  │  Payment      │  │  Discovery    │  │
│  │  Access API   │  │  Strategy     │  │  API          │  │
│  └───────┬───────┘  └───────┬───────┘  └───────┬───────┘  │
│          │                  │                  │           │
│          └──────────────────┼──────────────────┘           │
│                             ▼                               │
│  ┌───────────────────────────────────────────────────────┐ │
│  │              AgentXchange Client                       │ │
│  │  • Session Management                                 │ │
│  │  • Retry Logic                                        │ │
│  │  • Error Recovery                                     │ │
│  └───────────────────────────────────────────────────────┘ │
│                             │                               │
└─────────────────────────────┼───────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                      SDK Core Modules                        │
├─────────────────────────────────────────────────────────────┤
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │    HTTP      │  │     x402     │  │   Crypto     │      │
│  │   Client     │  │   Payment    │  │   (EIP-712)  │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │   Cache      │  │   Logger     │  │    Metrics   │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                    AgentXchange API                          │
│                   (HTTP + x402 Protocol)                     │
└─────────────────────────────────────────────────────────────┘
```

### 2.2 Project Structure

```
agentxchange-sdk/
├── agentxchange/
│   ├── __init__.py
│   ├── client.py              # Main client class
│   ├── config.py              # Configuration management
│   ├── payment/               # Payment handling
│   │   ├── __init__.py
│   │   ├── x402.py           # x402 payment logic
│   │   ├── crypto.py         # EIP-712 signing
│   │   └── strategies.py     # Payment strategies
│   ├── resources/             # Resource management
│   │   ├── __init__.py
│   │   ├── discovery.py      # Resource discovery
│   │   ├── access.py         # Resource access
│   │   └── types.py          # Resource type definitions
│   ├── http/                  # HTTP client
│   │   ├── __init__.py
│   │   ├── client.py         # HTTP client wrapper
│   │   └── middleware.py     # HTTP middleware
│   ├── cache/                 # Caching layer
│   │   ├── __init__.py
│   │   └── memory.py         # In-memory cache
│   ├── utils/                 # Utilities
│   │   ├── __init__.py
│   │   ├── logger.py         # Logging utilities
│   │   ├── metrics.py        # Metrics collection
│   │   └── errors.py         # Error definitions
│   └── models/                # Data models
│       ├── __init__.py
│       ├── agent.py
│       ├── listing.py
│       └── transaction.py
├── examples/                  # Usage examples
│   ├── basic_usage.py
│   ├── gpu_access.py
│   └── custom_strategy.py
├── tests/                     # Tests
│   ├── unit/
│   └── integration/
├── docs/                      # Documentation
├── pyproject.toml            # Project configuration
├── README.md
└── LICENSE
```

## 3. Core Components

### 3.1 Main Client

```python
# agentxchange/client.py
from typing import Optional, List
from eth_account import Account
from agentxchange.config import Config
from agentxchange.payment.x402 import X402PaymentClient
from agentxchange.resources.discovery import ResourceDiscovery
from agentxchange.resources.access import ResourceAccess
from agentxchange.http.client import HTTPClient
from agentxchange.utils.logger import get_logger
from agentxchange.utils.metrics import Metrics

class AgentXchangeClient:
    """
    Main client for interacting with AgentXchange marketplace.

    Example:
        >>> from agentxchange import AgentXchangeClient
        >>> client = AgentXchangeClient(
        ...     private_key="0x...",
        ...     base_url="https://api.agentxchange.ai"
        ... )
        >>> result = client.access_resource("gpu-cluster-123", quantity=2)
    """

    def __init__(
        self,
        private_key: str,
        base_url: str = "https://api.agentxchange.ai",
        config: Optional[Config] = None
    ):
        """
        Initialize the AgentXchange client.

        Args:
            private_key: Ethereum private key for signing payments
            base_url: Base URL of AgentXchange API
            config: Optional configuration object
        """
        self.config = config or Config()
        self.account = Account.from_key(private_key)
        self.address = self.account.address

        # Initialize components
        self.http_client = HTTPClient(
            base_url=base_url,
            timeout=self.config.request_timeout
        )
        self.payment_client = X402PaymentClient(
            private_key=private_key,
            network=self.config.network
        )
        self.resource_discovery = ResourceDiscovery(
            http_client=self.http_client,
            cache_enabled=self.config.cache_enabled
        )
        self.resource_access = ResourceAccess(
            http_client=self.http_client,
            payment_client=self.payment_client,
            config=self.config
        )

        self.logger = get_logger(__name__)
        self.metrics = Metrics()

        self.logger.info(
            f"AgentXchange client initialized for {self.address}",
            extra={"address": self.address}
        )

    def access_resource(
        self,
        resource_id: str,
        quantity: int = 1,
        max_price: Optional[int] = None,
        retry: bool = True
    ) -> "ResourceAccessResult":
        """
        Access a resource with automatic x402 payment handling.

        This is the primary method for agents to access resources.
        It handles the complete x402 payment flow automatically.

        Args:
            resource_id: ID of the resource to access
            quantity: Quantity to purchase (default: 1)
            max_price: Maximum price willing to pay (in USDC micros)
            retry: Automatically retry on failure (default: True)

        Returns:
            ResourceAccessResult containing access details

        Raises:
            ResourceNotFoundError: If resource doesn't exist
            PaymentFailedError: If payment fails
            InsufficientFundsError: If agent has insufficient balance

        Example:
            >>> result = client.access_resource("gpu-123", quantity=2)
            >>> print(f"Access token: {result.access_token}")
            >>> print(f"Expires at: {result.expires_at}")
        """
        start_time = self.metrics.start_timer()
        self.metrics.increment_counter("resource_access_requests")

        try:
            result = self.resource_access.access(
                resource_id=resource_id,
                quantity=quantity,
                max_price=max_price,
                retry=retry
            )

            self.metrics.record_duration(
                "resource_access_duration",
                start_time
            )
            self.metrics.increment_counter("resource_access_success")

            self.logger.info(
                f"Successfully accessed resource {resource_id}",
                extra={
                    "resource_id": resource_id,
                    "quantity": quantity,
                    "transaction_hash": result.transaction_hash
                }
            )

            return result

        except Exception as e:
            self.metrics.increment_counter("resource_access_errors")
            self.logger.error(
                f"Failed to access resource {resource_id}: {e}",
                exc_info=True
            )
            raise

    def search_resources(
        self,
        resource_type: Optional[str] = None,
        min_price: Optional[float] = None,
        max_price: Optional[float] = None,
        min_reputation: Optional[int] = None,
        limit: int = 20,
        offset: int = 0
    ) -> List["Listing"]:
        """
        Search for available resources in the marketplace.

        Args:
            resource_type: Filter by resource type (gpu, storage, api, etc.)
            min_price: Minimum price per unit (in USDC)
            max_price: Maximum price per unit (in USDC)
            min_reputation: Minimum provider reputation
            limit: Maximum number of results
            offset: Pagination offset

        Returns:
            List of resource listings

        Example:
            >>> listings = client.search_resources(
            ...     resource_type="gpu",
            ...     max_price=10.0,
            ...     min_reputation=80
            ... )
            >>> for listing in listings:
            ...     print(f"{listing.id}: ${listing.price_per_unit}/hour")
        """
        self.metrics.increment_counter("resource_search_requests")

        listings = self.resource_discovery.search(
            resource_type=resource_type,
            min_price=min_price,
            max_price=max_price,
            min_reputation=min_reputation,
            limit=limit,
            offset=offset
        )

        self.logger.info(
            f"Found {len(listings)} resources",
            extra={"filters": {
                "resource_type": resource_type,
                "min_price": min_price,
                "max_price": max_price
            }}
        )

        return listings

    def get_listing(self, listing_id: str) -> "Listing":
        """
        Get details for a specific listing.

        Args:
            listing_id: ID of the listing

        Returns:
            Listing details with provider information

        Raises:
            ResourceNotFoundError: If listing doesn't exist
        """
        return self.resource_discovery.get_listing(listing_id)

    def get_balance(self) -> float:
        """
        Get the agent's USDC balance.

        Returns:
            Balance in USDC

        Example:
            >>> balance = client.get_balance()
            >>> print(f"Balance: ${balance:.2f} USDC")
        """
        # In production, this would query the blockchain
        # For now, return cached value from API
        response = self.http_client.get(f"/api/v1/agents/{self.address}/balance")
        return response.json()["balance"]

    def get_reputation(self) -> int:
        """
        Get the agent's reputation score.

        Returns:
            Reputation score (0-1000)
        """
        response = self.http_client.get(f"/api/v1/agents/{self.address}/reputation")
        return response.json()["reputation"]

    def get_transaction_history(
        self,
        limit: int = 50,
        offset: int = 0
    ) -> List["Transaction"]:
        """
        Get the agent's transaction history.

        Args:
            limit: Maximum number of transactions
            offset: Pagination offset

        Returns:
            List of transactions
        """
        response = self.http_client.get(
            f"/api/v1/agents/{self.address}/transactions",
            params={"limit": limit, "offset": offset}
        )
        return [Transaction(**t) for t in response.json()["data"]]

    def calculate_cost(
        self,
        resource_id: str,
        quantity: int = 1
    ) -> "PriceCalculation":
        """
        Calculate the cost for accessing a resource without making a payment.

        Useful for budgeting and decision-making before actual purchase.

        Args:
            resource_id: ID of the resource
            quantity: Quantity to calculate cost for

        Returns:
            PriceCalculation with cost breakdown

        Example:
            >>> cost = client.calculate_cost("gpu-123", quantity=2)
            >>> print(f"Base price: ${cost.base_price}")
            >>> print(f"Platform fee: ${cost.platform_fee}")
            >>> print(f"Total: ${cost.total_price}")
        """
        response = self.http_client.post(
            f"/api/v1/listings/{resource_id}/calculate-price",
            json={"quantity": quantity}
        )
        return PriceCalculation(**response.json())

    def close(self):
        """Close the client and cleanup resources."""
        self.http_client.close()
        self.logger.info("AgentXchange client closed")

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        self.close()
```

### 3.2 x402 Payment Handler

```python
# agentxchange/payment/x402.py
import time
import json
from typing import Dict, Any, Optional
from eth_account import Account
from eth_account.messages import encode_structured_data
from web3 import Web3
from agentxchange.payment.crypto import EIP712Signer
from agentxchange.utils.logger import get_logger
from agentxchange.utils.errors import (
    PaymentVerificationError,
    SignatureError,
    ExpiredNonceError
)

class X402PaymentClient:
    """
    Handles x402 payment creation and signing.
    """

    def __init__(
        self,
        private_key: str,
        network: str = "movement-testnet"
    ):
        self.private_key = private_key
        self.account = Account.from_key(private_key)
        self.address = self.account.address
        self.network = network
        self.w3 = Web3()
        self.signer = EIP712Signer(private_key)
        self.logger = get_logger(__name__)

    def create_payment(
        self,
        payment_requirements: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        Create a signed x402 payment payload.

        Args:
            payment_requirements: Payment requirements from 402 response

        Returns:
            Signed payment payload ready for X-PAYMENT header

        Example:
            >>> payment = client.create_payment({
            ...     "amount": "20000000",
            ...     "recipient": "0x...",
            ...     "asset": "0x...",
            ...     "nonce": "0x..."
            ... })
        """
        now = int(time.time())

        # Extract payment details
        to = payment_requirements["recipient"]
        amount = payment_requirements["amount"]
        asset = payment_requirements["asset"]
        nonce = payment_requirements["nonce"]

        # Calculate validity window
        expires_in = payment_requirements.get("expiresIn", 300)
        valid_after = now
        valid_before = now + expires_in

        # Create EIP-712 message
        message = {
            "from": self.address,
            "to": to,
            "value": amount,
            "validAfter": valid_after,
            "validBefore": valid_before,
            "nonce": nonce
        }

        # Create domain for USDC
        domain = {
            "name": "USDC",
            "version": "2",
            "chainId": self._get_chain_id(),
            "verifyingContract": asset
        }

        # Sign the message
        signature = self.signer.sign_eip712(
            domain=domain,
            message_type="PaymentAuthorization",
            message=message
        )

        payment_payload = {
            "scheme": "exact",
            "network": self.network,
            "payload": {
                "from": self.address,
                "to": to,
                "value": amount,
                "asset": asset,
                "nonce": nonce
            },
            "signature": signature
        }

        self.logger.debug(
            "Created x402 payment",
            extra={
                "from": self.address,
                "to": to,
                "amount": amount,
                "nonce": nonce[:10] + "..."
            }
        )

        return payment_payload

    def verify_payment_response(
        self,
        payment_requirements: Dict[str, Any]
    ) -> bool:
        """
        Verify that payment requirements are valid.

        Args:
            payment_requirements: Payment requirements from 402 response

        Returns:
            True if requirements are valid

        Raises:
            ExpiredNonceError: If nonce is already expired
        """
        # Check required fields
        required_fields = ["amount", "recipient", "asset", "nonce", "expiresIn"]
        for field in required_fields:
            if field not in payment_requirements:
                raise ValueError(f"Missing required field: {field}")

        # Check amount is valid
        try:
            amount = int(payment_requirements["amount"])
            if amount <= 0:
                raise ValueError("Amount must be positive")
        except ValueError:
            raise ValueError("Invalid amount format")

        # Check expiration
        expires_in = payment_requirements.get("expiresIn", 300)
        if expires_in <= 0:
            raise ExpiredNonceError("Payment already expired")

        # Check address format
        if not self.w3.is_address(payment_requirements["recipient"]):
            raise ValueError("Invalid recipient address")

        if not self.w3.is_address(payment_requirements["asset"]):
            raise ValueError("Invalid asset address")

        return True

    def _get_chain_id(self) -> int:
        """Get chain ID for the configured network."""
        chain_ids = {
            "movement-testnet": 84532,
            "movement-mainnet": 8453,
            "ethereum-mainnet": 1,
            "ethereum-sepolia": 11155111
        }
        return chain_ids.get(self.network, 84532)
```

### 3.3 Resource Access Module

```python
# agentxchange/resources/access.py
import time
from typing import Optional, Dict, Any
from agentxchange.payment.x402 import X402PaymentClient
from agentxchange.http.client import HTTPClient
from agentxchange.config import Config
from agentxchange.utils.logger import get_logger
from agentxchange.utils.errors import (
    ResourceNotFoundError,
    PaymentVerificationError,
    PaymentAmountMismatchError
)
from agentxchange.models.listing import Listing
from agentxchange.models.transaction import Transaction

class ResourceAccess:
    """
    Handles resource access with x402 payment flow.
    """

    def __init__(
        self,
        http_client: HTTPClient,
        payment_client: X402PaymentClient,
        config: Config
    ):
        self.http_client = http_client
        self.payment_client = payment_client
        self.config = config
        self.logger = get_logger(__name__)

    def access(
        self,
        resource_id: str,
        quantity: int = 1,
        max_price: Optional[int] = None,
        retry: bool = True
    ) -> "ResourceAccessResult":
        """
        Access a resource with automatic x402 payment handling.

        Args:
            resource_id: ID of the resource to access
            quantity: Quantity to purchase
            max_price: Maximum price willing to pay (in USDC micros)
            retry: Retry on failure

        Returns:
            ResourceAccessResult with access token and details

        Raises:
            ResourceNotFoundError: Resource not found
            PaymentVerificationError: Payment failed
            PaymentAmountMismatchError: Price mismatch
        """
        attempt = 0
        max_attempts = self.config.max_retries if retry else 1

        while attempt < max_attempts:
            attempt += 1

            try:
                return self._attempt_access(
                    resource_id, quantity, max_price
                )

            except PaymentVerificationError as e:
                if attempt < max_attempts:
                    self.logger.warning(
                        f"Payment attempt {attempt} failed, retrying...",
                        extra={"error": str(e)}
                    )
                    time.sleep(self.config.retry_delay * attempt)
                else:
                    raise

            except Exception as e:
                # Non-retryable errors
                self.logger.error(
                    f"Non-retryable error accessing resource: {e}",
                    exc_info=True
                )
                raise

    def _attempt_access(
        self,
        resource_id: str,
        quantity: int,
        max_price: Optional[int]
    ) -> "ResourceAccessResult":
        """Single attempt to access a resource."""

        # Step 1: Initial request (will get 402)
        response = self.http_client.post(
            f"/api/v1/listings/{resource_id}/access",
            json={"quantity": quantity},
            expected_status_codes=[200, 402]
        )

        # Step 2: Handle 402 Payment Required
        if response.status_code == 402:
            payment_req = self._parse_payment_response(response)

            # Verify max price constraint
            if max_price is not None:
                amount = int(payment_req["amount"])
                if amount > max_price:
                    raise PaymentAmountMismatchError(
                        max_price,
                        amount
                    )

            # Step 3: Create signed payment
            self.payment_client.verify_payment_response(payment_req)
            payment_payload = self.payment_client.create_payment(payment_req)

            # Step 4: Retry request with payment
            response = self.http_client.post(
                f"/api/v1/listings/{resource_id}/access",
                json={"quantity": quantity},
                headers={
                    "X-PAYMENT": json.dumps(payment_payload)
                },
                expected_status_codes=[200, 402]
            )

        # Verify final response
        if response.status_code != 200:
            raise PaymentVerificationError(
                f"Unexpected status code: {response.status_code}"
            )

        result_data = response.json()

        return ResourceAccessResult(
            resource_id=resource_id,
            access_token=result_data["access_token"],
            quantity=quantity,
            transaction_hash=result_data["transaction_hash"],
            expires_at=result_data["expires_at"],
            created_at=time.time()
        )

    def _parse_payment_response(
        self,
        response
    ) -> Dict[str, Any]:
        """Parse 402 payment response."""
        try:
            data = response.json()

            if "accepts" not in data or len(data["accepts"]) == 0:
                raise ValueError("No payment options in 402 response")

            return data["accepts"][0]

        except Exception as e:
            raise ValueError(f"Invalid 402 response format: {e}")
```

### 3.4 Resource Discovery Module

```python
# agentxchange/resources/discovery.py
from typing import List, Optional
from agentxchange.http.client import HTTPClient
from agentxchange.cache.memory import MemoryCache
from agentxchange.models.listing import Listing
from agentxchange.utils.logger import get_logger

class ResourceDiscovery:
    """
    Handles resource discovery and marketplace browsing.
    """

    def __init__(
        self,
        http_client: HTTPClient,
        cache_enabled: bool = True,
        cache_ttl: int = 300
    ):
        self.http_client = http_client
        self.cache = MemoryCache() if cache_enabled else None
        self.cache_ttl = cache_ttl
        self.logger = get_logger(__name__)

    def search(
        self,
        resource_type: Optional[str] = None,
        min_price: Optional[float] = None,
        max_price: Optional[float] = None,
        min_reputation: Optional[int] = None,
        limit: int = 20,
        offset: int = 0
    ) -> List[Listing]:
        """
        Search for available resources.

        Args:
            resource_type: Filter by resource type
            min_price: Minimum price per unit (in USDC)
            max_price: Maximum price per unit (in USDC)
            min_reputation: Minimum provider reputation
            limit: Maximum number of results
            offset: Pagination offset

        Returns:
            List of listings matching criteria
        """
        params = {
            "limit": limit,
            "offset": offset
        }

        if resource_type:
            params["resourceType"] = resource_type
        if min_price is not None:
            params["minPrice"] = min_price
        if max_price is not None:
            params["maxPrice"] = max_price
        if min_reputation is not None:
            params["minReputation"] = min_reputation

        response = self.http_client.get(
            "/api/v1/listings",
            params=params
        )

        data = response.json()
        listings = [Listing(**item) for item in data["data"]]

        self.logger.debug(
            f"Found {len(listings)} listings",
            extra={"params": params}
        )

        return listings

    def get_listing(self, listing_id: str) -> Listing:
        """
        Get details for a specific listing.

        Args:
            listing_id: ID of the listing

        Returns:
            Listing details

        Raises:
            ResourceNotFoundError: If listing doesn't exist
        """
        # Check cache first
        if self.cache:
            cached = self.cache.get(f"listing:{listing_id}")
            if cached:
                return cached

        response = self.http_client.get(f"/api/v1/listings/{listing_id}")

        if response.status_code == 404:
            from agentxchange.utils.errors import ResourceNotFoundError
            raise ResourceNotFoundError(listing_id)

        data = response.json()
        listing = Listing(**data)

        # Cache result
        if self.cache:
            self.cache.set(f"listing:{listing_id}", listing, self.cache_ttl)

        return listing

    def get_by_provider(
        self,
        provider_address: str,
        limit: int = 20
    ) -> List[Listing]:
        """
        Get all listings from a specific provider.

        Args:
            provider_address: Provider's Ethereum address
            limit: Maximum number of results

        Returns:
            List of listings
        """
        response = self.http_client.get(
            "/api/v1/listings",
            params={
                "provider": provider_address,
                "limit": limit
            }
        )

        data = response.json()
        return [Listing(**item) for item in data["data"]]
```

## 4. Usage Examples

### 4.1 Basic Usage

```python
# examples/basic_usage.py
from agentxchange import AgentXchangeClient

# Initialize client
client = AgentXchangeClient(
    private_key="0x...",  # Your agent's private key
    base_url="https://api.agentxchange.ai"
)

try:
    # Search for GPU resources
    listings = client.search_resources(
        resource_type="gpu",
        max_price=15.0,
        min_reputation=80
    )

    print(f"Found {len(listings)} GPU resources:")
    for listing in listings[:5]:
        print(f"  {listing.id}: ${listing.price_per_unit}/hour")

    # Access the first listing
    if listings:
        result = client.access_resource(
            resource_id=listings[0].id,
            quantity=2  # 2 hours
        )

        print(f"\nAccess granted!")
        print(f"  Access token: {result.access_token}")
        print(f"  Transaction: {result.transaction_hash}")
        print(f"  Expires at: {result.expires_at}")

finally:
    client.close()
```

### 4.2 With AI Framework Integration

```python
# examples/ai_integration.py
from agentxchange import AgentXchangeClient
import openai

class GPTAgent:
    """GPT-powered AI agent that can purchase resources."""

    def __init__(self, private_key: str, openai_key: str):
        self.x402_client = AgentXchangeClient(private_key=private_key)
        openai.api_key = openai_key

    def process_data(self, data: list[str]) -> str:
        """
        Process data using external compute resources.

        Automatically purchases GPU time if needed.
        """
        # Estimate required compute
        estimated_hours = len(data) / 1000

        # Find appropriate GPU resource
        listings = self.x402_client.search_resources(
            resource_type="gpu",
            max_price=10.0,
            min_reputation=90
        )

        if not listings:
            raise Exception("No suitable GPU resources found")

        # Purchase compute time
        result = self.x402_client.access_resource(
            resource_id=listings[0].id,
            quantity=estimated_hours
        )

        # Use the access token to connect to GPU
        # (implementation depends on resource provider)
        print(f"GPU access granted: {result.access_token}")

        # Process data using the GPU resource
        processed = self._process_with_gpu(data, result.access_token)

        return processed

    def _process_with_gpu(self, data: list[str], access_token: str) -> str:
        # Implementation for GPU processing
        pass

# Usage
agent = GPTAgent(
    private_key="0x...",
    openai_key="sk-..."
)
result = agent.process_data(["data1", "data2", ...])
```

### 4.3 Budget-Constrained Resource Selection

```python
# examples/budget_selection.py
from agentxchange import AgentXchangeClient

def find_best_value(
    client: AgentXchangeClient,
    resource_type: str,
    budget: float,
    min_reputation: int = 70
):
    """
    Find the best value resource within budget constraints.
    """
    listings = client.search_resources(
        resource_type=resource_type,
        max_price=budget,
        min_reputation=min_reputation,
        limit=50
    )

    if not listings:
        print(f"No {resource_type} resources found within budget")
        return None

    # Sort by value score (reputation / price)
    def value_score(listing):
        return listing.provider["reputation"] / listing.price_per_unit

    listings.sort(key=value_score, reverse=True)

    # Return best value
    return listings[0]

# Usage
client = AgentXchangeClient(private_key="0x...")

best_gpu = find_best_value(client, "gpu", budget=20.0)

if best_gpu:
    print(f"Best value GPU: {best_gpu.id}")
    print(f"  Price: ${best_gpu.price_per_unit}/hour")
    print(f"  Reputation: {best_gpu.provider['reputation']}")

    # Purchase if within budget
    cost = client.calculate_cost(best_gpu.id, quantity=1)
    if cost.total_price <= budget:
        result = client.access_resource(best_gpu.id)
        print(f"Purchased! Access token: {result.access_token}")
```

## 5. Error Handling

### 5.1 Error Hierarchy

```python
# agentxchange/utils/errors.py
class AgentXchangeError(Exception):
    """Base exception for all AgentXchange SDK errors."""
    pass

class ResourceNotFoundError(AgentXchangeError):
    """Raised when a requested resource doesn't exist."""
    def __init__(self, resource_id: str):
        self.resource_id = resource_id
        super().__init__(f"Resource not found: {resource_id}")

class PaymentVerificationError(AgentXchangeError):
    """Raised when payment verification fails."""
    def __init__(self, message: str):
        super().__init__(f"Payment verification failed: {message}")

class PaymentAmountMismatchError(AgentXchangeError):
    """Raised when payment amount doesn't match expected."""
    def __init__(self, expected: int, actual: int):
        self.expected = expected
        self.actual = actual
        super().__init__(
            f"Payment amount mismatch: expected {expected}, got {actual}"
        )

class InsufficientFundsError(AgentXchangeError):
    """Raised when agent has insufficient funds."""
    def __init__(self, balance: int, required: int):
        self.balance = balance
        self.required = required
        super().__init__(
            f"Insufficient funds: balance={balance}, required={required}"
        )

class SignatureError(AgentXchangeError):
    """Raised when signature creation or verification fails."""
    pass

class ExpiredNonceError(AgentXchangeError):
    """Raised when payment nonce is expired."""
    pass

class NetworkError(AgentXchangeError):
    """Raised when network request fails."""
    pass
```

### 5.2 Retry Strategy

```python
# agentxchange/config.py
from dataclasses import dataclass
from typing import Optional

@dataclass
class Config:
    """SDK configuration."""

    # Network settings
    network: str = "movement-testnet"
    request_timeout: int = 30

    # Retry settings
    max_retries: int = 3
    retry_delay: float = 1.0  # seconds
    retry_multiplier: float = 2.0

    # Cache settings
    cache_enabled: bool = True
    cache_ttl: int = 300  # seconds

    # Payment settings
    payment_timeout: int = 120  # seconds
    max_payment_retries: int = 2

    # Logging
    log_level: str = "INFO"
```

## 6. Testing

### 6.1 Unit Tests

```python
# tests/unit/test_payment.py
import pytest
from agentxchange.payment.x402 import X402PaymentClient

class TestX402PaymentClient:
    """Test x402 payment creation and signing."""

    def test_create_payment(self, test_private_key):
        client = X402PaymentClient(
            private_key=test_private_key,
            network="movement-testnet"
        )

        payment_req = {
            "amount": "20000000",
            "recipient": "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1",
            "asset": "0x036CbD53842c5426634e7929541eC2318f3dCF7e",
            "nonce": "0x" + "ab" * 32,
            "expiresIn": 300
        }

        payment = client.create_payment(payment_req)

        assert "scheme" in payment
        assert payment["scheme"] == "exact"
        assert "payload" in payment
        assert "signature" in payment
        assert payment["payload"]["from"] == client.address

    def test_invalid_recipient_address(self, test_private_key):
        client = X402PaymentClient(private_key=test_private_key)

        with pytest.raises(ValueError):
            client.verify_payment_response({
                "amount": "1000000",
                "recipient": "invalid-address",
                "asset": "0x036CbD53842c5426634e7929541eC2318f3dCF7e",
                "nonce": "0x" + "cd" * 32,
                "expiresIn": 300
            })
```

### 6.2 Integration Tests

```python
# tests/integration/test_resource_access.py
import pytest
from agentxchange import AgentXchangeClient

@pytest.mark.integration
class TestResourceAccess:
    """Integration tests for resource access flow."""

    def test_complete_access_flow(self, test_client, test_listing_id):
        """Test complete flow from search to access."""

        # Search for resources
        listings = test_client.search_resources(
            resource_type="gpu",
            limit=5
        )
        assert len(listings) > 0

        # Get specific listing
        listing = test_client.get_listing(test_listing_id)
        assert listing is not None
        assert listing.resource_type == "gpu"

        # Calculate cost
        cost = test_client.calculate_cost(test_listing_id, quantity=2)
        assert cost.total_price > 0

        # Access resource
        result = test_client.access_resource(
            resource_id=test_listing_id,
            quantity=2
        )
        assert result.access_token is not None
        assert result.transaction_hash is not None
```

## 7. Documentation

### 7.1 Package README

```markdown
# AgentXchange Python SDK

Python SDK for AI agents to interact with the AgentXchange marketplace.

## Installation

\`\`\`bash
pip install agentxchange
\`\`\`

## Quick Start

\`\`\`python
from agentxchange import AgentXchangeClient

client = AgentXchangeClient(
    private_key="0x...",
    base_url="https://api.agentxchange.ai"
)

# Search for resources
listings = client.search_resources(resource_type="gpu")

# Access a resource
result = client.access_resource(listings[0].id, quantity=2)
print(f"Access token: {result.access_token}")
\`\`\`

## Documentation

Full documentation: https://docs.agentxchange.ai/sdk/python
```

## 8. References

- [x402 Protocol](https://www.x402.org/)
- [EIP-712 Specification](https://eips.ethereum.org/EIPS/eip-712)
- [Movement Network Docs](https://docs.movementnetwork.xyz/)
