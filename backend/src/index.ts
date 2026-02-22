import { config } from 'dotenv';
config();

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import { createServer } from 'http';

import rideRoutes from './routes/ride.routes.js';
import driverRoutes from './routes/driver.routes.js';
import userRoutes from './routes/user.routes.js';
import { errorHandler } from './middleware/error.js';
import { initSocket } from './services/socket.service.js';
import { closePool, query } from './config/database.js';
import { closeRedis, setDriverLocation } from './config/redis.js';

async function seedDatabase() {
  console.log('Seeding database with demo data...');
  try {
    const existingRider = await query<{ id: string }>('SELECT id FROM users WHERE email = $1', ['demo-rider@gocomet.com']);
    
    let riderId: string;
    if (existingRider.length > 0) {
      riderId = existingRider[0].id;
      console.log('Rider already exists:', riderId);
    } else {
      const newRider = await query<{ id: string }>(
        `INSERT INTO users (email, name, type) VALUES ($1, $2, $3) RETURNING id`,
        ['demo-rider@gocomet.com', 'Demo Rider', 'rider']
      );
      riderId = newRider[0].id;
      console.log('Created rider:', riderId);
    }
    
    const existingDriverUser = await query<{ id: string }>('SELECT id FROM users WHERE email = $1', ['demo-driver@gocomet.com']);
    
    let driverUserId: string;
    if (existingDriverUser.length > 0) {
      driverUserId = existingDriverUser[0].id;
      console.log('Driver user already exists:', driverUserId);
    } else {
      const newDriverUser = await query<{ id: string }>(
        `INSERT INTO users (email, name, type) VALUES ($1, $2, $3) RETURNING id`,
        ['demo-driver@gocomet.com', 'Demo Driver', 'driver']
      );
      driverUserId = newDriverUser[0].id;
      console.log('Created driver user:', driverUserId);
    }
    
    const existingDriver = await query('SELECT id FROM drivers WHERE user_id = $1', [driverUserId]);
    if (existingDriver.length === 0) {
      await query(
        `INSERT INTO drivers (user_id, vehicle_type, tier, is_available, current_lat, current_lng) 
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [driverUserId, 'Sedan', 'economy', true, 28.6139, 77.2090]
      );
      console.log('Created driver');
    } else {
      await query(
        `UPDATE drivers SET is_available = true, current_lat = $1, current_lng = $2 WHERE user_id = $3`,
        [28.6139, 77.2090, driverUserId]
      );
      console.log('Updated driver availability');
    }
    
    const driverRecord = await query<{ id: string }>('SELECT id FROM drivers WHERE user_id = $1', [driverUserId]);
    if (driverRecord.length > 0) {
      await setDriverLocation(driverRecord[0].id, 28.6139, 77.2090, 'economy', 'default');
      console.log('Driver location set in Redis');
    }
    
    console.log('Demo data seeded successfully!');
  } catch (error) {
    console.error('Error seeding database:', error);
  }
}

const app = express();
const server = createServer(app);
const PORT = process.env.PORT || 3000;

app.use(helmet());
app.use(compression());
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true
}));

const limiter = rateLimit({
  windowMs: 60 * 1000,
  max: 1000,
  message: { success: false, error: 'Too many requests' }
});
app.use(limiter);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.get('/v1', (_req, res) => {
  res.json({
    name: 'GoComet Ride Hailing API',
    version: '1.0.0',
    endpoints: {
      rides: '/v1/rides',
      drivers: '/v1/drivers',
      users: '/v1/users',
      payments: '/v1/payments'
    }
  });
});

app.use('/v1', rideRoutes);
app.use('/v1', driverRoutes);
app.use('/v1', userRoutes);

app.use((_req, res) => {
  res.status(404).json({ success: false, error: 'Not found' });
});

app.use(errorHandler);

async function startServer() {
  await initSocket(server);
  seedDatabase();
  
  server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    console.log(`Health check: http://localhost:${PORT}/health`);
  });
}

startServer();

const gracefulShutdown = async () => {
  console.log('Shutting down gracefully...');
  await closePool();
  await closeRedis();
  process.exit(0);
};

process.on('SIGTERM', gracefulShutdown);
process.on('SIGINT', gracefulShutdown);

export { app, server };
