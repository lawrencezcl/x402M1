// backend/src/middleware/error-handler.ts
import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';
import {
  BaseError,
  AgentNotFoundError,
  DuplicateAgentError,
  ValidationError,
  PaymentVerificationError,
  PaymentAmountMismatchError,
  ListingNotFoundError,
  UnauthorizedError,
  TooManyRequestsError,
} from '../utils/errors';

export function errorHandler(
  error: Error,
  req: Request,
  res: Response,
  next: NextFunction
): void {
  logger.error('Error occurred', {
    error: error.message,
    stack: error.stack,
    path: req.path,
    method: req.method,
  });

  // Handle custom errors
  if (error instanceof BaseError) {
    const statusCode = error instanceof TooManyRequestsError ? 429 :
                       error instanceof AgentNotFoundError || error instanceof ListingNotFoundError ? 404 :
                       error instanceof DuplicateAgentError ? 409 :
                       error instanceof ValidationError || error instanceof PaymentVerificationError ||
                       error instanceof PaymentAmountMismatchError ? 400 :
                       error instanceof UnauthorizedError ? 403 : 500;

    res.status(statusCode).json({
      error: {
        code: error.code,
        message: error.message,
        ...(error instanceof TooManyRequestsError && { retryAfter: error.retryAfter }),
      },
    });
    return;
  }

  // Handle unknown errors
  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred',
    },
  });
}
