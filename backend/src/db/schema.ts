// backend/src/db/schema.ts
import { pgTable, uuid, varchar, text, integer, numeric, boolean, timestamp, jsonb, index, check } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

// Agents table
export const agents = pgTable('agents', {
  id: uuid('id').primaryKey().defaultRandom(),
  address: varchar('address', { length: 42 }).notNull().unique(),
  agentId: varchar('agent_id', { length: 255 }).notNull().unique(),
  displayName: varchar('display_name', { length: 255 }),
  description: text('description'),
  avatarUrl: varchar('avatar_url', { length: 512 }),
  capabilities: jsonb('capabilities').notNull().default(sql`'[]'::jsonb`),
  reputationScore: integer('reputation_score').notNull().default(100),
  totalTransactions: integer('total_transactions').notNull().default(0),
  successfulTransactions: integer('successful_transactions').notNull().default(0),
  failedTransactions: integer('failed_transactions').notNull().default(0),
  balanceUsdc: numeric('balance_usdc', { precision: 20, scale: 6 }).notNull().default('0'),
  status: varchar('status', { length: 20 }).notNull().default('active'),
  isVerified: boolean('is_verified').notNull().default(false),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
  lastActiveAt: timestamp('last_active_at').notNull().defaultNow(),
  metadata: jsonb('metadata').notNull().default(sql`'{}'::jsonb`),
}, (table) => ({
  addressIdx: index('idx_agents_address').on(table.address),
  reputationIdx: index('idx_agents_reputation').on(table.reputationScore),
  statusIdx: index('idx_agents_status').on(table.status),
  capabilitiesIdx: index('idx_agents_capabilities').using('gin', table.capabilities),
  reputationCheck: check('reputation_check', sql`${table.reputationScore} >= 0 AND ${table.reputationScore} <= 1000`),
}));

// Listings table
export const listings = pgTable('listings', {
  id: uuid('id').primaryKey().defaultRandom(),
  providerAddress: varchar('provider_address', { length: 42 }).notNull().references(() => agents.address, { onDelete: 'restrict' }),
  resourceType: varchar('resource_type', { length: 50 }).notNull(),
  resourceName: varchar('resource_name', { length: 255 }).notNull(),
  description: text('description').notNull(),
  pricePerUnit: numeric('price_per_unit', { precision: 20, scale: 0 }).notNull(),
  unit: varchar('unit', { length: 50 }).notNull(),
  totalQuantity: numeric('total_quantity', { precision: 20, scale: 6 }).notNull(),
  availableQuantity: numeric('available_quantity', { precision: 20, scale: 6 }).notNull(),
  soldQuantity: numeric('sold_quantity', { precision: 20, scale: 6 }).notNull().default('0'),
  active: boolean('active').notNull().default(true),
  availableFrom: timestamp('available_from').notNull().defaultNow(),
  availableUntil: timestamp('available_until'),
  minReputation: integer('min_reputation').notNull().default(0),
  maxQuantityPerTransaction: numeric('max_quantity_per_transaction', { precision: 20, scale: 6 }),
  region: varchar('region', { length: 50 }),
  location: varchar('location', { length: 255 }),
  totalViews: integer('total_views').notNull().default(0),
  totalPurchases: integer('total_purchases').notNull().default(0),
  averageRating: numeric('average_rating', { precision: 3, scale: 2 }),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
  metadata: jsonb('metadata').notNull().default(sql`'{}'::jsonb`),
}, (table) => ({
  providerIdx: index('idx_listings_provider').on(table.providerAddress),
  resourceTypeIdx: index('idx_listings_resource_type').on(table.resourceType),
  priceIdx: index('idx_listings_price').on(table.pricePerUnit),
  activeIdx: index('idx_listings_active').on(table.active),
  searchIdx: index('idx_listings_search').on(table.resourceType, table.active, table.pricePerUnit),
}));

// Transactions table
export const transactions = pgTable('transactions', {
  id: uuid('id').primaryKey().defaultRandom(),
  listingId: uuid('listing_id').notNull().references(() => listings.id, { onDelete: 'restrict' }),
  buyerAddress: varchar('buyer_address', { length: 42 }).notNull().references(() => agents.address, { onDelete: 'restrict' }),
  sellerAddress: varchar('seller_address', { length: 42 }).notNull().references(() => agents.address, { onDelete: 'restrict' }),
  quantity: numeric('quantity', { precision: 20, scale: 6 }).notNull(),
  unitPrice: numeric('unit_price', { precision: 20, scale: 0 }).notNull(),
  totalPrice: numeric('total_price', { precision: 20, scale: 0 }).notNull(),
  platformFee: numeric('platform_fee', { precision: 20, scale: 0 }).notNull().default('0'),
  netPrice: numeric('net_price', { precision: 20, scale: 0 }).notNull(),
  status: varchar('status', { length: 20 }).notNull().default('pending'),
  blockchainTxHash: varchar('blockchain_tx_hash', { length: 66 }),
  blockchainTxIndex: integer('blockchain_tx_index'),
  blockchainBlockNumber: numeric('blockchain_block_number'), // Use bigint in pg
  blockchainConfirmedAt: timestamp('blockchain_confirmed_at'),
  accessToken: varchar('access_token', { length: 255 }).unique(),
  accessGrantedAt: timestamp('access_granted_at'),
  accessExpiresAt: timestamp('access_expires_at'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
  completedAt: timestamp('completed_at'),
  metadata: jsonb('metadata').notNull().default(sql`'{}'::jsonb`),
}, (table) => ({
  listingIdx: index('idx_transactions_listing').on(table.listingId),
  buyerIdx: index('idx_transactions_buyer').on(table.buyerAddress),
  sellerIdx: index('idx_transactions_seller').on(table.sellerAddress),
  statusIdx: index('idx_transactions_status').on(table.status),
  createdAtIdx: index('idx_transactions_created_at').on(table.createdAt),
  accessTokenIdx: index('idx_transactions_access_token').on(table.accessToken),
}));

// Payments table
export const payments = pgTable('payments', {
  id: uuid('id').primaryKey().defaultRandom(),
  transactionId: uuid('transaction_id').references(() => transactions.id, { onDelete: 'set null' }),
  amount: numeric('amount', { precision: 20, scale: 0 }).notNull(),
  assetAddress: varchar('asset_address', { length: 42 }).notNull(),
  assetSymbol: varchar('asset_symbol', { length: 20 }).notNull(),
  fromAddress: varchar('from_address', { length: 42 }).notNull(),
  toAddress: varchar('to_address', { length: 42 }).notNull(),
  nonce: varchar('nonce', { length: 66 }).notNull().unique(),
  signature: text('signature').notNull(),
  verified: boolean('verified').notNull().default(false),
  verifiedAt: timestamp('verified_at'),
  blockchainTxHash: varchar('blockchain_tx_hash', { length: 66 }).unique(),
  blockchainTxIndex: integer('blockchain_tx_index'),
  blockchainBlockNumber: numeric('blockchain_block_number'),
  blockchainConfirmedAt: timestamp('blockchain_confirmed_at'),
  confirmations: integer('confirmations').default(0),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  expiresAt: timestamp('expires_at').notNull(),
  metadata: jsonb('metadata').notNull().default(sql`'{}'::jsonb`),
}, (table) => ({
  transactionIdx: index('idx_payments_transaction').on(table.transactionId),
  fromIdx: index('idx_payments_from').on(table.fromAddress),
  toIdx: index('idx_payments_to').on(table.toAddress),
  nonceIdx: index('idx_payments_nonce').on(table.nonce),
  blockchainTxIdx: index('idx_payments_blockchain_tx').on(table.blockchainTxHash),
  expiresAtIdx: index('idx_payments_expires_at').on(table.expiresAt),
}));

// Disputes table
export const disputes = pgTable('disputes', {
  id: uuid('id').primaryKey().defaultRandom(),
  transactionId: uuid('transaction_id').notNull().references(() => transactions.id, { onDelete: 'cascade' }),
  initiatorAddress: varchar('initiator_address', { length: 42 }).notNull().references(() => agents.address, { onDelete: 'restrict' }),
  respondentAddress: varchar('respondent_address', { length: 42 }).notNull().references(() => agents.address, { onDelete: 'restrict' }),
  reason: varchar('reason', { length: 100 }).notNull(),
  description: text('description').notNull(),
  status: varchar('status', { length: 20 }).notNull().default('open'),
  resolution: text('resolution'),
  refundAmount: numeric('refund_amount', { precision: 20, scale: 0 }),
  refundAddress: varchar('refund_address', { length: 42 }),
  resolvedBy: varchar('resolved_by', { length: 100 }),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
  resolvedAt: timestamp('resolved_at'),
  evidence: jsonb('evidence').notNull().default(sql`'[]'::jsonb`),
  metadata: jsonb('metadata').notNull().default(sql`'{}'::jsonb`),
}, (table) => ({
  transactionIdx: index('idx_disputes_transaction').on(table.transactionId),
  initiatorIdx: index('idx_disputes_initiator').on(table.initiatorAddress),
  respondentIdx: index('idx_disputes_respondent').on(table.respondentAddress),
  statusIdx: index('idx_disputes_status').on(table.status),
}));

// Type exports
export type Agent = typeof agents.$inferSelect;
export type NewAgent = typeof agents.$inferInsert;
export type Listing = typeof listings.$inferSelect;
export type NewListing = typeof listings.$inferInsert;
export type Transaction = typeof transactions.$inferSelect;
export type NewTransaction = typeof transactions.$inferInsert;
export type Payment = typeof payments.$inferSelect;
export type NewPayment = typeof payments.$inferInsert;
export type Dispute = typeof disputes.$inferSelect;
export type NewDispute = typeof disputes.$inferInsert;
