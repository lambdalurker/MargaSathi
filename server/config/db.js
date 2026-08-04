import sqlite3 from 'sqlite3';
import { fileURLToPath } from 'url';
import path from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Store database outside the config folder
const dbPath = path.resolve(__dirname, '../database.sqlite');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
  // Users table
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE,
      password TEXT,
      role TEXT
    )
  `);

  // Obstacles table
  db.run(`
    CREATE TABLE IF NOT EXISTS obstacles (
      id TEXT PRIMARY KEY,
      type TEXT,
      severity TEXT,
      lat REAL,
      lng REAL,
      radius REAL,
      createdAt INTEGER,
      expiresAt INTEGER,
      userId INTEGER,
      FOREIGN KEY(userId) REFERENCES users(id)
    )
  `);
});

export default db;
