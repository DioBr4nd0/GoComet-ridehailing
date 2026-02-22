import { z } from 'zod';

export const createRideSchema = z.object({
  rider_id: z.string().uuid(),
  pickup_lat: z.number().min(-90).max(90),
  pickup_lng: z.number().min(-180).max(180),
  pickup_address: z.string().max(500).optional(),
  destination_lat: z.number().min(-90).max(90),
  destination_lng: z.number().min(-180).max(180),
  destination_address: z.string().max(500).optional(),
  tier: z.enum(['economy', 'premium', 'luxury']).optional().default('economy'),
  payment_method: z.enum(['card', 'cash', 'wallet', 'upi']).optional().default('card'),
  idempotency_key: z.string().max(255).optional(),
});

export const updateDriverLocationSchema = z.object({
  lat: z.any(),
  lng: z.any(),
  is_available: z.any().optional().nullable(),
});

export const acceptRideSchema = z.object({
  assignment_id: z.string().uuid(),
});

export const endTripSchema = z.object({
  driver_id: z.any().optional(),
  end_lat: z.any().optional(),
  end_lng: z.any().optional(),
  distance_meters: z.any().optional(),
  duration_seconds: z.any().optional(),
});

export const createPaymentSchema = z.object({
  ride_id: z.string().uuid(),
  payment_method: z.enum(['card', 'cash', 'wallet', 'upi']),
  idempotency_key: z.string().max(255).optional(),
});

export const createUserSchema = z.object({
  id: z.string().uuid().optional(),
  email: z.string().email(),
  name: z.string().min(1).max(255),
  type: z.enum(['rider', 'driver']),
  phone: z.string().max(20).optional(),
});

export const createDriverSchema = z.object({
  user_id: z.string().uuid(),
  vehicle_type: z.string().min(1).max(50),
  vehicle_model: z.string().max(100).optional(),
  vehicle_plate: z.string().max(20).optional(),
  tier: z.enum(['economy', 'premium', 'luxury']).optional().default('economy'),
});

export type CreateRideInput = z.infer<typeof createRideSchema>;
export type UpdateDriverLocationInput = z.infer<typeof updateDriverLocationSchema>;
export type AcceptRideInput = z.infer<typeof acceptRideSchema>;
export type EndTripInput = z.infer<typeof endTripSchema>;
export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;
export type CreateUserInput = z.infer<typeof createUserSchema>;
export type CreateDriverInput = z.infer<typeof createDriverSchema>;
