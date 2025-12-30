//# sourceMappingURL=https://raw.githubusercontent.com/aptos-labs/aptos-core/main/aptos-move/aptos-framework/documentation/format.md
module agentxchange::marketplace {
    use std::signer;
    use std::string::String;
    use std::vector;
    use std::option::{Self, Option};
    use std::timestamp;
    use agentxchange::agent_registry::{Self, Agent};

    // Error codes
    const E_LISTING_NOT_FOUND: u64 = 0;
    const E_LISTING_NOT_AVAILABLE: u64 = 1;
    const E_INSUFFICIENT_BALANCE: u64 = 2;
    const E_INVALID_QUANTITY: u64 = 3;
    const E_UNAUTHORIZED: u64 = 4;
    const E_INSUFFICIENT_REPUTATION: u64 = 5;
    const E_AMOUNT_MISMATCH: u64 = 6;

    // Resource types
    const RESOURCE_GPU: u8 = 1;
    const RESOURCE_STORAGE: u8 = 2;
    const RESOURCE_API: u8 = 3;
    const RESOURCE_DATA: u8 = 4;
    const RESOURCE_MODEL: u8 = 5;

    /// Resource listing
    struct Listing has key {
        /// Unique listing identifier
        id: vector<u8>,
        /// Provider address
        provider: address,
        /// Resource type (1=gpu, 2=storage, 3=api, 4=data, 5=model)
        resource_type: u8,
        /// Human-readable description
        description: String,
        /// Price per unit (in USDC micros)
        price_per_unit: u64,
        /// Unit of measurement
        unit: String,
        /// Available quantity
        available_quantity: u64,
        /// Total quantity ever listed
        total_quantity: u64,
        /// Is listing active
        active: bool,
        /// Creation timestamp
        created_at: u64,
        /// Last update timestamp
        updated_at: u64,
        /// Minimum reputation required
        min_reputation: u64,
    }

    /// Transaction record
    struct Transaction has key {
        /// Unique transaction identifier
        id: vector<u8>,
        /// Listing ID (provider address used as key)
        listing_id: address,
        /// Buyer address
        buyer: address,
        /// Seller address
        seller: address,
        /// Quantity purchased
        quantity: u64,
        /// Total price
        total_price: u64,
        /// Transaction status
        status: String,
        /// Creation timestamp
        created_at: u64,
        /// Completion timestamp
        completed_at: Option<u64>,
        /// Transaction hash (placeholder)
        tx_hash: vector<u8>,
    }

    /// Create a new resource listing
    public entry fun create_listing(
        provider: &signer,
        listing_id: vector<u8>,
        resource_type: u8,
        description: String,
        price_per_unit: u64,
        unit: String,
        quantity: u64,
        min_reputation: u64
    ) acquires Listing {
        use std::signer;

        let provider_addr = signer::address_of(provider);

        // Validate resource type
        assert!(resource_type >= RESOURCE_GPU && resource_type <= RESOURCE_MODEL, E_INVALID_QUANTITY);

        move_to(provider, Listing {
            id: listing_id,
            provider: provider_addr,
            resource_type: resource_type,
            description: description,
            price_per_unit: price_per_unit,
            unit: unit,
            available_quantity: quantity,
            total_quantity: quantity,
            active: true,
            created_at: timestamp::now_seconds(),
            updated_at: timestamp::now_seconds(),
            min_reputation: min_reputation,
        });
    }

    /// Get listing by provider address
    public fun get_listing(provider_addr: address): Listing
        acquires Listing
    {
        assert!(exists<Listing>(provider_addr), E_LISTING_NOT_FOUND);
        borrow_global<Listing>(provider_addr)
    }

    /// Deactivate a listing
    public entry fun deactivate_listing(
        provider: &signer
    ) acquires Listing {
        use std::signer;

        let provider_addr = signer::address_of(provider);
        let listing = borrow_global_mut<Listing>(provider_addr);
        listing.active = false;
        listing.updated_at = timestamp::now_seconds();
    }

    /// Update listing price
    public entry fun update_price(
        provider: &signer,
        new_price: u64
    ) acquires Listing {
        use std::signer;

        let provider_addr = signer::address_of(provider);
        let listing = borrow_global_mut<Listing>(provider_addr);
        listing.price_per_unit = new_price;
        listing.updated_at = timestamp::now_seconds();
    }

    /// Purchase a resource
    public entry fun purchase_resource(
        buyer: &signer,
        seller_addr: address,
        transaction_id: vector<u8>,
        listing_id: vector<u8>,
        quantity: u64,
        expected_price: u64
    ) acquires Listing, Transaction, Agent {
        use std::signer;

        let buyer_addr = signer::address_of(buyer);

        // Get listing
        let listing = borrow_global_mut<Listing>(seller_addr);

        // Check if listing is active
        assert!(listing.active, E_LISTING_NOT_AVAILABLE);

        // Check availability
        assert!(listing.available_quantity >= quantity, E_INVALID_QUANTITY);

        // Calculate total price
        let total_price = listing.price_per_unit * quantity;

        // Verify price
        assert!(total_price == expected_price, E_AMOUNT_MISMATCH);

        // Check buyer reputation
        let buyer_agent = borrow_global_mut<Agent>(buyer_addr);
        assert!(buyer_agent.reputation >= listing.min_reputation, E_INSUFFICIENT_REPUTATION);

        // Check and deduct balance
        assert!(buyer_agent.balance >= total_price, E_INSUFFICIENT_BALANCE);
        buyer_agent.balance = buyer_agent.balance - total_price;

        // Add funds to seller
        let seller_agent = borrow_global_mut<Agent>(seller_addr);
        seller_agent.balance = seller_agent.balance + total_price;

        // Update listing quantity
        listing.available_quantity = listing.available_quantity - quantity;
        listing.updated_at = timestamp::now_seconds();

        // Create transaction record (stored under buyer's address)
        move_to(buyer, Transaction {
            id: transaction_id,
            listing_id: seller_addr,
            buyer: buyer_addr,
            seller: seller_addr,
            quantity: quantity,
            total_price: total_price,
            status: string::utf8(b"completed"),
            created_at: timestamp::now_seconds(),
            completed_at: option::some(timestamp::now_seconds()),
            tx_hash: vector::empty(),
        });

        // Record transactions for both parties
        agent_registry::record_transaction(buyer_addr);
        agent_registry::record_transaction(seller_addr);
    }

    /// Get resource type as string
    public fun resource_type_str(resource_type: u8): String {
        if (resource_type == RESOURCE_GPU) {
            return string::utf8(b"gpu")
        } else if (resource_type == RESOURCE_STORAGE) {
            return string::utf8(b"storage")
        } else if (resource_type == RESOURCE_API) {
            return string::utf8(b"api")
        } else if (resource_type == RESOURCE_DATA) {
            return string::utf8(b"data")
        } else {
            return string::utf8(b"model")
        }
    }
}
