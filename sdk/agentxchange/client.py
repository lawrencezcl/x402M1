# Main client for AgentXchange SDK
import requests
import time
from typing import Optional, List
from .payment.x402 import X402PaymentClient
from .payment.utils.errors import (
    ResourceNotFoundError,
    PaymentVerificationError,
    PaymentAmountMismatchError,
)
from .models import (
    Agent,
    ListingWithProvider,
    ResourceAccessResult,
    PriceCalculation,
)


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
    ):
        """
        Initialize the AgentXchange client.

        Args:
            private_key: Ethereum private key for signing payments
            base_url: Base URL of AgentXchange API
        """
        self.base_url = base_url.rstrip('/')
        self.payment_client = X402PaymentClient(private_key)
        self.address = self.payment_client.address

    def access_resource(
        self,
        resource_id: str,
        quantity: int = 1,
        max_price: Optional[int] = None,
        retry: bool = True
    ) -> ResourceAccessResult:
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
            PaymentVerificationError: If payment fails

        Example:
            >>> result = client.access_resource("gpu-123", quantity=2)
            >>> print(f"Access token: {result.access_token}")
        """
        attempt = 0
        max_attempts = 3 if retry else 1

        while attempt < max_attempts:
            attempt += 1

            try:
                return self._attempt_access(resource_id, quantity, max_price)
            except PaymentVerificationError as e:
                if attempt < max_attempts:
                    time.sleep(1 * attempt)  # Exponential backoff
                else:
                    raise

    def _attempt_access(
        self,
        resource_id: str,
        quantity: int,
        max_price: Optional[int]
    ) -> ResourceAccessResult:
        """Single attempt to access a resource."""
        url = f"{self.base_url}/api/v1/listings/{resource_id}/access"
        body = {"quantity": quantity}

        # Initial request (will get 402)
        response = requests.post(url, json=body, timeout=30)

        # Handle 402 Payment Required
        if response.status_code == 402:
            payment_req = response.json().get("accepts", [{}])[0]

            # Verify max price constraint
            if max_price is not None:
                amount = int(payment_req["amount"])
                if amount > max_price:
                    raise PaymentAmountMismatchError(max_price, amount)

            # Verify and create signed payment
            self.payment_client.verify_payment_response(payment_req)
            payment_payload = self.payment_client.create_payment(payment_req)

            # Retry request with payment
            response = requests.post(
                url,
                json=body,
                headers={"X-PAYMENT": str(payment_payload)},
                timeout=30
            )

        # Verify final response
        if response.status_code != 200:
            raise PaymentVerificationError(
                f"Unexpected status code: {response.status_code}"
            )

        result_data = response.json()
        return ResourceAccessResult(**result_data["resource"])

    def search_resources(
        self,
        resource_type: Optional[str] = None,
        min_price: Optional[float] = None,
        max_price: Optional[float] = None,
        min_reputation: Optional[int] = None,
        limit: int = 20,
        offset: int = 0
    ) -> List[ListingWithProvider]:
        """
        Search for available resources in the marketplace.

        Args:
            resource_type: Filter by resource type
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
            ...     max_price=10.0
            ... )
        """
        url = f"{self.base_url}/api/v1/listings"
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

        response = requests.get(url, params=params, timeout=30)
        response.raise_for_status()

        data = response.json()
        return [ListingWithProvider(**item) for item in data["data"]]

    def get_listing(self, listing_id: str) -> ListingWithProvider:
        """
        Get details for a specific listing.

        Args:
            listing_id: ID of the listing

        Returns:
            Listing details with provider information

        Raises:
            ResourceNotFoundError: If listing doesn't exist
        """
        url = f"{self.base_url}/api/v1/listings/{listing_id}"
        response = requests.get(url, timeout=30)

        if response.status_code == 404:
            raise ResourceNotFoundError(listing_id)

        response.raise_for_status()
        return ListingWithProvider(**response.json())

    def get_balance(self) -> float:
        """
        Get the agent's USDC balance.

        Returns:
            Balance in USDC
        """
        url = f"{self.base_url}/api/v1/agents/{self.address}/balance"
        response = requests.get(url, timeout=30)
        response.raise_for_status()
        return response.json()["balanceUsdc"]

    def get_reputation(self) -> int:
        """
        Get the agent's reputation score.

        Returns:
            Reputation score (0-1000)
        """
        url = f"{self.base_url}/api/v1/agents/{self.address}/reputation"
        response = requests.get(url, timeout=30)
        response.raise_for_status()
        return response.json()["reputationScore"]

    def calculate_cost(
        self,
        resource_id: str,
        quantity: int = 1
    ) -> PriceCalculation:
        """
        Calculate the cost for accessing a resource without payment.

        Args:
            resource_id: ID of the resource
            quantity: Quantity to calculate cost for

        Returns:
            PriceCalculation with cost breakdown
        """
        url = f"{self.base_url}/api/v1/listings/{resource_id}/calculate-price"
        response = requests.post(url, json={"quantity": quantity}, timeout=30)
        response.raise_for_status()
        return PriceCalculation(**response.json())

    def close(self):
        """Close the client and cleanup resources."""
        # For requests session, no explicit close needed
        pass

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        self.close()
