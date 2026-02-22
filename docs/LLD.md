# GoComet Ride Hailing Application - Low Level Design (LLD)

## 1. Database Schema

### 1.1 Users Table
```sql
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    phone VARCHAR(20),
    name VARCHAR(255) NOT NULL,
    type VARCHAR(20) NOT NULL CHECK (type IN ('rider', 'driver')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Indexes
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_type ON users(type);
```

### 1.2 Drivers Table
```sql
CREATE TABLE drivers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    vehicle_type VARCHAR(50) NOT NULL,
    vehicle_model VARCHAR(100),
    vehicle_plate VARCHAR(20),
    tier VARCHAR(20) NOT NULL DEFAULT 'economy',
    is_available BOOLEAN DEFAULT false,
    current_lat DECIMAL(10, 8),
    current_lng DECIMAL(11, 8),
    rating DECIMAL(3, 2) DEFAULT 5.0,
    total_trips INTEGER DEFAULT 0,
    region VARCHAR(50) DEFAULT 'default',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Indexes
CREATE INDEX idx_drivers_user_id ON drivers(user_id);
CREATE INDEX idx_drivers_available ON drivers(is_available) WHERE is_available = true;
CREATE INDEX idx_drivers_location ON drivers(current_lat, current_lng) WHERE is_available = true;
CREATE INDEX idx_drivers_tier_region ON drivers(tier, region) WHERE is_available = true;
```

### 1.3 Rides Table
```sql
CREATE TABLE rides (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rider_id UUID REFERENCES users(id) ON DELETE CASCADE,
    driver_id UUID REFERENCES drivers(id) ON DELETE SET NULL,
    pickup_lat DECIMAL(10, 8) NOT NULL,
    pickup_lng DECIMAL(11, 8) NOT NULL,
    pickup_address VARCHAR(500),
    destination_lat DECIMAL(10, 8) NOT NULL,
    destination_lng DECIMAL(11, 8) NOT NULL,
    destination_address VARCHAR(500),
    tier VARCHAR(20) NOT NULL DEFAULT 'economy',
    status VARCHAR(30) NOT NULL DEFAULT 'pending',
    fare DECIMAL(10, 2),
    surge_multiplier DECIMAL(3, 2) DEFAULT 1.0,
    distance_meters INTEGER,
    duration_seconds INTEGER,
    payment_method VARCHAR(20) DEFAULT 'card',
    payment_status VARCHAR(20) DEFAULT 'pending',
    payment_id UUID,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP WITH TIME ZONE,
    idempotency_key VARCHAR(255) UNIQUE
);

-- Indexes
CREATE INDEX idx_rides_rider_id ON rides(rider_id);
CREATE INDEX idx_rides_driver_id ON rides(driver_id);
CREATE INDEX idx_rides_status ON rides(status);
CREATE INDEX idx_rides_created_at ON rides(created_at);
CREATE INDEX idx_rides_idempotency ON rides(idempotency_key);
```

### 1.4 Driver Assignments Table
```sql
CREATE TABLE driver_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ride_id UUID REFERENCES rides(id) ON DELETE CASCADE,
    driver_id UUID REFERENCES drivers(id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    offered_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    responded_at TIMESTAMP WITH TIME ZONE,
    expires_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Indexes
CREATE INDEX idx_assignments_ride ON driver_assignments(ride_id);
CREATE INDEX idx_assignments_driver ON driver_assignments(driver_id);
CREATE INDEX idx_assignments_status ON driver_assignments(status);
```

### 1.5 Payments Table
```sql
CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ride_id UUID REFERENCES rides(id) ON DELETE CASCADE,
    amount DECIMAL(10, 2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'INR',
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    payment_method VARCHAR(20) NOT NULL,
    psp_transaction_id VARCHAR(255),
    psp_response JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    idempotency_key VARCHAR(255) UNIQUE
);
```

## 2. API Specifications

### 2.1 Create Ride
```
POST /v1/rides

Request Body:
{
  "rider_id": "uuid",
  "pickup_lat": 28.6139,
  "pickup_lng": 77.2090,
  "pickup_address": "string (optional)",
  "destination_lat": 28.6129,
  "destination_lng": 77.2295,
  "destination_address": "string (optional)",
  "tier": "economy|premium|luxury",
  "payment_method": "card|cash|wallet|upi",
  "idempotency_key": "string (optional)"
}

Response:
{
  "success": true,
  "data": {
    "ride": { ...ride object },
    "driver_assigned": true|false,
    "driver_id": "uuid|null"
  }
}
```

### 2.2 Get Ride Status
```
GET /v1/rides/:id

Response:
{
  "success": true,
  "data": {
    "id": "uuid",
    "rider_id": "uuid",
    "driver_id": "uuid|null",
    "status": "pending|searching|driver_assigned|...",
    "fare": 100.00,
    ...
  }
}
```

### 2.3 Update Driver Location
```
POST /v1/drivers/:id/location

Request Body:
{
  "lat": 28.6139,
  "lng": 77.2090,
  "is_available": true (optional)
}

Response:
{
  "success": true,
  "data": { ...driver object }
}
```

### 2.4 End Trip
```
POST /v1/trips/:id/end

Request Body:
{
  "driver_id": "uuid",
  "end_lat": 28.6129 (optional),
  "end_lng": 77.2295 (optional),
  "distance_meters": 5000 (optional),
  "duration_seconds": 900 (optional)
}

Response:
{
  "success": true,
  "data": { ...ride object with fare }
}
```

### 2.5 Process Payment
```
POST /v1/payments

Request Body:
{
  "ride_id": "uuid",
  "payment_method": "card|cash|wallet|upi",
  "idempotency_key": "string (optional)"
}

Response:
{
  "success": true,
  "data": {
    "id": "uuid",
    "status": "completed|failed",
    "amount": 100.00,
    "psp_transaction_id": "string"
  }
}
```

## 3. Redis Data Structures

### 3.1 Driver Location Cache
```
Key: driver:location:{driver_id}
Value: JSON { lat, lng, tier, region, updatedAt }
TTL: 60 seconds
```

### 3.2 Available Drivers Geo Set
```
Key: drivers:available
Type: GEOSET
Members: driver_ids with lat/lng coordinates
```

### 3.3 Driver Tier Sets
```
Key: driver:tier:{tier}:{region}
Type: SET
Members: driver_ids
Example: driver:tier:economy:default
```

### 3.4 Ride Cache
```
Key: ride:{ride_id}
Value: JSON { ...ride object }
TTL: 300 seconds
```

### 3.5 Surge Pricing
```
Key: surge:region:{region}
Value: multiplier (e.g., "1.5")
TTL: 300 seconds
```

## 4. Ride State Machine

```
                    ┌─────────┐
                    │ pending │
                    └────┬────┘
                         │
                    ┌────▼────┐
           No driver│searching│
                    └────┬────┘
                         │ Driver found
                    ┌────▼───────────┐
                    │ driver_assigned│
                    └────┬───────────┘
                         │
                    ┌────▼────────────┐
                    │ driver_arriving │
                    └────┬────────────┘
                         │
                    ┌────▼────────┐
                    │ in_progress │◄───────┐
                    └────┬────────┘        │
                         │            ┌────┴────┐
                         │            │ paused  │
                         │            └─────────┘
                    ┌────▼─────────────┐
                    │ payment_pending  │
                    └────┬─────────────┘
                         │
              ┌──────────┴──────────┐
              │                     │
        ┌─────▼────────┐     ┌──────▼───────┐
        │  completed   │     │payment_failed│
        └──────────────┘     └──────────────┘
              
        (Any state) ───────► cancelled
```

## 5. Fare Calculation

### 5.1 Formula
```
fare = (BASE_FARE + (distance_km × PER_KM_RATE)) × surge_multiplier

Where:
- BASE_FARE = ₹50
- PER_KM_RATE:
  - economy: ₹10/km
  - premium: ₹15/km
  - luxury: ₹25/km
```

### 5.2 Distance Calculation
Uses Haversine formula for great-circle distance:
```typescript
const calculateDistance = (lat1, lng1, lat2, lng2): number => {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(lat1 * Math.PI / 180) * 
            Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLng/2) * Math.sin(dLng/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c * 1000; // Return meters
};
```

## 6. Driver Matching Algorithm

### 6.1 Steps
1. Get nearby drivers from Redis GEO (5km radius)
2. Filter by tier (economy/premium/luxury)
3. Filter by region
4. Select closest available driver
5. Create assignment record with 30s expiry
6. Update ride with driver_id
7. Mark driver as unavailable
8. Remove driver from Redis available set

### 6.2 Geospatial Query
```typescript
const nearbyDrivers = await redis.geoSearch(
  'drivers:available',
  { longitude: pickupLng, latitude: pickupLat },
  { radius: 5, unit: 'km' }
);
```

## 7. Concurrency Handling

### 7.1 Database Transactions
```typescript
await transaction(async (client) => {
  // Update ride status
  await client.query('UPDATE rides SET status = $1 WHERE id = $2', [...]);
  
  // Create assignment
  await client.query('INSERT INTO driver_assignments ...', [...]);
  
  // Update driver availability
  await client.query('UPDATE drivers SET is_available = false ...', [...]);
});
```

### 7.2 Cache Invalidation
- On ride status change → invalidate ride cache
- On driver assignment → remove from available set
- On trip completion → re-enable driver availability

## 8. Error Handling

### 8.1 HTTP Status Codes
| Code | Scenario |
|------|----------|
| 200 | Success |
| 201 | Created |
| 400 | Validation error |
| 404 | Resource not found |
| 409 | Conflict (duplicate) |
| 500 | Server error |

### 8.2 Error Response Format
```json
{
  "success": false,
  "error": "Error message",
  "details": [
    { "field": "pickup_lat", "message": "Required" }
  ]
}
```

## 9. Monitoring Points

### 9.1 Key Metrics
- API latency (p50, p95, p99)
- Database query time
- Redis hit/miss ratio
- Driver matching time
- Active rides count
- Payment success rate

### 9.2 Alerting Thresholds
| Metric | Threshold | Action |
|--------|-----------|--------|
| API p95 latency | > 1s | Alert |
| DB query time | > 100ms | Log slow query |
| Redis miss rate | > 50% | Alert |
| Payment failure rate | > 5% | Alert |
