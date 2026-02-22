# GoComet Ride Hailing Application - High Level Design (HLD)

## 1. System Overview

GoComet Ride Hailing is a multi-tenant, multi-region ride-hailing platform designed to handle:
- Real-time driver location updates (200k updates/sec)
- Rider requests (10k requests/min)
- Driver-rider matching within 1s p95 latency
- Trip lifecycle management
- Payments via external PSPs

## 2. Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              CLIENT LAYER                                    │
│  ┌──────────────────┐    ┌──────────────────┐    ┌──────────────────┐      │
│  │   Rider App      │    │   Driver App     │    │   Admin Portal   │      │
│  │   (React)        │    │   (React)        │    │   (React)        │      │
│  └────────┬─────────┘    └────────┬─────────┘    └────────┬─────────┘      │
└───────────┼───────────────────────┼───────────────────────┼────────────────┘
            │                       │                       │
            └───────────────────────┴───────────────────────┘
                                    │
                            ┌───────▼───────┐
                            │   API Gateway  │
                            │   (Express)    │
                            └───────┬───────┘
                                    │
┌───────────────────────────────────┼─────────────────────────────────────────┐
│                           SERVICE LAYER                                      │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐             │
│  │  Ride Service   │  │ Driver Service  │  │ Payment Service │             │
│  └────────┬────────┘  └────────┬────────┘  └────────┬────────┘             │
│           │                    │                    │                       │
│  ┌────────▼────────┐  ┌────────▼────────┐  ┌────────▼────────┐             │
│  │ Matching Engine │  │ Location Tracker│  │  PSP Gateway    │             │
│  └─────────────────┘  └─────────────────┘  └─────────────────┘             │
└──────────────────────────────────────────────────────────────────────────────┘
                                    │
┌───────────────────────────────────┼─────────────────────────────────────────┐
│                          DATA LAYER                                          │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐             │
│  │   PostgreSQL    │  │     Redis       │  │   Socket.io     │             │
│  │ (Transactional) │  │   (Caching &    │  │  (Real-time     │             │
│  │                 │  │   Geospatial)   │  │   Updates)      │             │
│  └─────────────────┘  └─────────────────┘  └─────────────────┘             │
└──────────────────────────────────────────────────────────────────────────────┘
```

## 3. Core Components

### 3.1 API Gateway (Express.js)
- RESTful API endpoints
- Request validation and routing
- Rate limiting (1000 req/min per IP)
- Helmet for security headers
- CORS configuration
- Compression middleware

### 3.2 Ride Service
- Create ride requests
- Manage ride lifecycle states
- Fare calculation with surge pricing
- Idempotency support for duplicate requests

### 3.3 Driver Service
- Real-time location updates
- Availability management
- Driver-rider matching algorithm
- Geospatial queries

### 3.4 Payment Service
- Payment processing via mock PSP
- Transaction management
- Refund handling
- Idempotency for payment retries

### 3.5 Matching Engine
- Geospatial driver lookup using Redis GEO
- Tier-based filtering
- Region-based surge pricing
- Assignment timeout handling

## 4. Data Flow

### 4.1 Ride Request Flow
```
Rider → API Gateway → Ride Service → Matching Engine → Redis (Geo Search)
                                                        ↓
                                        PostgreSQL (Create Ride) ← Matching Engine
                                                ↓
                                        Socket.io → Rider (Status Update)
```

### 4.2 Driver Location Update Flow
```
Driver → API Gateway → Driver Service → PostgreSQL (Update)
                                      → Redis (Geo Add)
                                      → Socket.io (Broadcast)
```

## 5. Scalability Design

### 5.1 Horizontal Scaling
- Stateless API servers behind load balancer
- Connection pooling for PostgreSQL
- Redis cluster for distributed caching

### 5.2 Database Sharding Strategy
- Region-based sharding for PostgreSQL
- Read replicas for reporting queries
- Write to primary, read from replicas

### 5.3 Caching Strategy
- Redis for driver locations (TTL: 60s)
- Redis for ride caching (TTL: 300s)
- Cache invalidation on status updates

## 6. Performance Targets

| Metric | Target |
|--------|--------|
| API Response Time (p95) | < 500ms |
| Driver Matching Time | < 1s |
| Location Update Throughput | 200k/sec |
| Ride Request Throughput | 10k/min |
| Database Query Time | < 50ms |

## 7. Technology Stack

| Layer | Technology |
|-------|------------|
| Frontend | React + Vite |
| Backend | Node.js + Express + TypeScript |
| Database | PostgreSQL 15 |
| Cache | Redis 7 |
| Real-time | Socket.io |
| Monitoring | New Relic |
| Container | Docker Compose |

## 8. Security Considerations

- Input validation with Zod schemas
- Rate limiting per IP
- Helmet.js for security headers
- CORS whitelist
- SQL injection prevention via parameterized queries
- Idempotency keys for duplicate prevention
