# GoComet Ride Hailing Application

A multi-tenant, multi-region ride-hailing system with real-time driver-rider matching. Built as an SDE-2 assignment by **Rupesh Prajapati** for GoComet.

## Features

- Real-time driver location updates via WebSocket
- Driver-rider automatic matching within 5km radius
- Trip lifecycle management (pending → searching → driver_assigned → driver_arriving → in_progress → payment_pending)
- Dynamic fare calculation with surge pricing
- Payment processing via PSP integration
- Live updates via Socket.io
- Horizontal scaling with Redis adapter for WebSocket

## Tech Stack

- **Backend**: Node.js + Express + TypeScript
- **Frontend**: React + Vite + TypeScript
- **Database**: PostgreSQL 15
- **Cache**: Redis 7 (caching + geo-queries + socket.io adapter)
- **Real-time**: Socket.io with Redis adapter
- **Monitoring**: New Relic

## Quick Start

### Prerequisites

- Docker and Docker Compose
- Node.js 18+ (for local development)

### 1. Start Infrastructure

```bash
docker-compose up -d
```

This starts PostgreSQL and Redis containers.

### 2. Configure Backend

```bash
cd backend
cp .env.example .env
# Edit .env with your New Relic license key (optional)
npm install
```

### 3. Start Backend

```bash
npm run dev
```

Backend runs on http://localhost:3000

### 4. Build Frontend

```bash
cd ../frontend
npm install
npm run build
```

### 5. Serve Frontend

```bash
npx serve -s dist -p 5176
```

Frontend runs on http://localhost:5176

## API Endpoints

### Rides

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /v1/rides | Create a ride request |
| GET | /v1/rides/:id | Get ride status |
| GET | /v1/rides/rider/:riderId | Get rides by rider |
| GET | /v1/rides/driver/:driverId | Get rides by driver |
| POST | /v1/rides/:id/cancel | Cancel a ride |
| POST | /v1/rides/:id/accept | Accept ride (driver) |
| POST | /v1/rides/:id/start | Start trip |
| POST | /v1/trips/:id/end | End trip and calculate fare |

### Drivers

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /v1/drivers/:id/location | Update driver location |
| GET | /v1/drivers/:id | Get driver info |
| GET | /v1/drivers/user/:userId | Get driver by user ID |
| PATCH | /v1/drivers/:id/availability | Toggle availability |
| POST | /v1/drivers | Create driver |
| GET | /v1/drivers/available | List available drivers |

### Users

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /v1/users | Create user |
| GET | /v1/users/:id | Get user by ID |
| GET | /v1/users/email/:email | Get user by email |

### Payments

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /v1/payments | Process payment |

## Project Structure

```
.
├── backend/
│   ├── src/
│   │   ├── controllers/      # Request handlers
│   │   ├── services/       # Business logic (ride, driver, user, payment)
│   │   ├── routes/          # API routes
│   │   ├── middleware/      # Error handling, validation
│   │   ├── config/          # Database & Redis config
│   │   ├── types/           # TypeScript interfaces
│   │   ├── utils/           # Validation (Zod), helpers
│   │   └── __tests__/       # Unit tests
│   ├── init.sql             # Database schema
│   ├── newrelic.ts         # New Relic config
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── src/
│   │   ├── components/      # React components (RideForm, RideStatus, DriverPanel)
│   │   ├── hooks/           # Custom hooks (useSocket, useRideUpdates)
│   │   ├── types/           # TypeScript interfaces
│   │   └── utils/           # API utilities
│   ├── dist/                # Built production files
│   ├── package.json
│   └── vite.config.ts
├── k8s.yaml                # Kubernetes deployment configuration
├── docker-compose.yml       # Docker services (PostgreSQL, Redis)
└── README.md
```

## Ride Flow

1. **Rider** creates ride request (pickup, destination, tier, payment)
2. **System** finds nearby available drivers (5km radius) using Redis GEO
3. **System** auto-assigns driver and updates status to `driver_assigned`
4. **Driver** receives notification and clicks "Accept"
5. **Status** changes to `driver_arriving`
6. **Driver** clicks "Start Trip" → `in_progress`
7. **Driver** clicks "End Trip" → `payment_pending`, fare calculated
8. **Payment** processed via PSP

## Configuration

### Environment Variables

```env
PORT=3000
DB_HOST=localhost
DB_PORT=5432
DB_NAME=ridehailing
DB_USER=ridehailing
DB_PASSWORD=ridehailing123
REDIS_URL=redis://localhost:6379
FRONTEND_URL=http://localhost:5173
NEW_RELIC_APP_NAME=GoComet Ride Hailing
NEW_RELIC_LICENSE_KEY=your-license-key
```

## Scale Requirements

The system is designed to handle:
- ~100k drivers
- ~10k ride requests/min
- ~200k location updates/sec

## Performance Optimizations

1. **Database Indexing**: Strategic indexes on frequently queried columns
2. **Redis Caching**: Driver locations and ride data cached
3. **Geospatial Queries**: Redis GEO for fast driver lookup (5km radius)
4. **Connection Pooling**: PostgreSQL connection pool (max 20)
5. **Rate Limiting**: 1000 requests/min per IP
6. **Compression**: gzip compression for responses
7. **WebSocket Scaling**: Redis adapter for horizontal scaling

## Kubernetes Deployment

The project includes `k8s.yaml` for Kubernetes deployment with:
- 3 backend replicas (auto-scaling to 10)
- Horizontal Pod Autoscaler (70% CPU)
- PostgreSQL with persistent storage
- Redis with persistent storage
- Frontend with LoadBalancer

```bash
kubectl apply -f k8s.yaml
```

## Testing

```bash
cd backend
npm run test
npm run test:coverage
```

## License

MIT
