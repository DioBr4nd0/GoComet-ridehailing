import { createClient } from 'redis';
import type { RedisClientType } from 'redis';

let redisClient: RedisClientType | null = null;

export const getRedisClient = async (): Promise<RedisClientType> => {
  if (!redisClient) {
    redisClient = createClient({
      url: process.env.REDIS_URL || 'redis://localhost:6379',
    });
    
    redisClient.on('error', (err) => {
      console.error('Redis Client Error', err);
    });
    redisClient.on('connect', () => {
      console.log('Redis Client Connected');
    });
    
    await redisClient.connect();
  }
  
  return redisClient;
};

export const isRedisAvailable = () => true;

export const DRIVER_LOCATION_PREFIX = 'driver:location:';
export const DRIVER_AVAILABLE_SET = 'drivers:available';
export const DRIVER_TIER_PREFIX = 'driver:tier:';
export const RIDE_CACHE_PREFIX = 'ride:';
export const DRIVER_ASSIGNMENT_PREFIX = 'assignment:';
export const SURGE_REGION_PREFIX = 'surge:region:';

export const setDriverLocation = async (driverId: string, lat: number, lng: number, tier: string, region: string = 'default') => {
  try {
    const client = await getRedisClient();
    const key = `${DRIVER_LOCATION_PREFIX}${driverId}`;
    const data = JSON.stringify({ lat, lng, tier, region, updatedAt: Date.now() });
    
    await Promise.all([
      client.setEx(key, 60, data),
      client.geoAdd(DRIVER_AVAILABLE_SET, { longitude: lng, latitude: lat, member: driverId }),
      client.sAdd(`${DRIVER_TIER_PREFIX}${tier}:${region}`, driverId),
    ]);
  } catch (err) {
    console.warn('Redis setDriverLocation failed:', err);
  }
};

export const getDriverLocation = async (driverId: string) => {
  try {
    const client = await getRedisClient();
    const key = `${DRIVER_LOCATION_PREFIX}${driverId}`;
    const data = await client.get(key);
    return data ? JSON.parse(data) : null;
  } catch {
    return null;
  }
};

export const findNearbyDrivers = async (lat: number, lng: number, radiusKm: number = 5, tier?: string, region: string = 'default') => {
  try {
    const client = await getRedisClient();
    
    let drivers: string[] = [];
    
    if (tier) {
      const tierDrivers = await client.sMembers(`${DRIVER_TIER_PREFIX}${tier}:${region}`);
      if (tierDrivers.length === 0) return [];
      
      const nearbyResults = await client.geoSearch(
        DRIVER_AVAILABLE_SET,
        { longitude: lng, latitude: lat },
        { radius: radiusKm, unit: 'km' }
      );
      
      const nearbyIds = new Set(nearbyResults);
      drivers = tierDrivers.filter(id => nearbyIds.has(id));
    } else {
      const nearbyResults = await client.geoSearch(
        DRIVER_AVAILABLE_SET,
        { longitude: lng, latitude: lat },
        { radius: radiusKm, unit: 'km' }
      );
      drivers = nearbyResults as string[];
    }
    
    const driverLocations = await Promise.all(
      drivers.map(async (id) => {
        const loc = await getDriverLocation(id);
        return loc ? { driverId: id, ...loc } : null;
      })
    );
    
    return driverLocations.filter(Boolean);
  } catch {
    return [];
  }
};

export const removeDriverFromAvailable = async (driverId: string, tier: string, region: string = 'default') => {
  try {
    const client = await getRedisClient();
    await Promise.all([
      client.del(`${DRIVER_LOCATION_PREFIX}${driverId}`),
      client.zRem(DRIVER_AVAILABLE_SET, driverId),
      client.sRem(`${DRIVER_TIER_PREFIX}${tier}:${region}`, driverId),
    ]);
  } catch {
    // Ignore errors
  }
};

export const cacheRide = async (rideId: string, rideData: object, ttlSeconds: number = 300) => {
  try {
    const client = await getRedisClient();
    await client.setEx(`${RIDE_CACHE_PREFIX}${rideId}`, ttlSeconds, JSON.stringify(rideData));
  } catch {
    // Ignore errors
  }
};

export const getCachedRide = async (rideId: string) => {
  try {
    const client = await getRedisClient();
    const data = await client.get(`${RIDE_CACHE_PREFIX}${rideId}`);
    return data ? JSON.parse(data) : null;
  } catch {
    return null;
  }
};

export const invalidateRideCache = async (rideId: string) => {
  try {
    const client = await getRedisClient();
    await client.del(`${RIDE_CACHE_PREFIX}${rideId}`);
  } catch {
    // Ignore errors
  }
};

export const setSurgeMultiplier = async (region: string, multiplier: number) => {
  try {
    const client = await getRedisClient();
    await client.set(`${SURGE_REGION_PREFIX}${region}`, multiplier.toString(), { EX: 300 });
  } catch {
    // Ignore errors
  }
};

export const getSurgeMultiplier = async (region: string): Promise<number> => {
  try {
    const client = await getRedisClient();
    const value = await client.get(`${SURGE_REGION_PREFIX}${region}`);
    return value ? parseFloat(value) : 1.0;
  } catch {
    return 1.0;
  }
};

export const closeRedis = async () => {
  if (redisClient) {
    await redisClient.quit();
    redisClient = null;
  }
};
