const { Pool } = require('pg');

let db;

function toPgSql(sql) {
  let idx = 0;
  return sql
    .replace(/\bbookings\b/g, 'fc_bookings')
    .replace(/\bservices\b/g, 'fc_services')
    .replace(/\bstaff\b/g, 'fc_staff')
    .replace(/\?/g, () => `$${++idx}`);
}

async function initDB() {
  if (db) return db;

  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
  });

  db = {
    exec: async (sql) => pool.query(toPgSql(sql)),
    get: async (sql, params = []) => {
      const res = await pool.query(toPgSql(sql), params);
      return res.rows[0] || null;
    },
    all: async (sql, params = []) => {
      const res = await pool.query(toPgSql(sql), params);
      return res.rows;
    },
    run: async (sql, params = []) => {
      await pool.query(toPgSql(sql), params);
    }
  };

  await pool.query('SELECT 1');
  console.log('✅ Connected to Supabase PostgreSQL');
  return db;
}

module.exports = { initDB };
