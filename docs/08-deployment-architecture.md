# AgentXchange Deployment Architecture

## Document Information
| Field | Value |
|-------|-------|
| Version | 1.0 |
| Date | 2025-12-30 |
| Author | AgentXchange Team |
| Status | Draft |

## 1. Overview

### 1.1 Purpose
This document describes the deployment architecture for AgentXchange, covering development, staging, and production environments across infrastructure, networking, and operational concerns.

### 1.2 Environments

| Environment | Purpose | URL |
|-------------|---------|-----|
| **Development** | Local development and testing | localhost |
| **Testnet** | Movement Network testnet deployment | testnet.agentxchange.ai |
| **Staging** | Pre-production testing | staging.agentxchange.ai |
| **Production** | Live production environment | api.agentxchange.ai |

## 2. Infrastructure Architecture

### 2.1 High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        Users                                │
│              (AI Agents & Developers)                       │
└──────────────────────────┬──────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                    CDN / WAF                                │
│              (Cloudflare / AWS CloudFront)                 │
│  • DDoS Protection  • SSL Termination  • Global Edge       │
└──────────────────────────┬──────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                  Load Balancer                             │
│                (AWS ALB / GCP LB)                          │
└──────────────────────────┬──────────────────────────────────┘
                           │
           ┌───────────────┼───────────────┐
           │               │               │
           ▼               ▼               ▼
┌──────────────┐  ┌──────────────┐  ┌──────────────┐
│   API Pod 1  │  │   API Pod 2  │  │   API Pod N  │
│   (Node.js)  │  │   (Node.js)  │  │   (Node.js)  │
└──────┬───────┘  └──────┬───────┘  └──────┬───────┘
       │                  │                  │
       └──────────────────┼──────────────────┘
                          │
          ┌───────────────┼───────────────┐
          │               │               │
          ▼               ▼               ▼
┌──────────────┐  ┌──────────────┐  ┌──────────────┐
│   x402       │  │   x402       │  │   x402       │
│ Facilitator 1│  │ Facilitator 2│  │ Facilitator N│
│    (Go)      │  │    (Go)      │  │    (Go)      │
└──────┬───────┘  └──────┬───────┘  └──────┬───────┘
       │                  │                  │
       └──────────────────┼──────────────────┘
                          │
          ┌───────────────┼───────────────┐
          │               │               │
          ▼               ▼               ▼
┌─────────────────────────────────────────────────────────────┐
│                  Service Layer                              │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐    │
│  │  Agent   │ │ Listing  │ │ Payment  │ │ Blockchain│   │
│  │ Service  │ │ Service  │ │ Service  │ │ Service  │    │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘    │
└─────────────────────────────────────────────────────────────┘
                          │
          ┌───────────────┼───────────────┐
          │               │               │
          ▼               ▼               ▼
┌──────────────┐  ┌──────────────┐  ┌──────────────┐
│ PostgreSQL   │  │    Redis     │  │    IPFS      │
│  (Primary)   │  │   (Cluster)  │  │   (Pinned)   │
└──────┬───────┘  └──────┬───────┘  └──────┬───────┘
       │                  │                  │
       ▼                  ▼                  │
┌──────────────┐  ┌──────────────┐           │
│ PostgreSQL   │  │    Redis     │           │
│  (Replica)   │  │   (Backup)   │           │
└──────────────┘  └──────────────┘           │
                                             │
                          ┌──────────────────┘
                          │
                          ▼
            ┌─────────────────────────────┐
            │    Movement Network         │
            │  (Testnet / Mainnet)        │
            │  Smart Contracts            │
            └─────────────────────────────┘
```

### 2.2 Kubernetes Deployment

```yaml
# kubernetes/namespace.yaml
apiVersion: v1
kind: Namespace
metadata:
  name: agentxchange
  labels:
    name: agentxchange
    environment: production

---
# kubernetes/configmap.yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: app-config
  namespace: agentxchange
data:
  NODE_ENV: "production"
  API_PREFIX: "/api/v1"
  NETWORK: "movement-testnet"
  RPC_URL: "https://testnet.bardock.movementnetwork.xyz/v1"
  CHAIN_ID: "84532"
  USDC_ADDRESS: "0x036CbD53842c5426634e7929541eC2318f3dCF7e"
  REDIS_HOST: "redis-service"
  REDIS_PORT: "6379"
  DATABASE_HOST: "postgres-service"
  DATABASE_PORT: "5432"

---
# kubernetes/secret.yaml
apiVersion: v1
kind: Secret
metadata:
  name: app-secrets
  namespace: agentxchange
type: Opaque
data:
  DATABASE_URL: <base64-encoded>
  REDIS_URL: <base64-encoded>
  FACILITATOR_PRIVATE_KEY: <base64-encoded>
  JWT_SECRET: <base64-encoded>
```

### 2.3 API Deployment

```yaml
# kubernetes/api-deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: api-server
  namespace: agentxchange
  labels:
    app: api-server
spec:
  replicas: 3
  selector:
    matchLabels:
      app: api-server
  template:
    metadata:
      labels:
        app: api-server
    spec:
      containers:
      - name: api-server
        image: agentxchange/api-server:latest
        ports:
        - containerPort: 3000
          protocol: TCP
        env:
        - name: PORT
          value: "3000"
        envFrom:
        - configMapRef:
            name: app-config
        - secretRef:
            name: app-secrets
        resources:
          requests:
            memory: "256Mi"
            cpu: "250m"
          limits:
            memory: "512Mi"
            cpu: "500m"
        livenessProbe:
          httpGet:
            path: /health
            port: 3000
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /health/ready
            port: 3000
          initialDelaySeconds: 5
          periodSeconds: 5
        volumeMounts:
        - name: config
          mountPath: /app/config
          readOnly: true
      volumes:
      - name: config
        configMap:
          name: app-config

---
apiVersion: v1
kind: Service
metadata:
  name: api-service
  namespace: agentxchange
spec:
  selector:
    app: api-server
  ports:
  - protocol: TCP
    port: 80
    targetPort: 3000
  type: ClusterIP

---
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: api-hpa
  namespace: agentxchange
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: api-server
  minReplicas: 3
  maxReplicas: 10
  metrics:
  - type: Resource
    resource:
      name: cpu
      target:
        type: Utilization
        averageUtilization: 70
  - type: Resource
    resource:
      name: memory
      target:
        type: Utilization
        averageUtilization: 80
```

### 2.4 x402 Facilitator Deployment

```yaml
# kubernetes/facilitator-deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: x402-facilitator
  namespace: agentxchange
  labels:
    app: x402-facilitator
spec:
  replicas: 2
  selector:
    matchLabels:
      app: x402-facilitator
  template:
    metadata:
      labels:
        app: x402-facilitator
    spec:
      containers:
      - name: facilitator
        image: agentxchange/x402-facilitator:latest
        ports:
        - containerPort: 9090
          protocol: TCP
        env:
        - name: FACILITATOR_PORT
          value: "9090"
        envFrom:
        - configMapRef:
            name: app-config
        - secretRef:
            name: app-secrets
        resources:
          requests:
            memory: "128Mi"
            cpu: "100m"
          limits:
            memory: "256Mi"
            cpu: "200m"
        livenessProbe:
          httpGet:
            path: /health
            port: 9090
          initialDelaySeconds: 10
          periodSeconds: 10
        volumeMounts:
        - name: config
          mountPath: /etc/facilitator
          readOnly: true
      volumes:
      - name: config
        configMap:
          name: facilitator-config

---
apiVersion: v1
kind: Service
metadata:
  name: facilitator-service
  namespace: agentxchange
spec:
  selector:
    app: x402-facilitator
  ports:
  - protocol: TCP
    port: 9090
    targetPort: 9090
  type: ClusterIP
```

## 3. Database Deployment

### 3.1 PostgreSQL (AWS RDS)

```bash
# RDS Configuration
Instance Class: db.t3.medium (development), db.r6g.xlarge (production)
Engine: PostgreSQL 15.4
Storage: 100 GB (SSD), auto-scale up to 1 TB
Multi-AZ: Yes (production)
Backup Retention: 7 days (development), 30 days (production)
Maintenance Window: Sunday 3:00 AM - 4:00 AM UTC

# Parameter Groups
shared_buffers = 256MB
effective_cache_size = 1GB
work_mem = 16MB
maintenance_work_mem = 64MB
max_connections = 100
```

### 3.2 Redis (ElastiCache)

```bash
# Redis Configuration
Node Type: cache.t3.medium (development), cache.r6g.large (production)
Engine: Redis 7.0
Number of Shards: 1 (development), 3 (production)
Replicas: 1 (development), 2 (production)
Encryption: At-rest and In-transit
Maintenance Window: Sunday 3:00 AM - 4:00 AM UTC
```

### 3.3 Database Connection Management

```typescript
// src/db/connection.ts
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

// Connection pool configuration
const pool = new Pool({
  host: process.env.DATABASE_HOST,
  port: parseInt(process.env.DATABASE_PORT || '5432'),
  database: process.env.DATABASE_NAME,
  user: process.env.DATABASE_USER,
  password: process.env.DATABASE_PASSWORD,
  max: 20, // Maximum pool size
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
  ssl: process.env.NODE_ENV === 'production' ? {
    rejectUnauthorized: true
  } : false
});

// Create drizzle instance
export const db = drizzle(pool, { schema });

// Graceful shutdown
process.on('SIGTERM', async () => {
  await pool.end();
  console.log('Database pool closed');
});
```

## 4. CI/CD Pipeline

### 4.1 GitHub Actions Workflow

```yaml
# .github/workflows/deploy.yml
name: Build and Deploy

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

env:
  REGISTRY: ghcr.io
  IMAGE_NAME: ${{ github.repository }}

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
    - uses: actions/checkout@v3

    - name: Set up Node.js
      uses: actions/setup-node@v3
      with:
        node-version: '20'
        cache: 'npm'

    - name: Install dependencies
      run: npm ci

    - name: Run linter
      run: npm run lint

    - name: Run type check
      run: npm run type-check

    - name: Run unit tests
      run: npm run test:unit

    - name: Run integration tests
      run: npm run test:integration
      env:
        DATABASE_URL: ${{ secrets.TEST_DATABASE_URL }}

  build:
    needs: test
    runs-on: ubuntu-latest
    permissions:
      contents: read
      packages: write
    steps:
    - uses: actions/checkout@v3

    - name: Set up Docker Buildx
      uses: docker/setup-buildx-action@v2

    - name: Log in to Container Registry
      uses: docker/login-action@v2
      with:
        registry: ${{ env.REGISTRY }}
        username: ${{ github.actor }}
        password: ${{ secrets.GITHUB_TOKEN }}

    - name: Extract metadata
      id: meta
      uses: docker/metadata-action@v4
      with:
        images: ${{ env.REGISTRY }}/${{ env.IMAGE_NAME }}

    - name: Build and push Docker image
      uses: docker/build-push-action@v4
      with:
        context: .
        push: true
        tags: ${{ steps.meta.outputs.tags }}
        labels: ${{ steps.meta.outputs.labels }}
        cache-from: type=gha
        cache-to: type=gha,mode=max

  deploy-testnet:
    needs: build
    if: github.ref == 'refs/heads/develop'
    runs-on: ubuntu-latest
    steps:
    - name: Deploy to testnet
      run: |
        kubectl set image deployment/api-server \
          api-server=${{ env.REGISTRY }}/${{ env.IMAGE_NAME }}:${{ github.sha }} \
          -n agentxchange-testnet
```

### 4.2 Dockerfile

```dockerfile
# Dockerfile
FROM node:20-alpine AS builder

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm ci

# Copy source and build
COPY . .
RUN npm run build

# Production image
FROM node:20-alpine AS production

WORKDIR /app

# Install dumb-init for proper signal handling
RUN apk add --no-cache dumb-init

# Create non-root user
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

# Copy built application
COPY --from=builder --chown=nodejs:nodejs /app/dist ./dist
COPY --from=builder --chown=nodejs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nodejs:nodejs /app/package.json ./package.json

USER nodejs

EXPOSE 3000

# Use dumb-init
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "dist/index.js"]
```

## 5. Monitoring & Observability

### 5.1 Metrics Collection

```yaml
# kubernetes/prometheus-config.yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: prometheus-config
  namespace: agentxchange
data:
  prometheus.yml: |
    global:
      scrape_interval: 15s
      evaluation_interval: 15s

    scrape_configs:
    - job_name: 'api-server'
      kubernetes_sd_configs:
      - role: pod
        namespaces:
          names: [agentxchange]
      relabel_configs:
      - source_labels: [__meta_kubernetes_pod_label_app]
        action: keep
        regex: api-server

    - job_name: 'facilitator'
      kubernetes_sd_configs:
      - role: pod
        namespaces:
          names: [agentxchange]
      relabel_configs:
      - source_labels: [__meta_kubernetes_pod_label_app]
        action: keep
        regex: x402-facilitator
```

### 5.2 Grafana Dashboards

```json
{
  "dashboard": {
    "title": "AgentXchange API Metrics",
    "panels": [
      {
        "title": "Request Rate",
        "targets": [
          {
            "expr": "rate(http_requests_total[1m])"
          }
        ]
      },
      {
        "title": "Payment Success Rate",
        "targets": [
          {
            "expr": "rate(payment_verifications_total{status=\"success\"}[5m]) / rate(payment_verifications_total[5m])"
          }
        ]
      },
      {
        "title": "Transaction Volume",
        "targets": [
          {
            "expr": "sum(increase(transaction_total[1h]))"
          }
        ]
      },
      {
        "title": "Error Rate",
        "targets": [
          {
            "expr": "rate(http_errors_total[5m])"
          }
        ]
      }
    ]
  }
}
```

### 5.3 Alerting Rules

```yaml
# prometheus-alerts.yaml
groups:
- name: agentxchange
  interval: 30s
  rules:
  # API alerts
  - alert: HighErrorRate
    expr: rate(http_errors_total[5m]) > 0.05
    for: 5m
    labels:
      severity: warning
    annotations:
      summary: "High error rate detected"
      description: "Error rate is {{ $value }} errors/sec"

  - alert: ServiceDown
    expr: up{job="api-server"} == 0
    for: 1m
    labels:
      severity: critical
    annotations:
      summary: "API service is down"

  # Payment alerts
  - alert: PaymentFailureRate
    expr: rate(payment_verifications_total{status="failed"}[5m]) / rate(payment_verifications_total[5m]) > 0.1
    for: 5m
    labels:
      severity: warning
    annotations:
      summary: "High payment failure rate"

  # Database alerts
  - alert: DatabaseConnectionPool
    expr: pg_stat_activity_count / pg_settings_max_connections > 0.8
    for: 5m
    labels:
      severity: warning
    annotations:
      summary: "Database connection pool nearly full"
```

## 6. Security Configuration

### 6.1 Network Policies

```yaml
# kubernetes/network-policy.yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: agentxchange-network-policy
  namespace: agentxchange
spec:
  podSelector: {}
  policyTypes:
  - Ingress
  - Egress
  ingress:
  # Allow from ingress controller
  - from:
    - namespaceSelector:
        matchLabels:
          name: ingress-nginx
    ports:
    - protocol: TCP
      port: 3000
  # Allow internal traffic
  - from:
    - podSelector: {}
    ports:
    - protocol: TCP
      port: 3000
    - protocol: TCP
      port: 9090
  egress:
  # Allow DNS
  - to:
    - namespaceSelector:
        matchLabels:
          name: kube-system
    ports:
    - protocol: UDP
      port: 53
  # Allow database access
  - to:
    - podSelector:
        matchLabels:
          app: postgres
    ports:
    - protocol: TCP
      port: 5432
  # Allow Redis access
  - to:
    - podSelector:
        matchLabels:
          app: redis
    ports:
    - protocol: TCP
      port: 6379
  # Allow external API calls (Movement Network)
  - to:
    - namespaceSelector: {}
    ports:
    - protocol: TCP
      port: 443
```

### 6.2 Pod Security Policy

```yaml
# kubernetes/pod-security-policy.yaml
apiVersion: pod-security-policy/v1beta1
kind: PodSecurityPolicy
metadata:
  name: agentxchange-psp
spec:
  privileged: false
  allowPrivilegeEscalation: false
  requiredDropCapabilities:
  - ALL
  volumes:
  - 'configMap'
  - 'emptyDir'
  - 'projected'
  - 'secret'
  - 'downwardAPI'
  runAsUser:
    rule: 'MustRunAsNonRoot'
  seLinux:
    rule: 'RunAsAny'
  fsGroup:
    rule: 'RunAsAny'
```

## 7. Disaster Recovery

### 7.1 Backup Strategy

```bash
#!/bin/bash
# scripts/backup.sh

# Database backup
pg_dump -Fc \
  -h $DATABASE_HOST \
  -U $DATABASE_USER \
  -d $DATABASE_NAME \
  > backup_$(date +%Y%m%d_%H%M%S).dump

# Upload to S3
aws s3 cp backup_*.dump \
  s3://agentxchange-backups/database/

# Redis snapshot
redis-cli --rdb /tmp/dump.rdb
aws s3 cp /tmp/dump.rdb \
  s3://agentxchange-backups/redis/dump_$(date +%Y%m%d_%H%M%S).rdb

# Cleanup old backups (keep last 30 days)
find /backups -name "backup_*.dump" -mtime +30 -delete
```

### 7.2 Recovery Procedures

```bash
#!/bin/bash
# scripts/restore.sh

BACKUP_FILE=$1

# Restore database
pg_restore -d $DATABASE_NAME \
  -h $DATABASE_HOST \
  -U $DATABASE_USER \
  --clean --if-exists \
  $BACKUP_FILE

# Verify data integrity
psql -h $DATABASE_HOST \
  -U $DATABASE_USER \
  -d $DATABASE_NAME \
  -c "SELECT COUNT(*) FROM agents;"
```

## 8. Scaling Strategy

### 8.1 Horizontal Pod Autoscaler

```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: api-server-hpa
  namespace: agentxchange
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: api-server
  minReplicas: 3
  maxReplicas: 20
  metrics:
  - type: Resource
    resource:
      name: cpu
      target:
        type: Utilization
        averageUtilization: 70
  behavior:
    scaleDown:
      stabilizationWindowSeconds: 300
      policies:
      - type: Percent
        value: 50
        periodSeconds: 60
    scaleUp:
      stabilizationWindowSeconds: 0
      policies:
      - type: Percent
        value: 100
        periodSeconds: 30
      - type: Pods
        value: 2
        periodSeconds: 30
```

### 8.2 Database Scaling

```
Read Replica Architecture:

Primary (Writer)          Replica 1 (Reader)          Replica 2 (Reader)
    [Write]                   [Read]                     [Read]
       |                         |                          |
       └────────────┬────────────┴──────────────────────────┘
                    │
              Automatic Failover
              (AWS Multi-AZ)
```

## 9. Environment-Specific Configurations

### 9.1 Development (.env.development)

```bash
NODE_ENV=development
PORT=3000
API_PREFIX=/api/v1

# Database
DATABASE_URL=postgresql://dev:dev@localhost:5432/agentxchange_dev

# Redis
REDIS_URL=redis://localhost:6379

# Blockchain
NETWORK=movement-testnet
RPC_URL=https://testnet.bardock.movementnetwork.xyz/v1
CHAIN_ID=84532

# x402
FACILITATOR_URL=http://localhost:9090
USDC_ADDRESS=0x036CbD53842c5426634e7929541eC2318f3dCF7e

# Features
CACHE_ENABLED=false
RATE_LIMIT_ENABLED=false
DEBUG=true
LOG_LEVEL=debug
```

### 9.2 Production (.env.production)

```bash
NODE_ENV=production
PORT=3000
API_PREFIX=/api/v1

# Database
DATABASE_HOST=postgres-agentxchange.xxx.us-east-1.rds.amazonaws.com
DATABASE_PORT=5432
DATABASE_NAME=agentxchange
DATABASE_USER=agentxchange_app
DATABASE_PASSWORD=${DATABASE_PASSWORD}

# Redis
REDIS_URL=rediss://agentxchange.xxx.use1.cache.amazonaws.com:6379

# Blockchain
NETWORK=movement-testnet
RPC_URL=https://testnet.bardock.movementnetwork.xyz/v1
CHAIN_ID=84532

# x402
FACILITATOR_URL=https://facilitator.agentxchange.ai
USDC_ADDRESS=0x036CbD53842c5426634e7929541eC2318f3dCF7e

# Features
CACHE_ENABLED=true
RATE_LIMIT_ENABLED=true
DEBUG=false
LOG_LEVEL=info

# Security
CORS_ORIGIN=https://agentxchange.ai
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=100
```

## 10. Deployment Commands

```bash
# Build and push images
make docker-build
make docker-push

# Deploy to Kubernetes
kubectl apply -f kubernetes/namespace.yaml
kubectl apply -f kubernetes/configmap.yaml
kubectl apply -f kubernetes/secret.yaml
kubectl apply -f kubernetes/api-deployment.yaml
kubectl apply -f kubernetes/facilitator-deployment.yaml

# Deploy smart contracts
movement move compile
movement move publish --named-addresses agentxchange=default

# Run database migrations
npm run db:migrate

# Verify deployment
kubectl get pods -n agentxchange
kubectl logs -f deployment/api-server -n agentxchange
```

## 11. References

- [Kubernetes Documentation](https://kubernetes.io/docs/)
- [AWS RDS Best Practices](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/CHAP_BestPractices.html)
- [Prometheus Monitoring](https://prometheus.io/docs/)
- [Docker BuildKit](https://docs.docker.com/build/buildkit/)
