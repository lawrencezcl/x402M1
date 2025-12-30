// backend/src/types/api.types.ts

export interface X402PaymentPayload {
  scheme: string;
  network: string;
  payload: {
    from: string;
    to: string;
    value: string;
    asset: string;
    nonce: string;
  };
  signature: string;
}

export interface X402PaymentRequirement {
  kind: string;
  network: string;
  amount: string;
  recipient: string;
  asset: string;
  expiresIn: number;
  nonce: string;
  metadata?: Record<string, any>;
}

export interface X402Response {
  x402Version: number;
  accepts: X402PaymentRequirement[];
}

export type TransactionStatus = 'pending' | 'completed' | 'failed' | 'disputed' | 'refunded';

export interface Transaction {
  id: string;
  listingId: string;
  buyerAddress: string;
  sellerAddress: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  platformFee: number;
  netPrice: number;
  status: TransactionStatus;
  blockchainTxHash?: string;
  blockchainTxIndex?: number;
  blockchainBlockNumber?: number;
  blockchainConfirmedAt?: Date;
  accessToken?: string;
  accessGrantedAt?: Date;
  accessExpiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  completedAt?: Date;
  metadata: Record<string, any>;
}

export interface ResourceAccessResult {
  transactionId: string;
  resourceId: string;
  accessToken: string;
  buyerAddress: string;
  quantity: number;
  createdAt: number;
  expiresAt: number;
  transactionHash: string;
}
