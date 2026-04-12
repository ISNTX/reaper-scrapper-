'use strict';

const express = require('express');
const path = require('path');
const { runAudit } = require('./lib/auditor');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Simple in-memory rate limiter: max 10 audit requests per minute per IP
const auditRateMap = new Map();
const RATE_LIMIT_WINDOW = 60 * 1000; // 1 minute
const RATE_LIMIT_MAX = 10;

function auditRateLimit(req, res, next) {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const entry = auditRateMap.get(ip) || { count: 0, windowStart: now };

  if (now - entry.windowStart > RATE_LIMIT_WINDOW) {
    entry.count = 0;
    entry.windowStart = now;
  }

  entry.count += 1;
  auditRateMap.set(ip, entry);

  if (entry.count > RATE_LIMIT_MAX) {
    return res.status(429).json({ error: 'Too many audit requests. Please wait a minute and try again.' });
  }
  next();
}

// Main audit endpoint
app.post('/api/audit', auditRateLimit, async (req, res) => {
  const { url } = req.body;

  if (!url || typeof url !== 'string') {
    return res.status(400).json({ error: 'A valid URL is required.' });
  }

  let normalized = url.trim();
  if (!/^https?:\/\//i.test(normalized)) {
    normalized = 'https://' + normalized;
  }

  try {
    new URL(normalized);
  } catch {
    return res.status(400).json({ error: 'Invalid URL format.' });
  }

  try {
    const results = await runAudit(normalized);
    res.json(results);
  } catch (err) {
    console.error('Audit error:', err.message);
    res.status(500).json({ error: `Audit failed: ${err.message}` });
  }
});

// Serve dashboard for all other routes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`🔍 Reaper Scrapper running at http://localhost:${PORT}`);
});

module.exports = app;
