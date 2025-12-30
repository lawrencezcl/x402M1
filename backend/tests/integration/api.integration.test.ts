// backend/tests/integration/api.integration.test.ts
import request from 'supertest';
import express, { Application } from 'express';
import { agentsRouter } from '../../src/routes/agents.routes';
import { listingsRouter } from '../../src/routes/listings.routes';
import { transactionsRouter } from '../../src/routes/transactions.routes';
import { healthRouter } from '../../src/routes/health.routes';
import { errorHandler } from '../../src/middleware/error-handler';

describe('API Integration Tests', () => {
  let app: Application;

  beforeEach(() => {
    app = express();
    app.use(express.json());
    app.use('/api/agents', agentsRouter);
    app.use('/api/listings', listingsRouter);
    app.use('/api/transactions', transactionsRouter);
    app.use('/health', healthRouter);
    app.use(errorHandler);
  });

  describe('Health Check', () => {
    it('should return healthy status', async () => {
      const response = await request(app).get('/health');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('status', 'ok');
      expect(response.body).toHaveProperty('timestamp');
      expect(response.body).toHaveProperty('uptime');
    });
  });

  describe('Agents API', () => {
    describe('POST /api/agents/register', () => {
      it('should register a new agent', async () => {
        const newAgent = {
          address: '0x1234567890123456789012345678901234567890',
          agentId: 'integration-test-agent',
          displayName: 'Integration Test Agent',
          description: 'Agent for integration testing',
          capabilities: ['gpu-compute', 'storage'],
        };

        const response = await request(app)
          .post('/api/agents/register')
          .send(newAgent)
          .set('Accept', 'application/json');

        expect(response.status).toBe(201);
        expect(response.body).toHaveProperty('id');
        expect(response.body.agentId).toBe(newAgent.agentId);
        expect(response.body.displayName).toBe(newAgent.displayName);
        expect(response.body.capabilities).toEqual(newAgent.capabilities);
      });

      it('should reject invalid capabilities', async () => {
        const invalidAgent = {
          address: '0x1234567890123456789012345678901234567890',
          agentId: 'invalid-agent',
          displayName: 'Invalid Agent',
          description: 'Agent with invalid capabilities',
          capabilities: ['invalid-capability'],
        };

        const response = await request(app)
          .post('/api/agents/register')
          .send(invalidAgent)
          .set('Accept', 'application/json');

        expect(response.status).toBe(400);
      });

      it('should reject duplicate agent registration', async () => {
        const agentData = {
          address: '0x2345678901234567890123456789012345678901',
          agentId: 'duplicate-agent',
          displayName: 'Duplicate Agent',
          description: 'Agent to test duplicates',
          capabilities: ['gpu-compute'],
        };

        // First registration
        await request(app)
          .post('/api/agents/register')
          .send(agentData)
          .set('Accept', 'application/json');

        // Second registration with same address
        const response = await request(app)
          .post('/api/agents/register')
          .send(agentData)
          .set('Accept', 'application/json');

        expect(response.status).toBe(409); // Conflict
      });
    });

    describe('GET /api/agents', () => {
      beforeEach(async () => {
        // Register test agents
        await request(app)
          .post('/api/agents/register')
          .send({
            address: '0x1111111111111111111111111111111111111111',
            agentId: 'agent-1',
            displayName: 'Agent One',
            description: 'First agent',
            capabilities: ['gpu-compute'],
          });

        await request(app)
          .post('/api/agents/register')
          .send({
            address: '0x2222222222222222222222222222222222222222',
            agentId: 'agent-2',
            displayName: 'Agent Two',
            description: 'Second agent',
            capabilities: ['storage'],
          });
      });

      it('should list all agents', async () => {
        const response = await request(app).get('/api/agents');

        expect(response.status).toBe(200);
        expect(response.body).toHaveProperty('data');
        expect(response.body).toHaveProperty('pagination');
        expect(Array.isArray(response.body.data)).toBe(true);
        expect(response.body.data.length).toBeGreaterThan(0);
      });

      it('should filter by capability', async () => {
        const response = await request(app)
          .get('/api/agents?capability=gpu-compute')
          .set('Accept', 'application/json');

        expect(response.status).toBe(200);
        expect(response.body.data.every((a: any) => a.capabilities.includes('gpu-compute'))).toBe(true);
      });

      it('should paginate results', async () => {
        const response = await request(app)
          .get('/api/agents?page=1&limit=1')
          .set('Accept', 'application/json');

        expect(response.status).toBe(200);
        expect(response.body.data).toHaveLength(1);
        expect(response.body.pagination.page).toBe(1);
        expect(response.body.pagination.limit).toBe(1);
      });
    });

    describe('GET /api/agents/:address', () => {
      it('should get agent by address', async () => {
        const address = '0x3333333333333333333333333333333333333333';

        // Register agent first
        await request(app)
          .post('/api/agents/register')
          .send({
            address,
            agentId: 'get-test-agent',
            displayName: 'Get Test Agent',
            description: 'Agent for get test',
            capabilities: ['gpu-compute'],
          });

        const response = await request(app).get(`/api/agents/${address}`);

        expect(response.status).toBe(200);
        expect(response.body.address).toBe(address);
        expect(response.body.agentId).toBe('get-test-agent');
      });

      it('should return 404 for non-existent agent', async () => {
        const response = await request(app)
          .get('/api/agents/0x0000000000000000000000000000000000000000')
          .set('Accept', 'application/json');

        expect(response.status).toBe(404);
      });
    });

    describe('PATCH /api/agents/:address/capabilities', () => {
      it('should update agent capabilities', async () => {
        const address = '0x4444444444444444444444444444444444444444';

        await request(app)
          .post('/api/agents/register')
          .send({
            address,
            agentId: 'update-cap-agent',
            displayName: 'Update Cap Agent',
            description: 'Agent for capability update test',
            capabilities: ['gpu-compute'],
          });

        const response = await request(app)
          .patch(`/api/agents/${address}/capabilities`)
          .send({
            add: ['storage', 'api-inference'],
            remove: [],
          });

        expect(response.status).toBe(200);
        expect(response.body.capabilities).toContain('gpu-compute');
        expect(response.body.capabilities).toContain('storage');
        expect(response.body.capabilities).toContain('api-inference');
      });
    });

    describe('GET /api/agents/:address/balance', () => {
      it('should get agent balance', async () => {
        const address = '0x5555555555555555555555555555555555555555';

        await request(app)
          .post('/api/agents/register')
          .send({
            address,
            agentId: 'balance-agent',
            displayName: 'Balance Agent',
            description: 'Agent for balance test',
            capabilities: ['gpu-compute'],
          });

        const response = await request(app).get(`/api/agents/${address}/balance`);

        expect(response.status).toBe(200);
        expect(response.body).toHaveProperty('address', address);
        expect(response.body).toHaveProperty('balanceUsdc');
        expect(typeof response.body.balanceUsdc).toBe('number');
      });
    });

    describe('GET /api/agents/:address/reputation', () => {
      it('should get agent reputation', async () => {
        const address = '0x6666666666666666666666666666666666666666';

        await request(app)
          .post('/api/agents/register')
          .send({
            address,
            agentId: 'reputation-agent',
            displayName: 'Reputation Agent',
            description: 'Agent for reputation test',
            capabilities: ['gpu-compute'],
          });

        const response = await request(app).get(`/api/agents/${address}/reputation`);

        expect(response.status).toBe(200);
        expect(response.body).toHaveProperty('address', address);
        expect(response.body).toHaveProperty('reputationScore');
        expect(typeof response.body.reputationScore).toBe('number');
      });
    });
  });

  describe('Listings API', () => {
    let providerAddress: string;

    beforeEach(async () => {
      providerAddress = '0x7777777777777777777777777777777777777777';

      await request(app)
        .post('/api/agents/register')
        .send({
          address: providerAddress,
          agentId: 'listing-provider',
          displayName: 'Listing Provider',
          description: 'Provider for listing tests',
          capabilities: ['gpu-compute'],
        });
    });

    describe('POST /api/listings', () => {
      it('should create a new listing', async () => {
        const listingData = {
          providerAddress,
          resourceType: 'gpu',
          resourceName: 'NVIDIA H100',
          description: 'High-end GPU for AI training',
          pricePerUnit: 10.0,
          unit: 'hour',
          quantity: 100,
          maxQuantityPerTransaction: 10,
          region: 'us-west',
        };

        const response = await request(app)
          .post('/api/listings')
          .send(listingData)
          .set('Accept', 'application/json');

        expect(response.status).toBe(201);
        expect(response.body).toHaveProperty('id');
        expect(response.body.resourceType).toBe('gpu');
        expect(response.body.resourceName).toBe('NVIDIA H100');
        expect(response.body.providerAddress).toBe(providerAddress);
      });

      it('should reject invalid resource type', async () => {
        const invalidListing = {
          providerAddress,
          resourceType: 'invalid-type',
          resourceName: 'Invalid Resource',
          description: 'Invalid resource type',
          pricePerUnit: 10.0,
          unit: 'hour',
          quantity: 100,
        };

        const response = await request(app)
          .post('/api/listings')
          .send(invalidListing)
          .set('Accept', 'application/json');

        expect(response.status).toBe(400);
      });
    });

    describe('GET /api/listings', () => {
      beforeEach(async () => {
        // Create test listings
        await request(app)
          .post('/api/listings')
          .send({
            providerAddress,
            resourceType: 'gpu',
            resourceName: 'NVIDIA H100',
            description: 'High-end GPU',
            pricePerUnit: 10.0,
            unit: 'hour',
            quantity: 50,
          });

        await request(app)
          .post('/api/listings')
          .send({
            providerAddress,
            resourceType: 'storage',
            resourceName: 'SSD Storage',
            description: 'Fast SSD',
            pricePerUnit: 0.5,
            unit: 'gb',
            quantity: 1000,
          });
      });

      it('should list all listings', async () => {
        const response = await request(app).get('/api/listings');

        expect(response.status).toBe(200);
        expect(response.body).toHaveProperty('data');
        expect(Array.isArray(response.body.data)).toBe(true);
        expect(response.body.data.length).toBeGreaterThan(0);
      });

      it('should filter by resource type', async () => {
        const response = await request(app)
          .get('/api/listings?resourceType=gpu')
          .set('Accept', 'application/json');

        expect(response.status).toBe(200);
        expect(response.body.data.every((l: any) => l.resourceType === 'gpu')).toBe(true);
      });

      it('should filter by availability', async () => {
        const response = await request(app)
          .get('/api/listings?available=true')
          .set('Accept', 'application/json');

        expect(response.status).toBe(200);
        expect(response.body.data.every((l: any) => l.availableQuantity > 0)).toBe(true);
      });
    });

    describe('GET /api/listings/:id', () => {
      it('should get listing by id', async () => {
        // Create listing first
        const createResponse = await request(app)
          .post('/api/listings')
          .send({
            providerAddress,
            resourceType: 'gpu',
            resourceName: 'NVIDIA H100',
            description: 'High-end GPU',
            pricePerUnit: 10.0,
            unit: 'hour',
            quantity: 100,
          });

        const listingId = createResponse.body.id;

        const response = await request(app).get(`/api/listings/${listingId}`);

        expect(response.status).toBe(200);
        expect(response.body.id).toBe(listingId);
        expect(response.body.resourceName).toBe('NVIDIA H100');
      });

      it('should return 404 for non-existent listing', async () => {
        const response = await request(app)
          .get('/api/listings/non-existent-id')
          .set('Accept', 'application/json');

        expect(response.status).toBe(404);
      });
    });

    describe('POST /api/listings/:id/calculate-price', () => {
      it('should calculate price for listing', async () => {
        // Create listing first
        const createResponse = await request(app)
          .post('/api/listings')
          .send({
            providerAddress,
            resourceType: 'gpu',
            resourceName: 'NVIDIA H100',
            description: 'High-end GPU',
            pricePerUnit: 10.0,
            unit: 'hour',
            quantity: 100,
          });

        const listingId = createResponse.body.id;

        const response = await request(app)
          .post(`/api/listings/${listingId}/calculate-price`)
          .send({ quantity: 5 })
          .set('Accept', 'application/json');

        expect(response.status).toBe(200);
        expect(response.body).toHaveProperty('basePrice', 50.0);
        expect(response.body).toHaveProperty('platformFee');
        expect(response.body).toHaveProperty('totalPrice');
        expect(response.body).toHaveProperty('pricePerUnit', 10.0);
        expect(response.body).toHaveProperty('unit', 'hour');
      });
    });
  });

  describe('Error Handling', () => {
    it('should return 404 for non-existent routes', async () => {
      const response = await request(app)
        .get('/api/non-existent')
        .set('Accept', 'application/json');

      expect(response.status).toBe(404);
    });

    it('should return 400 for malformed JSON', async () => {
      const response = await request(app)
        .post('/api/agents/register')
        .send('{"invalid": json}')
        .set('Content-Type', 'application/json');

      expect(response.status).toBe(400);
    });
  });
});
