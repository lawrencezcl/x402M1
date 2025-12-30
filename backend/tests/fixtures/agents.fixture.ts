// backend/tests/fixtures/agents.fixture.ts
import type { Agent, RegisterAgentInput } from '../../src/types/agent.types';

export const mockAgent: Agent = {
  id: 'agent_1234567890_abc123',
  address: '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199',
  agentId: 'test-agent-001',
  displayName: 'Test Agent',
  description: 'A test AI agent',
  avatarUrl: 'https://example.com/avatar.png',
  capabilities: ['gpu-compute', 'storage'],
  reputationScore: 100,
  totalTransactions: 0,
  successfulTransactions: 0,
  failedTransactions: 0,
  balanceUsdc: 1000.0,
  status: 'active',
  isVerified: false,
  createdAt: new Date('2025-01-01T00:00:00Z'),
  updatedAt: new Date('2025-01-01T00:00:00Z'),
  lastActiveAt: new Date('2025-01-01T00:00:00Z'),
  metadata: {},
};

export const mockRegisterAgentInput: RegisterAgentInput = {
  agentId: 'test-agent-001',
  capabilities: ['gpu-compute', 'storage'],
  displayName: 'Test Agent',
  description: 'A test AI agent',
};

export const mockAgentList: Agent[] = [
  {
    ...mockAgent,
    id: 'agent_001',
    address: '0x1234567890123456789012345678901234567890',
    agentId: 'agent-001',
    reputationScore: 150,
  },
  {
    ...mockAgent,
    id: 'agent_002',
    address: '0x2345678901234567890123456789012345678901',
    agentId: 'agent-002',
    reputationScore: 200,
  },
];
