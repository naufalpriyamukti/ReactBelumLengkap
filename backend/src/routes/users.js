import express from 'express';
import {
  getProfile,
  updateProfile,
  changePassword,
  getUserTransactions
} from '../controllers/userController.js';
import { authenticate } from '../middleware/auth.js';
import { uploadSingle } from '../middleware/upload.js';

const router = express.Router();

// User routes (all require authentication)
router.get('/profile', authenticate, getProfile);
router.put('/profile', authenticate, uploadSingle('profile_image'), updateProfile);
router.put('/change-password', authenticate, changePassword);
router.get('/transactions', authenticate, getUserTransactions);

export default router;