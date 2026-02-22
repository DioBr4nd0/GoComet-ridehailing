import { query, transaction } from '../config/database.js';
import { 
  findNearbyDrivers, 
  cacheRide, 
  getCachedRide, 
  invalidateRideCache,
  removeDriverFromAvailable,
  getSurgeMultiplier,
  setDriverLocation 
} from '../config/redis.js';
import { emitRideUpdate, emitDriverAssignment } from './socket.service.js';
import type { Ride, CreateRideRequest, Tier, RideStatus, DriverAssignment } from '../types/index.js';

const BASE_FARE = 50;
const PER_KM_RATE: Record<Tier, number> = {
  economy: 10,
  premium: 15,
  luxury: 25,
};

export const calculateDistance = (lat1: number, lng1: number, lat2: number, lng2: number): number => {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLng/2) * Math.sin(dLng/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c * 1000;
};

export const calculateFare = (distanceMeters: number, tier: Tier, surgeMultiplier: number): number => {
  const distanceKm = distanceMeters / 1000;
  const perKmRate = PER_KM_RATE[tier] || PER_KM_RATE.economy;
  return Math.round((BASE_FARE + (distanceKm * perKmRate)) * surgeMultiplier * 100) / 100;
};

export const createRide = async (data: CreateRideRequest): Promise<Ride> => {
  console.log('[RIDE-SERVICE] createRide called with data:', JSON.stringify(data));
  
  if (data.idempotency_key) {
    const existingRide = await query<Ride>(
      'SELECT * FROM rides WHERE idempotency_key = $1',
      [data.idempotency_key]
    );
    if (existingRide.length > 0) {
      console.log('[RIDE-SERVICE] Found existing ride:', existingRide[0].id);
      return existingRide[0];
    }
  }

  const surgeMultiplier = await getSurgeMultiplier('default');
  console.log('[RIDE-SERVICE] Surge multiplier:', surgeMultiplier);
  
  const distanceMeters = calculateDistance(
    data.pickup_lat, data.pickup_lng,
    data.destination_lat, data.destination_lng
  );
  
  const fare = calculateFare(distanceMeters, data.tier || 'economy', surgeMultiplier);
  
  const result = await query<Ride>(
    `INSERT INTO rides 
     (rider_id, pickup_lat, pickup_lng, pickup_address, destination_lat, destination_lng, 
      destination_address, tier, fare, surge_multiplier, distance_meters, payment_method, idempotency_key)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
     RETURNING *`,
    [
      data.rider_id,
      data.pickup_lat,
      data.pickup_lng,
      data.pickup_address || null,
      data.destination_lat,
      data.destination_lng,
      data.destination_address || null,
      data.tier || 'economy',
      fare,
      surgeMultiplier,
      Math.round(distanceMeters),
      data.payment_method || 'card',
      data.idempotency_key || null
    ]
  );

  const ride = result[0];
  await cacheRide(ride.id, ride);
  emitRideUpdate({ rideId: ride.id, status: ride.status, data: ride });
  
  return ride;
};

export const getRideById = async (rideId: string): Promise<Ride | null> => {
  const cached = await getCachedRide(rideId);
  if (cached) return cached;
  
  const result = await query<Ride>('SELECT * FROM rides WHERE id = $1', [rideId]);
  const ride = result[0] || null;
  
  if (ride) {
    await cacheRide(ride.id, ride);
  }
  
  return ride;
};

export const updateRideStatus = async (rideId: string, status: RideStatus): Promise<Ride | null> => {
  const completedAt = status === 'completed' ? new Date() : null;
  
  const result = await query<Ride>(
    `UPDATE rides SET status = $1, completed_at = COALESCE($2, completed_at) WHERE id = $3 RETURNING *`,
    [status, completedAt, rideId]
  );
  
  const ride = result[0] || null;
  
  if (ride) {
    await invalidateRideCache(rideId);
    await cacheRide(rideId, ride);
    emitRideUpdate({ rideId, status: ride.status, data: ride });
  }
  
  return ride;
};

export const assignDriver = async (rideId: string): Promise<{ driverId: string; assignmentId: string } | null> => {
  console.log('[RIDE-SERVICE] assignDriver called for ride:', rideId);
  
  const ride = await getRideById(rideId);
  console.log('[RIDE-SERVICE] Current ride status:', ride?.status);
  
  if (!ride || ride.status !== 'pending') {
    console.log('[RIDE-SERVICE] Cannot assign - ride not pending');
    return null;
  }

  console.log('[RIDE-SERVICE] Searching for nearby drivers...');
  const nearbyDrivers = await findNearbyDrivers(
    ride.pickup_lat,
    ride.pickup_lng,
    5,
    ride.tier
  );

  console.log('[RIDE-SERVICE] Found nearby drivers:', nearbyDrivers.length);

  if (nearbyDrivers.length === 0) {
    console.log('[RIDE-SERVICE] No drivers found, setting status to searching');
    await updateRideStatus(rideId, 'searching');
    return null;
  }

  const selectedDriver = nearbyDrivers[0];
  console.log('[RIDE-SERVICE] Selected driver:', selectedDriver.driverId);
  
  try {
    const assignmentResult = await transaction<{ ride: Ride; assignment: DriverAssignment }>(async (client) => {
      const rideUpdate = await client.query<Ride>(
        `UPDATE rides SET status = 'driver_assigned', driver_id = $1 WHERE id = $2 AND status = 'pending' RETURNING *`,
        [selectedDriver.driverId, rideId]
      );
      
      if (rideUpdate.rows.length === 0) {
        throw new Error('Ride already assigned');
      }
      
      const assignmentInsert = await client.query<DriverAssignment>(
        `INSERT INTO driver_assignments (ride_id, driver_id, status, expires_at)
         VALUES ($1, $2, 'accepted', NOW() + INTERVAL '30 seconds')
         RETURNING *`,
        [rideId, selectedDriver.driverId]
      );
      
      await client.query(
        `UPDATE drivers SET is_available = false WHERE id = $1`,
        [selectedDriver.driverId]
      );
      
      console.log('[RIDE-SERVICE] Driver assigned successfully in DB');
      return { ride: rideUpdate.rows[0], assignment: assignmentInsert.rows[0] };
    });

    await removeDriverFromAvailable(selectedDriver.driverId, ride.tier);
    await invalidateRideCache(rideId);
    
    const updatedRide = await getRideById(rideId);
    console.log('[RIDE-SERVICE] Emitting ride update, status:', updatedRide?.status);
    
    if (updatedRide) {
      emitRideUpdate({ rideId, status: updatedRide.status, driverId: selectedDriver.driverId, data: updatedRide });
      emitDriverAssignment(selectedDriver.driverId, { rideId, assignment: assignmentResult.assignment });
    }
    
    console.log('[RIDE-SERVICE] assignDriver completed successfully');
    return {
      driverId: selectedDriver.driverId,
      assignmentId: assignmentResult.assignment.id
    };
  } catch (error) {
    console.log('[RIDE-SERVICE] assignDriver error:', error);
    return null;
  }
};

export const startTrip = async (rideId: string): Promise<Ride | null> => {
  console.log('[RIDE-SERVICE] startTrip called for ride:', rideId);
  const result = await updateRideStatus(rideId, 'in_progress');
  console.log('[RIDE-SERVICE] startTrip result:', result?.status);
  return result;
};

export const pauseTrip = async (rideId: string): Promise<Ride | null> => {
  console.log('[RIDE-SERVICE] pauseTrip called for ride:', rideId);
  return updateRideStatus(rideId, 'paused');
};

export const endTrip = async (
  rideId: string, 
  distanceMeters?: number, 
  durationSeconds?: number
): Promise<Ride | null> => {
  const ride = await getRideById(rideId);
  if (!ride) {
    console.log('endTrip: ride not found', rideId);
    return null;
  }

  console.log('endTrip: current status:', ride.status, 'driver_id:', ride.driver_id);

  if (!['in_progress', 'paused'].includes(ride.status)) {
    console.log('endTrip: invalid status for ending trip');
    return null;
  }

  const finalDistance = distanceMeters || ride.distance_meters || 0;
  const surgeMultiplier = ride.surge_multiplier || 1.0;
  const fare = calculateFare(finalDistance, ride.tier, surgeMultiplier);

  const result = await query<Ride>(
    `UPDATE rides 
     SET status = 'payment_pending', fare = $1, distance_meters = $2, duration_seconds = $3, completed_at = NOW()
     WHERE id = $4 AND status IN ('in_progress', 'paused')
     RETURNING *`,
    [fare, Math.round(finalDistance), durationSeconds || null, rideId]
  );

  const updatedRide = result[0] || null;
  
  if (updatedRide) {
    console.log('endTrip: trip ended successfully, new status:', updatedRide.status);
    await invalidateRideCache(rideId);
    await cacheRide(rideId, updatedRide);
    emitRideUpdate({ rideId, status: updatedRide.status, data: updatedRide });
    
    if (ride.driver_id) {
      await query(
        `UPDATE drivers SET is_available = true, total_trips = total_trips + 1 WHERE id = $1`,
        [ride.driver_id]
      );
    }
  } else {
    console.log('endTrip: failed to update ride');
  }
  
  return updatedRide;
};

export const cancelRide = async (rideId: string, reason?: string): Promise<Ride | null> => {
  const ride = await getRideById(rideId);
  if (!ride) return null;

  const result = await transaction<Ride | null>(async (client) => {
    const rideUpdate = await client.query<Ride>(
      `UPDATE rides SET status = 'cancelled' WHERE id = $1 AND status NOT IN ('completed', 'cancelled', 'payment_pending') RETURNING *`,
      [rideId]
    );
    
    if (rideUpdate.rows.length > 0 && ride.driver_id) {
      await client.query(
        `UPDATE drivers SET is_available = true WHERE id = $1`,
        [ride.driver_id]
      );
    }
    
    return rideUpdate.rows[0] || null;
  });

  if (result) {
    await invalidateRideCache(rideId);
    emitRideUpdate({ rideId, status: result.status, data: result });
  }
  
  return result;
};

export const getRidesByRider = async (riderId: string, limit: number = 10): Promise<Ride[]> => {
  return query<Ride>(
    'SELECT * FROM rides WHERE rider_id = $1 ORDER BY created_at DESC LIMIT $2',
    [riderId, limit]
  );
};

export const getRidesByDriver = async (driverId: string, limit: number = 10): Promise<Ride[]> => {
  return query<Ride>(
    'SELECT * FROM rides WHERE driver_id = $1 ORDER BY created_at DESC LIMIT $2',
    [driverId, limit]
  );
};
