import { Request, Response, NextFunction } from 'express';
import { 
  getDriverById, 
  getDriverByUserId,
  updateDriverLocation, 
  setDriverAvailability,
  createDriver,
  getAvailableDrivers 
} from '../services/driver.service.js';
import { updateDriverLocationSchema, createDriverSchema } from '../utils/validation.js';

export const updateDriverLocationHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const validated = updateDriverLocationSchema.parse(req.body);
    
    const driver = await updateDriverLocation({
      driver_id: id,
      lat: validated.lat,
      lng: validated.lng,
      is_available: validated.is_available
    });
    
    if (!driver) {
      return res.status(404).json({
        success: false,
        error: 'Driver not found'
      });
    }
    
    res.json({
      success: true,
      data: driver
    });
  } catch (error) {
    next(error);
  }
};

export const getDriverHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const driver = await getDriverById(id);
    
    if (!driver) {
      return res.status(404).json({
        success: false,
        error: 'Driver not found'
      });
    }
    
    res.json({
      success: true,
      data: driver
    });
  } catch (error) {
    next(error);
  }
};

export const getDriverByUserIdHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { userId } = req.params;
    const driver = await getDriverByUserId(userId);
    
    if (!driver) {
      return res.status(404).json({
        success: false,
        error: 'Driver not found'
      });
    }
    
    res.json({
      success: true,
      data: driver
    });
  } catch (error) {
    next(error);
  }
};

export const setDriverAvailabilityHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { is_available } = req.body;
    
    const driver = await setDriverAvailability(id, is_available);
    
    if (!driver) {
      return res.status(404).json({
        success: false,
        error: 'Driver not found'
      });
    }
    
    res.json({
      success: true,
      data: driver
    });
  } catch (error) {
    next(error);
  }
};

export const createDriverHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const validated = createDriverSchema.parse(req.body);
    const driver = await createDriver(
      validated.user_id,
      validated.vehicle_type,
      validated.tier,
      validated.vehicle_model,
      validated.vehicle_plate
    );
    
    res.status(201).json({
      success: true,
      data: driver
    });
  } catch (error) {
    next(error);
  }
};

export const getAvailableDriversHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const limit = parseInt(req.query.limit as string) || 100;
    const drivers = await getAvailableDrivers(limit);
    
    res.json({
      success: true,
      data: drivers
    });
  } catch (error) {
    next(error);
  }
};
