import express from 'express';
import {
  getAllItems,
  getItemsByProduct,
  createItem,
  updateItem,
  deleteItem
} from '../controllers/itemController.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = express.Router();

// Public routes
router.get('/', getAllItems);
router.get('/product/:productId', getItemsByProduct);

// Admin only routes
router.post('/', authenticate, authorize('admin'), createItem);
router.put('/:id', authenticate, authorize('admin'), updateItem);
router.delete('/:id', authenticate, authorize('admin'), deleteItem);

export default router;