import React, { useState, useEffect } from 'react';
import { RideForm } from './components/RideForm';
import { RideStatus } from './components/RideStatus';
import { DriverPanel } from './components/DriverPanel';
import { ridesApi, usersApi, driversApi } from './utils/api';
import { useRideUpdates } from './hooks/useSocket';
import type { Driver, Tier, PaymentMethod, Ride } from './types';

const DEMO_RIDER_EMAIL = 'demo-rider@gocomet.com';
const DEMO_DRIVER_EMAIL = 'demo-driver@gocomet.com';

type View = 'rider' | 'driver';

const App: React.FC = () => {
  const [view, setView] = useState<View>('rider');
  const [currentRideId, setCurrentRideId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [driver, setDriver] = useState<Driver | null>(null);
  const [riderId, setRiderId] = useState<string>('');
  const [polledRide, setPolledRide] = useState<Ride | null>(null);

  const { ride: socketRide } = useRideUpdates(currentRideId);
  
  const ride = socketRide || polledRide;

  useEffect(() => {
    initializeDemoData();
  }, []);

  useEffect(() => {
    if (!currentRideId) {
      setPolledRide(null);
      return;
    }
    
    const pollRide = async () => {
      try {
        const rideData = await ridesApi.getById(currentRideId);
        setPolledRide(rideData);
      } catch (err) {
        console.error('Failed to poll ride:', err);
      }
    };
    
    pollRide();
    const interval = setInterval(pollRide, 3000);
    return () => clearInterval(interval);
  }, [currentRideId]);

  const initializeDemoData = async () => {
    try {
      const rider = await usersApi.getByEmail(DEMO_RIDER_EMAIL).catch(() => null);
      if (rider) {
        setRiderId(rider.id);
      } else {
        const newRider = await usersApi.create({
          email: DEMO_RIDER_EMAIL,
          name: 'Demo Rider',
          type: 'rider'
        });
        setRiderId(newRider.id);
      }

      const driverUser = await usersApi.getByEmail(DEMO_DRIVER_EMAIL).catch(() => null);
      let driverUserId = driverUser?.id;
      
      if (!driverUserId) {
        const newDriverUser = await usersApi.create({
          email: DEMO_DRIVER_EMAIL,
          name: 'Demo Driver',
          type: 'driver'
        });
        driverUserId = newDriverUser.id;
      }

      const existingDriver = await driversApi.getByUserId(driverUserId).catch(() => null);
      if (!existingDriver) {
        const newDriver = await driversApi.create({
          user_id: driverUserId,
          vehicle_type: 'Sedan',
          tier: 'economy'
        });
        setDriver(newDriver);
        await driversApi.setAvailability(newDriver.id, true);
        await driversApi.updateLocation(newDriver.id, 28.6139, 77.2090, true);
      } else {
        setDriver(existingDriver);
        await driversApi.setAvailability(existingDriver.id, true);
        if (!existingDriver.current_lat || !existingDriver.current_lng) {
          await driversApi.updateLocation(existingDriver.id, 28.6139, 77.2090, true);
        }
      }
    } catch (error) {
      console.log('Demo data initialization skipped', error);
    }
  };

  const handleCreateRide = async (data: {
    pickup_lat: number;
    pickup_lng: number;
    destination_lat: number;
    destination_lng: number;
    tier: Tier;
    payment_method: PaymentMethod;
  }) => {
    if (!riderId) {
      alert('Please wait for initialization to complete');
      return;
    }
    setLoading(true);
    try {
      const result = await ridesApi.create({
        rider_id: riderId,
        ...data
      });
      setCurrentRideId(result.ride.id);
    } catch (error) {
      console.error('Failed to create ride:', error);
      alert('Failed to create ride. Make sure the backend is running.');
    }
    setLoading(false);
  };

  const handleCancelRide = async () => {
    if (!currentRideId) return;
    setLoading(true);
    try {
      await ridesApi.cancel(currentRideId);
      setCurrentRideId(null);
    } catch (error) {
      console.error('Failed to cancel ride:', error);
    }
    setLoading(false);
  };

  const handleEndTrip = async () => {
    if (!currentRideId) return;
    setLoading(true);
    try {
      await ridesApi.end(currentRideId, {
        distance_meters: 5000,
        duration_seconds: 900
      });
    } catch (error) {
      console.error('Failed to end trip:', error);
    }
    setLoading(false);
  };

  return (
    <div className="app">
      <header className="header">
        <h1>🚗 GoComet Ride Hailing</h1>
        <div className="view-toggle">
          <button
            className={view === 'rider' ? 'active' : ''}
            onClick={() => setView('rider')}
          >
            Rider
          </button>
          <button
            className={view === 'driver' ? 'active' : ''}
            onClick={() => setView('driver')}
          >
            Driver
          </button>
        </div>
      </header>

      <main className="main-content">
        {view === 'rider' ? (
          <div className="rider-view">
            <div className="left-panel">
              <RideForm onSubmit={handleCreateRide} loading={loading} />
            </div>
            <div className="right-panel">
              <RideStatus
                ride={ride}
                onCancel={handleCancelRide}
                onEndTrip={handleEndTrip}
              />
            </div>
          </div>
        ) : (
          <div className="driver-view">
            <DriverPanel driverId={driver?.id || ''} />
          </div>
        )}
      </main>

      <footer className="footer">
        <p>Real-time updates via Socket.io • Status: <span className="connected">Connected</span></p>
      </footer>
    </div>
  );
};

export default App;
