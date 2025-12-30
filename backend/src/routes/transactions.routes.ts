// backend/src/routes/transactions.routes.ts
import { Router } from 'express';
import { TransactionsController } from '../controllers/transactions.controller';
import { rateLimiter } from '../middleware/rate-limit';

const router = Router();
const controller = new TransactionsController();

// Get transaction by ID
router.get('/:id', rateLimiter.ipLimit(), controller.getTransaction);

// Get all transactions with filters
router.get('/', rateLimiter.ipLimit(), controller.listTransactions);

// Get transaction status
router.get('/:id/status', rateLimiter.ipLimit(), controller.getTransactionStatus);

// Create dispute
router.post('/:id/dispute', rateLimiter.agentLimit(), controller.createDispute);

export const transactionsRouter = router;
export default router;
