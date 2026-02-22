import React, { useState } from 'react';
import type { Tier, PaymentMethod } from '../types';

interface RideFormProps {
  onSubmit: (data: {
    pickup_lat: number;
    pickup_lng: number;
    destination_lat: number;
    destination_lng: number;
    tier: Tier;
    payment_method: PaymentMethod;
  }) => void;
  loading?: boolean;
}

const TIER_OPTIONS: { value: Tier; label: string; multiplier: number }[] = [
  { value: 'economy', label: 'Economy', multiplier: 1 },
  { value: 'premium', label: 'Premium', multiplier: 1.5 },
  { value: 'luxury', label: 'Luxury', multiplier: 2.5 }
];

const PAYMENT_OPTIONS: { value: PaymentMethod; label: string }[] = [
  { value: 'card', label: 'Credit/Debit Card' },
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI' },
  { value: 'wallet', label: 'Wallet' }
];

export const RideForm: React.FC<RideFormProps> = ({ onSubmit, loading }) => {
  const [pickupLat, setPickupLat] = useState('28.6139');
  const [pickupLng, setPickupLng] = useState('77.2090');
  const [destLat, setDestLat] = useState('28.6129');
  const [destLng, setDestLng] = useState('77.2295');
  const [tier, setTier] = useState<Tier>('economy');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('card');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      pickup_lat: parseFloat(pickupLat),
      pickup_lng: parseFloat(pickupLng),
      destination_lat: parseFloat(destLat),
      destination_lng: parseFloat(destLng),
      tier,
      payment_method: paymentMethod
    });
  };

  return (
    <form onSubmit={handleSubmit} className="ride-form">
      <h2>Book a Ride</h2>
      
      <div className="form-group">
        <label>Pickup Location</label>
        <div className="coords-input">
          <input
            type="number"
            step="any"
            placeholder="Latitude"
            value={pickupLat}
            onChange={(e) => setPickupLat(e.target.value)}
            required
          />
          <input
            type="number"
            step="any"
            placeholder="Longitude"
            value={pickupLng}
            onChange={(e) => setPickupLng(e.target.value)}
            required
          />
        </div>
      </div>

      <div className="form-group">
        <label>Destination</label>
        <div className="coords-input">
          <input
            type="number"
            step="any"
            placeholder="Latitude"
            value={destLat}
            onChange={(e) => setDestLat(e.target.value)}
            required
          />
          <input
            type="number"
            step="any"
            placeholder="Longitude"
            value={destLng}
            onChange={(e) => setDestLng(e.target.value)}
            required
          />
        </div>
      </div>

      <div className="form-group">
        <label>Ride Tier</label>
        <div className="tier-options">
          {TIER_OPTIONS.map(option => (
            <button
              key={option.value}
              type="button"
              className={`tier-btn ${tier === option.value ? 'active' : ''}`}
              onClick={() => setTier(option.value)}
            >
              <span className="tier-name">{option.label}</span>
              <span className="tier-mult">{option.multiplier}x</span>
            </button>
          ))}
        </div>
      </div>

      <div className="form-group">
        <label>Payment Method</label>
        <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}>
          {PAYMENT_OPTIONS.map(option => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <button type="submit" className="submit-btn" disabled={loading}>
        {loading ? 'Booking...' : 'Book Ride'}
      </button>
    </form>
  );
};
