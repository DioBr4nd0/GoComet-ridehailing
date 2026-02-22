import axios from 'axios';
import type { Ride, CreateRideRequest, Driver, User } from '../types';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000';

const api = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json'
  }
});

export const ridesApi = {
  create: async (data: CreateRideRequest): Promise<{ ride: Ride; driver_assigned: boolean; driver_id: string | null }> => {
    const response = await api.post('/v1/rides', data);
    return response.data.data;
  },

  getById: async (id: string): Promise<Ride> => {
    const response = await api.get(`/v1/rides/${id}`);
    return response.data.data;
  },

  getByRider: async (riderId: string): Promise<Ride[]> => {
    const response = await api.get(`/v1/rides/rider/${riderId}`);
    return response.data.data;
  },

  getByDriver: async (driverId: string): Promise<Ride[]> => {
    const response = await api.get(`/v1/rides/driver/${driverId}`);
    return response.data.data;
  },

  cancel: async (id: string, reason?: string): Promise<Ride> => {
    const response = await api.post(`/v1/rides/${id}/cancel`, { reason });
    return response.data.data;
  },

  accept: async (id: string): Promise<Ride> => {
    const response = await api.post(`/v1/rides/${id}/accept`, {});
    return response.data.data;
  },

  start: async (id: string): Promise<Ride> => {
    const response = await api.post(`/v1/rides/${id}/start`, {});
    return response.data.data;
  },

  end: async (id: string, data?: { distance_meters?: number; duration_seconds?: number }): Promise<Ride> => {
    const response = await api.post(`/v1/trips/${id}/end`, data || {});
    return response.data.data;
  }
};

export const driversApi = {
  getById: async (id: string): Promise<Driver> => {
    const response = await api.get(`/v1/drivers/${id}`);
    return response.data.data;
  },

  getByUserId: async (userId: string): Promise<Driver> => {
    const response = await api.get(`/v1/drivers/user/${userId}`);
    return response.data.data;
  },

  create: async (data: { user_id: string; vehicle_type: string; tier?: string; vehicle_model?: string; vehicle_plate?: string }): Promise<Driver> => {
    const response = await api.post('/v1/drivers', data);
    return response.data.data;
  },

  updateLocation: async (id: string, lat: number, lng: number, isAvailable?: boolean): Promise<Driver> => {
    const response = await api.post(`/v1/drivers/${id}/location`, { lat, lng, is_available: isAvailable });
    return response.data.data;
  },

  setAvailability: async (id: string, isAvailable: boolean): Promise<Driver> => {
    const response = await api.patch(`/v1/drivers/${id}/availability`, { is_available: isAvailable });
    return response.data.data;
  },

  getAvailable: async (): Promise<Driver[]> => {
    const response = await api.get('/v1/drivers/available');
    return response.data.data;
  }
};

export const usersApi = {
  create: async (data: { id?: string; email: string; name: string; type: 'rider' | 'driver'; phone?: string }): Promise<User> => {
    const response = await api.post('/v1/users', data);
    return response.data.data;
  },

  getById: async (id: string): Promise<User> => {
    const response = await api.get(`/v1/users/${id}`);
    return response.data.data;
  },

  getByEmail: async (email: string): Promise<User> => {
    const response = await api.get(`/v1/users/email/${encodeURIComponent(email)}`);
    return response.data.data;
  }
};

export const paymentsApi = {
  create: async (rideId: string, paymentMethod: string): Promise<{ id: string; status: string; amount: number }> => {
    const response = await api.post('/v1/payments', { ride_id: rideId, payment_method: paymentMethod });
    return response.data.data;
  }
};
