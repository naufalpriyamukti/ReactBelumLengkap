import express from 'express';
import {
  createPayment,
  handleNotification,
  getPaymentStatus
} from '../controllers/paymentController.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

// User routes
router.post('/create', authenticate, createPayment);
router.get('/:id/status', authenticate, getPaymentStatus);

// Midtrans webhook (no auth required)
router.post('/notification', handleNotification);

export default router;