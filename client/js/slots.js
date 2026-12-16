const API_BASE = 'https://freshcut-barbershop-1.onrender.com';
const slotsContainer = document.getElementById('slots-container');
const selectedTimeInput = document.getElementById('selected-time');
const dateInput = document.getElementById('date');
const staffSelect = document.getElementById('staff');
const serviceSelect = document.getElementById('service');
const bookingForm = document.getElementById('booking-form');
const feedback = document.getElementById('feedback');

// Pre-select service from URL query (?service=2)
const urlParams = new URLSearchParams(window.location.search);
if (urlParams.get('service')) {
  serviceSelect.value = urlParams.get('service');
}

// Set default date to today & prevent past dates
const today = new Date().toISOString().split('T');
dateInput.value = today;
dateInput.min = today;

const shopHours = [
  '09:00', '10:00', '11:00', '12:00',
  '13:00', '14:00', '15:00', '16:00', '17:00', '18:00'
];

// Fetch taken slots from SQLite for chosen barber & date
async function loadAvailableSlots() {
  const staffId = staffSelect.value;
  const date = dateInput.value;
  slotsContainer.innerHTML = '<p style="color: var(--muted);">Loading slots...</p>';
  selectedTimeInput.value = '';

  try {
    const res = await fetch(`${API_BASE}/api/slots?staffId=${staffId}&date=${date}`);


    const bookedSlots = await res.json();
    renderSlots(bookedSlots);
  } catch (err) {
    slotsContainer.innerHTML = '<p style="color: #e74c3c;">Failed to load slots.</p>';
  }
}

function renderSlots(bookedSlots = []) {
  slotsContainer.innerHTML = '';

  shopHours.forEach((time) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'slot-btn';
    btn.textContent = time;

    if (bookedSlots.includes(time)) {
      btn.disabled = true;
      btn.title = 'Already booked';
    }

    btn.addEventListener('click', () => {
      document.querySelectorAll('.slot-btn').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
      selectedTimeInput.value = time;
    });

    slotsContainer.appendChild(btn);
  });
}

// Reload slots whenever barber or date changes
staffSelect.addEventListener('change', loadAvailableSlots);
dateInput.addEventListener('change', loadAvailableSlots);

// Submit booking to POST /api/bookings
bookingForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!selectedTimeInput.value) {
    feedback.className = 'status-msg error';
    feedback.textContent = 'Please select an available time slot first.';
    return;
  }

  const payload = {
    serviceId: serviceSelect.value,
    staffId: staffSelect.value,
    date: dateInput.value,
    startTime: selectedTimeInput.value,
    customerName: document.getElementById('name').value.trim(),
    customerPhone: document.getElementById('phone').value.trim()
  };

  try {
   const res = await fetch(`${API_BASE}/api/bookings`, {

  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(payload)
});

    const data = await res.json();

    if (!res.ok) {
      feedback.className = 'status-msg error';
      feedback.textContent = data.error || 'Could not complete booking.';
      loadAvailableSlots();
      return;
    }

    feedback.className = 'status-msg success';
    feedback.innerHTML = `✅ Booking Confirmed! Your reference code is <strong>${data.bookingCode}</strong>. Save this code to check or cancel your slot.`;
    bookingForm.reset();
    dateInput.value = payload.date;
    staffSelect.value = payload.staffId;
    loadAvailableSlots();
  } catch (err) {
    feedback.className = 'status-msg error';
    feedback.textContent = 'Network error. Please try again.';
  }
});

// Load slots on page open
loadAvailableSlots();
