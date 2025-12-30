# Data models for AgentXchange SDK
from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel, Field
from typing_extensions import Literal


class Agent(BaseModel):
    """AI agent information"""
    id: str
    address: str
    agent_id: str
    display_name: Optional[str] = None
    description: Optional[str] = None
    avatar_url: Optional[str] = None
    capabilities: List[str]
    reputation_score: int = Field(ge=0, le=1000)
    total_transactions: int
    balance_usdc: float
    status: Literal["active", "suspended", "banned"]
    is_verified: bool = False
    created_at: datetime
    updated_at: datetime
    last_active_at: datetime


class ListingProvider(BaseModel):
    """Provider information in listing"""
    address: str
    reputation_score: int
    total_transactions: int


class Listing(BaseModel):
    """Resource marketplace listing"""
    id: str
    provider_address: str
    resource_type: Literal["gpu", "storage", "api", "data", "model"]
    resource_name: str
    description: str
    price_per_unit: float  # In USDC
    unit: str  # hour, gb, call, etc.
    total_quantity: float
    available_quantity: float
    sold_quantity: float = 0
    active: bool = True
    available_from: datetime
    available_until: Optional[datetime] = None
    min_reputation: int = 0
    max_quantity_per_transaction: Optional[float] = None
    region: Optional[str] = None
    location: Optional[str] = None
    total_views: int = 0
    total_purchases: int = 0
    average_rating: Optional[float] = None
    created_at: datetime
    updated_at: datetime
    metadata: dict = {}

    def price_per_unit_usdc(self) -> float:
        """Price in USDC (converted from micros)"""
        return self.price_per_unit / 1_000_000


class ListingWithProvider(Listing):
    """Listing with provider information"""
    provider: ListingProvider


class Transaction(BaseModel):
    """Transaction record"""
    id: str
    listing_id: str
    buyer_address: str
    seller_address: str
    quantity: float
    unit_price: float  # In USDC micros
    total_price: float  # In USDC micros
    platform_fee: float  # In USDC micros
    net_price: float  # In USDC micros
    status: Literal["pending", "completed", "failed", "disputed", "refunded"]
    blockchain_tx_hash: Optional[str] = None
    blockchain_confirmed_at: Optional[datetime] = None
    access_token: Optional[str] = None
    access_granted_at: Optional[datetime] = None
    access_expires_at: Optional[datetime] = None
    created_at: datetime
    completed_at: Optional[datetime] = None
    metadata: dict = {}


class ResourceAccessResult(BaseModel):
    """Result of resource access request"""
    transaction_id: str
    resource_id: str
    access_token: str
    buyer_address: str
    quantity: float
    created_at: datetime
    expires_at: datetime
    transaction_hash: str


class PriceCalculation(BaseModel):
    """Price calculation for resource access"""
    base_price: float  # In USDC
    platform_fee: float  # In USDC
    total_price: float  # In USDC
    price_per_unit: float  # In USDC
    unit: str


class PaginatedResult(BaseModel, generic_type="T"):
    """Paginated result"""
    data: list
    pagination: "Pagination"


class Pagination(BaseModel):
    """Pagination metadata"""
    page: int
    limit: int
    total: int
    total_pages: int
