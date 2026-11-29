require('dotenv').config();

function formatKenyanPhone(phone) {
  let cleaned = phone.replace(/\s+/g, '').replace('+', '');
  if (cleaned.startsWith('0')) {
    return '254' + cleaned.slice(1);
  }
  return cleaned;
}

async function triggerMpesaSTK(rawPhone, amount, bookingCode) {
  const phone = formatKenyanPhone(rawPhone);
  const { MPESA_CONSUMER_KEY, MPESA_CONSUMER_SECRET, MPESA_PASSKEY, MPESA_SHORTCODE, CALLBACK_URL } = process.env;

  if (!MPESA_CONSUMER_KEY || !MPESA_CONSUMER_SECRET) {
    console.log(`📲 [SIMULATED M-PESA STK PUSH] Sent KES ${amount} prompt to ${phone} for ${bookingCode}`);
    return { simulated: true, message: `STK Push prompt (KES ${amount}) sent to ${phone}` };
  }

  try {
    const auth = Buffer.from(`${MPESA_CONSUMER_KEY.trim()}:${MPESA_CONSUMER_SECRET.trim()}`).toString('base64');
    const tokenRes = await fetch('https://safaricom.co.ke', {
      method: 'GET',
      headers: {
        Authorization: `Basic ${auth}`,
        Accept: 'application/json',
        'User-Agent': 'curl/8.4.0'
      }
    });

    const tokenText = await tokenRes.text();
    if (!tokenRes.ok) {
      console.log(`📲 [M-Pesa Sandbox Blocked on Local IP — Simulated STK Push] KES ${amount} prompt queued for ${phone} (${bookingCode})`);
      return { simulated: true, message: `Simulated STK Push (KES ${amount}) for ${phone}` };
    }

    const { access_token } = JSON.parse(tokenText);

    const timestamp = new Date().toISOString().replace(/[^0-9]/g, '').slice(0, 14);
    const shortcode = (MPESA_SHORTCODE || '174379').trim();
    const password = Buffer.from(`${shortcode}${MPESA_PASSKEY.trim()}${timestamp}`).toString('base64');

    const stkRes = await fetch('https://safaricom.co.ke', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${access_token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': 'curl/8.4.0'
      },
      body: JSON.stringify({
        BusinessShortCode: shortcode,
        Password: password,
        Timestamp: timestamp,
        TransactionType: 'CustomerPayBillOnline',
        Amount: amount,
        PartyA: phone,
        PartyB: shortcode,
        PhoneNumber: phone,
        CallBackURL: CALLBACK_URL || 'https://example.com',
        AccountReference: bookingCode,
        TransactionDesc: 'Barbershop Deposit'
      })
    });

    const stkData = await stkRes.json();
    console.log('📲 M-Pesa STK Response:', stkData);
    return stkData;
  } catch (err) {
    console.log(`📲 [M-Pesa Offline Fallback] KES ${amount} prompt logged for ${phone}`);
    return { simulated: true };
  }
}

async function sendBookingSMS(rawPhone, customerName, bookingCode, date, time) {
  const phone = '+' + formatKenyanPhone(rawPhone);
  const message = `Hi ${customerName}, your FreshCut Barbershop slot is confirmed! Code: ${bookingCode} on ${date} at ${time}.`;
  const { AT_API_KEY, AT_USERNAME } = process.env;

  if (!AT_API_KEY || !AT_USERNAME) {
    console.log(`✉️ [SIMULATED SMS to ${phone}]: "${message}"`);
    return { simulated: true, message };
  }

  try {
    const params = new URLSearchParams({
      username: AT_USERNAME.trim(),
      to: phone,
      message
    });

    const smsRes = await fetch('https://africastalking.com', {
      method: 'POST',
      headers: {
        apiKey: AT_API_KEY.trim(),
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
        'User-Agent': 'curl/8.4.0'
      },
      body: params
    });

    const smsText = await smsRes.text();
    if (!smsRes.ok) {
      console.log(`✉️ [SMS Sandbox Blocked on Local IP — Simulated SMS to ${phone}]: "${message}"`);
      return { simulated: true, message };
    }

    const smsData = JSON.parse(smsText);
    console.log('✉️ SMS Response:', smsData);
    return smsData;
  } catch (err) {
    console.log(`✉️ [SMS Offline Fallback to ${phone}]: "${message}"`);
    return { simulated: true, message };
  }
}

module.exports = { triggerMpesaSTK, sendBookingSMS };
