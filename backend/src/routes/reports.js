import express from 'express';
import {
  getDashboardStats,
  getSalesReport,
  getProductReport,
  exportSalesReportPDF
} from '../controllers/reportController.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = express.Router();

// Admin only routes
router.get('/dashboard', authenticate, authorize('admin'), getDashboardStats);
router.get('/sales', authenticate, authorize('admin'), getSalesReport);
router.get('/products', authenticate, authorize('admin'), getProductReport);
router.get('/export/pdf', authenticate, authorize('admin'), exportSalesReportPDF);

export default router;