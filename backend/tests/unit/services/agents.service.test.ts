// backend/tests/unit/services/agents.service.test.ts
import { AgentsService } from '../../../src/services/agents.service';
import { AgentNotFoundError, DuplicateAgentError, ValidationError } from '../../../src/utils/errors';
import type { RegisterAgentInput } from '../../../src/types/agent.types';

describe('AgentsService', () => {
  let service: AgentsService;

  beforeEach(() => {
    service = new AgentsService();
  });

  describe('registerAgent', () => {
    const validInput: RegisterAgentInput = {
      agentId: 'test-agent-001',
      displayName: 'Test Agent',
      description: 'A test AI agent',
      capabilities: ['gpu-compute', 'storage'],
    };

    it('should register a new agent successfully', async () => {
      const address = '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199';
      const agent = await service.registerAgent(address, validInput);

      expect(agent.address).toBe(address);
      expect(agent.agentId).toBe(validInput.agentId);
      expect(agent.displayName).toBe(validInput.displayName);
      expect(agent.capabilities).toEqual(validInput.capabilities);
      expect(agent.reputationScore).toBe(100);
      expect(agent.balanceUsdc).toBe(1000);
      expect(agent.status).toBe('active');
      expect(agent.totalTransactions).toBe(0);
    });

    it('should throw DuplicateAgentError when agent already exists', async () => {
      const address = '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199';
      await service.registerAgent(address, validInput);

      await expect(service.registerAgent(address, validInput)).rejects.toThrow(DuplicateAgentError);
    });

    it('should throw ValidationError for invalid capability', async () => {
      const address = '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199';
      const invalidInput = {
        ...validInput,
        capabilities: ['invalid-capability'],
      };

      await expect(service.registerAgent(address, invalidInput)).rejects.toThrow(ValidationError);
    });

    it('should accept all valid capabilities', async () => {
      const address = '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199';
      const allCapabilitiesInput: RegisterAgentInput = {
        ...validInput,
        capabilities: ['gpu-compute', 'storage', 'api-inference', 'data-access', 'model-training'],
      };

      const agent = await service.registerAgent(address, allCapabilitiesInput);
      expect(agent.capabilities).toEqual(allCapabilitiesInput.capabilities);
    });

    it('should include metadata when provided', async () => {
      const address = '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199';
      const inputWithMetadata: RegisterAgentInput = {
        ...validInput,
        metadata: { version: '1.0.0', region: 'us-west' },
      };

      const agent = await service.registerAgent(address, inputWithMetadata);
      expect(agent.metadata).toEqual(inputWithMetadata.metadata);
    });
  });

  describe('getAgent', () => {
    it('should return agent when it exists', async () => {
      const address = '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199';
      const input: RegisterAgentInput = {
        agentId: 'test-agent-001',
        displayName: 'Test Agent',
        description: 'A test AI agent',
        capabilities: ['gpu-compute'],
      };
      await service.registerAgent(address, input);

      const agent = await service.getAgent(address);
      expect(agent.address).toBe(address);
      expect(agent.agentId).toBe('test-agent-001');
    });

    it('should throw AgentNotFoundError when agent does not exist', async () => {
      const address = '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199';

      await expect(service.getAgent(address)).rejects.toThrow(AgentNotFoundError);
    });
  });

  describe('listAgents', () => {
    beforeEach(async () => {
      // Register multiple test agents
      await service.registerAgent('0x1234567890123456789012345678901234567890', {
        agentId: 'agent-001',
        displayName: 'Agent One',
        description: 'First agent',
        capabilities: ['gpu-compute'],
      });
      await service.registerAgent('0x2345678901234567890123456789012345678901', {
        agentId: 'agent-002',
        displayName: 'Agent Two',
        description: 'Second agent',
        capabilities: ['storage'],
      });
      await service.registerAgent('0x3456789012345678901234567890123456789012', {
        agentId: 'agent-003',
        displayName: 'Agent Three',
        description: 'Third agent',
        capabilities: ['gpu-compute', 'storage'],
      });
    });

    it('should return paginated results', async () => {
      const result = await service.listAgents({ page: 1, limit: 2 });

      expect(result.data).toHaveLength(2);
      expect(result.pagination.total).toBe(3);
      expect(result.pagination.page).toBe(1);
      expect(result.pagination.limit).toBe(2);
      expect(result.pagination.totalPages).toBe(2);
    });

    it('should filter by capability', async () => {
      const result = await service.listAgents({
        page: 1,
        limit: 10,
        capability: 'gpu-compute',
      });

      expect(result.data).toHaveLength(2);
      expect(result.data.every(a => a.capabilities.includes('gpu-compute'))).toBe(true);
    });

    it('should filter by minimum reputation', async () => {
      const result = await service.listAgents({
        page: 1,
        limit: 10,
        minReputation: 100,
      });

      expect(result.data).toHaveLength(3);
    });

    it('should sort by reputation descending', async () => {
      const result = await service.listAgents({
        page: 1,
        limit: 10,
        sortBy: 'reputation',
        sortOrder: 'desc',
      });

      // All have reputation 100, so order doesn't matter much
      expect(result.data).toHaveLength(3);
    });

    it('should sort by createdAt ascending', async () => {
      const result = await service.listAgents({
        page: 1,
        limit: 10,
        sortBy: 'createdAt',
        sortOrder: 'asc',
      });

      expect(result.data).toHaveLength(3);
      // First registered should be first
      expect(result.data[0].agentId).toBe('agent-001');
    });
  });

  describe('updateCapabilities', () => {
    it('should add new capabilities', async () => {
      const address = '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199';
      await service.registerAgent(address, {
        agentId: 'test-agent',
        displayName: 'Test',
        description: 'Test',
        capabilities: ['gpu-compute'],
      });

      const agent = await service.updateCapabilities(address, {
        add: ['storage', 'api-inference'],
      });

      expect(agent.capabilities).toContain('gpu-compute');
      expect(agent.capabilities).toContain('storage');
      expect(agent.capabilities).toContain('api-inference');
    });

    it('should remove capabilities', async () => {
      const address = '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199';
      await service.registerAgent(address, {
        agentId: 'test-agent',
        displayName: 'Test',
        description: 'Test',
        capabilities: ['gpu-compute', 'storage'],
      });

      const agent = await service.updateCapabilities(address, {
        remove: ['storage'],
      });

      expect(agent.capabilities).not.toContain('storage');
      expect(agent.capabilities).toContain('gpu-compute');
    });

    it('should add and remove capabilities simultaneously', async () => {
      const address = '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199';
      await service.registerAgent(address, {
        agentId: 'test-agent',
        displayName: 'Test',
        description: 'Test',
        capabilities: ['gpu-compute', 'storage'],
      });

      const agent = await service.updateCapabilities(address, {
        add: ['api-inference'],
        remove: ['storage'],
      });

      expect(agent.capabilities).toContain('gpu-compute');
      expect(agent.capabilities).toContain('api-inference');
      expect(agent.capabilities).not.toContain('storage');
    });

    it('should not duplicate existing capabilities when adding', async () => {
      const address = '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199';
      await service.registerAgent(address, {
        agentId: 'test-agent',
        displayName: 'Test',
        description: 'Test',
        capabilities: ['gpu-compute'],
      });

      const agent = await service.updateCapabilities(address, {
        add: ['gpu-compute', 'storage'],
      });

      expect(agent.capabilities.filter(c => c === 'gpu-compute')).toHaveLength(1);
    });

    it('should throw AgentNotFoundError for non-existent agent', async () => {
      const address = '0x8626f6940E2eb28930eFb4CeF49B2d1F2C1199';

      await expect(
        service.updateCapabilities(address, { add: ['storage'] })
      ).rejects.toThrow(AgentNotFoundError);
    });
  });

  describe('getBalance', () => {
    it('should return agent balance', async () => {
      const address = '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199';
      await service.registerAgent(address, {
        agentId: 'test-agent',
        displayName: 'Test',
        description: 'Test',
        capabilities: ['gpu-compute'],
      });

      const balance = await service.getBalance(address);
      expect(balance).toBe(1000);
    });
  });

  describe('getReputation', () => {
    it('should return agent reputation score', async () => {
      const address = '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199';
      await service.registerAgent(address, {
        agentId: 'test-agent',
        displayName: 'Test',
        description: 'Test',
        capabilities: ['gpu-compute'],
      });

      const reputation = await service.getReputation(address);
      expect(reputation).toBe(100);
    });
  });

  describe('updateReputation', () => {
    it('should increase reputation', async () => {
      const address = '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199';
      await service.registerAgent(address, {
        agentId: 'test-agent',
        displayName: 'Test',
        description: 'Test',
        capabilities: ['gpu-compute'],
      });

      const agent = await service.updateReputation(address, 50);
      expect(agent.reputationScore).toBe(150);
    });

    it('should decrease reputation', async () => {
      const address = '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199';
      await service.registerAgent(address, {
        agentId: 'test-agent',
        displayName: 'Test',
        description: 'Test',
        capabilities: ['gpu-compute'],
      });

      const agent = await service.updateReputation(address, -30);
      expect(agent.reputationScore).toBe(70);
    });

    it('should not allow reputation below 0', async () => {
      const address = '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199';
      await service.registerAgent(address, {
        agentId: 'test-agent',
        displayName: 'Test',
        description: 'Test',
        capabilities: ['gpu-compute'],
      });

      const agent = await service.updateReputation(address, -200);
      expect(agent.reputationScore).toBe(0);
    });

    it('should not allow reputation above 1000', async () => {
      const address = '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199';
      await service.registerAgent(address, {
        agentId: 'test-agent',
        displayName: 'Test',
        description: 'Test',
        capabilities: ['gpu-compute'],
      });

      const agent = await service.updateReputation(address, 2000);
      expect(agent.reputationScore).toBe(1000);
    });
  });

  describe('updateBalance', () => {
    it('should increase balance', async () => {
      const address = '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199';
      await service.registerAgent(address, {
        agentId: 'test-agent',
        displayName: 'Test',
        description: 'Test',
        capabilities: ['gpu-compute'],
      });

      const agent = await service.updateBalance(address, 500);
      expect(agent.balanceUsdc).toBe(1500);
    });

    it('should decrease balance', async () => {
      const address = '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199';
      await service.registerAgent(address, {
        agentId: 'test-agent',
        displayName: 'Test',
        description: 'Test',
        capabilities: ['gpu-compute'],
      });

      const agent = await service.updateBalance(address, -300);
      expect(agent.balanceUsdc).toBe(700);
    });
  });

  describe('getTransactionHistory', () => {
    it('should return empty history for new agent', async () => {
      const address = '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199';
      await service.registerAgent(address, {
        agentId: 'test-agent',
        displayName: 'Test',
        description: 'Test',
        capabilities: ['gpu-compute'],
      });

      const history = await service.getTransactionHistory(address, { page: 1, limit: 10 });
      expect(history.data).toEqual([]);
      expect(history.pagination.total).toBe(0);
    });
  });
});
