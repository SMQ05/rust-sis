# SIS Architecture Documentation

## Table of Contents
1. [Overview](#overview)
2. [System Architecture](#system-architecture)
3. [Data Architecture](#data-architecture)
4. [Security Architecture](#security-architecture)
5. [Integration Architecture](#integration-architecture)
6. [Deployment Architecture](#deployment-architecture)

## Overview

The School Information System (SIS) is a cloud-native, multi-tenant SaaS platform designed to serve educational institutions from small private schools to large university systems. The architecture follows modern cloud-native principles including microservices decomposition, containerization, and infrastructure as code.

## System Architecture

### High-Level Design

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              CLIENT LAYER                                    │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐ │
│  │   Web App   │  │  Mobile App │  │   Desktop   │  │  Embedded Widget    │ │
│  │   (React)   │  │(React Native)│  │ (Electron)  │  │  (Prospective Form) │ │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘  └──────────┬──────────┘ │
└─────────┼────────────────┼────────────────┼────────────────────┼────────────┘
          │                │                │                    │
          └────────────────┴────────────────┴────────────────────┘
                                   │
                         ┌─────────┴─────────┐
                         │   CDN (CloudFront)│
                         └─────────┬─────────┘
                                   │
┌──────────────────────────────────┼──────────────────────────────────────────┐
│                          API GATEWAY LAYER                                   │
│  ┌───────────────────────────────┴────────────────────────────────────────┐ │
│  │                    AWS Application Load Balancer                        │ │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐   │ │
│  │  │  Rate Limit │  │   WAF/DDoS  │  │  SSL/TLS    │  │  Logging    │   │ │
│  │  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘   │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
└──────────────────────────────────┬──────────────────────────────────────────┘
                                   │
┌──────────────────────────────────┼──────────────────────────────────────────┐
│                          KUBERNETES CLUSTER                                  │
│  ┌───────────────────────────────┼────────────────────────────────────────┐ │
│  │                          Ingress Controller                             │ │
│  └───────────────────────────────┼────────────────────────────────────────┘ │
│                                  │                                           │
│  ┌───────────────────────────────┴────────────────────────────────────────┐ │
│  │                         API Gateway Service                             │ │
│  │  ┌───────────────┐  ┌───────────────┐  ┌───────────────────────────┐   │ │
│  │  │    Auth       │  │    RBAC       │  │      Tenant Resolution    │   │ │
│  │  │  Middleware   │  │  Middleware   │  │       Middleware          │   │ │
│  │  │  - JWT Auth   │  │  - Casbin     │  │  - Subdomain extraction   │   │ │
│  │  │  - Rate Limit │  │  - Hierarchy  │  │  - DB routing             │   │ │
│  │  │  - API Keys   │  │  - Delegation │  │  - Feature flags          │   │ │
│  │  └───────────────┘  └───────────────┘  └───────────────────────────┘   │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
│                                                                             │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │                         Microservices Layer                            │ │
│  │                                                                        │ │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌────────────┐ │ │
│  │  │   Student    │  │   Academic   │  │   Finance    │  │  Health    │ │ │
│  │  │   Service    │  │   Service    │  │   Service    │  │  Service   │ │ │
│  │  │              │  │              │  │              │  │            │ │ │
│  │  │ - Enrollment │  │ - Courses    │  │ - Invoicing  │  │ - Records  │ │ │
│  │  │ - Demographics│ │ - Grades     │  │ - Payments   │  │ - Vaccines │ │ │
│  │  │ - Documents  │  │ - Attendance │  │ - Donations  │  │ - Allergies│ │ │
│  │  └──────────────┘  └──────────────┘  └──────────────┘  └────────────┘ │ │
│  │                                                                        │ │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌────────────┐ │ │
│  │  │  Admission   │  │   Library    │  │  Cafeteria   │  │ Resources  │ │ │
│  │  │   Service    │  │   Service    │  │   Service    │  │  Service   │ │ │
│  │  └──────────────┘  └──────────────┘  └──────────────┘  └────────────┘ │ │
│  │                                                                        │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
│                                                                             │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │                      Supporting Services                               │ │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌────────────┐ │ │
│  │  │ Notification │  │   Document   │  │   Payment    │  │   Sync     │ │ │
│  │  │   Service    │  │   Service    │  │   Service    │  │  Service   │ │ │
│  │  │  - Email     │  │  - OCR       │  │  - Stripe    │  │  - Offline │ │ │
│  │  │  - SMS       │  │  - Virus Scan│  │  - PayPal    │  │  - Conflict│ │ │
│  │  │  - WhatsApp  │  │  - S3 Store  │  │  - Webhooks  │  │  - Resolve │ │ │
│  │  └──────────────┘  └──────────────┘  └──────────────┘  └────────────┘ │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Service Communication

#### Synchronous (REST/gRPC)
- Client to API Gateway
- API Gateway to Microservices
- Internal service-to-service (gRPC for performance)

#### Asynchronous (Message Queue)
- Notifications (RabbitMQ)
- Document processing
- Report generation
- Background jobs

#### Real-time (WebSocket)
- Live attendance updates
- Grade notifications
- Chat messages
- Dashboard updates

## Data Architecture

### Multi-Tenancy Strategy

**Schema-per-Tenant** approach chosen for:
- Strong data isolation
- Compliance requirements
- Independent backups
- Custom schema migrations per tenant

```
┌─────────────────────────────────────────────────────────────┐
│                     PostgreSQL Cluster                       │
│                                                              │
│  ┌─────────────────────────────────────────────────────────┐│
│  │                    Shared Schema                        ││
│  │  ┌─────────────┐  ┌─────────────┐  ┌────────────────┐  ││
│  │  │   tenants   │  │  users      │  │  audit_logs    │  ││
│  │  │             │  │  (auth)     │  │                │  ││
│  │  └─────────────┘  └─────────────┘  └────────────────┘  ││
│  └─────────────────────────────────────────────────────────┘│
│                                                              │
│  ┌─────────────────────────────────────────────────────────┐│
│  │              Tenant-Specific Schemas                    ││
│  │                                                         ││
│  │  Schema: tenant_abc123                                  ││
│  │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐   ││
│  │  │ students │ │ courses  │ │ grades   │ │ attendance│   ││
│  │  └──────────┘ └──────────┘ └──────────┘ └──────────┘   ││
│  │                                                         ││
│  │  Schema: tenant_def456                                  ││
│  │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐   ││
│  │  │ students │ │ courses  │ │ grades   │ │ attendance│   ││
│  │  └──────────┘ └──────────┘ └──────────┘ └──────────┘   ││
│  │                                                         ││
│  └─────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────┘
```

### Data Model

See [Database Schema](database.md) for detailed ER diagrams.

Key entities:
- **Tenant** - Top-level organization
- **School** - Educational institution
- **Campus** - Physical location
- **User** - Any system user (role-based)
- **Student** - Enrolled learner
- **Course** - Academic course
- **Class** - Course section
- **Enrollment** - Student-class link
- **Grade** - Academic performance
- **Attendance** - Attendance records

### Caching Strategy

```
┌─────────────────────────────────────────────────────────────┐
│                       Redis Cluster                          │
│                                                              │
│  Layer 1: Application Cache (TTL: 5 minutes)                │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐  │
│  │ User Sessions│  │ API Rate    │  │ Tenant Config       │  │
│  │             │  │ Limits      │  │                     │  │
│  └─────────────┘  └─────────────┘  └─────────────────────┘  │
│                                                              │
│  Layer 2: Data Cache (TTL: 1 hour)                          │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐  │
│  │ Student     │  │ Course      │  │ Grade Statistics    │  │
│  │ Profiles    │  │ Catalog     │  │                     │  │
│  └─────────────┘  └─────────────┘  └─────────────────────┘  │
│                                                              │
│  Layer 3: Computed Cache (TTL: 24 hours)                    │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐  │
│  │ Dashboard   │  │ Reports     │  │ Analytics           │  │
│  │ Data        │  │             │  │                     │  │
│  └─────────────┘  └─────────────┘  └─────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

## Security Architecture

### Authentication Flow

```
┌─────────┐     ┌─────────────┐     ┌─────────────┐     ┌──────────┐
│  Client │────▶│  API Gateway │────▶│  Auth Service│────▶│  Redis   │
└─────────┘     └─────────────┘     └─────────────┘     └──────────┘
     │                  │                   │                  │
     │ 1. POST /login   │                   │                  │
     │─────────────────▶│                   │                  │
     │                  │ 2. Validate creds │                  │
     │                  │──────────────────▶│                  │
     │                  │                   │ 3. Check session │
     │                  │                   │─────────────────▶│
     │                  │ 4. Return tokens  │                  │
     │                  │◀──────────────────│                  │
     │ 5. Return JWT    │                   │                  │
     │◀─────────────────│                   │                  │
     │                  │                   │                  │
     │ 6. API Request + Bearer Token       │                  │
     │────────────────────────────────────▶│                  │
     │                  │ 7. Validate JWT   │                  │
     │                  │──────────────────▶│                  │
     │                  │ 8. Return claims  │                  │
     │                  │◀──────────────────│                  │
     │ 9. Return data   │                   │                  │
     │◀─────────────────│                   │                  │
```

### RBAC Implementation

**Role Hierarchy:**
```
Business Owner (6)
    ↓
Campus Head (5)
    ↓
Institute Owner (4)
    ↓
Admin (3)
    ↓
Teacher (2)
    ↓
Parent (1)
    ↓
Student (0)
```

**Permission Matrix:**

| Resource | Business Owner | Campus Head | Institute Owner | Admin | Teacher | Parent | Student |
|----------|----------------|-------------|-----------------|-------|---------|--------|---------|
| Tenants | CRUD | - | - | - | - | - | - |
| Schools | CRUD | R | - | - | - | - | - |
| Users | CRUD | - | CRU | CRU | - | - | - |
| Students | R | R | CRU | CRU | RU | R(children) | R(self) |
| Grades | R | R | R | R | CRU | R(children) | R(self) |
| Attendance | R | R | R | R | CRU | R(children) | R(self) |
| Fees | R | R | CR | CR | - | R | R |

### Data Protection

1. **Encryption at Rest**
   - Database: AES-256
   - S3: Server-side encryption
   - Secrets: AWS KMS

2. **Encryption in Transit**
   - TLS 1.3 for all communications
   - mTLS for service-to-service

3. **PII Handling**
   - Field-level encryption for SSN, etc.
   - Tokenization for payment data
   - Audit logging for all PII access

## Integration Architecture

### External Integrations

```
┌────────────────────────────────────────────────────────────────┐
│                      SIS Platform                               │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                  Integration Gateway                      │  │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐   │  │
│  │  │   OAuth2     │  │   API Keys   │  │   Webhooks   │   │  │
│  │  │   Handler    │  │   Handler    │  │   Handler    │   │  │
│  │  └──────────────┘  └──────────────┘  └──────────────┘   │  │
│  └──────────────────────────────────────────────────────────┘  │
└──────────────────────────┬─────────────────────────────────────┘
                           │
        ┌──────────────────┼──────────────────┐
        │                  │                  │
┌───────▼──────┐  ┌────────▼────────┐  ┌─────▼──────┐
│  LMS/LTI     │  │  Communication  │  │  Payment   │
│              │  │                 │  │            │
│ • Google     │  │ • Zoom          │  │ • Stripe   │
│   Classroom  │  │ • Teams         │  │ • PayPal   │
│ • Canvas     │  │ • Webex         │  │            │
│ • Moodle     │  │ • WhatsApp      │  │            │
│ • Blackboard │  │ • SMS           │  │            │
└──────────────┘  └─────────────────┘  └────────────┘
```

### Integration Patterns

1. **Webhook-based** - Real-time event delivery
2. **Polling** - Periodic data sync
3. **Event-driven** - Message queue integration
4. **API Proxy** - Direct API passthrough

## Deployment Architecture

### Infrastructure

```
┌──────────────────────────────────────────────────────────────────────┐
│                            AWS Cloud                                  │
│                                                                        │
│  ┌────────────────────────────────────────────────────────────────┐  │
│  │                        VPC (10.0.0.0/16)                        │  │
│  │                                                                │  │
│  │  ┌──────────────────────────────────────────────────────────┐  │  │
│  │  │                    Public Subnets                         │  │  │
│  │  │  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐ │  │  │
│  │  │  │   NAT    │  │   ALB    │  │  Bastion │  │  VPN     │ │  │  │
│  │  │  │ Gateway  │  │          │  │   Host   │  │  Gateway │ │  │  │
│  │  │  └──────────┘  └──────────┘  └──────────┘  └──────────┘ │  │  │
│  │  │  Availability Zone A     Availability Zone B            │  │  │
│  │  └──────────────────────────────────────────────────────────┘  │  │
│  │                                                                │  │
│  │  ┌──────────────────────────────────────────────────────────┐  │  │
│  │  │                   Private Subnets                         │  │  │
│  │  │                                                           │  │  │
│  │  │  ┌────────────────────────────────────────────────────┐  │  │  │
│  │  │  │              EKS Cluster (Kubernetes)               │  │  │  │
│  │  │  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐ │  │  │  │
│  │  │  │  │  Node Group │  │  Node Group │  │  Node Group │ │  │  │  │
│  │  │  │  │  (System)   │  │  (General)  │  │  (Compute)  │ │  │  │  │
│  │  │  │  │  t3.medium  │  │  m6i.large  │  │  c6i.xlarge │ │  │  │  │
│  │  │  │  └─────────────┘  └─────────────┘  └─────────────┘ │  │  │  │
│  │  │  └────────────────────────────────────────────────────┘  │  │  │
│  │  │                                                           │  │  │
│  │  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐  │  │  │
│  │  │  │    RDS      │  │  ElastiCache│  │    MSK          │  │  │  │
│  │  │  │ PostgreSQL  │  │   (Redis)   │  │  (Kafka/Rabbit) │  │  │  │
│  │  │  │  Multi-AZ   │  │   Cluster   │  │                 │  │  │  │
│  │  │  └─────────────┘  └─────────────┘  └─────────────────┘  │  │  │
│  │  └──────────────────────────────────────────────────────────┘  │  │
│  │                                                                │  │
│  │  ┌──────────────────────────────────────────────────────────┐  │  │
│  │  │                  Data Subnets                             │  │  │
│  │  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐      │  │  │
│  │  │  │     S3      │  │  EFS        │  │  Backup     │      │  │  │
│  │  │  │  Buckets    │  │  (Shared    │  │  Vault      │      │  │  │
│  │  │  │             │  │   Storage)  │  │             │      │  │  │
│  │  │  └─────────────┘  └─────────────┘  └─────────────┘      │  │  │
│  │  └──────────────────────────────────────────────────────────┘  │  │
│  │                                                                │  │
│  └────────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────┘
```

### High Availability

- **Multi-AZ deployment** across 3 availability zones
- **Auto-scaling** based on CPU/memory/custom metrics
- **Database replication** with automatic failover
- **Circuit breakers** for external dependencies
- **Health checks** with automatic pod replacement

### Disaster Recovery

- **RPO**: 15 minutes (continuous backup)
- **RTO**: 30 minutes (automated failover)
- **Backups**: Daily full, hourly incremental
- **Replication**: Cross-region for critical data
- **Testing**: Monthly DR drills

## Performance Characteristics

### Expected Performance

| Metric | Target | Peak |
|--------|--------|------|
| API Response Time (p95) | < 200ms | < 500ms |
| Page Load Time | < 2s | < 3s |
| Database Query Time (p95) | < 50ms | < 100ms |
| Concurrent Users | 1,000 | 10,000 |
| Throughput | 1,000 req/s | 5,000 req/s |
| Availability | 99.9% | 99.95% |

### Scalability

- **Horizontal**: Pod auto-scaling (3-20 replicas)
- **Database**: Read replicas for query scaling
- **Caching**: Redis cluster for session/data caching
- **CDN**: Static asset delivery
- **Queue**: RabbitMQ cluster for async processing
