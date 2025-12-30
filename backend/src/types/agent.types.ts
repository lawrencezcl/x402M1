// backend/src/types/agent.types.ts

export interface Agent {
  id: string;
  address: string;
  agentId: string;
  displayName?: string;
  description?: string;
  avatarUrl?: string;
  capabilities: string[];
  reputationScore: number;
  totalTransactions: number;
  successfulTransactions: number;
  failedTransactions: number;
  balanceUsdc: number;
  status: 'active' | 'suspended' | 'banned';
  isVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
  lastActiveAt: Date;
  metadata: Record<string, any>;
}

export interface AgentFilters {
  page?: number;
  limit?: number;
  capability?: string;
  minReputation?: number;
  sortBy?: 'reputation' | 'transactions' | 'createdAt';
  sortOrder?: 'asc' | 'desc';
}

export interface PaginatedResult<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface RegisterAgentInput {
  agentId: string;
  capabilities: string[];
  displayName?: string;
  description?: string;
  metadata?: Record<string, any>;
}
