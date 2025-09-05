import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

dotenv.config();

// For development without MySQL server, we'll create mock database functions
const MOCK_DB = !process.env.DB_HOST || process.env.DB_HOST === 'localhost';

let pool = null;
let mockData = {
  users: [
    {
      id: 1,
      username: 'admin',
      email: 'admin@gamestore.com',
      password: '$2a$12$pxRKbofMZxsZGwmSqolU0u42RKAc009gno83zGLftCSkzSbMcv9Qi', // admin123
      role: 'admin',
      is_active: 1,
      profile_image: null,
      created_at: new Date(),
      updated_at: new Date()
    },
    {
      id: 2,
      username: 'user1',
      email: 'user@example.com',
      password: '$2a$12$pxRKbofMZxsZGwmSqolU0u42RKAc009gno83zGLftCSkzSbMcv9Qi', // admin123
      role: 'user',
      is_active: 1,
      profile_image: null,
      created_at: new Date(),
      updated_at: new Date()
    }
  ],
  products: [
    {
      id: 1,
      name: 'Mobile Legends',
      description: 'Top-up Diamond Mobile Legends Bang Bang',
      image: '/images/mobile-legends.jpg',
      category: 'MOBA',
      is_active: 1,
      sort_order: 1,
      created_at: new Date(),
      updated_at: new Date()
    },
    {
      id: 2,
      name: 'Free Fire',
      description: 'Top-up Diamond Free Fire',
      image: '/images/free-fire.jpg',
      category: 'Battle Royale',
      is_active: 1,
      sort_order: 2,
      created_at: new Date(),
      updated_at: new Date()
    },
    {
      id: 3,
      name: 'PUBG Mobile',
      description: 'Top-up UC PUBG Mobile',
      image: '/images/pubg.jpg',
      category: 'Battle Royale',
      is_active: 1,
      sort_order: 3,
      created_at: new Date(),
      updated_at: new Date()
    },
    {
      id: 4,
      name: 'Genshin Impact',
      description: 'Top-up Genesis Crystal Genshin Impact',
      image: '/images/genshin.jpg',
      category: 'RPG',
      is_active: 1,
      sort_order: 4,
      created_at: new Date(),
      updated_at: new Date()
    }
  ],
  items: [
    { id: 1, product_id: 1, name: '86 Diamond', price: 20000, bonus: '0 Bonus', is_active: 1, sort_order: 1, created_at: new Date(), updated_at: new Date() },
    { id: 2, product_id: 1, name: '172 Diamond', price: 40000, bonus: '0 Bonus', is_active: 1, sort_order: 2, created_at: new Date(), updated_at: new Date() },
    { id: 3, product_id: 1, name: '257 Diamond', price: 60000, bonus: '1 Bonus', is_active: 1, sort_order: 3, created_at: new Date(), updated_at: new Date() },
    { id: 4, product_id: 2, name: '70 Diamond', price: 12000, bonus: '0 Bonus', is_active: 1, sort_order: 1, created_at: new Date(), updated_at: new Date() },
    { id: 5, product_id: 2, name: '140 Diamond', price: 24000, bonus: '0 Bonus', is_active: 1, sort_order: 2, created_at: new Date(), updated_at: new Date() },
    { id: 6, product_id: 3, name: '60 UC', price: 12000, bonus: '5 Bonus', is_active: 1, sort_order: 1, created_at: new Date(), updated_at: new Date() },
  ],
  orders: [],
  transactions: []
};

let nextId = {
  users: 3,
  products: 5,
  items: 7,
  orders: 1,
  transactions: 1
};

if (!MOCK_DB) {
  const dbConfig = {
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 3306,
    user: process.env.DB_USER || 'root', 
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'gamestore_db',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    charset: 'utf8mb4'
  };

  pool = mysql.createPool(dbConfig);
}

// Test database connection
export async function connectDB() {
  try {
    if (MOCK_DB) {
      console.log('✅ Using Mock Database (MySQL not available)');
      return true;
    }
    
    const connection = await pool.getConnection();
    console.log('✅ MySQL Database connected successfully');
    connection.release();
    return pool;
  } catch (error) {
    console.log('⚠️  MySQL not available, using mock database');
    return true;
  }
}

// Mock query executor
function executeMockQuery(query, params = []) {
  const queryLower = query.toLowerCase().trim();
  
  if (queryLower.startsWith('select')) {
    return handleMockSelect(query, params);
  } else if (queryLower.startsWith('insert')) {
    return handleMockInsert(query, params);
  } else if (queryLower.startsWith('update')) {
    return handleMockUpdate(query, params);
  } else if (queryLower.startsWith('delete')) {
    return handleMockDelete(query, params);
  }
  
  return [];
}

function handleMockSelect(query, params) {
  const queryLower = query.toLowerCase();
  
  if (queryLower.includes('from users')) {
    let results = [...mockData.users];
    
    if (queryLower.includes('where')) {
      // Handle simple WHERE conditions
      if (params.length > 0) {
        if (queryLower.includes('email =')) {
          results = results.filter(u => u.email === params[0]);
        } else if (queryLower.includes('id =')) {
          results = results.filter(u => u.id === params[0]);
        } else if (queryLower.includes('username =')) {
          results = results.filter(u => u.username === params[0]);
        }
      }
    }
    
    return results;
  }
  
  if (queryLower.includes('from products')) {
    let results = [...mockData.products];
    
    if (queryLower.includes('where')) {
      if (params.length > 0) {
        if (queryLower.includes('id =')) {
          results = results.filter(p => p.id === params[0]);
        } else if (queryLower.includes('category =')) {
          results = results.filter(p => p.category === params[0]);
        }
      }
    }
    
    return results;
  }
  
  if (queryLower.includes('from items')) {
    let results = [...mockData.items];
    
    if (queryLower.includes('where')) {
      if (params.length > 0) {
        if (queryLower.includes('product_id =')) {
          results = results.filter(i => i.product_id === params[0]);
        } else if (queryLower.includes('id =')) {
          results = results.filter(i => i.id === params[0]);
        }
      }
    }
    
    return results;
  }
  
  if (queryLower.includes('from orders')) {
    return [...mockData.orders];
  }
  
  return [];
}

function handleMockInsert(query, params) {
  const queryLower = query.toLowerCase();
  
  if (queryLower.includes('into users')) {
    const newUser = {
      id: nextId.users++,
      username: params[0],
      email: params[1],
      password: params[2],
      role: params[3] || 'user',
      is_active: 1,
      profile_image: null,
      created_at: new Date(),
      updated_at: new Date()
    };
    mockData.users.push(newUser);
    return { insertId: newUser.id };
  }
  
  if (queryLower.includes('into products')) {
    const newProduct = {
      id: nextId.products++,
      name: params[0],
      description: params[1] || '',
      image: params[2] || null,
      category: params[3] || '',
      is_active: params[4] !== undefined ? params[4] : 1,
      sort_order: params[5] || 0,
      created_at: new Date(),
      updated_at: new Date()
    };
    mockData.products.push(newProduct);
    return { insertId: newProduct.id };
  }
  
  if (queryLower.includes('into items')) {
    const newItem = {
      id: nextId.items++,
      product_id: params[0],
      name: params[1],
      price: params[2],
      bonus: params[3] || '',
      is_active: params[4] !== undefined ? params[4] : 1,
      sort_order: params[5] || 0,
      created_at: new Date(),
      updated_at: new Date()
    };
    mockData.items.push(newItem);
    return { insertId: newItem.id };
  }
  
  return { insertId: 1 };
}

function handleMockUpdate(query, params) {
  // Simple mock update - just return success
  return { affectedRows: 1 };
}

function handleMockDelete(query, params) {
  // Simple mock delete - just return success
  return { affectedRows: 1 };
}

// Export pool for use in other modules
export { pool };

// Helper function to execute queries
export async function executeQuery(query, params = []) {
  try {
    if (MOCK_DB || !pool) {
      return executeMockQuery(query, params);
    }
    
    const [results] = await pool.execute(query, params);
    return results;
  } catch (error) {
    console.error('Query execution error:', error);
    throw error;
  }
}

// Helper function for transactions
export async function withTransaction(callback) {
  if (MOCK_DB || !pool) {
    // Mock transaction - just execute the callback
    return await callback({
      execute: async (query, params) => {
        return [executeMockQuery(query, params)];
      }
    });
  }
  
  const connection = await pool.getConnection();
  
  try {
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}