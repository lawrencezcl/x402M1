// backend/src/routes/agents.routes.ts
import { Router } from 'express';
import { AgentsController } from '../controllers/agents.controller';
import { rateLimiter } from '../middleware/rate-limit';

const router = Router();
const controller = new AgentsController();

// Get all agents
router.get('/', rateLimiter.ipLimit(), controller.listAgents);

// Get agent by address
router.get('/:address', rateLimiter.ipLimit(), controller.getAgent);

// Register new agent
router.post('/register', rateLimiter.ipLimit(10), controller.registerAgent);

// Update agent capabilities
router.patch('/:address/capabilities', rateLimiter.agentLimit(), controller.updateCapabilities);

// Get agent balance
router.get('/:address/balance', rateLimiter.ipLimit(), controller.getBalance);

// Get agent reputation
router.get('/:address/reputation', rateLimiter.ipLimit(), controller.getReputation);

// Get agent transaction history
router.get('/:address/transactions', rateLimiter.ipLimit(), controller.getTransactionHistory);

export const agentsRouter = router;
export default router;
