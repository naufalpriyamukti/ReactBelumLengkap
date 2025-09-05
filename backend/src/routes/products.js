import express from 'express';
import {
  getAllProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct
} from '../controllers/productController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { uploadSingle } from '../middleware/upload.js';

const router = express.Router();

// Public routes
router.get('/', getAllProducts);
router.get('/:id', getProductById);

// Admin only routes
router.post('/', authenticate, authorize('admin'), uploadSingle('image'), createProduct);
router.put('/:id', authenticate, authorize('admin'), uploadSingle('image'), updateProduct);
router.delete('/:id', authenticate, authorize('admin'), deleteProduct);

export default router;