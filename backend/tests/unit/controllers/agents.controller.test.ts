// backend/tests/unit/controllers/agents.controller.test.ts
import { AgentsController } from '../../../src/controllers/agents.controller';
import { AgentsService } from '../../../src/services/agents.service';
import { Request, Response, NextFunction } from 'express';

// Mock the service
jest.mock('../../../src/services/agents.service');

describe('AgentsController', () => {
  let controller: AgentsController;
  let mockReq: Partial<Request>;
  let mockRes: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    controller = new AgentsController();
    mockReq = {
      params: {},
      query: {},
      body: {},
      x402Payment: undefined,
    };
    mockRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
      send: jest.fn().mockReturnThis(),
    };
    mockNext = jest.fn();
    jest.clearAllMocks();
  });

  describe('listAgents', () => {
    it('should return paginated list of agents', async () => {
      const mockAgents = {
        data: [
          {
            id: 'agent_001',
            address: '0x1234567890123456789012345678901234567890',
            agentId: 'agent-001',
            displayName: 'Agent One',
          },
        ],
        pagination: {
          page: 1,
          limit: 20,
          total: 1,
          totalPages: 1,
        },
      };

      (AgentsService.prototype.listAgents as jest.Mock).mockResolvedValue(mockAgents);

      await controller.listAgents(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.json).toHaveBeenCalledWith(mockAgents);
    });

    it('should parse query parameters correctly', async () => {
      mockReq.query = {
        page: '2',
        limit: '10',
        capability: 'gpu-compute',
        minReputation: '100',
        sortBy: 'reputation',
        sortOrder: 'asc',
      };

      (AgentsService.prototype.listAgents as jest.Mock).mockResolvedValue({
        data: [],
        pagination: { page: 2, limit: 10, total: 0, totalPages: 0 },
      });

      await controller.listAgents(mockReq as Request, mockRes as Response, mockNext);

      expect(AgentsService.prototype.listAgents).toHaveBeenCalledWith({
        page: 2,
        limit: 10,
        capability: 'gpu-compute',
        minReputation: 100,
        sortBy: 'reputation',
        sortOrder: 'asc',
      });
    });

    it('should use default values for missing query parameters', async () => {
      mockReq.query = {};

      (AgentsService.prototype.listAgents as jest.Mock).mockResolvedValue({
        data: [],
        pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
      });

      await controller.listAgents(mockReq as Request, mockRes as Response, mockNext);

      expect(AgentsService.prototype.listAgents).toHaveBeenCalledWith({
        page: 1,
        limit: 20,
        capability: undefined,
        minReputation: undefined,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });
    });

    it('should enforce maximum limit of 100', async () => {
      mockReq.query = { limit: '200' };

      (AgentsService.prototype.listAgents as jest.Mock).mockResolvedValue({
        data: [],
        pagination: { page: 1, limit: 100, total: 0, totalPages: 0 },
      });

      await controller.listAgents(mockReq as Request, mockRes as Response, mockNext);

      expect(AgentsService.prototype.listAgents).toHaveBeenCalledWith(
        expect.objectContaining({ limit: 100 })
      );
    });

    it('should pass errors to next middleware', async () => {
      const error = new Error('Service error');
      (AgentsService.prototype.listAgents as jest.Mock).mockRejectedValue(error);

      await controller.listAgents(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith(error);
    });
  });

  describe('getAgent', () => {
    it('should return agent by address', async () => {
      const mockAgent = {
        id: 'agent_001',
        address: '0x1234567890123456789012345678901234567890',
        agentId: 'agent-001',
        displayName: 'Agent One',
      };

      mockReq.params = { address: '0x1234567890123456789012345678901234567890' };
      (AgentsService.prototype.getAgent as jest.Mock).mockResolvedValue(mockAgent);

      await controller.getAgent(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.json).toHaveBeenCalledWith(mockAgent);
    });

    it('should pass errors to next middleware', async () => {
      const error = new Error('Agent not found');
      mockReq.params = { address: '0x0000000000000000000000000000000000000000' };
      (AgentsService.prototype.getAgent as jest.Mock).mockRejectedValue(error);

      await controller.getAgent(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith(error);
    });
  });

  describe('registerAgent', () => {
    it('should register agent with x402 payment address', async () => {
      const mockAgent = {
        id: 'agent_001',
        address: '0x1234567890123456789012345678901234567890',
        agentId: 'test-agent',
      };

      mockReq.x402Payment = {
        from: '0x1234567890123456789012345678901234567890',
        to: '0x0000000000000000000000000000000000000000',
        value: '0',
        transactionHash: '0xtxn123',
      };
      mockReq.body = {
        agentId: 'test-agent',
        displayName: 'Test Agent',
        description: 'A test agent',
        capabilities: ['gpu-compute'],
      };

      (AgentsService.prototype.registerAgent as jest.Mock).mockResolvedValue(mockAgent);

      await controller.registerAgent(mockReq as Request, mockRes as Response, mockNext);

      expect(AgentsService.prototype.registerAgent).toHaveBeenCalledWith(
        '0x1234567890123456789012345678901234567890',
        expect.objectContaining({
          agentId: 'test-agent',
          displayName: 'Test Agent',
        })
      );
      expect(mockRes.status).toHaveBeenCalledWith(201);
      expect(mockRes.json).toHaveBeenCalledWith(mockAgent);
    });

    it('should register agent with body address when no x402 payment', async () => {
      const mockAgent = {
        id: 'agent_001',
        address: '0x1234567890123456789012345678901234567890',
        agentId: 'test-agent',
      };

      mockReq.body = {
        address: '0x1234567890123456789012345678901234567890',
        agentId: 'test-agent',
        displayName: 'Test Agent',
        description: 'A test agent',
        capabilities: ['gpu-compute'],
      };

      (AgentsService.prototype.registerAgent as jest.Mock).mockResolvedValue(mockAgent);

      await controller.registerAgent(mockReq as Request, mockRes as Response, mockNext);

      expect(AgentsService.prototype.registerAgent).toHaveBeenCalledWith(
        '0x1234567890123456789012345678901234567890',
        expect.any(Object)
      );
    });

    it('should return 400 when address is missing', async () => {
      mockReq.body = {
        agentId: 'test-agent',
        displayName: 'Test Agent',
      };

      await controller.registerAgent(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: {
          code: 'MISSING_ADDRESS',
          message: 'Agent address is required',
        },
      });
    });

    it('should pass errors to next middleware', async () => {
      const error = new Error('Registration failed');
      mockReq.x402Payment = {
        from: '0x1234567890123456789012345678901234567890',
        to: '0x0000000000000000000000000000000000000000',
        value: '0',
        transactionHash: '0xtxn123',
      };
      mockReq.body = { agentId: 'test-agent' };
      (AgentsService.prototype.registerAgent as jest.Mock).mockRejectedValue(error);

      await controller.registerAgent(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith(error);
    });
  });

  describe('updateCapabilities', () => {
    it('should update agent capabilities', async () => {
      const mockAgent = {
        id: 'agent_001',
        address: '0x1234567890123456789012345678901234567890',
        capabilities: ['gpu-compute', 'storage'],
      };

      mockReq.params = { address: '0x1234567890123456789012345678901234567890' };
      mockReq.body = {
        add: ['storage'],
        remove: ['api-inference'],
      };

      (AgentsService.prototype.updateCapabilities as jest.Mock).mockResolvedValue(mockAgent);

      await controller.updateCapabilities(mockReq as Request, mockRes as Response, mockNext);

      expect(AgentsService.prototype.updateCapabilities).toHaveBeenCalledWith(
        '0x1234567890123456789012345678901234567890',
        { add: ['storage'], remove: ['api-inference'] }
      );
      expect(mockRes.json).toHaveBeenCalledWith(mockAgent);
    });

    it('should handle empty add/remove arrays', async () => {
      const mockAgent = { id: 'agent_001', capabilities: [] };
      mockReq.params = { address: '0x1234567890123456789012345678901234567890' };
      mockReq.body = {};

      (AgentsService.prototype.updateCapabilities as jest.Mock).mockResolvedValue(mockAgent);

      await controller.updateCapabilities(mockReq as Request, mockRes as Response, mockNext);

      expect(AgentsService.prototype.updateCapabilities).toHaveBeenCalledWith(
        '0x1234567890123456789012345678901234567890',
        { add: [], remove: [] }
      );
    });
  });

  describe('getBalance', () => {
    it('should return agent balance', async () => {
      mockReq.params = { address: '0x1234567890123456789012345678901234567890' };
      (AgentsService.prototype.getBalance as jest.Mock).mockResolvedValue(1000.5);

      await controller.getBalance(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.json).toHaveBeenCalledWith({
        address: '0x1234567890123456789012345678901234567890',
        balanceUsdc: 1000.5,
      });
    });
  });

  describe('getReputation', () => {
    it('should return agent reputation', async () => {
      mockReq.params = { address: '0x1234567890123456789012345678901234567890' };
      (AgentsService.prototype.getReputation as jest.Mock).mockResolvedValue(150);

      await controller.getReputation(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.json).toHaveBeenCalledWith({
        address: '0x1234567890123456789012345678901234567890',
        reputationScore: 150,
      });
    });
  });

  describe('getTransactionHistory', () => {
    it('should return transaction history', async () => {
      const mockHistory = {
        data: [],
        pagination: { page: 1, limit: 50, total: 0, totalPages: 0 },
      };

      mockReq.params = { address: '0x1234567890123456789012345678901234567890' };
      mockReq.query = { page: '1', limit: '50', status: 'completed' };

      (AgentsService.prototype.getTransactionHistory as jest.Mock).mockResolvedValue(mockHistory);

      await controller.getTransactionHistory(mockReq as Request, mockRes as Response, mockNext);

      expect(AgentsService.prototype.getTransactionHistory).toHaveBeenCalledWith(
        '0x1234567890123456789012345678901234567890',
        { page: 1, limit: 50, status: 'completed' }
      );
      expect(mockRes.json).toHaveBeenCalledWith(mockHistory);
    });

    it('should enforce maximum limit of 100', async () => {
      mockReq.params = { address: '0x1234567890123456789012345678901234567890' };
      mockReq.query = { limit: '200' };

      (AgentsService.prototype.getTransactionHistory as jest.Mock).mockResolvedValue({
        data: [],
        pagination: { page: 1, limit: 100, total: 0, totalPages: 0 },
      });

      await controller.getTransactionHistory(mockReq as Request, mockRes as Response, mockNext);

      expect(AgentsService.prototype.getTransactionHistory).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ limit: 100 })
      );
    });
  });
});
