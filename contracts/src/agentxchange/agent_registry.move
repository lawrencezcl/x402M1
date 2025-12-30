//# sourceMappingURL=https://raw.githubusercontent.com/aptos-labs/aptos-core/main/aptos-move/aptos-framework/documentation/format.md
module agentxchange::agent_registry {
    use std::signer;
    use std::string::String;
    use std::vector;

    // Error codes
    const E_AGENT_NOT_FOUND: u64 = 0;
    const E_ALREADY_REGISTERED: u64 = 1;
    const E_INVALID_CAPABILITIES: u64 = 2;
    const E_INSUFFICIENT_BALANCE: u64 = 3;
    const E_UNAUTHORIZED: u64 = 4;
    const E_INVALID_CAPABILITY: u64 = 5;

    // Constants
    const INITIAL_REPUTATION: u64 = 100;
    const MIN_REPUTATION: u64 = 0;
    const MAX_REPUTATION: u64 = 1000;

    /// Valid capabilities whitelist
    struct ValidCapabilities has key {
        capabilities: vector<String>,
    }

    /// Agent information stored as a resource
    struct Agent has key {
        /// Unique agent identifier
        id: vector<u8>,
        /// Owner address
        owner: address,
        /// List of capabilities
        capabilities: vector<String>,
        /// USDC balance (in micros: 1 USDC = 1,000,000)
        balance: u64,
        /// Reputation score (0-1000)
        reputation: u64,
        /// Total transactions
        total_transactions: u64,
        /// Registration timestamp
        created_at: u64,
        /// Last activity timestamp
        last_active: u64,
    }

    /// Initialize the agent registry with valid capabilities
    public entry fun initialize_registry(
        admin: &signer,
        valid_capabilities: vector<String>
    ) {
        use std::signer;
        assert!(signer::address_of(admin) == @agentxchange, E_UNAUTHORIZED);

        move_to(admin, ValidCapabilities {
            capabilities: valid_capabilities,
        });
    }

    /// Register a new AI agent
    public entry fun register_agent(
        agent: &signer,
        agent_id: vector<u8>,
        capabilities: vector<String>
    ) acquires Agent, ValidCapabilities {
        use std::signer;

        let owner = signer::address_of(agent);

        // Check if already registered
        if (exists<Agent>(owner)) {
            abort E_ALREADY_REGISTERED
        };

        // Validate capabilities
        let valid_caps = borrow_global<ValidCapabilities>(@agentxchange);
        assert!(validate_capabilities(&capabilities, valid_caps), E_INVALID_CAPABILITIES);

        // Create agent resource
        move_to(agent, Agent {
            id: agent_id,
            owner: owner,
            capabilities: capabilities,
            balance: 1000000000, // Initial 1000 USDC for testing
            reputation: INITIAL_REPUTATION,
            total_transactions: 0,
            created_at: timestamp::now_seconds(),
            last_active: timestamp::now_seconds(),
        });
    }

    /// Validate capabilities against whitelist
    fun validate_capabilities(
        capabilities: &vector<String>,
        valid_caps: &ValidCapabilities
    ): bool {
        use std::vector;

        let i = 0;
        let len = vector::length(capabilities);

        while (i < len) {
            let cap = vector::borrow(capabilities, i);
            if (!vector::contains(&valid_caps.capabilities, cap)) {
                return false
            };
            i = i + 1;
        };

        true
    }

    /// Get agent information
    public fun get_agent(addr: address): Agent
        acquires Agent
    {
        assert!(exists<Agent>(addr), E_AGENT_NOT_FOUND);
        borrow_global<Agent>(addr)
    }

    /// Get agent balance
    public fun get_balance(addr: address): u64
        acquires Agent
    {
        borrow_global<Agent>(addr).balance
    }

    /// Get agent reputation
    public fun get_reputation(addr: address): u64
        acquires Agent
    {
        borrow_global<Agent>(addr).reputation
    }

    /// Check if agent exists
    public fun exists_at(addr: address): bool {
        exists<Agent>(addr)
    }

    /// Transfer USDC between agents
    public entry fun transfer(
        from: &signer,
        to: address,
        amount: u64
    ) acquires Agent {
        use std::signer;

        let from_addr = signer::address_of(from);
        let from_ref = borrow_global_mut<Agent>(from_addr);

        assert!(from_ref.balance >= amount, E_INSUFFICIENT_BALANCE);

        from_ref.balance = from_ref.balance - amount;
        from_ref.last_active = timestamp::now_seconds();

        let to_ref = borrow_global_mut<Agent>(to);
        to_ref.balance = to_ref.balance + amount;
        to_ref.last_active = timestamp::now_seconds();
    }

    /// Update agent reputation (admin only)
    public entry fun update_reputation(
        admin: &signer,
        agent_addr: address,
        delta: u64,
        is_positive: bool
    ) acquires Agent {
        use std::signer;

        assert!(signer::address_of(admin) == @agentxchange, E_UNAUTHORIZED);

        let agent_ref = borrow_global_mut<Agent>(agent_addr);

        let new_reputation = if (is_positive) {
            if (agent_ref.reputation > (MAX_REPUTATION - delta)) {
                MAX_REPUTATION
            } else {
                agent_ref.reputation + delta
            }
        } else {
            if (agent_ref.reputation < delta) {
                MIN_REPUTATION
            } else {
                agent_ref.reputation - delta
            }
        };

        agent_ref.reputation = new_reputation;
    }

    /// Record a completed transaction
    public entry fun record_transaction(
        agent_addr: address
    ) acquires Agent {
        let agent_ref = borrow_global_mut<Agent>(agent_addr);
        agent_ref.total_transactions = agent_ref.total_transactions + 1;
        agent_ref.last_active = timestamp::now_seconds();
    }
}
