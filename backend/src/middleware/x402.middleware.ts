// backend/src/middleware/x402.middleware.ts
import { Request, Response, NextFunction } from 'express';
import axios from 'axios';
import { config } from '../config';
import type { X402PaymentPayload, X402Response } from '../types/api.types';

declare global {
  namespace Express {
    interface Request {
      x402Payment?: {
        from: string;
        to: string;
        value: string;
        transactionHash: string;
      };
    }
  }
}

export class X402Middleware {
  private readonly facilitatorUrl: string;
  private readonly network: string;
  private readonly usdcAddress: string;
  private readonly platformFeeBps: number = 50; // 0.5%

  constructor() {
    this.facilitatorUrl = config.FACILITATOR_URL;
    this.network = config.NETWORK;
    this.usdcAddress = config.USDC_ADDRESS;
  }

  /**
   * Middleware to require x402 payment
   */
  requirePayment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const paymentHeader = req.headers['x-payment'];

    // Check if payment is provided
    if (!paymentHeader) {
      await this.send402Response(req, res);
      return;
    }

    try {
      // Parse payment header
      const payment: X402PaymentPayload = JSON.parse(paymentHeader as string);

      // Verify payment with facilitator
      const verification = await this.verifyPayment(payment);

      if (!verification.valid) {
        res.status(402).json({
          error: 'Payment verification failed',
          details: verification.error,
        });
        return;
      }

      // Attach payment info to request
      req.x402Payment = {
        from: payment.payload.from,
        to: payment.payload.to,
        value: payment.payload.value,
        transactionHash: verification.transactionHash || '',
      };

      next();
    } catch (error) {
      console.error('Payment processing error:', error);
      res.status(402).json({
        error: 'Invalid payment format',
      });
    }
  };

  /**
   * Send HTTP 402 response with payment requirements
   */
  private async send402Response(req: Request, res: Response): Promise<void> {
    try {
      const resourcePrice = await this.calculatePrice(req);

      const response: X402Response = {
        x402Version: 1,
        accepts: [{
          kind: 'exact',
          network: this.network,
          amount: resourcePrice.amount.toString(),
          recipient: resourcePrice.recipient,
          asset: this.usdcAddress,
          expiresIn: 300, // 5 minutes
          nonce: this.generateNonce(),
          metadata: resourcePrice.metadata,
        }],
      };

      res.status(402).json(response);
    } catch (error) {
      console.error('Error generating 402 response:', error);
      res.status(500).json({
        error: 'Failed to generate payment requirements',
      });
    }
  }

  /**
   * Verify payment with facilitator
   */
  private async verifyPayment(payment: X402PaymentPayload): Promise<{ valid: boolean; transactionHash?: string; error?: string }> {
    try {
      const response = await axios.post(
        `${this.facilitatorUrl}/api/v1/verify`,
        {
          payment: payment,
          signature: payment.signature,
        },
        { timeout: 10000 }
      );

      return response.data;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        return {
          valid: false,
          error: error.response?.data?.message || 'Facilitator unavailable',
        };
      }
      return {
        valid: false,
        error: 'Verification failed',
      };
    }
  }

  /**
   * Calculate price for requested resource
   */
  private async calculatePrice(req: Request): Promise<{
    amount: number;
    recipient: string;
    metadata?: Record<string, any>;
  }> {
    // Extract resource info from request
    const resourceId = req.params.id || req.body?.resourceId;
    const quantity = parseInt(req.body?.quantity || '1', 10);

    if (!resourceId) {
      throw new Error('Resource ID required');
    }

    // For now, return mock data - in production this would query the database
    // TODO: Implement actual listing lookup from database
    const listingPricePerUnit = 10 * 1000000; // $10 USDC in micros
    const providerAddress = '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1'; // Mock provider

    const basePrice = listingPricePerUnit * quantity;
    const platformFee = (basePrice * this.platformFeeBps) / 10000;
    const totalPrice = basePrice + platformFee;

    return {
      amount: totalPrice,
      recipient: providerAddress,
      metadata: {
        resourceId,
        quantity,
        unit: 'hour',
        basePrice,
        platformFee,
      },
    };
  }

  /**
   * Generate unique nonce
   */
  private generateNonce(): string {
    const timestamp = Date.now();
    const random = Array.from({ length: 16 }, () =>
      Math.floor(Math.random() * 256).toString(16).padStart(2, '0')
    ).join('');
    return `0x${timestamp.toString(16)}${random}`;
  }
}

// Export singleton instance
export const x402Middleware = new X402Middleware();
