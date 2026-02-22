export type UserType = 'rider' | 'driver';
export type Tier = 'economy' | 'premium' | 'luxury';
export type RideStatus = 'pending' | 'searching' | 'driver_assigned' | 'driver_arriving' | 'in_progress' | 'paused' | 'completed' | 'cancelled' | 'payment_pending' | 'payment_failed';
export type PaymentMethod = 'card' | 'cash' | 'wallet' | 'upi';
export type PaymentStatus = 'pending' | 'processing' | 'completed' | 'failed' | 'refunded';
export type AssignmentStatus = 'pending' | 'accepted' | 'declined' | 'expired' | 'cancelled';

export interface User {
  id: string;
  email: string;
  phone: string | null;
  name: string;
  type: UserType;
  created_at: Date;
  updated_at: Date;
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
  region: string;
  created_at: Date;
  updated_at: Date;
}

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
  payment_status: PaymentStatus;
  payment_id: string | null;
  created_at: Date;
  updated_at: Date;
  completed_at: Date | null;
  idempotency_key: string | null;
}

export interface DriverAssignment {
  id: string;
  ride_id: string;
  driver_id: string;
  status: AssignmentStatus;
  offered_at: Date;
  responded_at: Date | null;
  expires_at: Date | null;
  created_at: Date;
}

export interface Payment {
  id: string;
  ride_id: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  payment_method: PaymentMethod;
  psp_transaction_id: string | null;
  psp_response: object | null;
  created_at: Date;
  updated_at: Date;
  idempotency_key: string | null;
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
  idempotency_key?: string;
}

export interface DriverLocationUpdate {
  driver_id: string;
  lat: number;
  lng: number;
  is_available?: boolean;
}

export interface AcceptRideRequest {
  driver_id: string;
  assignment_id: string;
}

export interface EndTripRequest {
  driver_id: string;
  end_lat?: number;
  end_lng?: number;
  distance_meters?: number;
  duration_seconds?: number;
}

export interface CreatePaymentRequest {
  ride_id: string;
  payment_method: PaymentMethod;
  idempotency_key?: string;
}

export interface DriverWithLocation {
  driverId: string;
  lat: number;
  lng: number;
  tier: Tier;
  region: string;
  updatedAt: number;
}
