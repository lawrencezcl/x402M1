# x402 Payment handling
import time
import json
from typing import Dict, Any
from eth_account import Account
from eth_account.messages import encode_structured_data
from web3 import Web3
from .utils.errors import ExpiredNonceError, SignatureError


class X402PaymentClient:
    """Handles x402 payment creation and signing."""

    def __init__(self, private_key: str, network: str = "movement-testnet"):
        """
        Initialize the x402 payment client.

        Args:
            private_key: Ethereum private key for signing
            network: Network name (default: movement-testnet)
        """
        self.private_key = private_key
        self.account = Account.from_key(private_key)
        self.address = self.account.address
        self.network = network
        self.w3 = Web3()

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
        signature = self._sign_eip712(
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

    def _sign_eip712(
        self,
        domain: Dict[str, Any],
        message_type: str,
        message: Dict[str, Any]
    ) -> str:
        """
        Sign an EIP-712 structured message.

        Args:
            domain: EIP-712 domain separator
            message_type: Type of message (e.g., "PaymentAuthorization")
            message: Message data

        Returns:
            Hex-encoded signature
        """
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

        # Encode the message
        encoded_message = encode_structured_data(
            primitive=types,
            data={message_type: message},
            domain=domain
        )

        # Sign the message
        signed_message = self.account.sign_message(encoded_message)

        return signed_message.signature.hex()
