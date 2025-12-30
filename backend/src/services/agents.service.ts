// backend/src/services/agents.service.ts
import { AgentNotFoundError, DuplicateAgentError, ValidationError } from '../utils/errors';
import type { Agent, PaginatedResult, RegisterAgentInput } from '../types/agent.types';

// Mock data storage (will be replaced with database)
const agentsStore = new Map<string, Agent>();

export class AgentsService {
  /**
   * Register a new agent
   */
  async registerAgent(address: string, input: RegisterAgentInput): Promise<Agent> {
    // Check if agent already exists
    if (agentsStore.has(address)) {
      throw new DuplicateAgentError(address);
    }

    // Validate capabilities
    const validCapabilities = ['gpu-compute', 'storage', 'api-inference', 'data-access', 'model-training'];
    for (const cap of input.capabilities) {
      if (!validCapabilities.includes(cap)) {
        throw new ValidationError('capabilities', `Invalid capability: ${cap}`);
      }
    }

    // Create agent
    const agent: Agent = {
      id: `agent_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      address,
      agentId: input.agentId,
      displayName: input.displayName,
      description: input.description,
      capabilities: input.capabilities,
      reputationScore: 100,
      totalTransactions: 0,
      successfulTransactions: 0,
      failedTransactions: 0,
      balanceUsdc: 1000, // Initial test amount
      status: 'active',
      isVerified: false,
      createdAt: new Date(),
      updatedAt: new Date(),
      lastActiveAt: new Date(),
      metadata: input.metadata || {},
    };

    agentsStore.set(address, agent);
    return agent;
  }

  /**
   * Get agent by address
   */
  async getAgent(address: string): Promise<Agent> {
    const agent = agentsStore.get(address);
    if (!agent) {
      throw new AgentNotFoundError(address);
    }
    return agent;
  }

  /**
   * List agents with filters
   */
  async listAgents(filters: {
    page: number;
    limit: number;
    capability?: string;
    minReputation?: number;
    sortBy?: 'reputation' | 'transactions' | 'createdAt';
    sortOrder?: 'asc' | 'desc';
  }): Promise<PaginatedResult<Agent>> {
    let agents = Array.from(agentsStore.values());

    // Apply filters
    if (filters.capability) {
      agents = agents.filter(a => a.capabilities.includes(filters.capability!));
    }
    if (filters.minReputation) {
      agents = agents.filter(a => a.reputationScore >= filters.minReputation!);
    }

    // Sort
    const sortField = filters.sortBy === 'transactions' ? 'totalTransactions' :
                       filters.sortBy === 'reputation' ? 'reputationScore' : 'createdAt';
    const sortMultiplier = filters.sortOrder === 'asc' ? 1 : -1;

    agents.sort((a, b) => {
      const aVal = a[sortField as keyof Agent];
      const bVal = b[sortField as keyof Agent];
      if (aVal === undefined || bVal === undefined) return 0;
      if (aVal < bVal) return -1 * sortMultiplier;
      if (aVal > bVal) return 1 * sortMultiplier;
      return 0;
    });

    // Paginate
    const total = agents.length;
    const totalPages = Math.ceil(total / filters.limit);
    const start = (filters.page - 1) * filters.limit;
    const data = agents.slice(start, start + filters.limit);

    return {
      data,
      pagination: {
        page: filters.page,
        limit: filters.limit,
        total,
        totalPages,
      },
    };
  }

  /**
   * Update agent capabilities
   */
  async updateCapabilities(
    address: string,
    updates: { add?: string[]; remove?: string[] }
  ): Promise<Agent> {
    const agent = await this.getAgent(address);

    // Add new capabilities
    if (updates.add) {
      for (const cap of updates.add) {
        if (!agent.capabilities.includes(cap)) {
          agent.capabilities.push(cap);
        }
      }
    }

    // Remove capabilities
    if (updates.remove) {
      agent.capabilities = agent.capabilities.filter(c => !updates.remove!.includes(c));
    }

    agent.updatedAt = new Date();
    return agent;
  }

  /**
   * Get agent balance
   */
  async getBalance(address: string): Promise<number> {
    const agent = await this.getAgent(address);
    return agent.balanceUsdc;
  }

  /**
   * Get agent reputation
   */
  async getReputation(address: string): Promise<number> {
    const agent = await this.getAgent(address);
    return agent.reputationScore;
  }

  /**
   * Get agent transaction history
   */
  async getTransactionHistory(
    _address: string,
    filters: { page: number; limit: number; status?: string }
  ): Promise<PaginatedResult<any>> {
    // Mock implementation
    return {
      data: [],
      pagination: {
        page: filters.page,
        limit: filters.limit,
        total: 0,
        totalPages: 0,
      },
    };
  }

  /**
   * Update agent reputation
   */
  async updateReputation(address: string, delta: number): Promise<Agent> {
    const agent = await this.getAgent(address);
    agent.reputationScore = Math.max(0, Math.min(1000, agent.reputationScore + delta));
    agent.updatedAt = new Date();
    return agent;
  }

  /**
   * Update balance
   */
  async updateBalance(address: string, delta: number): Promise<Agent> {
    const agent = await this.getAgent(address);
    agent.balanceUsdc += delta;
    agent.updatedAt = new Date();
    return agent;
  }
}
