import React from 'react';
import type { Ride } from '../types';

const safeNumber = (val: unknown, decimals = 2): string => {
  if (val === null || val === undefined) return '0.00';
  const num = Number(val);
  if (isNaN(num)) return '0.00';
  return num.toFixed(decimals);
};

interface RideStatusProps {
  ride: Ride | null;
  onCancel?: () => void;
  onEndTrip?: () => void;
}

const STATUS_LABELS: Record<string, string> = {
  pending: 'Pending',
  searching: 'Finding Driver...',
  driver_assigned: 'Driver Assigned',
  driver_arriving: 'Driver Arriving',
  in_progress: 'Trip in Progress',
  paused: 'Trip Paused',
  completed: 'Trip Completed',
  cancelled: 'Cancelled',
  payment_pending: 'Payment Pending',
  payment_failed: 'Payment Failed'
};

const STATUS_COLORS: Record<string, string> = {
  pending: '#f59e0b',
  searching: '#3b82f6',
  driver_assigned: '#8b5cf6',
  driver_arriving: '#06b6d4',
  in_progress: '#10b981',
  paused: '#f97316',
  completed: '#22c55e',
  cancelled: '#ef4444',
  payment_pending: '#f59e0b',
  payment_failed: '#ef4444'
};

export const RideStatus: React.FC<RideStatusProps> = ({ ride, onCancel, onEndTrip }) => {
  if (!ride) {
    return (
      <div className="ride-status empty">
        <p>No active ride</p>
      </div>
    );
  }

  const statusLabel = STATUS_LABELS[ride.status] || ride.status;
  const statusColor = STATUS_COLORS[ride.status] || '#6b7280';

  return (
    <div className="ride-status">
      <div className="status-header">
        <h3>Ride Status</h3>
        <span className="status-badge" style={{ backgroundColor: statusColor }}>
          {statusLabel}
        </span>
      </div>

      <div className="ride-info">
        <div className="info-row">
          <span className="label">Ride ID</span>
          <span className="value">{ride.id.substring(0, 8)}...</span>
        </div>

        {ride.driver_id && (
          <div className="info-row">
            <span className="label">Driver ID</span>
            <span className="value">{ride.driver_id.substring(0, 8)}...</span>
          </div>
        )}

        <div className="info-row">
          <span className="label">Tier</span>
          <span className="value capitalize">{ride.tier}</span>
        </div>

        {ride.fare !== null && ride.fare !== undefined && Number(ride.fare) > 0 && (
          <div className="info-row">
            <span className="label">Fare</span>
            <span className="value fare">₹{safeNumber(ride.fare)}</span>
          </div>
        )}

        {Number(ride.surge_multiplier || 1) > 1 && (
          <div className="info-row surge">
            <span className="label">Surge</span>
            <span className="value">{safeNumber(ride.surge_multiplier, 1)}x</span>
          </div>
        )}

        {ride.distance_meters !== null && ride.distance_meters !== undefined && Number(ride.distance_meters) > 0 && (
          <div className="info-row">
            <span className="label">Distance</span>
            <span className="value">{safeNumber(Number(ride.distance_meters) / 1000)} km</span>
          </div>
        )}

        <div className="info-row">
          <span className="label">Payment</span>
          <span className="value capitalize">{ride.payment_method}</span>
        </div>
      </div>

      <div className="location-info">
        <div className="location">
          <span className="icon pickup">📍</span>
          <span>Pickup: {safeNumber(ride.pickup_lat, 4)}, {safeNumber(ride.pickup_lng, 4)}</span>
        </div>
        <div className="location">
          <span className="icon dest">🎯</span>
          <span>Drop: {safeNumber(ride.destination_lat, 4)}, {safeNumber(ride.destination_lng, 4)}</span>
        </div>
      </div>

      <div className="ride-actions">
        {['pending', 'searching', 'driver_assigned', 'driver_arriving'].includes(ride.status) && onCancel && (
          <button className="cancel-btn" onClick={onCancel}>
            Cancel Ride
          </button>
        )}
        
        {ride.status === 'in_progress' && onEndTrip && (
          <button className="end-trip-btn" onClick={onEndTrip}>
            End Trip
          </button>
        )}
      </div>
    </div>
  );
};
