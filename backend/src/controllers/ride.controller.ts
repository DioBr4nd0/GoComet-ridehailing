import { Request, Response, NextFunction } from 'express';
import { 
  createRide, 
  getRideById, 
  updateRideStatus, 
  assignDriver, 
  startTrip, 
  endTrip, 
  cancelRide,
  getRidesByRider,
  getRidesByDriver
} from '../services/ride.service.js';
import { createPayment, processPayment } from '../services/payment.service.js';
import { createRideSchema, endTripSchema, createPaymentSchema } from '../utils/validation.js';

export const createRideHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    console.log('[CONTROLLER] createRideHandler called');
    const validated = createRideSchema.parse(req.body);
    console.log('[CONTROLLER] Validated data:', JSON.stringify(validated));
    
    const ride = await createRide(validated);
    console.log('[CONTROLLER] Ride created:', ride.id, 'status:', ride.status);
    
    const assignment = await assignDriver(ride.id);
    console.log('[CONTROLLER] Driver assignment result:', assignment ? assignment.driverId : 'none');
    
    const responseRide = await getRideById(ride.id);
    console.log('[CONTROLLER] Final ride status:', responseRide?.status);
    
    res.status(201).json({
      success: true,
      data: {
        ride: responseRide,
        driver_assigned: !!assignment,
        driver_id: assignment?.driverId || null,
      }
    });
  } catch (error) {
    console.log('[CONTROLLER] createRideHandler error:', error);
    next(error);
  }
};

export const getRideHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const ride = await getRideById(id);
    
    if (!ride) {
      return res.status(404).json({
        success: false,
        error: 'Ride not found'
      });
    }
    
    res.json({
      success: true,
      data: ride
    });
  } catch (error) {
    next(error);
  }
};

export const getRidesByRiderHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { riderId } = req.params;
    const limit = parseInt(req.query.limit as string) || 10;
    const rides = await getRidesByRider(riderId, limit);
    
    res.json({
      success: true,
      data: rides
    });
  } catch (error) {
    next(error);
  }
};

export const getRidesByDriverHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { driverId } = req.params;
    const limit = parseInt(req.query.limit as string) || 10;
    const rides = await getRidesByDriver(driverId, limit);
    
    res.json({
      success: true,
      data: rides
    });
  } catch (error) {
    next(error);
  }
};

export const cancelRideHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;
    
    const ride = await cancelRide(id, reason);
    
    if (!ride) {
      return res.status(400).json({
        success: false,
        error: 'Cannot cancel ride. It may already be completed or cancelled.'
      });
    }
    
    res.json({
      success: true,
      data: ride
    });
  } catch (error) {
    next(error);
  }
};

export const acceptRideHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { assignment_id } = req.body;
    
    const ride = await getRideById(id);
    if (!ride) {
      return res.status(404).json({
        success: false,
        error: 'Ride not found'
      });
    }
    
    const updatedRide = await updateRideStatus(id, 'driver_arriving');
    console.log('Ride accepted, status changed to driver_arriving:', id);
    
    res.json({
      success: true,
      data: updatedRide
    });
  } catch (error) {
    next(error);
  }
};

export const startTripHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const ride = await startTrip(id);
    
    if (!ride) {
      return res.status(400).json({
        success: false,
        error: 'Cannot start trip'
      });
    }
    
    res.json({
      success: true,
      data: ride
    });
  } catch (error) {
    next(error);
  }
};

export const endTripHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    console.log('endTripHandler called for ride:', id);
    console.log('Request body:', req.body);
    
    const validated = endTripSchema.parse(req.body);
    console.log('Validated data:', validated);
    
    const ride = await endTrip(
      id, 
      validated.distance_meters, 
      validated.duration_seconds
    );
    
    if (!ride) {
      console.log('endTripHandler: endTrip returned null');
      return res.status(400).json({
        success: false,
        error: 'Cannot end trip'
      });
    }
    
    console.log('endTripHandler: success, ride status:', ride.status);
    
    res.json({
      success: true,
      data: ride
    });
  } catch (error) {
    console.log('endTripHandler error:', error);
    next(error);
  }
};

export const createPaymentHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const validated = createPaymentSchema.parse(req.body);
    const payment = await createPayment(validated);
    
    const processedPayment = await processPayment(payment.id);
    
    res.status(201).json({
      success: true,
      data: processedPayment
    });
  } catch (error) {
    next(error);
  }
};
