import { calculateDistance, calculateFare, createRide, getRideById } from '../services/ride.service';

describe('Ride Service', () => {
  describe('Distance Calculation', () => {
    it('should calculate distance between two points correctly', () => {
      const lat1 = 28.6139;
      const lng1 = 77.2090;
      const lat2 = 28.6129;
      const lng2 = 77.2295;

      const distance = calculateDistance(lat1, lng1, lat2, lng2);

      expect(distance).toBeGreaterThan(0);
      expect(distance).toBeLessThan(10000);
    });

    it('should return 0 for same coordinates', () => {
      const lat = 28.6139;
      const lng = 77.2090;

      const distance = calculateDistance(lat, lng, lat, lng);

      expect(distance).toBe(0);
    });
  });

  describe('Fare Calculation', () => {
    it('should calculate economy fare correctly', () => {
      const distanceMeters = 5000;
      const fare = calculateFare(distanceMeters, 'economy', 1.0);

      expect(fare).toBe(100);
    });

    it('should calculate premium fare correctly', () => {
      const distanceMeters = 5000;
      const fare = calculateFare(distanceMeters, 'premium', 1.0);

      expect(fare).toBe(125);
    });

    it('should calculate luxury fare correctly', () => {
      const distanceMeters = 5000;
      const fare = calculateFare(distanceMeters, 'luxury', 1.0);

      expect(fare).toBe(175);
    });

    it('should apply surge multiplier correctly', () => {
      const distanceMeters = 5000;
      const fare = calculateFare(distanceMeters, 'economy', 2.0);

      expect(fare).toBe(200);
    });

    it('should include base fare', () => {
      const distanceMeters = 0;
      const fare = calculateFare(distanceMeters, 'economy', 1.0);

      expect(fare).toBe(50);
    });
  });
});
