import mysql from 'mysql2/promise';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function setupDatabase() {
  try {
    console.log('🚀 Setting up GameStore database...');

    // Create connection without database first
    const connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || 3306,
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || ''
    });

    // Create database if not exists
    await connection.execute(`CREATE DATABASE IF NOT EXISTS ${process.env.DB_NAME || 'gamestore_db'} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    console.log('✅ Database created/verified');

    await connection.end();

    // Connect to the specific database
    const dbConnection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || 3306,
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'gamestore_db',
      multipleStatements: true
    });

    // Read and execute schema file
    const schemaPath = path.join(__dirname, '../../database_schema.sql');
    const schemaSql = await fs.readFile(schemaPath, 'utf8');
    
    // Split by delimiter and execute statements
    const statements = schemaSql.split(';').filter(stmt => stmt.trim().length > 0);
    
    for (const statement of statements) {
      const trimmedStatement = statement.trim();
      if (trimmedStatement && !trimmedStatement.startsWith('--') && !trimmedStatement.startsWith('/*')) {
        try {
          await dbConnection.execute(trimmedStatement);
        } catch (error) {
          // Skip errors for already existing objects
          if (!error.message.includes('already exists') && !error.message.includes('Duplicate')) {
            console.warn(`Warning executing statement: ${error.message}`);
          }
        }
      }
    }

    console.log('✅ Database schema created successfully');

    // Add profile_image column to users table if not exists
    try {
      await dbConnection.execute(`
        ALTER TABLE users ADD COLUMN profile_image VARCHAR(255) NULL AFTER password
      `);
      console.log('✅ Added profile_image column to users table');
    } catch (error) {
      if (!error.message.includes('Duplicate column')) {
        console.warn('Warning adding profile_image column:', error.message);
      }
    }

    await dbConnection.end();
    console.log('🎉 Database setup completed successfully!');

  } catch (error) {
    console.error('❌ Database setup failed:', error);
    process.exit(1);
  }
}

setupDatabase();