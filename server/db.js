const { DatabaseSync } = require('node:sqlite');
const path = require('path');

let db;

async function initDB() {
  if (db) return db;

  const rawDb = new DatabaseSync(path.join(__dirname, 'barbershop.sqlite'));

  // Wrap synchronous calls to match async db.get / db.all / db.run / db.exec
  db = {
    exec: (sql) => rawDb.exec(sql),
    get: (sql, params = []) => rawDb.prepare(sql).get(...params),
    all: (sql, params = []) => rawDb.prepare(sql).all(...params),
    run: (sql, params = []) => rawDb.prepare(sql).run(...params)
  };

  db.exec(`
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

  const serviceCount = db.get('SELECT COUNT(*) as count FROM services');
  if (serviceCount.count === 0) {
    db.exec(`
      INSERT INTO services (name, duration_mins, price_kes) VALUES
        ('Executive Haircut & Fade', 45, 500),
        ('Beard Trim & Razor Lineup', 30, 300),
        ('Full VIP Grooming Package', 60, 800),
        ('Kids Cut Under 12', 30, 300);
    `);
  }

  const staffCount = db.get('SELECT COUNT(*) as count FROM staff');
  if (staffCount.count === 0) {
    db.exec(`
      INSERT INTO staff (name, specialty) VALUES
        ('Barber Kevin', 'Master Fade Specialist'),
        ('Barber Brian', 'Beard & Classic Cuts'),
        ('Barber Denis', 'Senior Stylist');
    `);
  }

  console.log('✅ Built-in SQLite database ready & barbershop data seeded');
  return db;
}

module.exports = { initDB };
