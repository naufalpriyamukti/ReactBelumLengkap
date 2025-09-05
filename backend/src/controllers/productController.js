import { executeQuery } from '../config/database.js';
import Joi from 'joi';
import path from 'path';
import fs from 'fs/promises';

// Validation schemas
const productSchema = Joi.object({
  name: Joi.string().min(2).max(100).required(),
  description: Joi.string().max(500).allow(''),
  category: Joi.string().max(50).allow(''),
  is_active: Joi.boolean().default(true),
  sort_order: Joi.number().integer().min(0).default(0)
});

// Get all products (public)
export const getAllProducts = async (req, res, next) => {
  try {
    const { category, active } = req.query;
    
    let query = 'SELECT * FROM products';
    let params = [];
    let conditions = [];

    if (category) {
      conditions.push('category = ?');
      params.push(category);
    }

    if (active !== undefined) {
      conditions.push('is_active = ?');
      params.push(active === 'true');
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    query += ' ORDER BY sort_order ASC, created_at DESC';

    const products = await executeQuery(query, params);

    res.json({
      success: true,
      data: { products }
    });
  } catch (error) {
    next(error);
  }
};

// Get product by ID (public)
export const getProductById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const [product] = await executeQuery(
      'SELECT * FROM products WHERE id = ?',
      [id]
    );

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    // Get product items
    const items = await executeQuery(
      'SELECT * FROM items WHERE product_id = ? AND is_active = 1 ORDER BY sort_order ASC, price ASC',
      [id]
    );

    res.json({
      success: true,
      data: { 
        product: {
          ...product,
          items
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

// Create product (admin only)
export const createProduct = async (req, res, next) => {
  try {
    // Validate input
    const { error, value } = productSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        message: error.details[0].message
      });
    }

    const { name, description, category, is_active, sort_order } = value;
    let image = null;

    // Handle uploaded image
    if (req.file) {
      image = `/uploads/products/${req.file.filename}`;
    }

    const result = await executeQuery(
      'INSERT INTO products (name, description, image, category, is_active, sort_order) VALUES (?, ?, ?, ?, ?, ?)',
      [name, description, image, category, is_active, sort_order]
    );

    const [newProduct] = await executeQuery(
      'SELECT * FROM products WHERE id = ?',
      [result.insertId]
    );

    res.status(201).json({
      success: true,
      message: 'Product created successfully',
      data: { product: newProduct }
    });
  } catch (error) {
    next(error);
  }
};

// Update product (admin only)
export const updateProduct = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Check if product exists
    const [existingProduct] = await executeQuery(
      'SELECT * FROM products WHERE id = ?',
      [id]
    );

    if (!existingProduct) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    // Validate input
    const { error, value } = productSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        message: error.details[0].message
      });
    }

    const { name, description, category, is_active, sort_order } = value;
    let image = existingProduct.image;

    // Handle uploaded image
    if (req.file) {
      // Delete old image if exists
      if (existingProduct.image) {
        try {
          await fs.unlink(path.join(process.cwd(), existingProduct.image.replace('/', '')));
        } catch (err) {
          console.log('Old image not found or could not be deleted');
        }
      }
      
      image = `/uploads/products/${req.file.filename}`;
    }

    await executeQuery(
      'UPDATE products SET name = ?, description = ?, image = ?, category = ?, is_active = ?, sort_order = ? WHERE id = ?',
      [name, description, image, category, is_active, sort_order, id]
    );

    const [updatedProduct] = await executeQuery(
      'SELECT * FROM products WHERE id = ?',
      [id]
    );

    res.json({
      success: true,
      message: 'Product updated successfully',
      data: { product: updatedProduct }
    });
  } catch (error) {
    next(error);
  }
};

// Delete product (admin only)
export const deleteProduct = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Check if product exists
    const [product] = await executeQuery(
      'SELECT * FROM products WHERE id = ?',
      [id]
    );

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    // Check if product has orders
    const [orderCount] = await executeQuery(
      'SELECT COUNT(*) as count FROM orders WHERE product_id = ?',
      [id]
    );

    if (orderCount.count > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete product with existing orders. Deactivate instead.'
      });
    }

    // Delete product image if exists
    if (product.image) {
      try {
        await fs.unlink(path.join(process.cwd(), product.image.replace('/', '')));
      } catch (err) {
        console.log('Image not found or could not be deleted');
      }
    }

    await executeQuery('DELETE FROM products WHERE id = ?', [id]);

    res.json({
      success: true,
      message: 'Product deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};