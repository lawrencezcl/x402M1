# SDK Errors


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
