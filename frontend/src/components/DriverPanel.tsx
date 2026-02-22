import React, { useState, useEffect } from 'react';
import type { Driver, Ride } from '../types';
import { driversApi, ridesApi } from '../utils/api';
import { useSocket } from '../hooks/useSocket';

const safeNumber = (val: unknown, decimals = 2): string => {
  if (val === null || val === undefined) return '0.00';
  const num = Number(val);
  if (isNaN(num)) return '0.00';
  return num.toFixed(decimals);
};

interface DriverPanelProps {
  driverId: string;
  onAvailabilityChange?: (isAvailable: boolean) => void;
}

export const DriverPanel: React.FC<DriverPanelProps> = ({ driverId, onAvailabilityChange }) => {
  const [driver, setDriver] = useState<Driver | null>(null);
  const [isAvailable, setIsAvailable] = useState(false);
  const [lat, setLat] = useState(28.6139);
  const [lng, setLng] = useState(77.2090);
  const [loading, setLoading] = useState(false);
  const [currentRide, setCurrentRide] = useState<Ride | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  const { socket } = useSocket();

  useEffect(() => {
    loadDriver();
    loadCurrentRide();
    
    const interval = setInterval(() => {
      loadCurrentRide();
      loadDriver();
    }, 5000);
    
    return () => clearInterval(interval);
  }, [driverId]);

  useEffect(() => {
    if (!socket || !driverId) return;
    
    socket.emit('join:driver', driverId);
    
    socket.on('driver:assignment', (data: { rideId: string; assignment: unknown }) => {
      console.log('Ride assigned:', data);
      loadCurrentRide();
    });
    
    socket.on('ride:request', (ride: Ride) => {
      console.log('New ride request:', ride);
      loadCurrentRide();
    });

    return () => {
      socket.off('driver:assignment');
      socket.off('ride:request');
    };
  }, [socket, driverId]);

  const loadDriver = async () => {
    try {
      const data = await driversApi.getById(driverId);
      setDriver(data);
      setIsAvailable(data.is_available);
      if (data.current_lat && data.current_lng) {
        setLat(data.current_lat);
        setLng(data.current_lng);
      }
    } catch (err) {
      console.error('Failed to load driver:', err);
    }
  };

  const loadCurrentRide = async () => {
    try {
      const rides = await ridesApi.getByDriver(driverId);
      const activeRide = rides.find(r => 
        ['pending', 'searching', 'driver_assigned', 'driver_arriving', 'in_progress', 'paused'].includes(r.status)
      );
      if (activeRide) {
        setCurrentRide(activeRide);
      }
    } catch (err) {
      console.error('Failed to load current ride:', err);
    }
  };

  const updateLocation = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await driversApi.updateLocation(driverId, lat, lng, isAvailable);
      setDriver(data);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to update location';
      setError(errorMessage);
    }
    setLoading(false);
  };

  const toggleAvailability = async () => {
    setLoading(true);
    setError(null);
    try {
      const newAvailability = !isAvailable;
      const data = await driversApi.setAvailability(driverId, newAvailability);
      setDriver(data);
      setIsAvailable(newAvailability);
      onAvailabilityChange?.(newAvailability);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to update availability';
      setError(errorMessage);
    }
    setLoading(false);
  };

  const acceptRide = async () => {
    if (!currentRide) return;
    setLoading(true);
    setError(null);
    try {
      await ridesApi.accept(currentRide.id);
      await loadCurrentRide();
      await loadDriver();
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to accept ride';
      setError(errorMessage);
    }
    setLoading(false);
  };

  const startTrip = async () => {
    if (!currentRide) return;
    setLoading(true);
    setError(null);
    try {
      await ridesApi.start(currentRide.id);
      await loadCurrentRide();
      await loadDriver();
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to start trip';
      setError(errorMessage);
    }
    setLoading(false);
  };

  const endTrip = async () => {
    if (!currentRide) return;
    setLoading(true);
    setError(null);
    try {
      await ridesApi.end(currentRide.id, {
        distance_meters: 5000,
        duration_seconds: 900
      });
      setCurrentRide(null);
      await loadDriver();
      await loadCurrentRide();
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to end trip';
      setError(errorMessage);
    }
    setLoading(false);
  };

  const getStatusLabel = (status: string) => {
    const labels: Record<string, string> = {
      pending: 'Pending',
      searching: 'Searching for Driver',
      driver_assigned: 'Driver Assigned',
      driver_arriving: 'Driver Arriving',
      in_progress: 'Trip in Progress',
      paused: 'Trip Paused'
    };
    return labels[status] || status;
  };

  return (
    <div className="driver-panel">
      <h3>Driver Panel</h3>
      
      {error && (
        <div className="error-message" style={{ color: 'red', padding: '10px', margin: '10px 0', background: '#fee', borderRadius: '4px' }}>
          {error}
        </div>
      )}
      
      {driver && (
        <div className="driver-info">
          <div className="info-row">
            <span className="label">Vehicle</span>
            <span className="value">{driver.vehicle_type}</span>
          </div>
          <div className="info-row">
            <span className="label">Tier</span>
            <span className="value capitalize">{driver.tier}</span>
          </div>
          <div className="info-row">
            <span className="label">Rating</span>
            <span className="value">⭐ {Number(driver.rating || 5).toFixed(1)}</span>
          </div>
          <div className="info-row">
            <span className="label">Total Trips</span>
            <span className="value">{driver.total_trips}</span>
          </div>
        </div>
      )}

      <div className="availability-toggle">
        <span>Status: </span>
        <button
          className={`toggle-btn ${isAvailable ? 'available' : 'offline'}`}
          onClick={toggleAvailability}
          disabled={loading}
        >
          {isAvailable ? '🟢 Online' : '🔴 Offline'}
        </button>
      </div>

      <div className="location-update">
        <h4>Update Location</h4>
        <div className="coords-input">
          <input
            type="number"
            step="any"
            placeholder="Latitude"
            value={lat}
            onChange={(e) => setLat(parseFloat(e.target.value))}
          />
          <input
            type="number"
            step="any"
            placeholder="Longitude"
            value={lng}
            onChange={(e) => setLng(parseFloat(e.target.value))}
          />
        </div>
        <button onClick={updateLocation} disabled={loading}>
          {loading ? 'Updating...' : 'Update Location'}
        </button>
      </div>

      {currentRide && (
        <div className="current-ride" style={{ marginTop: '20px', padding: '15px', background: '#e0f7fa', borderRadius: '8px' }}>
          <h4>Current Ride</h4>
          <div className="info-row">
            <span className="label">Status</span>
            <span className="value" style={{ fontWeight: 'bold' }}>{getStatusLabel(currentRide.status)}</span>
          </div>
          <div className="info-row">
            <span className="label">Fare</span>
            <span className="value">₹{safeNumber(currentRide.fare)}</span>
          </div>
          <div className="info-row">
            <span className="label">Pickup</span>
            <span className="value">{safeNumber(currentRide.pickup_lat, 4)}, {safeNumber(currentRide.pickup_lng, 4)}</span>
          </div>
          <div className="info-row">
            <span className="label">Destination</span>
            <span className="value">{safeNumber(currentRide.destination_lat, 4)}, {safeNumber(currentRide.destination_lng, 4)}</span>
          </div>
          
          <div className="ride-actions" style={{ marginTop: '15px', display: 'flex', gap: '10px', flexDirection: 'column' }}>
            {currentRide.status === 'driver_assigned' && (
              <button className="accept-btn" onClick={acceptRide} disabled={loading}>
                Accept Ride
              </button>
            )}
            {currentRide.status === 'driver_arriving' && (
              <button className="start-btn" onClick={startTrip} disabled={loading}>
                Start Trip
              </button>
            )}
            {currentRide.status === 'in_progress' && (
              <button className="end-btn" onClick={endTrip} disabled={loading}>
                End Trip
              </button>
            )}
          </div>
        </div>
      )}

      {!currentRide && isAvailable && (
        <div style={{ marginTop: '20px', padding: '15px', background: '#e8f5e9', borderRadius: '8px', textAlign: 'center' }}>
          <p>No active ride. Waiting for ride requests...</p>
        </div>
      )}
    </div>
  );
};
