import { executeQuery } from '../config/database.js';
import pkg from 'pdfkit';
const PDFDocument = pkg;
import Joi from 'joi';

// Validation schemas
const reportSchema = Joi.object({
  start_date: Joi.date().iso(),
  end_date: Joi.date().iso().min(Joi.ref('start_date')),
  format: Joi.string().valid('json', 'pdf').default('json')
});

// Get dashboard statistics
export const getDashboardStats = async (req, res, next) => {
  try {
    // Get basic stats
    const [stats] = await executeQuery(`
      SELECT 
        (SELECT COUNT(*) FROM products WHERE is_active = 1) as total_products,
        (SELECT COUNT(*) FROM orders) as total_orders,
        (SELECT COALESCE(SUM(total_amount), 0) FROM orders WHERE status = 'completed') as total_revenue,
        (SELECT COUNT(*) FROM orders WHERE status = 'pending') as pending_orders
    `);

    // Get today's stats
    const [todayStats] = await executeQuery(`
      SELECT 
        COUNT(*) as today_orders,
        COALESCE(SUM(total_amount), 0) as today_revenue
      FROM orders 
      WHERE DATE(created_at) = CURDATE() AND status = 'completed'
    `);

    // Get this month's stats
    const [monthStats] = await executeQuery(`
      SELECT 
        COUNT(*) as month_orders,
        COALESCE(SUM(total_amount), 0) as month_revenue
      FROM orders 
      WHERE YEAR(created_at) = YEAR(CURDATE()) 
        AND MONTH(created_at) = MONTH(CURDATE()) 
        AND status = 'completed'
    `);

    // Get recent orders
    const recentOrders = await executeQuery(`
      SELECT o.order_id, o.total_amount, o.status, o.created_at,
             u.username, p.name as product_name
      FROM orders o
      JOIN users u ON o.user_id = u.id
      JOIN products p ON o.product_id = p.id
      ORDER BY o.created_at DESC
      LIMIT 5
    `);

    res.json({
      success: true,
      data: {
        overview: {
          ...stats,
          today_orders: todayStats.today_orders,
          today_revenue: todayStats.today_revenue,
          month_orders: monthStats.month_orders,
          month_revenue: monthStats.month_revenue
        },
        recent_orders: recentOrders
      }
    });
  } catch (error) {
    next(error);
  }
};

// Get sales report
export const getSalesReport = async (req, res, next) => {
  try {
    const { error, value } = reportSchema.validate(req.query);
    if (error) {
      return res.status(400).json({
        success: false,
        message: error.details[0].message
      });
    }

    const { start_date, end_date, format } = value;

    // Default to last 30 days if no dates provided
    let dateFilter = '';
    let params = [];
    
    if (start_date && end_date) {
      dateFilter = 'AND DATE(o.created_at) BETWEEN ? AND ?';
      params = [start_date, end_date];
    } else {
      dateFilter = 'AND o.created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)';
    }

    // Daily sales data
    const dailySales = await executeQuery(`
      SELECT 
        DATE(o.created_at) as date,
        COUNT(*) as total_orders,
        SUM(o.total_amount) as total_revenue,
        COUNT(CASE WHEN o.status = 'completed' THEN 1 END) as completed_orders,
        SUM(CASE WHEN o.status = 'completed' THEN o.total_amount ELSE 0 END) as completed_revenue
      FROM orders o 
      WHERE 1=1 ${dateFilter}
      GROUP BY DATE(o.created_at)
      ORDER BY date DESC
    `, params);

    // Product performance
    const productPerformance = await executeQuery(`
      SELECT 
        p.name as product_name,
        COUNT(o.id) as total_orders,
        SUM(o.total_amount) as total_revenue,
        COUNT(CASE WHEN o.status = 'completed' THEN 1 END) as completed_orders,
        SUM(CASE WHEN o.status = 'completed' THEN o.total_amount ELSE 0 END) as completed_revenue
      FROM products p
      LEFT JOIN orders o ON p.id = o.product_id ${dateFilter.replace('AND', 'AND')}
      GROUP BY p.id, p.name
      ORDER BY completed_revenue DESC
    `, params);

    // Status distribution
    const statusDistribution = await executeQuery(`
      SELECT 
        status,
        COUNT(*) as count,
        SUM(total_amount) as revenue
      FROM orders o
      WHERE 1=1 ${dateFilter}
      GROUP BY status
    `, params);

    const reportData = {
      daily_sales: dailySales,
      product_performance: productPerformance,
      status_distribution: statusDistribution,
      period: {
        start_date: start_date || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        end_date: end_date || new Date().toISOString().split('T')[0]
      }
    };

    if (format === 'pdf') {
      // Generate PDF report
      const pdfBuffer = await generateSalesReportPDF(reportData);
      
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename=sales-report-${Date.now()}.pdf`);
      res.send(pdfBuffer);
    } else {
      res.json({
        success: true,
        data: reportData
      });
    }
  } catch (error) {
    next(error);
  }
};

// Get product performance report
export const getProductReport = async (req, res, next) => {
  try {
    const productReport = await executeQuery(`
      SELECT 
        p.id,
        p.name as product_name,
        p.category,
        COUNT(o.id) as total_orders,
        SUM(o.total_amount) as total_revenue,
        COUNT(CASE WHEN o.status = 'completed' THEN 1 END) as completed_orders,
        SUM(CASE WHEN o.status = 'completed' THEN o.total_amount ELSE 0 END) as completed_revenue,
        AVG(CASE WHEN o.status = 'completed' THEN o.total_amount END) as avg_order_value,
        MIN(o.created_at) as first_order_date,
        MAX(o.created_at) as last_order_date
      FROM products p
      LEFT JOIN orders o ON p.id = o.product_id
      GROUP BY p.id, p.name, p.category
      ORDER BY completed_revenue DESC
    `);

    res.json({
      success: true,
      data: { products: productReport }
    });
  } catch (error) {
    next(error);
  }
};

// Generate PDF report
async function generateSalesReportPDF(data) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument();
      const buffers = [];

      doc.on('data', buffers.push.bind(buffers));
      doc.on('end', () => {
        const pdfData = Buffer.concat(buffers);
        resolve(pdfData);
      });

      // Header
      doc.fontSize(20).text('Sales Report', 50, 50);
      doc.fontSize(12).text(`Period: ${data.period.start_date} to ${data.period.end_date}`, 50, 80);
      
      let yPosition = 120;

      // Daily Sales Summary
      doc.fontSize(16).text('Daily Sales Summary', 50, yPosition);
      yPosition += 30;

      const totalRevenue = data.daily_sales.reduce((sum, day) => sum + (day.completed_revenue || 0), 0);
      const totalOrders = data.daily_sales.reduce((sum, day) => sum + (day.completed_orders || 0), 0);

      doc.fontSize(12)
        .text(`Total Revenue: Rp ${totalRevenue.toLocaleString()}`, 50, yPosition)
        .text(`Total Orders: ${totalOrders}`, 50, yPosition + 20);
      
      yPosition += 60;

      // Product Performance
      doc.fontSize(16).text('Top Products', 50, yPosition);
      yPosition += 30;

      data.product_performance.slice(0, 5).forEach((product, index) => {
        doc.fontSize(10)
          .text(`${index + 1}. ${product.product_name}`, 50, yPosition)
          .text(`Revenue: Rp ${(product.completed_revenue || 0).toLocaleString()}`, 200, yPosition)
          .text(`Orders: ${product.completed_orders || 0}`, 350, yPosition);
        yPosition += 20;
      });

      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}

// Export sales report to PDF
export const exportSalesReportPDF = async (req, res, next) => {
  try {
    // Set format to PDF and call getSalesReport
    req.query.format = 'pdf';
    await getSalesReport(req, res, next);
  } catch (error) {
    next(error);
  }
};