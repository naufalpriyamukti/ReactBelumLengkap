import { executeQuery } from '../config/database.js';
import bcrypt from 'bcryptjs';
import Joi from 'joi';
import path from 'path';
import fs from 'fs/promises';

// Validation schemas
const updateProfileSchema = Joi.object({
  username: Joi.string().alphanum().min(3).max(30),
  email: Joi.string().email()
});

const changePasswordSchema = Joi.object({
  current_password: Joi.string().required(),
  new_password: Joi.string().min(6).max(50).required()
});

// Get user profile
export const getProfile = async (req, res, next) => {
  try {
    const [user] = await executeQuery(
      'SELECT id, username, email, role, profile_image, created_at FROM users WHERE id = ?',
      [req.user.id]
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      data: { user }
    });
  } catch (error) {
    next(error);
  }
};

// Update user profile
export const updateProfile = async (req, res, next) => {
  try {
    const { error, value } = updateProfileSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        message: error.details[0].message
      });
    }

    const { username, email } = value;
    const userId = req.user.id;

    // Get current user data
    const [currentUser] = await executeQuery(
      'SELECT * FROM users WHERE id = ?',
      [userId]
    );

    if (!currentUser) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Check if username or email already exists (for other users)
    if (username && username !== currentUser.username) {
      const [existingUsername] = await executeQuery(
        'SELECT id FROM users WHERE username = ? AND id != ?',
        [username, userId]
      );

      if (existingUsername) {
        return res.status(400).json({
          success: false,
          message: 'Username already exists'
        });
      }
    }

    if (email && email !== currentUser.email) {
      const [existingEmail] = await executeQuery(
        'SELECT id FROM users WHERE email = ? AND id != ?',
        [email, userId]
      );

      if (existingEmail) {
        return res.status(400).json({
          success: false,
          message: 'Email already exists'
        });
      }
    }

    // Handle profile image upload
    let profileImage = currentUser.profile_image;
    if (req.file) {
      // Delete old profile image if exists
      if (currentUser.profile_image) {
        try {
          await fs.unlink(path.join(process.cwd(), currentUser.profile_image.replace('/', '')));
        } catch (err) {
          console.log('Old profile image not found or could not be deleted');
        }
      }
      
      profileImage = `/uploads/profiles/${req.file.filename}`;
    }

    // Update user
    await executeQuery(
      'UPDATE users SET username = ?, email = ?, profile_image = ? WHERE id = ?',
      [username || currentUser.username, email || currentUser.email, profileImage, userId]
    );

    // Get updated user data
    const [updatedUser] = await executeQuery(
      'SELECT id, username, email, role, profile_image, created_at FROM users WHERE id = ?',
      [userId]
    );

    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: { user: updatedUser }
    });
  } catch (error) {
    next(error);
  }
};

// Change password
export const changePassword = async (req, res, next) => {
  try {
    const { error, value } = changePasswordSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        message: error.details[0].message
      });
    }

    const { current_password, new_password } = value;
    const userId = req.user.id;

    // Get current user
    const [user] = await executeQuery(
      'SELECT password FROM users WHERE id = ?',
      [userId]
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Verify current password
    const isCurrentPasswordValid = await bcrypt.compare(current_password, user.password);
    if (!isCurrentPasswordValid) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect'
      });
    }

    // Hash new password
    const salt = await bcrypt.genSalt(12);
    const hashedNewPassword = await bcrypt.hash(new_password, salt);

    // Update password
    await executeQuery(
      'UPDATE users SET password = ? WHERE id = ?',
      [hashedNewPassword, userId]
    );

    res.json({
      success: true,
      message: 'Password changed successfully'
    });
  } catch (error) {
    next(error);
  }
};

// Get user transactions
export const getUserTransactions = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { status, limit = 20, offset = 0 } = req.query;

    let query = `
      SELECT o.*, p.name as product_name, i.name as item_name,
             t.payment_type, t.transaction_status, t.settlement_time
      FROM orders o
      JOIN products p ON o.product_id = p.id
      JOIN items i ON o.item_id = i.id
      LEFT JOIN transactions t ON o.id = t.order_id
      WHERE o.user_id = ?
    `;
    let params = [userId];

    if (status) {
      query += ' AND o.status = ?';
      params.push(status);
    }

    query += ' ORDER BY o.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));

    const transactions = await executeQuery(query, params);

    // Get total count
    let countQuery = 'SELECT COUNT(*) as total FROM orders WHERE user_id = ?';
    let countParams = [userId];
    
    if (status) {
      countQuery += ' AND status = ?';
      countParams.push(status);
    }
    
    const [countResult] = await executeQuery(countQuery, countParams);

    res.json({
      success: true,
      data: { 
        transactions,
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