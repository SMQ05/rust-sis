# SIS - School Information System

A comprehensive, multi-tenant SaaS platform for educational institutions. Built with C++, React, and Kubernetes.

## 🚀 Features

### Core Modules
- **Multi-Tenant Architecture** - Schema-per-tenant isolation with complete data separation
- **Role-Based Access Control (RBAC)** - Granular permissions for 8+ user roles
- **Student Information System** - Complete student lifecycle management
- **Academic Management** - Courses, grades, attendance, assignments
- **Financial Management** - Tuition, invoicing, donations, fundraising
- **Health & Wellness** - Medical records, vaccinations, allergies
- **Library Management** - Catalog, circulation, digital resources
- **Cafeteria/POS** - Meal plans, POS transactions, nutritional tracking
- **Resource Booking** - Facility and equipment reservations

### Advanced Features
- **Real-time Notifications** - WebSocket-based with fallback (WhatsApp → SMS → Email → Push)
- **Video Conferencing Integration** - Zoom, Microsoft Teams, Webex
- **LMS Integration** - Google Classroom, Canvas, Moodle
- **Payment Processing** - Stripe and PayPal integration
- **Document Management** - OCR, virus scanning, S3 storage
- **Offline Desktop App** - Electron-based with SQLite sync
- **Analytics & Reporting** - Predictive analytics, custom reports

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        Client Layer                             │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌────────────────┐  │
│  │  Web App │  │Mobile App│  │Electron  │  │ Embedded Widget│  │
│  │ (React)  │  │(React Native)│(Desktop)│  │                │  │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └───────┬────────┘  │
└───────┼─────────────┼─────────────┼────────────────┼───────────┘
        │             │             │                │
        └─────────────┴─────────────┴────────────────┘
                          │
                    ┌─────┴─────┐
                    │  AWS ALB  │
                    │ (SSL/TLS) │
                    └─────┬─────┘
                          │
┌─────────────────────────┼─────────────────────────────────────┐
│                    Kubernetes Cluster                         │
│  ┌──────────────────────┼──────────────────────────────────┐  │
│  │               Ingress Controller                         │  │
│  │  ┌───────────────────┼──────────────────────────────┐   │  │
│  │  │              API Gateway (cpp-httplib)                │   │  │
│  │  │  ┌─────────────┬─────────────┬────────────────┐  │   │  │
│  │  │  │   Auth      │   RBAC      │    Tenancy     │  │   │  │
│  │  │  │ Middleware  │ Middleware  │   Middleware   │  │   │  │
│  │  │  └─────────────┴─────────────┴────────────────┘  │   │  │
│  │  └───────────────────────────────────────────────────┘   │  │
│  │                          │                               │  │
│  │  ┌──────────────┬────────┴────────┬──────────────────┐   │  │
│  │  │   Backend    │    Services     │   Workers        │   │  │
│  │  │   (C++)     │  ┌──────────┐   │  ┌────────────┐  │   │  │
│  │  │              │  │ WebSocket│   │  │Notification│  │   │  │
│  │  │              │  │   Hub    │   │  │  Worker    │  │   │  │
│  │  │              │  └──────────┘   │  └────────────┘  │   │  │
│  │  │              │  ┌──────────┐   │  ┌────────────┐  │   │  │
│  │  │              │  │ Document │   │  │  Finance   │  │   │  │
│  │  │              │  │ Processor│   │  │   Worker   │  │   │  │
│  │  │              │  └──────────┘   │  └────────────┘  │   │  │
│  │  └──────────────┴─────────────────┴──────────────────┘   │  │
│  └───────────────────────────────────────────────────────────┘  │
│                          │                                      │
│  ┌───────────────────────┼───────────────────────────────────┐  │
│  │                Data Layer                                  │  │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐   │  │
│  │  │PostgreSQL│  │  Redis   │  │RabbitMQ  │  │   S3     │   │  │
│  │  │(Primary) │  │ (Cache)  │  │(Queue)   │  │(Storage) │   │  │
│  │  └──────────┘  └──────────┘  └──────────┘  └──────────┘   │  │
│  └───────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

## 🛠️ Tech Stack

### Backend (C++)
- **C++17** - High-performance backend implementation
- **cpp-httplib** - HTTP web framework (header-only)
- **nlohmann/json** - JSON processing (header-only)
- **SQLite3** - Embedded database
- **OpenSSL** - Cryptography (JWT, PBKDF2)
- **CMake** - Build system

### Frontend
- **React 19** - UI framework
- **TypeScript** - Type safety
- **Material-UI (MUI)** - Component library
- **TanStack Query** - Server state management
- **Zustand** - Client state management
- **React Router** - Routing
- **Socket.io-client** - Real-time updates

### DevOps
- **Kubernetes** - Container orchestration
- **Docker** - Containerization
- **GitHub Actions** - CI/CD
- **Prometheus/Grafana** - Monitoring
- **AWS** - Cloud infrastructure
- **Terraform** - Infrastructure as Code

## 📁 Project Structure

```
.
├── backend/                  # C++ backend API
│   ├── src/
│   │   ├── main.cpp         # Entry point
│   │   ├── server.*         # HTTP server & routing
│   │   ├── database.*       # SQLite database layer
│   │   ├── auth.*           # Authentication (JWT, PBKDF2)
│   │   ├── models.h         # Data models
│   │   ├── handlers/        # REST API handlers
│   │   │   ├── auth_handler.*
│   │   │   ├── student_handler.*
│   │   │   ├── course_handler.*
│   │   │   ├── grade_handler.*
│   │   │   ├── attendance_handler.*
│   │   │   ├── finance_handler.*
│   │   │   ├── health_handler.*
│   │   │   ├── library_handler.*
│   │   │   ├── notification_handler.*
│   │   │   └── lead_handler.*
│   │   └── middleware/      # Auth & RBAC middleware
│   ├── include/             # Header-only dependencies
│   ├── tests/               # Unit & integration tests
│   └── CMakeLists.txt       # Build configuration
│
├── sis-web/                  # Main React frontend
│   ├── src/
│   │   ├── components/      # React components by role
│   │   ├── hooks/           # Custom hooks
│   │   ├── pages/           # Dashboard pages
│   │   ├── router/          # Route definitions
│   │   ├── services/        # API services
│   │   ├── stores/          # Zustand stores
│   │   └── types/           # TypeScript types
│   └── cypress/             # E2E tests
│
├── frontend/                 # Legacy admissions frontend
├── desktop/                  # Electron desktop app
├── infrastructure/           # DevOps configurations
│   ├── k8s/                 # Kubernetes manifests
│   ├── ci-cd/               # CI/CD pipelines
│   └── monitoring/          # Prometheus/Grafana
├── docs/                     # Documentation
└── scripts/                  # Utility scripts
```

## 🚀 Quick Start

### Prerequisites
- C++17 compiler (GCC 9+, Clang 10+)
- CMake 3.16+
- OpenSSL development libraries
- SQLite3 development libraries
- Node.js 20+
- Docker & Docker Compose (optional, for Redis/RabbitMQ)
- kubectl (for Kubernetes deployment)

### Local Development

1. **Clone the repository**
```bash
git clone https://github.com/yourorg/sis.git
cd sis
```

2. **Install C++ dependencies (Ubuntu/Debian)**
```bash
sudo apt-get install build-essential cmake libssl-dev libsqlite3-dev
```

3. **Build and run backend**
```bash
cd backend
mkdir build && cd build
cmake ..
make -j$(nproc)
./sis_server
```

4. **Setup frontend**
```bash
cd sis-web
npm install
npm run dev
```

5. **Access the application**
- Frontend: http://localhost:5173
- Backend API: http://localhost:8080
- Health check: http://localhost:8080/health

## 📊 API Documentation

### Authentication
```bash
# Login
POST /api/v1/auth/login
{
  "email": "user@school.edu",
  "password": "password"
}

# Response
{
  "token": "eyJhbGc...",
  "refresh_token": "eyJhbGc...",
  "user": {
    "id": "...",
    "email": "user@school.edu",
    "role": "teacher",
    "tenant_id": "..."
  }
}
```

### Key Endpoints

| Endpoint | Method | Description | Roles |
|----------|--------|-------------|-------|
| `/api/v1/auth/login` | POST | Login | Public |
| `/api/v1/auth/register` | POST | Register | Public |
| `/api/v1/students` | GET | List students | All |
| `/api/v1/students` | POST | Create student | admin, institute_owner |
| `/api/v1/courses` | GET/POST | Course management | All / admin, teacher |
| `/api/v1/grades` | GET | Get gradebook entries | All |
| `/api/v1/grades` | POST | Create grade entry | teacher |
| `/api/v1/attendance` | GET/POST | Attendance tracking | All / teacher |
| `/api/v1/invoices` | GET/POST | Invoice management | All / admin |
| `/api/v1/payments` | GET/POST | Payment processing | All |
| `/api/v1/health-records` | GET/POST | Student health records | All / admin, teacher |
| `/api/v1/library/books` | GET/POST | Library catalog | All / admin |
| `/api/v1/library/checkouts` | GET/POST | Book checkouts | All / admin, teacher |
| `/api/v1/notifications` | GET/POST | Notifications | All / admin |
| `/api/v1/leads` | GET/POST | Admission leads | admin, institute_owner |
| `/api/v1/schools` | GET/POST | School management | All / business_owner |

See [API Documentation](docs/api.md) for complete reference.

## 🏗️ Deployment

### Kubernetes Deployment

1. **Create namespace and secrets**
```bash
kubectl apply -f infrastructure/k8s/namespace.yaml
kubectl create secret generic sis-secrets \
  --from-literal=DATABASE_PASSWORD=... \
  --from-literal=JWT_SECRET=... \
  -n sis
```

2. **Deploy services**
```bash
kubectl apply -f infrastructure/k8s/
```

3. **Verify deployment**
```bash
kubectl get pods -n sis
kubectl get svc -n sis
```

### Production Checklist

- [ ] Enable HTTPS with valid SSL certificates
- [ ] Configure external database (RDS/Cloud SQL)
- [ ] Setup Redis cluster (ElastiCache/Memorystore)
- [ ] Configure RabbitMQ cluster
- [ ] Setup S3 bucket for document storage
- [ ] Configure backup and disaster recovery
- [ ] Enable monitoring and alerting
- [ ] Configure rate limiting and DDoS protection
- [ ] Setup log aggregation
- [ ] Enable audit logging
- [ ] Configure MFA for admin accounts

## 📈 Monitoring

### Metrics
- **Application**: Request rate, error rate, latency
- **Database**: Connections, query time, cache hit ratio
- **Infrastructure**: CPU, memory, disk usage
- **Business**: Active users, enrollments, payments

### Alerts
- High error rate (>5%)
- High latency (p95 > 2s)
- Pod crash looping
- Database connection errors
- Disk space low (<10%)
- SSL certificate expiry (<30 days)

Access dashboards:
- Grafana: https://grafana.sis.edu
- Prometheus: https://prometheus.sis.edu

## 🔒 Security

### Authentication & Authorization
- JWT-based authentication with HMAC-SHA256
- Role-based access control (RBAC) with 7 user roles
- PBKDF2-SHA256 password hashing with random salts
- Constant-time token comparison (timing attack safe)

### Data Protection
- Encrypted API keys and secrets
- Row-level security in PostgreSQL
- PII encryption at rest
- HTTPS/TLS for all communications
- SOC 2 and GDPR compliance features

### Audit & Compliance
- Comprehensive audit logging
- Immutable audit trail
- Data retention policies
- GDPR data export/deletion

## 🧪 Testing

### Backend Tests
```bash
cd backend/build
./sis_tests
```

### Frontend Tests
```bash
cd sis-web
npm run test
npm run test:e2e
```

### Load Testing
```bash
cd backend/tests/load
k6 run load-test.js
```

## 📚 Documentation

- [Architecture](docs/architecture.md)
- [API Reference](docs/api.md)
- [Deployment Guide](docs/deployment.md)
- [RBAC Matrix](docs/rbac-matrix.md)
- [Database Schema](docs/database.md)
- [Development Guide](docs/development.md)

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Coding Standards
- C++: Follow C++ Core Guidelines, use C++17 features
- TypeScript: Follow [Google TypeScript Style Guide](https://google.github.io/styleguide/tsguide.html)
- All code must pass linting and tests
- Maintain >80% test coverage

## 📄 License

This project is licensed under the MIT License - see [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- [cpp-httplib](https://github.com/yhirose/cpp-httplib)
- [nlohmann/json](https://github.com/nlohmann/json)
- [SQLite](https://www.sqlite.org/)
- [OpenSSL](https://www.openssl.org/)
- [React](https://reactjs.org/)
- [Material-UI](https://mui.com/)
- [Prometheus](https://prometheus.io/)
- [Grafana](https://grafana.com/)

## 📞 Support

- Documentation: https://docs.sis.edu
- Issues: https://github.com/yourorg/sis/issues
- Email: support@sis.edu

---

Made with ❤️ for education
