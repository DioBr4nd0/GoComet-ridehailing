# New Relic Integration Guide

## Setup

1. Create a free New Relic account (100GB free tier)
2. Get your license key from Account Settings → API Keys
3. Add to `.env`:

```env
NEW_RELIC_APP_NAME=GoComet Ride Hailing
NEW_RELIC_LICENSE_KEY=your-license-key-here
```

4. Import New Relic at the top of `src/index.ts`:

```typescript
import 'newrelic';
```

## Key Metrics to Monitor

### API Performance
- Response time (p50, p95, p99)
- Throughput (requests/min)
- Error rate

### Database
- Query execution time
- Connection pool usage
- Slow queries (>100ms)

### Redis
- Hit/miss ratio
- Memory usage
- Connection count

### Custom Metrics

```typescript
// Add custom instrumentation
import newrelic from 'newrelic';

// Track driver matching time
newrelic.recordMetric('Custom/DriverMatching/Time', matchTime);

// Track active rides
newrelic.recordMetric('Custom/Rides/Active', activeRidesCount);
```

## Dashboard Setup

1. Create Dashboard → "Ride Hailing Overview"
2. Add widgets:
   - API Response Time (p95)
   - Error Rate
   - Throughput
   - Database Query Time
   - Redis Hit Rate

## Alerts

| Condition | Threshold | Duration |
|-----------|-----------|----------|
| High Latency | p95 > 1s | 5 minutes |
| Error Rate | > 5% | 3 minutes |
| DB Slow Queries | > 100ms | 5 minutes |

## Screenshots to Include

1. APM Overview dashboard
2. Transaction traces for slow endpoints
3. Database query analysis
4. Error tracking summary
