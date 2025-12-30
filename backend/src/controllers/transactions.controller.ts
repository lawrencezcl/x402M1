// backend/src/controllers/transactions.controller.ts
import { Request, Response, NextFunction } from 'express';
import { TransactionsService } from '../services/transactions.service';

const transactionsService = new TransactionsService();

export class TransactionsController {
  /**
   * GET /transactions/:id
   * Get transaction by ID
   */
  getTransaction = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const transaction = await transactionsService.getTransaction(id);
      res.json(transaction);
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /transactions
   * Get all transactions with filters
   */
  listTransactions = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = Math.min(parseInt(req.query.limit as string) || 50, 100);
      const agent = req.query.agent as string;
      const listing = req.query.listing as string;
      const status = req.query.status as string;

      const result = await transactionsService.listTransactions({
        page,
        limit,
        agent,
        listing,
        status,
      });

      res.json(result);
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /transactions/:id/status
   * Get transaction status
   */
  getTransactionStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const status = await transactionsService.getTransactionStatus(id);
      res.json({ id, ...status });
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /transactions/:id/dispute
   * Create a dispute for a transaction
   */
  createDispute = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const initiatorAddress = req.x402Payment?.from || req.body.initiatorAddress;

      if (!initiatorAddress) {
        res.status(400).json({
          error: {
            code: 'MISSING_INITIATOR',
            message: 'Initiator address is required',
          },
        });
        return;
      }

      const dispute = await transactionsService.createDispute(id, initiatorAddress, {
        reason: req.body.reason,
        description: req.body.description,
        evidence: req.body.evidence || [],
      });

      res.status(201).json(dispute);
    } catch (error) {
      next(error);
    }
  };
}
