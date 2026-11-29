const sqlite3 = require('sqlite3');
const { open } = require('sqlite');
const path = require('path');

let db;

async function initDB() {
  if (db) return db;

  db = await open({
    filename: path.join(__dirname, 'barbershop.sqlite'),
    driver: sqlite3.Database
  });

  // Create tables
  await db.exec(`
    CREATE TABLE IF NOT EXISTS services (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      duration_mins INTEGER NOT NULL,
      price_kes INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS staff (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      specialty TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      service_id INTEGER NOT NULL,
      staff_id INTEGER NOT NULL,
      booking_date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      status TEXT DEFAULT 'confirmed',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (service_id) REFERENCES services(id),
      FOREIGN KEY (staff_id) REFERENCES staff(id)
    );
  `);

  // Seed default services if empty
  const serviceCount = await db.get('SELECT COUNT(*) as count FROM services');
  if (serviceCount.count === 0) {
    await db.exec(`
      INSERT INTO services (name, duration_mins, price_kes) VALUES
        ('Executive Haircut & Fade', 45, 500),
        ('Beard Trim & Razor Lineup', 30, 300),
        ('Full VIP Grooming Package', 60, 800),
        ('Kids Cut Under 12', 30, 300);
    `);
  }

  // Seed default barbers if empty
  const staffCount = await db.get('SELECT COUNT(*) as count FROM staff');
  if (staffCount.count === 0) {
    await db.exec(`
      INSERT INTO staff (name, specialty) VALUES
        ('Barber Kevin', 'Master Fade Specialist'),
        ('Barber Brian', 'Beard & Classic Cuts'),
        ('Barber Denis', 'Senior Stylist');
    `);
  }

  console.log('✅ SQLite database ready & barbershop data seeded');
  return db;
}

module.exports = { initDB };
