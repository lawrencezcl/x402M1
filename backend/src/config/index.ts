// backend/src/config/index.ts
import { z } from 'zod';

const envSchema = z.object({
  // Server
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.string().transform(Number).default('3000'),
  API_PREFIX: z.string().default('/api/v1'),

  // Database
  DATABASE_URL: z.string(),

  // Redis
  REDIS_URL: z.string().default('redis://localhost:6379'),

  // Blockchain
  NETWORK: z.string().default('movement-testnet'),
  RPC_URL: z.string().default('https://testnet.bardock.movementnetwork.xyz/v1'),
  CHAIN_ID: z.number().default(84532),

  // x402
  FACILITATOR_URL: z.string().default('http://localhost:9090'),
  USDC_ADDRESS: z.string().default('0x036CbD53842c5426634e7929541eC2318f3dCF7e'),

  // Security
  RATE_LIMIT_WINDOW_MS: z.number().default(60000),
  RATE_LIMIT_MAX_REQUESTS: z.number().default(100),
  CORS_ORIGIN: z.string().default('*'),
});

export const config = envSchema.parse(process.env);

export type Config = z.infer<typeof envSchema>;
