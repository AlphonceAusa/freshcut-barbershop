const express = require('express');
const path = require('path');
const cors = require('cors');
require('dotenv').config();
const { initDB } = require('./db');
const { triggerMpesaSTK, sendBookingSMS } = require('./notify');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../client')));

// Live-reload ping
const serverStartTime = Date.now();
app.get('/api/dev-ping', (req, res) => {
  res.json({ startedAt: serverStartTime });
});

// 1. Get taken time slots for a specific barber & date
app.get('/api/slots', async (req, res) => {
  try {
    const db = await initDB();
    const { staffId, date } = req.query;
    const rows = await db.all(
      `SELECT start_time FROM bookings 
       WHERE staff_id = ? AND booking_date = ? AND status != 'cancelled'`,
      [staffId, date]
    );
    res.json(rows.map(r => r.start_time));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. Create a new booking (with double-booking prevention, STK Push & SMS)
app.post('/api/bookings', async (req, res) => {
  try {
    const db = await initDB();
    const { serviceId, staffId, date, startTime, customerName, customerPhone } = req.body;

    const conflict = await db.get(
      `SELECT id FROM bookings WHERE staff_id = ? AND booking_date = ? 
       AND start_time = ? AND status != 'cancelled'`,
      [staffId, date, startTime]
    );

    if (conflict) {
      return res.status(409).json({ error: 'Slot already taken. Pick another time.' });
    }

    const code = 'BK-' + Math.floor(1000 + Math.random() * 9000);
    await db.run(
      `INSERT INTO bookings (code, service_id, staff_id, booking_date, start_time, customer_name, phone)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [code, serviceId, staffId, date, startTime, customerName, customerPhone]
    );

    // Trigger KES 100 commitment deposit STK push & SMS confirmation
    const stkResult = await triggerMpesaSTK(customerPhone, 100, code);
    const smsResult = await sendBookingSMS(customerPhone, customerName, code, date, startTime);

    res.status(201).json({
      success: true,
      bookingCode: code,
      stkStatus: stkResult.message || 'M-Pesa prompt sent to your phone',
      smsStatus: smsResult.simulated ? 'SMS simulated in terminal' : 'SMS sent'
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 3. Look up a booking by code
app.get('/api/bookings/:code', async (req, res) => {
  try {
    const db = await initDB();
    const booking = await db.get(
      `SELECT b.*, s.name as service_name, s.price_kes, st.name as staff_name
       FROM bookings b
       JOIN services s ON b.service_id = s.id
       JOIN staff st ON b.staff_id = st.id
       WHERE b.code = ?`,
      [req.params.code.toUpperCase()]
    );

    if (!booking) return res.status(404).json({ error: 'Booking code not found.' });
    res.json(booking);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 4. Admin: Get all bookings for a date
app.get('/api/admin/bookings', async (req, res) => {
  try {
    const db = await initDB();
    const { date } = req.query;
    const rows = await db.all(
      `SELECT b.*, s.name as service_name, st.name as staff_name
       FROM bookings b
       JOIN services s ON b.service_id = s.id
       JOIN staff st ON b.staff_id = st.id
       WHERE b.booking_date = ?
       ORDER BY b.start_time ASC`,
      [date]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 5. Update booking status (complete or cancel)
app.patch('/api/bookings/:code/status', async (req, res) => {
  try {
    const db = await initDB();
    const { status } = req.body;
    await db.run(
      `UPDATE bookings SET status = ? WHERE code = ?`,
      [status, req.params.code.toUpperCase()]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

initDB().then(() => {
  app.listen(PORT, () => {
    console.log(`🚀 Barbershop app running live at http://localhost:${PORT}`);
  });
});
