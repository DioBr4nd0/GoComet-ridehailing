import { Router } from 'express';
import {
  createRideHandler,
  getRideHandler,
  getRidesByRiderHandler,
  getRidesByDriverHandler,
  cancelRideHandler,
  acceptRideHandler,
  startTripHandler,
  endTripHandler,
  createPaymentHandler
} from '../controllers/ride.controller.js';

const router = Router();

router.post('/rides', createRideHandler);
router.get('/rides/rider/:riderId', getRidesByRiderHandler);
router.get('/rides/driver/:driverId', getRidesByDriverHandler);
router.get('/rides/:id', getRideHandler);
router.post('/rides/:id/cancel', cancelRideHandler);
router.post('/rides/:id/accept', acceptRideHandler);
router.post('/rides/:id/start', startTripHandler);
router.post('/trips/:id/end', endTripHandler);
router.post('/payments', createPaymentHandler);

export default router;
