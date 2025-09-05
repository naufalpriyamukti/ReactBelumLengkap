import { executeQuery, withTransaction } from '../config/database.js';
import Joi from 'joi';

// Validation schemas
const orderSchema = Joi.object({
  product_id: Joi.number().integer().required(),
  item_id: Joi.number().integer().required(),
  game_username: Joi.string().min(3).max(100).required()
});

const updateStatusSchema = Joi.object({
  status: Joi.string().valid('pending', 'processing', 'completed', 'failed', 'cancelled').required(),
  notes: Joi.string().max(500).allow('')
});

// Generate unique order ID
async function generateOrderId() {
  const prefix = 'GS';
  let suffix, orderId, exists;
  
  do {
    suffix = Math.floor(Math.random() * 900000) + 100000;
    orderId = `${prefix}${suffix.toString().padStart(6, '0')}`;
    
    const [existingOrder] = await executeQuery(
      'SELECT id FROM orders WHERE order_id = ?',
      [orderId]
    );
    exists = !!existingOrder;
  } while (exists);
  
  return orderId;
}

// Create order
export const createOrder = async (req, res, next) => {
  try {
    // Validate input
    const { error, value } = orderSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        message: error.details[0].message
      });
    }

    const { product_id, item_id, game_username } = value;
    const user_id = req.user.id;

    const result = await withTransaction(async (connection) => {
      // Check if product and item exist
      const [product] = await connection.execute(
        'SELECT id, name FROM products WHERE id = ? AND is_active = 1',
        [product_id]
      );

      if (!product.length) {
        throw new Error('Product not found or inactive');
      }

      const [item] = await connection.execute(
        'SELECT id, name, price FROM items WHERE id = ? AND product_id = ? AND is_active = 1',
        [item_id, product_id]
      );

      if (!item.length) {
        throw new Error('Item not found or inactive');
      }

      // Generate order ID
      const orderId = await generateOrderId();
      
      // Calculate amounts
      const amount = item[0].price;
      const admin_fee = 1000; // Default admin fee
      const total_amount = amount + admin_fee;

      // Create order
      const [orderResult] = await connection.execute(
        `INSERT INTO orders (order_id, user_id, product_id, item_id, game_username, amount, admin_fee, total_amount, status) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
        [orderId, user_id, product_id, item_id, game_username, amount, admin_fee, total_amount]
      );

      // Get complete order data
      const [newOrder] = await connection.execute(
        `SELECT o.*, p.name as product_name, i.name as item_name, u.username, u.email
         FROM orders o
         JOIN products p ON o.product_id = p.id
         JOIN items i ON o.item_id = i.id
         JOIN users u ON o.user_id = u.id
         WHERE o.id = ?`,
        [orderResult.insertId]
      );

      return newOrder[0];
    });

    res.status(201).json({
      success: true,
      message: 'Order created successfully',
      data: { order: result }
    });
  } catch (error) {
    next(error);
  }
};

// Get user orders
export const getUserOrders = async (req, res, next) => {
  try {
    const user_id = req.user.id;
    const { status, limit = 20, offset = 0 } = req.query;

    let query = `
      SELECT o.*, p.name as product_name, i.name as item_name,
             t.payment_type, t.transaction_status
      FROM orders o
      JOIN products p ON o.product_id = p.id
      JOIN items i ON o.item_id = i.id
      LEFT JOIN transactions t ON o.id = t.order_id
      WHERE o.user_id = ?
    `;
    let params = [user_id];

    if (status) {
      query += ' AND o.status = ?';
      params.push(status);
    }

    query += ' ORDER BY o.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));

    const orders = await executeQuery(query, params);

    // Get total count
    let countQuery = 'SELECT COUNT(*) as total FROM orders WHERE user_id = ?';
    let countParams = [user_id];
    
    if (status) {
      countQuery += ' AND status = ?';
      countParams.push(status);
    }
    
    const [countResult] = await executeQuery(countQuery, countParams);

    res.json({
      success: true,
      data: { 
        orders,
        pagination: {
          total: countResult.total,
          limit: parseInt(limit),
          offset: parseInt(offset)
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

// Get order by ID
export const getOrderById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const user_id = req.user.id;
    const isAdmin = req.user.role === 'admin';

    let query = `
      SELECT o.*, p.name as product_name, i.name as item_name, u.username, u.email,
             t.payment_type, t.transaction_status, t.payment_url
      FROM orders o
      JOIN products p ON o.product_id = p.id
      JOIN items i ON o.item_id = i.id
      JOIN users u ON o.user_id = u.id
      LEFT JOIN transactions t ON o.id = t.order_id
      WHERE o.id = ?
    `;
    
    let params = [id];

    // Non-admin users can only see their own orders
    if (!isAdmin) {
      query += ' AND o.user_id = ?';
      params.push(user_id);
    }

    const [order] = await executeQuery(query, params);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    res.json({
      success: true,
      data: { order }
    });
  } catch (error) {
    next(error);
  }
};

// Get all orders (admin only)
export const getAllOrders = async (req, res, next) => {
  try {
    const { status, limit = 50, offset = 0, search } = req.query;

    let query = `
      SELECT o.*, p.name as product_name, i.name as item_name, u.username, u.email,
             t.payment_type, t.transaction_status
      FROM orders o
      JOIN products p ON o.product_id = p.id
      JOIN items i ON o.item_id = i.id
      JOIN users u ON o.user_id = u.id
      LEFT JOIN transactions t ON o.id = t.order_id
      WHERE 1=1
    `;
    let params = [];

    if (status) {
      query += ' AND o.status = ?';
      params.push(status);
    }

    if (search) {
      query += ' AND (o.order_id LIKE ? OR u.username LIKE ? OR u.email LIKE ?)';
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm);
    }

    query += ' ORDER BY o.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));

    const orders = await executeQuery(query, params);

    // Get total count
    let countQuery = 'SELECT COUNT(*) as total FROM orders o JOIN users u ON o.user_id = u.id WHERE 1=1';
    let countParams = [];
    
    if (status) {
      countQuery += ' AND o.status = ?';
      countParams.push(status);
    }
    
    if (search) {
      countQuery += ' AND (o.order_id LIKE ? OR u.username LIKE ? OR u.email LIKE ?)';
      const searchTerm = `%${search}%`;
      countParams.push(searchTerm, searchTerm, searchTerm);
    }
    
    const [countResult] = await executeQuery(countQuery, countParams);

    res.json({
      success: true,
      data: { 
        orders,
        pagination: {
          total: countResult.total,
          limit: parseInt(limit),
          offset: parseInt(offset)
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

// Update order status (admin only)
export const updateOrderStatus = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Check if order exists
    const [order] = await executeQuery(
      'SELECT * FROM orders WHERE id = ?',
      [id]
    );

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    // Validate input
    const { error, value } = updateStatusSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        message: error.details[0].message
      });
    }

    const { status, notes } = value;

    // Update order
    let updateQuery = 'UPDATE orders SET status = ?, notes = ?';
    let updateParams = [status, notes];

    // Set processed_at or completed_at timestamps
    if (status === 'processing' && order.status === 'pending') {
      updateQuery += ', processed_at = NOW()';
    } else if (status === 'completed' && order.status !== 'completed') {
      updateQuery += ', completed_at = NOW()';
    }

    updateQuery += ' WHERE id = ?';
    updateParams.push(id);

    await executeQuery(updateQuery, updateParams);

    // Get updated order
    const [updatedOrder] = await executeQuery(
      `SELECT o.*, p.name as product_name, i.name as item_name, u.username, u.email
       FROM orders o
       JOIN products p ON o.product_id = p.id
       JOIN items i ON o.item_id = i.id
       JOIN users u ON o.user_id = u.id
       WHERE o.id = ?`,
      [id]
    );

    res.json({
      success: true,
      message: 'Order status updated successfully',
      data: { order: updatedOrder }
    });
  } catch (error) {
    next(error);
  }
};