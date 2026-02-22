export type Tier = 'economy' | 'premium' | 'luxury';
export type RideStatus = 'pending' | 'searching' | 'driver_assigned' | 'driver_arriving' | 'in_progress' | 'paused' | 'completed' | 'cancelled' | 'payment_pending' | 'payment_failed';
export type PaymentMethod = 'card' | 'cash' | 'wallet' | 'upi';

export interface Ride {
  id: string;
  rider_id: string;
  driver_id: string | null;
  pickup_lat: number;
  pickup_lng: number;
  pickup_address: string | null;
  destination_lat: number;
  destination_lng: number;
  destination_address: string | null;
  tier: Tier;
  status: RideStatus;
  fare: number | null;
  surge_multiplier: number;
  distance_meters: number | null;
  duration_seconds: number | null;
  payment_method: PaymentMethod;
  payment_status: string;
  created_at: string;
  updated_at: string;
}

export interface Driver {
  id: string;
  user_id: string;
  vehicle_type: string;
  vehicle_model: string | null;
  vehicle_plate: string | null;
  tier: Tier;
  is_available: boolean;
  current_lat: number | null;
  current_lng: number | null;
  rating: number;
  total_trips: number;
}

export interface User {
  id: string;
  email: string;
  name: string;
  type: 'rider' | 'driver';
}

export interface CreateRideRequest {
  rider_id: string;
  pickup_lat: number;
  pickup_lng: number;
  pickup_address?: string;
  destination_lat: number;
  destination_lng: number;
  destination_address?: string;
  tier?: Tier;
  payment_method?: PaymentMethod;
}
