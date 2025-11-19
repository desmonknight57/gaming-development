// aviator/backend/index.js
require('dotenv').config();
const express = require('express');
const axios = require('axios');
const cors = require('cors');
const fs = require('fs');
const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;

/**
 * Simple health / root endpoint
 */
app.get('/', (req, res) => {
  res.json({ message: 'Backend is running successfully!' });
});

/**
 * Helper: gaussian random (Box-Muller)
 */
function randn_bm() {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

/**
 * Local JS sampler (surrogate for the ML model).
 * lastRounds should be an array of previous multipliers (numbers).
 */
function sampleCrashMultiplier(lastRounds) {
  if (!Array.isArray(lastRounds) || lastRounds.length === 0) {
    if (Math.random() < 0.02) return Math.exp(1.5 + 1.0 * randn_bm()); // occasional large hits
    return Math.exp(0.0 + 0.3 * randn_bm());
  }
  // geometric mean times noise
  const gm = Math.exp(lastRounds.map(Math.log).reduce((a, b) => a + b, 0) / lastRounds.length);
  const noise = Math.exp(0 + 0.4 * randn_bm());
  return Math.max(1.0, gm * noise);
}

/**
 * Safaricom Daraja STK Push helper
 */
async function getDarajaToken() {
  const consumerKey = process.env.DARAJA_CONSUMER_KEY;
  const consumerSecret = process.env.DARAJA_CONSUMER_SECRET;
  if (!consumerKey || !consumerSecret) {
    throw new Error('Daraja consumer key/secret not set in .env');
  }
  const url = 'https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials';
  const auth = Buffer.from(`${consumerKey}:${consumerSecret}`).toString('base64');
  const res = await axios.get(url, { headers: { Authorization: `Basic ${auth}` }});
  return res.data.access_token;
}

/**
 * STK Push endpoint
 * Body: { phone: "2547XXXXXXXX", amount: 100 }
 */
app.post('/api/stkpush', async (req, res) => {
  const { phone, amount } = req.body;
  if (!phone || !amount) return res.status(400).json({ error: 'phone and amount required' });
  if (amount > 50000) return res.status(400).json({ error: 'amount exceeds 50,000 KES limit' });

  try {
    const token = await getDarajaToken();

    // create Daraja timestamp in format YYYYMMDDHHMMSS
    const now = new Date();
    const pad = (n) => n.toString().padStart(2, '0');
    const timestamp = `${now.getFullYear()}${pad(now.getMonth()+1)}${pad(now.getDate())}${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;

    const shortcode = process.env.BUSINESS_SHORTCODE;
    const lipaNaMpesaPasskey = process.env.LIPA_NA_MPESA_PASSKEY;
    if (!shortcode || !lipaNaMpesaPasskey || !process.env.CALLBACK_URL) {
      return res.status(500).json({ error: 'Missing BUSINESS_SHORTCODE, LIPA_NA_MPESA_PASSKEY, or CALLBACK_URL in .env' });
    }

    const password = Buffer.from(`${shortcode}${lipaNaMpesaPasskey}${timestamp}`).toString('base64');

    const payload = {
      BusinessShortCode: shortcode,
      Password: password,
      Timestamp: timestamp,
      TransactionType: "CustomerPayBillOnline",
      Amount: amount,
      PartyA: phone,
      PartyB: shortcode,
      PhoneNumber: phone,
      CallBackURL: process.env.CALLBACK_URL,
      AccountReference: "AVIATOR_DEPOSIT",
      TransactionDesc: "Deposit for Aviator"
    };

    const darajaRes = await axios.post('https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest', payload, {
      headers: { Authorization: `Bearer ${token}` }
    });

    return res.json({ result: darajaRes.data });
  } catch (err) {
    console.error('STK Push error:', err.response?.data || err.message);
    return res.status(500).json({ error: 'STK Push failed', detail: err.response?.data || err.message });
  }
});

/**
 * Start round endpoint (returns a sampled crash multiplier)
 * Optionally you could accept lastRounds in body to use it as input
 * Body example: { lastRounds: [1.02,1.1,1.03,...] }
 */
let lastRounds = [1.02, 1.1, 1.03, 1.5, 2.0, 1.2, 1.02, 1.03];
app.post('/api/start-round', (req, res) => {
  const body = req.body || {};
  const useHistory = Array.isArray(body.lastRounds) && body.lastRounds.length > 0 ? body.lastRounds : lastRounds;
  const multiplier = sampleCrashMultiplier(useHistory);

  // update local history (trim to last 100)
  lastRounds.push(multiplier);
  if (lastRounds.length > 100) lastRounds.shift();

  // return the multiplier (server-side should keep it secret in real game)
  res.json({ multiplier: multiplier, crashAt: multiplier });
});

/**
 * Sample MPESA callback endpoint (Daraja will POST confirmation here)
 * Save the payment result to a DB / log it and credit user only after verifying.
 */
app.post('/api/mpesa-callback', async (req, res) => {
  try {
    // Daraja will POST JSON with transaction result. Log it for now.
    console.log('MPESA callback received:', JSON.stringify(req.body).slice(0, 1000));
    // TODO: verify, validate, store transaction in DB and update user's balance.
    // respond with HTTP 200 quickly
    res.json({ result: 'received' });
  } catch (err) {
    console.error('callback error', err);
    res.status(500).json({ error: 'callback handling failed' });
  }
});

/**
 * Start server
 */
app.listen(PORT, () => console.log(`Backend running on ${PORT}`));
