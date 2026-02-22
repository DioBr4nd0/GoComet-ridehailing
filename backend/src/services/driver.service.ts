import { query, transaction } from '../config/database.js';
import { 
  setDriverLocation, 
  getDriverLocation, 
  removeDriverFromAvailable,
  DRIVER_LOCATION_PREFIX
} from '../config/redis.js';
import type { Driver, DriverLocationUpdate } from '../types/index.js';

export const getDriverById = async (driverId: string): Promise<Driver | null> => {
  const result = await query<Driver>('SELECT * FROM drivers WHERE id = $1', [driverId]);
  return result[0] || null;
};

export const getDriverByUserId = async (userId: string): Promise<Driver | null> => {
  const result = await query<Driver>('SELECT * FROM drivers WHERE user_id = $1', [userId]);
  return result[0] || null;
};

export const updateDriverLocation = async (data: DriverLocationUpdate): Promise<Driver | null> => {
  console.log('[DRIVER-SERVICE] updateDriverLocation called:', JSON.stringify(data));
  
  const driver = await getDriverById(data.driver_id);
  if (!driver) {
    console.log('[DRIVER-SERVICE] Driver not found:', data.driver_id);
    return null;
  }

  console.log('[DRIVER-SERVICE] Driver found, current is_available:', driver.is_available);

  const result = await query<Driver>(
    `UPDATE drivers 
     SET current_lat = $1, current_lng = $2, is_available = COALESCE($3, is_available), updated_at = NOW()
     WHERE id = $4
     RETURNING *`,
    [data.lat, data.lng, data.is_available, data.driver_id]
  );

  const updatedDriver = result[0];
  console.log('[DRIVER-SERVICE] Driver updated, is_available:', updatedDriver?.is_available);
  
  if (updatedDriver && updatedDriver.is_available) {
    console.log('[DRIVER-SERVICE] Setting driver location in Redis:', { lat: data.lat, lng: data.lng, tier: driver.tier, region: driver.region });
    await setDriverLocation(
      data.driver_id, 
      data.lat, 
      data.lng, 
      driver.tier, 
      driver.region
    );
    console.log('[DRIVER-SERVICE] Driver location set in Redis successfully');
  } else {
    console.log('[DRIVER-SERVICE] Removing driver from available list');
    await removeDriverFromAvailable(data.driver_id, driver.tier, driver.region);
  }
  
  return updatedDriver;
};

export const setDriverAvailability = async (driverId: string, isAvailable: boolean): Promise<Driver | null> => {
  console.log('[DRIVER-SERVICE] setDriverAvailability called:', driverId, isAvailable);
  const driver = await getDriverById(driverId);
  if (!driver) return null;

  const result = await query<Driver>(
    `UPDATE drivers SET is_available = $1 WHERE id = $2 RETURNING *`,
    [isAvailable, driverId]
  );

  const updatedDriver = result[0];
  console.log('[DRIVER-SERVICE] Driver availability updated:', updatedDriver?.is_available);
  
  if (updatedDriver && updatedDriver.is_available && updatedDriver.current_lat && updatedDriver.current_lng) {
    console.log('[DRIVER-SERVICE] Adding driver to available list in Redis');
    await setDriverLocation(
      driverId,
      updatedDriver.current_lat,
      updatedDriver.current_lng,
      driver.tier,
      driver.region
    );
  } else if (updatedDriver && !updatedDriver.is_available) {
    console.log('[DRIVER-SERVICE] Removing driver from available list');
    await removeDriverFromAvailable(driverId, driver.tier, driver.region);
  }
  
  return updatedDriver;
};

export const createDriver = async (
  userId: string,
  vehicleType: string,
  tier: string = 'economy',
  vehicleModel?: string,
  vehiclePlate?: string
): Promise<Driver> => {
  const result = await query<Driver>(
    `INSERT INTO drivers (user_id, vehicle_type, tier, vehicle_model, vehicle_plate)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [userId, vehicleType, tier, vehicleModel || null, vehiclePlate || null]
  );
  
  return result[0];
};

export const getAvailableDrivers = async (limit: number = 100): Promise<Driver[]> => {
  return query<Driver>(
    `SELECT * FROM drivers WHERE is_available = true ORDER BY rating DESC LIMIT $1`,
    [limit]
  );
};

export const updateDriverRating = async (driverId: string, newRating: number): Promise<Driver | null> => {
  const driver = await getDriverById(driverId);
  if (!driver) return null;

  const totalTrips = driver.total_trips || 0;
  const currentRating = driver.rating || 5.0;
  const updatedRating = ((currentRating * totalTrips) + newRating) / (totalTrips + 1);

  const result = await query<Driver>(
    `UPDATE drivers SET rating = $1 WHERE id = $2 RETURNING *`,
    [Math.round(updatedRating * 100) / 100, driverId]
  );
  
  return result[0] || null;
};

export const getDriversInRegion = async (region: string, limit: number = 100): Promise<Driver[]> => {
  return query<Driver>(
    `SELECT * FROM drivers WHERE region = $1 AND is_available = true ORDER BY rating DESC LIMIT $2`,
    [region, limit]
  );
};
