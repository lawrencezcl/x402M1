// backend/src/routes/listings.routes.ts
import { Router } from 'express';
import { ListingsController } from '../controllers/listings.controller';
import { x402Middleware } from '../middleware/x402.middleware';
import { rateLimiter } from '../middleware/rate-limit';

const router = Router();
const controller = new ListingsController();

// Get all listings (marketplace browse)
router.get('/', rateLimiter.ipLimit(), controller.listListings);

// Get listing by ID
router.get('/:id', rateLimiter.ipLimit(), controller.getListing);

// Create listing
router.post('/', rateLimiter.agentLimit(20), controller.createListing);

// Update listing
router.patch('/:id', rateLimiter.agentLimit(), controller.updateListing);

// Deactivate listing
router.delete('/:id', rateLimiter.agentLimit(), controller.deactivateListing);

// Access resource (x402 protected)
router.post(
  '/:id/access',
  rateLimiter.paymentLimit(),
  x402Middleware.requirePayment,
  controller.accessResource
);

// Calculate price (without payment)
router.post('/:id/calculate-price', rateLimiter.ipLimit(), controller.calculatePrice);

export const listingsRouter = router;
export default router;
