# SIS Deployment Guide

## Table of Contents
1. [Prerequisites](#prerequisites)
2. [Environment Setup](#environment-setup)
3. [Docker Deployment](#docker-deployment)
4. [Kubernetes Deployment](#kubernetes-deployment)
5. [AWS Deployment](#aws-deployment)
6. [Monitoring Setup](#monitoring-setup)
7. [Backup and Recovery](#backup-and-recovery)
8. [Troubleshooting](#troubleshooting)

## Prerequisites

### Required Tools
- Docker 24.x+
- Docker Compose 2.x+
- kubectl 1.28+
- Helm 3.x+
- AWS CLI 2.x+ (for AWS deployment)
- Terraform 1.6+ (for IaC)

### Cloud Resources
- AWS Account with appropriate limits
- Domain name (for SSL certificates)
- Access to AWS services: EKS, RDS, ElastiCache, S3, Route53

## Environment Setup

### 1. Clone Repository
```bash
git clone https://github.com/yourorg/sis.git
cd sis
```

### 2. Environment Variables

Create `.env` files for each environment:

#### Production (.env.production)
```bash
# Database
DATABASE_URL=postgresql://user:pass@prod-db.cluster-xxx.us-east-1.rds.amazonaws.com:5432/sis

# Redis
REDIS_URL=redis://prod-cache.xxx.cache.amazonaws.com:6379

# RabbitMQ
RABBITMQ_URL=amqp://user:pass@prod-mq.xxx.mq.amazonaws.com:5672/

# JWT
JWT_SECRET=your-256-bit-secret-key-here
JWT_REFRESH_SECRET=your-refresh-secret-here

# Payments
STRIPE_SECRET_KEY=sk_live_...
STRIPE_PUBLISHABLE_KEY=pk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
PAYPAL_CLIENT_ID=...
PAYPAL_CLIENT_SECRET=...

# External APIs
ZOOM_CLIENT_ID=...
ZOOM_CLIENT_SECRET=...
ZOOM_ACCOUNT_ID=...
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...

# Storage
S3_BUCKET=sis-production-storage
S3_REGION=us-east-1
S3_ACCESS_KEY=...
S3_SECRET_KEY=...

# Email
SMTP_HOST=email-smtp.us-east-1.amazonaws.com
SMTP_PORT=587
SMTP_USERNAME=...
SMTP_PASSWORD=...
FROM_EMAIL=noreply@sis.edu

# SMS
TWILIO_ACCOUNT_SID=...
TWILIO_AUTH_TOKEN=...
TWILIO_PHONE_NUMBER=+1...

# Encryption
ENCRYPTION_KEY=your-32-byte-key-here

# Application
GIN_MODE=release
PORT=8080
BASE_URL=https://api.sis.edu
FRONTEND_URL=https://sis.edu
LOG_LEVEL=info
```

## Docker Deployment

### Local Development

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f backend
docker-compose logs -f frontend

# Scale services
docker-compose up -d --scale backend=3

# Stop all
docker-compose down
```

### Production Docker Deployment

```bash
# Build images
docker-compose -f docker-compose.prod.yml build

# Push to registry
docker-compose -f docker-compose.prod.yml push

# Deploy
docker-compose -f docker-compose.prod.yml up -d
```

## Kubernetes Deployment

### 1. Create Cluster (EKS)

```bash
# Using eksctl
eksctl create cluster \
  --name sis-production \
  --region us-east-1 \
  --version 1.29 \
  --nodegroup-name standard-workers \
  --node-type m6i.large \
  --nodes 3 \
  --nodes-min 3 \
  --nodes-max 10 \
  --managed

# Verify cluster
kubectl get nodes
```

### 2. Setup Namespace and Secrets

```bash
# Create namespace
kubectl apply -f infrastructure/k8s/namespace.yaml

# Create secrets
kubectl create secret generic sis-secrets \
  --from-literal=DATABASE_PASSWORD='...' \
  --from-literal=JWT_SECRET='...' \
  --from-literal=STRIPE_SECRET_KEY='...' \
  --from-literal=S3_ACCESS_KEY='...' \
  -n sis

# Verify
kubectl get secrets -n sis
```

### 3. Deploy Dependencies

```bash
# PostgreSQL
kubectl apply -f infrastructure/k8s/postgres.yaml

# Redis
kubectl apply -f infrastructure/k8s/redis.yaml

# RabbitMQ
kubectl apply -f infrastructure/k8s/rabbitmq.yaml

# Wait for pods
kubectl wait --for=condition=ready pod -l app=postgres -n sis --timeout=300s
kubectl wait --for=condition=ready pod -l app=redis -n sis --timeout=300s
kubectl wait --for=condition=ready pod -l app=rabbitmq -n sis --timeout=300s
```

### 4. Deploy Application

```bash
# ConfigMap
kubectl apply -f infrastructure/k8s/configmap.yaml

# Backend
kubectl apply -f infrastructure/k8s/backend-deployment.yaml

# Frontend
kubectl apply -f infrastructure/k8s/frontend-deployment.yaml

# Ingress
kubectl apply -f infrastructure/k8s/ingress.yaml

# Verify deployment
kubectl get pods -n sis
kubectl get svc -n sis
kubectl get ingress -n sis
```

### 5. Database Migrations

```bash
# Get backend pod name
BACKEND_POD=$(kubectl get pods -n sis -l app=sis-backend -o jsonpath='{.items[0].metadata.name}')

# Run migrations
kubectl exec -it $BACKEND_POD -n sis -- ./migrate up

# Or using job
kubectl apply -f - <<EOF
apiVersion: batch/v1
kind: Job
metadata:
  name: db-migration
  namespace: sis
spec:
  template:
    spec:
      containers:
      - name: migration
        image: sis/backend:latest
        command: ["./migrate", "up"]
        envFrom:
        - configMapRef:
            name: sis-config
        env:
        - name: DATABASE_PASSWORD
          valueFrom:
            secretKeyRef:
              name: sis-secrets
              key: DATABASE_PASSWORD
      restartPolicy: Never
EOF
```

## AWS Deployment

### Using Terraform

```bash
cd infrastructure/terraform

# Initialize
terraform init

# Plan
terraform plan -var="environment=production"

# Apply
terraform apply -var="environment=production"
```

### Manual AWS Setup

#### 1. VPC and Networking
```bash
# Create VPC
aws ec2 create-vpc --cidr-block 10.0.0.0/16

# Create subnets
aws ec2 create-subnet --vpc-id vpc-xxx --cidr-block 10.0.1.0/24 --availability-zone us-east-1a
aws ec2 create-subnet --vpc-id vpc-xxx --cidr-block 10.0.2.0/24 --availability-zone us-east-1b
aws ec2 create-subnet --vpc-id vpc-xxx --cidr-block 10.0.3.0/24 --availability-zone us-east-1c

# Create Internet Gateway
aws ec2 create-internet-gateway
aws ec2 attach-internet-gateway --internet-gateway-id igw-xxx --vpc-id vpc-xxx
```

#### 2. RDS PostgreSQL
```bash
# Create DB subnet group
aws rds create-db-subnet-group \
  --db-subnet-group-name sis-db-subnet \
  --db-subnet-group-description "SIS DB subnet group" \
  --subnet-ids '["subnet-xxx","subnet-yyy"]'

# Create database
aws rds create-db-instance \
  --db-instance-identifier sis-production \
  --db-instance-class db.r6g.xlarge \
  --engine postgres \
  --engine-version 16.1 \
  --allocated-storage 100 \
  --storage-type gp3 \
  --storage-encrypted \
  --master-username sis_admin \
  --master-user-password 'secure-password' \
  --vpc-security-group-ids sg-xxx \
  --db-subnet-group-name sis-db-subnet \
  --multi-az \
  --publicly-accessible false \
  --backup-retention-period 30 \
  --preferred-backup-window 03:00-04:00 \
  --enable-performance-insights \
  --enable-cloudwatch-logs-exports '["postgresql","upgrade"]' \
  --deletion-protection
```

#### 3. ElastiCache Redis
```bash
# Create subnet group
aws elasticache create-cache-subnet-group \
  --cache-subnet-group-name sis-redis \
  --cache-subnet-group-description "SIS Redis subnet group" \
  --subnet-ids '["subnet-xxx","subnet-yyy"]'

# Create Redis cluster
aws elasticache create-replication-group \
  --replication-group-id sis-redis \
  --replication-group-description "SIS Redis cluster" \
  --engine redis \
  --cache-node-type cache.r6g.large \
  --num-cache-clusters 2 \
  --automatic-failover-enabled \
  --multi-az-enabled \
  --cache-subnet-group-name sis-redis \
  --security-group-ids sg-xxx \
  --at-rest-encryption-enabled \
  --transit-encryption-enabled
```

#### 4. S3 Bucket
```bash
# Create bucket
aws s3 mb s3://sis-production-storage --region us-east-1

# Enable versioning
aws s3api put-bucket-versioning \
  --bucket sis-production-storage \
  --versioning-configuration Status=Enabled

# Enable encryption
aws s3api put-bucket-encryption \
  --bucket sis-production-storage \
  --server-side-encryption-configuration '{
    "Rules": [{
      "ApplyServerSideEncryptionByDefault": {
        "SSEAlgorithm": "AES256"
      }
    }]
  }'

# Block public access
aws s3api put-public-access-block \
  --bucket sis-production-storage \
  --public-access-block-configuration '{
    "BlockPublicAcls": true,
    "IgnorePublicAcls": true,
    "BlockPublicPolicy": true,
    "RestrictPublicBuckets": true
  }'
```

## Monitoring Setup

### Prometheus + Grafana

```bash
# Add Helm repos
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo add grafana https://grafana.github.io/helm-charts
helm repo update

# Install Prometheus
helm install prometheus prometheus-community/kube-prometheus-stack \
  --namespace monitoring \
  --create-namespace \
  --set prometheus.prometheusSpec.retention=30d \
  --set prometheus.prometheusSpec.storageSpec.volumeClaimTemplate.spec.resources.requests.storage=100Gi

# Install Grafana
helm install grafana grafana/grafana \
  --namespace monitoring \
  --set persistence.enabled=true \
  --set persistence.size=10Gi

# Get Grafana password
kubectl get secret --namespace monitoring grafana -o jsonpath="{.data.admin-password}" | base64 --decode

# Port forward
kubectl port-forward svc/grafana 3000:80 -n monitoring
```

### Application Monitoring

Deploy application metrics:
```bash
kubectl apply -f infrastructure/monitoring/prometheus-config.yaml
kubectl apply -f infrastructure/monitoring/grafana-dashboards.yaml
```

### Alerts

Configure alert channels:
```yaml
# alertmanager-config.yaml
global:
  slack_api_url: 'https://hooks.slack.com/services/...'
  smtp_smarthost: 'smtp.gmail.com:587'
  smtp_from: 'alerts@sis.edu'
  smtp_auth_username: 'alerts@sis.edu'
  smtp_auth_password: '...'

route:
  receiver: 'default'
  routes:
  - match:
      severity: critical
    receiver: 'pagerduty'
    continue: true
  - match:
      severity: warning
    receiver: 'slack'

receivers:
- name: 'default'
  slack_configs:
  - channel: '#alerts'

- name: 'pagerduty'
  pagerduty_configs:
  - service_key: '...'

- name: 'slack'
  slack_configs:
  - channel: '#warnings'
```

## Backup and Recovery

### Database Backups

```bash
# Automated (RDS)
# Already configured with 30-day retention

# Manual backup
aws rds create-db-snapshot \
  --db-instance-identifier sis-production \
  --db-snapshot-identifier sis-backup-$(date +%Y%m%d)

# Export to S3
aws rds start-export-task \
  --export-task-identifier sis-export-$(date +%Y%m%d) \
  --source-arn arn:aws:rds:us-east-1:account:snapshot:sis-backup-xxx \
  --s3-bucket-name sis-backups \
  --iam-role-arn arn:aws:iam::account:role/RDSExportRole
```

### Disaster Recovery

```bash
# Promote read replica
aws rds promote-read-replica \
  --db-instance-identifier sis-production-replica

# Restore from snapshot
aws rds restore-db-instance-from-db-snapshot \
  --db-instance-identifier sis-production-restored \
  --db-snapshot-identifier sis-backup-xxx \
  --db-instance-class db.r6g.xlarge

# Point-in-time recovery
aws rds restore-db-instance-to-point-in-time \
  --source-db-instance-identifier sis-production \
  --target-db-instance-identifier sis-production-pitr \
  --restore-time 2024-01-15T10:00:00Z
```

## Troubleshooting

### Common Issues

#### 1. Pods Not Starting
```bash
# Check events
kubectl get events -n sis --sort-by='.lastTimestamp'

# Check pod logs
kubectl logs -n sis deployment/sis-backend --previous

# Describe pod
kubectl describe pod -n sis <pod-name>
```

#### 2. Database Connection Issues
```bash
# Test connection from pod
kubectl exec -it <pod> -n sis -- pg_isready -h postgres -p 5432

# Check connection pool
kubectl exec -it <pod> -n sis -- psql -c "SELECT * FROM pg_stat_activity;"
```

#### 3. High Memory Usage
```bash
# Check top pods
kubectl top pods -n sis

# Check resource limits
kubectl get pods -n sis -o yaml | grep -A 5 resources

# Profile memory
go tool pprof http://localhost:8080/debug/pprof/heap
```

#### 4. Slow Queries
```bash
# Enable query logging
kubectl exec -it postgres-0 -n sis -- psql -c "
  ALTER SYSTEM SET log_min_duration_statement = 1000;
  SELECT pg_reload_conf();
"

# Check slow query log
kubectl logs -n sis postgres-0 | grep "duration:"
```

### Debug Commands

```bash
# Shell into pod
kubectl exec -it <pod> -n sis -- /bin/sh

# Port forward for debugging
kubectl port-forward svc/sis-backend 8080:80 -n sis

# Check network
kubectl run debug --rm -i --tty --image=nicolaka/netshoot -- /bin/bash

# View all resources
kubectl get all -n sis
```

### Performance Tuning

#### Database
```sql
-- Check slow queries
SELECT query, calls, mean_time, total_time
FROM pg_stat_statements
ORDER BY mean_time DESC
LIMIT 10;

-- Check missing indexes
SELECT schemaname, tablename, attname AS column,
       n_tup_read, n_tup_fetch, n_tup_insert, n_tup_update, n_tup_delete
FROM pg_stats
WHERE schemaname NOT IN ('pg_catalog', 'information_schema')
ORDER BY n_tup_read DESC;

-- Add indexes
CREATE INDEX CONCURRENTLY idx_students_school_id ON students(school_id);
CREATE INDEX CONCURRENTLY idx_attendance_date ON attendance(attendance_date);
```

#### Application
```bash
# Enable pprof profiling
export GIN_MODE=debug

# Generate CPU profile
curl http://localhost:8080/debug/pprof/profile?seconds=30 > cpu.prof
go tool pprof cpu.prof

# Generate heap profile
curl http://localhost:8080/debug/pprof/heap > heap.prof
go tool pprof heap.prof
```

### Health Checks

```bash
# API health
curl -f https://api.sis.edu/health

# Database health
kubectl exec -it postgres-0 -n sis -- pg_isready

# Redis health
kubectl exec -it redis-0 -n sis -- redis-cli ping

# RabbitMQ health
kubectl exec -it rabbitmq-0 -n sis -- rabbitmq-diagnostics ping
```

## Maintenance Windows

### Regular Maintenance Tasks

| Task | Frequency | Command/Script |
|------|-----------|----------------|
| Database vacuum | Weekly | `vacuumdb -z sis` |
| Log rotation | Daily | `logrotate -f /etc/logrotate.d/sis` |
| Certificate renewal | Monthly | `certbot renew` |
| Dependency updates | Monthly | `go get -u ./...` |
| Security patches | As needed | OS package updates |
| Backup verification | Monthly | Restore test |

### Maintenance Mode

```bash
# Enable maintenance mode
kubectl apply -f - <<EOF
apiVersion: v1
kind: ConfigMap
metadata:
  name: sis-config
  namespace: sis
data:
  MAINTENANCE_MODE: "true"
  MAINTENANCE_MESSAGE: "System under maintenance. Please try again later."
EOF

# Restart pods
kubectl rollout restart deployment/sis-backend -n sis
kubectl rollout restart deployment/sis-frontend -n sis

# Disable maintenance mode
kubectl patch configmap sis-config -n sis --type merge -p '{"data":{"MAINTENANCE_MODE":"false"}}'
```

## Support

For deployment issues:
- Check logs: `kubectl logs -n sis -l app=sis-backend`
- Documentation: https://docs.sis.edu/deployment
- Support: devops@sis.edu
