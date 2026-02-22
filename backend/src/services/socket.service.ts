import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { getRedisClient } from '../config/redis.js';
import { getRideById } from '../services/ride.service.js';
import { getDriverById, updateDriverLocation } from '../services/driver.service.js';

let io: Server;

interface RideUpdate {
  rideId: string;
  status: string;
  driverId?: string;
  data?: object;
}

export const initSocket = async (server: HttpServer) => {
  io = new Server(server, {
    cors: {
      origin: process.env.FRONTEND_URL || 'http://localhost:5173',
      methods: ['GET', 'POST']
    },
    pingTimeout: 60000,
    pingInterval: 25000,
  });

  try {
    const redisClient = await getRedisClient();
    if (redisClient) {
      const pubClient = redisClient.duplicate();
      const subClient = redisClient.duplicate();
      await Promise.all([pubClient.connect(), subClient.connect()]);
      io.adapter(createAdapter(pubClient, subClient));
      console.log('Redis Socket.io adapter connected');
    }
  } catch (err) {
    console.warn('Redis adapter not available, using default adapter');
  }

  io.on('connection', (socket: Socket) => {
    console.log(`Client connected: ${socket.id}`);

    socket.on('join:ride', async (rideId: string) => {
      socket.join(`ride:${rideId}`);
      console.log(`Socket ${socket.id} joined ride:${rideId}`);
      const ride = await getRideById(rideId);
      if (ride) {
        socket.emit('ride:update', ride);
      }
    });

    socket.on('join:driver', (driverId: string) => {
      socket.join(`driver:${driverId}`);
      console.log(`Socket ${socket.id} joined driver:${driverId}`);
    });

    socket.on('driver:location', async (data: { driverId: string; lat: number; lng: number }) => {
      await updateDriverLocation({
        driver_id: data.driverId,
        lat: data.lat,
        lng: data.lng
      });
      
      const driver = await getDriverById(data.driverId);
      if (driver) {
        socket.to(`driver:${data.driverId}`).emit('driver:location:update', {
          driverId: data.driverId,
          lat: data.lat,
          lng: data.lng
        });
      }
    });

    socket.on('leave:ride', (rideId: string) => {
      socket.leave(`ride:${rideId}`);
    });

    socket.on('disconnect', () => {
      console.log(`Client disconnected: ${socket.id}`);
    });
  });

  return io;
};

export const getIO = (): Server => {
  if (!io) {
    throw new Error('Socket.io not initialized');
  }
  return io;
};

export const emitRideUpdate = (update: RideUpdate) => {
  if (!io) return;
  console.log(`Emitting ride update to ride:${update.rideId}`);
  io.to(`ride:${update.rideId}`).emit('ride:update', update);
};

export const emitDriverAssignment = (driverId: string, data: object) => {
  if (!io) return;
  console.log(`Emitting driver assignment to driver:${driverId}`);
  io.to(`driver:${driverId}`).emit('driver:assignment', data);
};

export const emitNewRideRequest = (driverIds: string[], rideData: object) => {
  if (!io) return;
  driverIds.forEach(driverId => {
    io.to(`driver:${driverId}`).emit('ride:request', rideData);
  });
};
