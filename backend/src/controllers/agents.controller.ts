// backend/src/controllers/agents.controller.ts
import { Request, Response, NextFunction } from 'express';
import { AgentsService } from '../services/agents.service';
import type { Agent, PaginatedResult, RegisterAgentInput } from '../types/agent.types';

const agentsService = new AgentsService();

export class AgentsController {
  /**
   * GET /agents
   * List all agents with optional filters
   */
  listAgents = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = Math.min(parseInt(req.query.limit as string) || 20, 100);
      const capability = req.query.capability as string;
      const minReputation = parseInt(req.query.minReputation as string) || undefined;
      const sortBy = (req.query.sortBy as string) || 'createdAt';
      const sortOrder = (req.query.sortOrder as string) || 'desc';

      const result: PaginatedResult<Agent> = await agentsService.listAgents({
        page,
        limit,
        capability,
        minReputation,
        sortBy: sortBy as any,
        sortOrder: sortOrder as any,
      });

      res.json(result);
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /agents/:address
   * Get agent by address
   */
  getAgent = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { address } = req.params;
      const agent = await agentsService.getAgent(address);
      res.json(agent);
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /agents/register
   * Register a new agent
   */
  registerAgent = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      // Get address from x402 payment if present
      const address = req.x402Payment?.from || req.body.address;

      if (!address) {
        res.status(400).json({
          error: {
            code: 'MISSING_ADDRESS',
            message: 'Agent address is required',
          },
        });
        return;
      }

      const input: RegisterAgentInput = {
        agentId: req.body.agentId,
        capabilities: req.body.capabilities || [],
        displayName: req.body.displayName,
        description: req.body.description,
        metadata: req.body.metadata,
      };

      const agent = await agentsService.registerAgent(address, input);
      res.status(201).json(agent);
    } catch (error) {
      next(error);
    }
  };

  /**
   * PATCH /agents/:address/capabilities
   * Update agent capabilities
   */
  updateCapabilities = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { address } = req.params;
      const agent = await agentsService.updateCapabilities(address, {
        add: req.body.add || [],
        remove: req.body.remove || [],
      });
      res.json(agent);
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /agents/:address/balance
   * Get agent balance
   */
  getBalance = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { address } = req.params;
      const balance = await agentsService.getBalance(address);
      res.json({ address, balanceUsdc: balance });
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /agents/:address/reputation
   * Get agent reputation
   */
  getReputation = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { address } = req.params;
      const reputation = await agentsService.getReputation(address);
      res.json({ address, reputationScore: reputation });
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /agents/:address/transactions
   * Get agent transaction history
   */
  getTransactionHistory = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { address } = req.params;
      const page = parseInt(req.query.page as string) || 1;
      const limit = Math.min(parseInt(req.query.limit as string) || 50, 100);
      const status = req.query.status as string;

      const result = await agentsService.getTransactionHistory(address, {
        page,
        limit,
        status,
      });

      res.json(result);
    } catch (error) {
      next(error);
    }
  };
}
