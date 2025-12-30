// backend/src/routes/health.routes.ts
import { Router } from 'express';
import { config } from '../config';

const router = Router();

// Health check
router.get('/', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    environment: config.NODE_ENV,
    version: process.env.npm_package_version || '0.1.0',
  });
});

// Readiness check
router.get('/ready', (req, res) => {
  // TODO: Add database and Redis connectivity checks
  res.json({
    status: 'ready',
    timestamp: new Date().toISOString(),
  });
});

export const healthRouter = router;
export default router;
