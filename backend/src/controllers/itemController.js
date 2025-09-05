import { executeQuery } from '../config/database.js';
import Joi from 'joi';

// Validation schemas
const itemSchema = Joi.object({
  product_id: Joi.number().integer().required(),
  name: Joi.string().min(2).max(100).required(),
  price: Joi.number().min(0).required(),
  bonus: Joi.string().max(50).allow(''),
  is_active: Joi.boolean().default(true),
  sort_order: Joi.number().integer().min(0).default(0)
});

// Get all items
export const getAllItems = async (req, res, next) => {
  try {
    const { product_id, active } = req.query;
    
    let query = `
      SELECT i.*, p.name as product_name 
      FROM items i 
      JOIN products p ON i.product_id = p.id
    `;
    let params = [];
    let conditions = [];

    if (product_id) {
      conditions.push('i.product_id = ?');
      params.push(product_id);
    }

    if (active !== undefined) {
      conditions.push('i.is_active = ?');
      params.push(active === 'true');
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    query += ' ORDER BY i.product_id, i.sort_order ASC, i.price ASC';

    const items = await executeQuery(query, params);

    res.json({
      success: true,
      data: { items }
    });
  } catch (error) {
    next(error);
  }
};

// Get items by product ID
export const getItemsByProduct = async (req, res, next) => {
  try {
    const { productId } = req.params;

    // Check if product exists
    const [product] = await executeQuery(
      'SELECT id, name FROM products WHERE id = ?',
      [productId]
    );

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    const items = await executeQuery(
      'SELECT * FROM items WHERE product_id = ? AND is_active = 1 ORDER BY sort_order ASC, price ASC',
      [productId]
    );

    res.json({
      success: true,
      data: { 
        product,
        items 
      }
    });
  } catch (error) {
    next(error);
  }
};

// Create item (admin only)
export const createItem = async (req, res, next) => {
  try {
    // Validate input
    const { error, value } = itemSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        message: error.details[0].message
      });
    }

    const { product_id, name, price, bonus, is_active, sort_order } = value;

    // Check if product exists
    const [product] = await executeQuery(
      'SELECT id FROM products WHERE id = ?',
      [product_id]
    );

    if (!product) {
      return res.status(400).json({
        success: false,
        message: 'Product not found'
      });
    }

    const result = await executeQuery(
      'INSERT INTO items (product_id, name, price, bonus, is_active, sort_order) VALUES (?, ?, ?, ?, ?, ?)',
      [product_id, name, price, bonus, is_active, sort_order]
    );

    const [newItem] = await executeQuery(
      `SELECT i.*, p.name as product_name 
       FROM items i 
       JOIN products p ON i.product_id = p.id 
       WHERE i.id = ?`,
      [result.insertId]
    );

    res.status(201).json({
      success: true,
      message: 'Item created successfully',
      data: { item: newItem }
    });
  } catch (error) {
    next(error);
  }
};

// Update item (admin only)
export const updateItem = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Check if item exists
    const [existingItem] = await executeQuery(
      'SELECT * FROM items WHERE id = ?',
      [id]
    );

    if (!existingItem) {
      return res.status(404).json({
        success: false,
        message: 'Item not found'
      });
    }

    // Validate input
    const { error, value } = itemSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        message: error.details[0].message
      });
    }

    const { product_id, name, price, bonus, is_active, sort_order } = value;

    // Check if product exists
    const [product] = await executeQuery(
      'SELECT id FROM products WHERE id = ?',
      [product_id]
    );

    if (!product) {
      return res.status(400).json({
        success: false,
        message: 'Product not found'
      });
    }

    await executeQuery(
      'UPDATE items SET product_id = ?, name = ?, price = ?, bonus = ?, is_active = ?, sort_order = ? WHERE id = ?',
      [product_id, name, price, bonus, is_active, sort_order, id]
    );

    const [updatedItem] = await executeQuery(
      `SELECT i.*, p.name as product_name 
       FROM items i 
       JOIN products p ON i.product_id = p.id 
       WHERE i.id = ?`,
      [id]
    );

    res.json({
      success: true,
      message: 'Item updated successfully',
      data: { item: updatedItem }
    });
  } catch (error) {
    next(error);
  }
};

// Delete item (admin only)
export const deleteItem = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Check if item exists
    const [item] = await executeQuery(
      'SELECT * FROM items WHERE id = ?',
      [id]
    );

    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'Item not found'
      });
    }

    // Check if item has orders
    const [orderCount] = await executeQuery(
      'SELECT COUNT(*) as count FROM orders WHERE item_id = ?',
      [id]
    );

    if (orderCount.count > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete item with existing orders. Deactivate instead.'
      });
    }

    await executeQuery('DELETE FROM items WHERE id = ?', [id]);

    res.json({
      success: true,
      message: 'Item deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};