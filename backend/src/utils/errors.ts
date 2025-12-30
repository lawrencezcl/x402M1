// backend/src/utils/errors.ts

export class BaseError extends Error {
  constructor(
    message: string,
    public statusCode: number = 500,
    public code: string = 'INTERNAL_ERROR',
    public retryAfter?: number
  ) {
    super(message);
    this.name = this.constructor.name;
  }
}

export class AgentNotFoundError extends BaseError {
  constructor(address: string) {
    super(`Agent not found: ${address}`, 404, 'AGENT_NOT_FOUND');
    this.name = 'AgentNotFoundError';
  }
}

export class DuplicateAgentError extends BaseError {
  constructor(address: string) {
    super(`Agent already registered: ${address}`, 409, 'DUPLICATE_AGENT');
    this.name = 'DuplicateAgentError';
  }
}

export class ListingNotFoundError extends BaseError {
  constructor(id: string) {
    super(`Listing not found: ${id}`, 404, 'LISTING_NOT_FOUND');
    this.name = 'ListingNotFoundError';
  }
}

export class PaymentVerificationError extends BaseError {
  constructor(details: string) {
    super(`Payment verification failed: ${details}`, 402, 'PAYMENT_VERIFICATION_FAILED');
    this.name = 'PaymentVerificationError';
  }
}

export class PaymentAmountMismatchError extends BaseError {
  constructor(expected: number, actual: number) {
    super(
      `Payment amount mismatch: expected ${expected}, got ${actual}`,
      400,
      'PAYMENT_AMOUNT_MISMATCH'
    );
    this.name = 'PaymentAmountMismatchError';
  }
}

export class PaymentRecipientMismatchError extends BaseError {
  constructor(expected: string, actual: string) {
    super(
      `Payment recipient mismatch: expected ${expected}, got ${actual}`,
      400,
      'PAYMENT_RECIPIENT_MISMATCH'
    );
    this.name = 'PaymentRecipientMismatchError';
  }
}

export class InsufficientFundsError extends BaseError {
  constructor(balance: number, required: number) {
    super(
      `Insufficient funds: balance=${balance}, required=${required}`,
      402,
      'INSUFFICIENT_FUNDS'
    );
    this.name = 'InsufficientFundsError';
  }
}

export class InvalidSignatureError extends BaseError {
  constructor() {
    super('Invalid signature', 401, 'INVALID_SIGNATURE');
    this.name = 'InvalidSignatureError';
  }
}

export class ExpiredNonceError extends BaseError {
  constructor() {
    super('Payment nonce has expired', 402, 'EXPIRED_NONCE');
    this.name = 'ExpiredNonceError';
  }
}

export class NonceAlreadyUsedError extends BaseError {
  constructor(nonce: string) {
    super(`Nonce already used: ${nonce.substring(0, 10)}...`, 402, 'NONCE_ALREADY_USED');
    this.name = 'NonceAlreadyUsedError';
  }
}

export class ValidationError extends BaseError {
  constructor(field: string, message: string) {
    super(`Validation failed for ${field}: ${message}`, 400, 'VALIDATION_ERROR');
    this.name = 'ValidationError';
  }
}

export class UnauthorizedError extends BaseError {
  constructor(message: string = 'Unauthorized') {
    super(message, 401, 'UNAUTHORIZED');
    this.name = 'UnauthorizedError';
  }
}

export class TooManyRequestsError extends BaseError {
  constructor(retryAfter: number) {
    super(
      `Too many requests. Retry after ${retryAfter}ms`,
      429,
      'TOO_MANY_REQUESTS',
      retryAfter
    );
    this.name = 'TooManyRequestsError';
  }
}
