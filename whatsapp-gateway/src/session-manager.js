'use strict';

/**
 * Baileys Multi-Session Manager for SIS WhatsApp Gateway.
 *
 * Each school (tenant) gets its own Baileys connection.
 * Auth state is persisted to disk in ./sessions/{schoolId}/.
 * Supports auto-reconnect with exponential backoff.
 */

const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore,
} = require('@whiskeysockets/baileys');
const QRCode = require('qrcode');
const pino = require('pino');
const path = require('path');
const fs = require('fs');
const { EventEmitter } = require('events');

const db = require('./db');
const { formatPhoneForWhatsApp } = require('./phone-utils');

const SESSION_DIR = process.env.SESSION_DIR || './sessions';
const MAX_RETRIES = parseInt(process.env.MAX_RETRIES || '5', 10);
const RECONNECT_INTERVAL = parseInt(process.env.RECONNECT_INTERVAL || '5000', 10);
const LOG_LEVEL = process.env.LOG_LEVEL || 'info';

/**
 * @typedef {Object} SessionEntry
 * @property {import('@whiskeysockets/baileys').WASocket|null} socket
 * @property {string|null} qr            - Current QR code data URI (base64 PNG)
 * @property {'disconnected'|'connecting'|'qr_ready'|'connected'} status
 * @property {string|null} phoneNumber   - Connected phone number
 * @property {number} retries            - Current retry count
 * @property {NodeJS.Timeout|null} retryTimer
 */

class SessionManager extends EventEmitter {
  constructor() {
    super();
    /** @type {Map<string, SessionEntry>} */
    this.sessions = new Map();
    this.logger = pino({ level: LOG_LEVEL, name: 'session-manager' });

    // Ensure session directory exists
    if (!fs.existsSync(SESSION_DIR)) {
      fs.mkdirSync(SESSION_DIR, { recursive: true });
    }
  }

  // ─── Public API ──────────────────────────────────────────────

  /**
   * Create (or restart) a Baileys session for a school.
   * @param {string} schoolId
   * @returns {Promise<SessionEntry>}
   */
  async createSession(schoolId) {
    // If already connected, return existing
    const existing = this.sessions.get(schoolId);
    if (existing && existing.status === 'connected') {
      this.logger.info({ schoolId }, 'Session already connected');
      return existing;
    }

    // Clean up any stale socket
    if (existing?.socket) {
      try { existing.socket.end(); } catch { /* ignore */ }
    }

    const entry = {
      socket: null,
      qr: null,
      status: 'connecting',
      phoneNumber: null,
      retries: 0,
      retryTimer: null,
    };
    this.sessions.set(schoolId, entry);

    await this._initSocket(schoolId, entry);
    return entry;
  }

  /**
   * Get current status for a school.
   * @param {string} schoolId
   * @returns {SessionEntry|null}
   */
  getStatus(schoolId) {
    return this.sessions.get(schoolId) || null;
  }

  /**
   * Get the current QR code image (base64 data URI) for a school.
   * @param {string} schoolId
   * @returns {string|null}
   */
  getQR(schoolId) {
    const entry = this.sessions.get(schoolId);
    return entry?.qr || null;
  }

  /**
   * Send a text message via a school's connected session.
   * @param {string} schoolId
   * @param {string} phone   - Raw phone number
   * @param {string} message - Text body
   * @returns {Promise<{message_id: string}>}
   */
  async sendMessage(schoolId, phone, message) {
    const entry = this.sessions.get(schoolId);
    if (!entry || entry.status !== 'connected' || !entry.socket) {
      throw new Error(`No active session for school ${schoolId}`);
    }

    const jid = formatPhoneForWhatsApp(phone);
    const result = await entry.socket.sendMessage(jid, { text: message });
    this.logger.info({ schoolId, phone: jid, messageId: result.key.id }, 'Message sent');
    return { message_id: result.key.id };
  }

  /**
   * Disconnect a school's session.
   * @param {string} schoolId
   */
  async disconnectSession(schoolId) {
    const entry = this.sessions.get(schoolId);
    if (!entry) return;

    // Clear retry timer
    if (entry.retryTimer) {
      clearTimeout(entry.retryTimer);
      entry.retryTimer = null;
    }

    entry.retries = MAX_RETRIES; // prevent auto-reconnect

    if (entry.socket) {
      try { entry.socket.end(); } catch { /* ignore */ }
    }

    entry.status = 'disconnected';
    entry.qr = null;
    entry.socket = null;

    this.emit('status', schoolId, 'disconnected');
    await db.markDisconnected(schoolId);
    this.logger.info({ schoolId }, 'Session disconnected');
  }

  /**
   * List all tracked sessions.
   * @returns {Array<{school_id: string, status: string, phone_number: string|null}>}
   */
  listSessions() {
    const result = [];
    for (const [school_id, entry] of this.sessions) {
      result.push({
        school_id,
        status: entry.status,
        phone_number: entry.phoneNumber,
      });
    }
    return result;
  }

  /**
   * Auto-reconnect all previously connected schools on startup.
   */
  async autoReconnect() {
    const schools = await db.getActiveSchools();
    this.logger.info(`Auto-reconnecting ${schools.length} previously active session(s)`);
    for (const { school_id } of schools) {
      try {
        await this.createSession(school_id);
      } catch (err) {
        this.logger.error({ schoolId: school_id, err: err.message }, 'Auto-reconnect failed');
      }
    }
  }

  /**
   * Number of sessions currently tracked.
   */
  get activeCount() {
    let count = 0;
    for (const entry of this.sessions.values()) {
      if (entry.status === 'connected' || entry.status === 'connecting' || entry.status === 'qr_ready') {
        count++;
      }
    }
    return count;
  }

  // ─── Internal ────────────────────────────────────────────────

  /**
   * Initialise a Baileys socket for a given school.
   * @param {string} schoolId
   * @param {SessionEntry} entry
   */
  async _initSocket(schoolId, entry) {
    const sessionDir = path.join(SESSION_DIR, schoolId);
    if (!fs.existsSync(sessionDir)) {
      fs.mkdirSync(sessionDir, { recursive: true });
    }

    const { state, saveCreds } = await useMultiFileAuthState(sessionDir);
    const { version } = await fetchLatestBaileysVersion();

    const sock = makeWASocket({
      version,
      auth: {
        creds: state.creds,
        keys: makeCacheableSignalKeyStore(state.keys, pino({ level: 'silent' })),
      },
      printQRInTerminal: false,
      logger: pino({ level: 'silent' }),
      browser: ['SIS WhatsApp Gateway', 'Chrome', '120.0.0'],
      generateHighQualityLinkPreview: false,
      syncFullHistory: false,
    });

    entry.socket = sock;

    // ── Credentials updated → persist
    sock.ev.on('creds.update', saveCreds);

    // ── Connection state changes
    sock.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;

      // QR code received
      if (qr) {
        try {
          entry.qr = await QRCode.toDataURL(qr, { width: 300, margin: 2 });
          entry.status = 'qr_ready';
          this.emit('qr', schoolId, entry.qr);
          this.logger.info({ schoolId }, 'QR code generated');
        } catch (err) {
          this.logger.error({ schoolId, err: err.message }, 'QR code generation failed');
        }
      }

      // Connection opened
      if (connection === 'open') {
        entry.status = 'connected';
        entry.qr = null;
        entry.retries = 0;

        // Extract phone number from socket state
        const phoneNumber = sock.user?.id?.split(':')[0] || sock.user?.id || 'unknown';
        entry.phoneNumber = phoneNumber;

        this.emit('status', schoolId, 'connected', phoneNumber);
        await db.markConnected(schoolId, schoolId, phoneNumber);
        this.logger.info({ schoolId, phoneNumber }, 'Session connected');
      }

      // Connection closed
      if (connection === 'close') {
        const statusCode = lastDisconnect?.error?.output?.statusCode;
        const shouldReconnect = statusCode !== DisconnectReason.loggedOut;

        entry.socket = null;
        entry.qr = null;

        if (shouldReconnect && entry.retries < MAX_RETRIES) {
          entry.status = 'connecting';
          entry.retries++;
          const delay = RECONNECT_INTERVAL * Math.pow(2, entry.retries - 1); // exponential backoff
          this.logger.info(
            { schoolId, retry: entry.retries, maxRetries: MAX_RETRIES, delay },
            'Reconnecting...'
          );
          entry.retryTimer = setTimeout(() => this._initSocket(schoolId, entry), delay);
        } else {
          entry.status = 'disconnected';
          this.emit('status', schoolId, 'disconnected');
          await db.markDisconnected(schoolId);

          if (statusCode === DisconnectReason.loggedOut) {
            // Clean up auth files so next connect starts fresh QR scan
            this.logger.info({ schoolId }, 'Logged out — clearing auth state');
            try {
              fs.rmSync(sessionDir, { recursive: true, force: true });
            } catch { /* ignore */ }
          } else {
            this.logger.warn({ schoolId, retries: entry.retries }, 'Max retries reached');
          }
        }
      }
    });
  }
}

module.exports = SessionManager;
