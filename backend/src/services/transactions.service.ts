// backend/src/services/transactions.service.ts
import { ListingNotFoundError } from '../utils/errors';
import type { Transaction } from '../types/api.types';

// Mock data storage (will be replaced with database)
const transactionsStore = new Map<string, Transaction>();

export class TransactionsService {
  /**
   * Get transaction by ID
   */
  async getTransaction(id: string): Promise<Transaction> {
    const transaction = transactionsStore.get(id);
    if (!transaction) {
      throw new Error('Transaction not found');
    }
    return transaction;
  }

  /**
   * List transactions with filters
   */
  async listTransactions(filters: {
    page: number;
    limit: number;
    agent?: string;
    listing?: string;
    status?: string;
  }): Promise<{ data: Transaction[]; pagination: any }> {
    let transactions = Array.from(transactionsStore.values());

    // Apply filters
    if (filters.agent) {
      transactions = transactions.filter(
        t => t.buyerAddress === filters.agent || t.sellerAddress === filters.agent
      );
    }
    if (filters.listing) {
      transactions = transactions.filter(t => t.listingId === filters.listing);
    }
    if (filters.status) {
      transactions = transactions.filter(t => t.status === filters.status);
    }

    // Sort by created date
    transactions.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    // Paginate
    const total = transactions.length;
    const totalPages = Math.ceil(total / filters.limit);
    const start = (filters.page - 1) * filters.limit;
    const data = transactions.slice(start, start + filters.limit);

    return {
      data,
      pagination: {
        page: filters.page,
        limit: filters.limit,
        total,
        totalPages,
      },
    };
  }

  /**
   * Get transaction status
   */
  async getTransactionStatus(id: string): Promise<{
    status: string;
    blockchainTxHash?: string;
    confirmations?: number;
    completedAt?: Date;
  }> {
    const transaction = await this.getTransaction(id);
    return {
      status: transaction.status,
      blockchainTxHash: transaction.blockchainTxHash,
      confirmations: transaction.blockchainConfirmedAt
        ? Math.floor((Date.now() - transaction.blockchainConfirmedAt.getTime()) / 1000)
        : undefined,
      completedAt: transaction.completedAt,
    };
  }

  /**
   * Create a dispute
   */
  async createDispute(
    transactionId: string,
    initiatorAddress: string,
    input: {
      reason: string;
      description: string;
      evidence: string[];
    }
  ): Promise<{ id: string; transactionId: string; status: string }> {
    // Verify transaction exists
    await this.getTransaction(transactionId);

    // Create dispute
    const dispute = {
      id: `dispute_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      transactionId,
      status: 'open',
    };

    return dispute;
  }
}
