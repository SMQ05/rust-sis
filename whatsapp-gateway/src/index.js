'use strict';

/**
 * SIS WhatsApp Gateway — Main Entry Point
 *
 * Express REST API  +  WebSocket server for real-time QR push.
 * Runs on PORT (default 3002) alongside the Rust backend on 8080.
 */

// Load .env from the gateway dir, then fall back to parent project .env
require('dotenv').config();
const parentEnvPath = require('path').resolve(__dirname, '../../.env');
require('dotenv').config({ path: parentEnvPath });

const express = require('express');
const cors = require('cors');
const http = require('http');
const { WebSocketServer } = require('ws');
const { URL } = require('url');

const SessionManager = require('./session-manager');
const db = require('./db');
const { validatePhone } = require('./phone-utils');

// ── Configuration ────────────────────────────────────────────
const PORT = parseInt(process.env.PORT || '3002', 10);
const API_KEY = process.env.WHATSAPP_GATEWAY_API_KEY || '';

// ── Bootstrap ────────────────────────────────────────────────
db.initDb();
const manager = new SessionManager();

const app = express();
app.use(cors());
app.use(express.json());

// ── API Key Middleware ───────────────────────────────────────
function requireApiKey(req, res, next) {
  // Health check is public
  if (req.path === '/api/health') return next();

  if (!API_KEY) {
    // No API key configured — allow all (dev mode)
    return next();
  }

  const provided = req.headers['x-api-key'];
  if (provided !== API_KEY) {
    return res.status(401).json({ error: 'Invalid or missing API key' });
  }
  next();
}

app.use(requireApiKey);

// ── REST Endpoints ──────────────────────────────────────────

// Health check (public)
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    active_sessions: manager.activeCount,
    uptime: process.uptime(),
  });
});

// List all sessions
app.get('/api/sessions', (_req, res) => {
  res.json({ sessions: manager.listSessions() });
});

// Start a new session for a school
app.post('/api/sessions/start', async (req, res) => {
  try {
    const { school_id } = req.body;
    if (!school_id) {
      return res.status(400).json({ error: 'school_id is required' });
    }

    await manager.createSession(school_id);
    res.json({ success: true, session_id: school_id });
  } catch (err) {
    console.error('[API] start session error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Get current QR code for a school
app.get('/api/sessions/:school_id/qr', (req, res) => {
  const { school_id } = req.params;
  const entry = manager.getStatus(school_id);

  if (!entry) {
    return res.status(404).json({ error: 'No session found. Start one first.' });
  }

  if (entry.status === 'connected') {
    return res.json({ status: 'connected', phone_number: entry.phoneNumber });
  }

  if (entry.qr) {
    return res.json({ qr: entry.qr });
  }

  res.json({ status: entry.status, message: 'QR not yet available, please wait...' });
});

// Get session status
app.get('/api/sessions/:school_id/status', (req, res) => {
  const { school_id } = req.params;
  const entry = manager.getStatus(school_id);

  if (!entry) {
    return res.json({ status: 'disconnected' });
  }

  const result = { status: entry.status };
  if (entry.phoneNumber) result.phone_number = entry.phoneNumber;
  res.json(result);
});

// Disconnect a session
app.post('/api/sessions/:school_id/disconnect', async (req, res) => {
  try {
    const { school_id } = req.params;
    await manager.disconnectSession(school_id);
    res.json({ success: true });
  } catch (err) {
    console.error('[API] disconnect error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Send a single message
app.post('/api/messages/send', async (req, res) => {
  try {
    const { school_id, phone, message } = req.body;

    if (!school_id || !phone || !message) {
      return res.status(400).json({ error: 'school_id, phone, and message are required' });
    }

    const phoneCheck = validatePhone(phone);
    if (!phoneCheck.valid) {
      return res.status(400).json({ error: `Invalid phone: ${phoneCheck.error}` });
    }

    const result = await manager.sendMessage(school_id, phone, message);
    res.json({ success: true, message_id: result.message_id });
  } catch (err) {
    console.error('[API] send message error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Send bulk messages
app.post('/api/messages/send-bulk', async (req, res) => {
  try {
    const { school_id, recipients } = req.body;

    if (!school_id || !Array.isArray(recipients) || recipients.length === 0) {
      return res.status(400).json({ error: 'school_id and non-empty recipients array are required' });
    }

    let sent = 0;
    let failed = 0;
    const errors = [];

    for (const { phone, message } of recipients) {
      try {
        const phoneCheck = validatePhone(phone);
        if (!phoneCheck.valid) {
          failed++;
          errors.push({ phone, error: phoneCheck.error });
          continue;
        }

        await manager.sendMessage(school_id, phone, message);
        sent++;

        // Small delay between messages to avoid rate limits
        await new Promise((r) => setTimeout(r, 500));
      } catch (err) {
        failed++;
        errors.push({ phone, error: err.message });
      }
    }

    res.json({ success: true, sent, failed, errors: errors.length > 0 ? errors : undefined });
  } catch (err) {
    console.error('[API] bulk send error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ── HTTP + WebSocket Server ─────────────────────────────────

const server = http.createServer(app);

const wss = new WebSocketServer({ noServer: true });

// Map school_id → Set<WebSocket>
const wsClients = new Map();

// Handle upgrade requests for WebSocket
server.on('upgrade', (request, socket, head) => {
  try {
    const url = new URL(request.url, `http://localhost:${PORT}`);
    const match = url.pathname.match(/^\/ws\/(.+)$/);

    if (!match) {
      socket.destroy();
      return;
    }

    // Check API key if configured (via query param for WebSocket)
    if (API_KEY) {
      const key = url.searchParams.get('api_key');
      if (key !== API_KEY) {
        socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
        socket.destroy();
        return;
      }
    }

    const schoolId = match[1];

    wss.handleUpgrade(request, socket, head, (ws) => {
      ws.schoolId = schoolId;
      wss.emit('connection', ws, request);
    });
  } catch {
    socket.destroy();
  }
});

wss.on('connection', (ws) => {
  const schoolId = ws.schoolId;
  console.log(`[WS] Client connected for school: ${schoolId}`);

  if (!wsClients.has(schoolId)) {
    wsClients.set(schoolId, new Set());
  }
  wsClients.get(schoolId).add(ws);

  // Send current status immediately
  const entry = manager.getStatus(schoolId);
  if (entry) {
    if (entry.status === 'connected') {
      ws.send(JSON.stringify({ type: 'connected', phone: entry.phoneNumber }));
    } else if (entry.qr) {
      ws.send(JSON.stringify({ type: 'qr', data: entry.qr }));
    } else {
      ws.send(JSON.stringify({ type: 'status', status: entry.status }));
    }
  }

  ws.on('close', () => {
    const clients = wsClients.get(schoolId);
    if (clients) {
      clients.delete(ws);
      if (clients.size === 0) wsClients.delete(schoolId);
    }
  });
});

/**
 * Broadcast a message to all WebSocket clients for a given school.
 */
function broadcastToSchool(schoolId, data) {
  const clients = wsClients.get(schoolId);
  if (!clients) return;
  const payload = JSON.stringify(data);
  for (const ws of clients) {
    if (ws.readyState === 1) {
      ws.send(payload);
    }
  }
}

// ── Session Manager Events → WebSocket ──────────────────────

manager.on('qr', (schoolId, qrDataUrl) => {
  broadcastToSchool(schoolId, { type: 'qr', data: qrDataUrl });
});

manager.on('status', (schoolId, status, phoneNumber) => {
  if (status === 'connected') {
    broadcastToSchool(schoolId, { type: 'connected', phone: phoneNumber });
  } else if (status === 'disconnected') {
    broadcastToSchool(schoolId, { type: 'disconnected' });
  }
});

// ── Start ───────────────────────────────────────────────────

server.listen(PORT, async () => {
  console.log(`
╔══════════════════════════════════════════════════╗
║   SIS WhatsApp Gateway                          ║
║   REST API : http://localhost:${PORT}/api         ║
║   WebSocket: ws://localhost:${PORT}/ws/:school_id  ║
╚══════════════════════════════════════════════════╝
  `);

  // Auto-reconnect previously active sessions
  try {
    await manager.autoReconnect();
  } catch (err) {
    console.error('[STARTUP] Auto-reconnect error:', err.message);
  }
});

// ── Graceful Shutdown ───────────────────────────────────────

async function shutdown() {
  console.log('\n[SHUTDOWN] Closing WhatsApp sessions...');
  for (const [schoolId] of manager.sessions) {
    try {
      const entry = manager.sessions.get(schoolId);
      if (entry?.socket) entry.socket.end();
    } catch { /* ignore */ }
  }
  await db.closeDb();
  server.close();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
