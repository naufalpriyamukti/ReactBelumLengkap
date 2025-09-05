import pkg from 'midtrans-client';
const { Snap } = pkg;
import { executeQuery, withTransaction } from '../config/database.js';
import Joi from 'joi';

// Initialize Midtrans Snap
const snap = new Snap({
  isProduction: process.env.MIDTRANS_IS_PRODUCTION === 'true',
  serverKey: process.env.MIDTRANS_SERVER_KEY,
  clientKey: process.env.MIDTRANS_CLIENT_KEY
});

// Validation schemas
const createPaymentSchema = Joi.object({
  order_id: Joi.number().integer().required()
});

// Create payment with Midtrans
export const createPayment = async (req, res, next) => {
  try {
    // Validate input
    const { error, value } = createPaymentSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        message: error.details[0].message
      });
    }

    const { order_id } = value;
    const user_id = req.user.id;

    // Get order details
    const [order] = await executeQuery(
      `SELECT o.*, p.name as product_name, i.name as item_name, u.username, u.email
       FROM orders o
       JOIN products p ON o.product_id = p.id
       JOIN items i ON o.item_id = i.id
       JOIN users u ON o.user_id = u.id
       WHERE o.id = ? AND o.user_id = ? AND o.status = 'pending'`,
      [order_id, user_id]
    );

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found or not available for payment'
      });
    }

    // Check if payment already exists
    const [existingTransaction] = await executeQuery(
      'SELECT id FROM transactions WHERE order_id = ?',
      [order_id]
    );

    if (existingTransaction) {
      return res.status(400).json({
        success: false,
        message: 'Payment already exists for this order'
      });
    }

    // Prepare Midtrans transaction data
    const midtransOrderId = `${order.order_id}-${Date.now()}`;
    const parameter = {
      transaction_details: {
        order_id: midtransOrderId,
        gross_amount: order.total_amount
      },
      credit_card: {
        secure: true
      },
      item_details: [
        {
          id: order.item_id,
          price: order.amount,
          quantity: 1,
          name: `${order.product_name} - ${order.item_name}`
        },
        {
          id: 'admin_fee',
          price: order.admin_fee,
          quantity: 1,
          name: 'Admin Fee'
        }
      ],
      customer_details: {
        first_name: order.username,
        email: order.email
      }
    };

    // Create Midtrans transaction
    const transaction = await snap.createTransaction(parameter);

    // Save transaction to database
    await executeQuery(
      `INSERT INTO transactions (order_id, midtrans_order_id, payment_url, amount, transaction_status) 
       VALUES (?, ?, ?, ?, 'pending')`,
      [order_id, midtransOrderId, transaction.redirect_url, order.total_amount]
    );

    // Update order status to processing
    await executeQuery(
      'UPDATE orders SET status = ? WHERE id = ?',
      ['processing', order_id]
    );

    res.json({
      success: true,
      message: 'Payment created successfully',
      data: {
        payment_url: transaction.redirect_url,
        token: transaction.token,
        order_id: midtransOrderId
      }
    });
  } catch (error) {
    console.error('Midtrans error:', error);
    next(error);
  }
};

// Handle Midtrans notification webhook
export const handleNotification = async (req, res, next) => {
  try {
    const notification = req.body;
    
    const statusResponse = await snap.transaction.notification(notification);
    const orderId = statusResponse.order_id;
    const transactionStatus = statusResponse.transaction_status;
    const fraudStatus = statusResponse.fraud_status;

    console.log(`Transaction notification received. Order ID: ${orderId}. Transaction status: ${transactionStatus}. Fraud status: ${fraudStatus}`);

    await withTransaction(async (connection) => {
      // Get transaction from database
      const [transaction] = await connection.execute(
        'SELECT * FROM transactions WHERE midtrans_order_id = ?',
        [orderId]
      );

      if (!transaction.length) {
        throw new Error('Transaction not found');
      }

      const transactionData = transaction[0];

      // Update transaction
      let updateTransactionQuery = `
        UPDATE transactions 
        SET transaction_status = ?, fraud_status = ?, midtrans_response = ?, payment_type = ?
      `;
      let updateTransactionParams = [
        transactionStatus,
        fraudStatus,
        JSON.stringify(statusResponse),
        statusResponse.payment_type
      ];

      // Set settlement time for successful payments
      if (['capture', 'settlement'].includes(transactionStatus)) {
        updateTransactionQuery += ', settlement_time = NOW()';
      }

      updateTransactionQuery += ' WHERE id = ?';
      updateTransactionParams.push(transactionData.id);

      await connection.execute(updateTransactionQuery, updateTransactionParams);

      // Update order status based on transaction status
      let orderStatus = 'processing';
      
      if (transactionStatus === 'capture' || transactionStatus === 'settlement') {
        if (fraudStatus === 'accept') {
          orderStatus = 'completed';
        }
      } else if (['cancel', 'deny', 'expire'].includes(transactionStatus)) {
        orderStatus = 'failed';
      }

      let updateOrderQuery = 'UPDATE orders SET status = ?';
      let updateOrderParams = [orderStatus];

      if (orderStatus === 'completed') {
        updateOrderQuery += ', completed_at = NOW()';
      }

      updateOrderQuery += ' WHERE id = ?';
      updateOrderParams.push(transactionData.order_id);

      await connection.execute(updateOrderQuery, updateOrderParams);
    });

    res.json({ status: 'success' });
  } catch (error) {
    console.error('Notification handling error:', error);
    next(error);
  }
};

// Check payment status
export const getPaymentStatus = async (req, res, next) => {
  try {
    const { id } = req.params; // transaction ID
    const user_id = req.user.id;

    const [transaction] = await executeQuery(
      `SELECT t.*, o.order_id, o.user_id, o.status as order_status
       FROM transactions t
       JOIN orders o ON t.order_id = o.id
       WHERE t.id = ? AND o.user_id = ?`,
      [id, user_id]
    );

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found'
      });
    }

    // Get latest status from Midtrans
    try {
      const statusResponse = await snap.transaction.status(transaction.midtrans_order_id);
      
      // Update transaction if status changed
      if (statusResponse.transaction_status !== transaction.transaction_status) {
        await executeQuery(
          'UPDATE transactions SET transaction_status = ?, midtrans_response = ? WHERE id = ?',
          [statusResponse.transaction_status, JSON.stringify(statusResponse), transaction.id]
        );
        
        transaction.transaction_status = statusResponse.transaction_status;
      }
    } catch (midtransError) {
      console.log('Error fetching from Midtrans:', midtransError.message);
    }

    res.json({
      success: true,
      data: { transaction }
    });
  } catch (error) {
    next(error);
  }
};