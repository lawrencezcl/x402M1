// backend/src/routes/index.ts
import { Router } from 'express';
import agentsRoutes from './agents.routes';
import listingsRoutes from './listings.routes';
import transactionsRoutes from './transactions.routes';
import healthRoutes from './health.routes';

const router = Router();

// Health check (no auth required)
router.use('/health', healthRoutes);

// API routes
router.use('/agents', agentsRoutes);
router.use('/listings', listingsRoutes);
router.use('/transactions', transactionsRoutes);

export default router;
