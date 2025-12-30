// backend/src/controllers/listings.controller.ts
import { Request, Response, NextFunction } from 'express';
import { ListingsService } from '../services/listings.service';
import type { CreateListingInput, PriceCalculation } from '../types/listing.types';
import type { ResourceAccessResult } from '../types/api.types';

const listingsService = new ListingsService();

export class ListingsController {
  /**
   * GET /listings
   * Browse marketplace listings
   */
  listListings = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = Math.min(parseInt(req.query.limit as string) || 20, 100);
      const resourceType = req.query.resourceType as string;
      const minPrice = req.query.minPrice ? parseFloat(req.query.minPrice as string) * 1000000 : undefined;
      const maxPrice = req.query.maxPrice ? parseFloat(req.query.maxPrice as string) * 1000000 : undefined;
      const provider = req.query.provider as string;
      const available = req.query.available === 'true' ? true : undefined;
      const sortBy = (req.query.sortBy as string) || 'createdAt';
      const sortOrder = (req.query.sortOrder as string) || 'desc';

      const result = await listingsService.listListings({
        page,
        limit,
        resourceType: resourceType as any,
        minPrice,
        maxPrice,
        provider,
        available,
        sortBy: sortBy as any,
        sortOrder: sortOrder as any,
      });

      res.json(result);
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /listings/:id
   * Get listing details
   */
  getListing = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const listing = await listingsService.getListing(id);
      res.json(listing);
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /listings
   * Create a new listing
   */
  createListing = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      // Get provider address from x402 payment or request
      const providerAddress = req.x402Payment?.from || req.body.providerAddress;

      if (!providerAddress) {
        res.status(400).json({
          error: {
            code: 'MISSING_PROVIDER',
            message: 'Provider address is required',
          },
        });
        return;
      }

      const input: CreateListingInput = {
        resourceType: req.body.resourceType,
        resourceName: req.body.resourceName,
        description: req.body.description,
        pricePerUnit: req.body.pricePerUnit, // In USDC
        unit: req.body.unit,
        quantity: req.body.quantity,
        minReputation: req.body.minReputation,
        maxQuantityPerTransaction: req.body.maxQuantityPerTransaction,
        region: req.body.region,
        location: req.body.location,
        metadata: req.body.metadata,
      };

      const listing = await listingsService.createListing(providerAddress, input);
      res.status(201).json(listing);
    } catch (error) {
      next(error);
    }
  };

  /**
   * PATCH /listings/:id
   * Update listing details
   */
  updateListing = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const providerAddress = req.x402Payment?.from || req.body.providerAddress;

      if (!providerAddress) {
        res.status(400).json({
          error: {
            code: 'MISSING_PROVIDER',
            message: 'Provider address is required',
          },
        });
        return;
      }

      const listing = await listingsService.updateListing(id, providerAddress, {
        pricePerUnit: req.body.pricePerUnit ? req.body.pricePerUnit * 1000000 : undefined,
        quantity: req.body.quantity,
        active: req.body.active,
        description: req.body.description,
      });

      res.json(listing);
    } catch (error) {
      next(error);
    }
  };

  /**
   * DELETE /listings/:id
   * Deactivate a listing
   */
  deactivateListing = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const providerAddress = req.x402Payment?.from || req.body.providerAddress;

      if (!providerAddress) {
        res.status(400).json({
          error: {
            code: 'MISSING_PROVIDER',
            message: 'Provider address is required',
          },
        });
        return;
      }

      await listingsService.deactivateListing(id, providerAddress);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /listings/:id/access
   * Access a resource (x402 protected)
   */
  accessResource = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const quantity = parseInt(req.body.quantity || '1', 10);

      if (!req.x402Payment) {
        res.status(402).json({
          error: {
            code: 'PAYMENT_REQUIRED',
            message: 'x402 payment is required to access this resource',
          },
        });
        return;
      }

      const result: ResourceAccessResult = await listingsService.accessResource(
        id,
        quantity,
        req.x402Payment
      );

      res.json({
        success: true,
        message: 'Resource access granted',
        transactionHash: req.x402Payment.transactionHash,
        resource: result,
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /listings/:id/calculate-price
   * Calculate price without payment
   */
  calculatePrice = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const quantity = parseInt(req.body.quantity || '1', 10);

      const price: PriceCalculation = await listingsService.calculatePrice(id, quantity);

      res.json(price);
    } catch (error) {
      next(error);
    }
  };
}
