import { Router } from 'express';
import {
  updateDriverLocationHandler,
  getDriverHandler,
  setDriverAvailabilityHandler,
  createDriverHandler,
  getAvailableDriversHandler,
  getDriverByUserIdHandler
} from '../controllers/driver.controller.js';

const router = Router();

router.post('/drivers/:id/location', updateDriverLocationHandler);
router.get('/drivers/:id', getDriverHandler);
router.get('/drivers/user/:userId', getDriverByUserIdHandler);
router.patch('/drivers/:id/availability', setDriverAvailabilityHandler);
router.post('/drivers', createDriverHandler);
router.get('/drivers/available', getAvailableDriversHandler);
router.post('/drivers/:id/accept', (req, res) => {
  res.json({ success: true, message: 'Accept endpoint handled via ride routes' });
});

export default router;
