'use strict';

/**
 * Database helper for WhatsApp Gateway.
 * Reads DATABASE_URL from env and provides helpers
 * to update school_whatsapp_integrations status.
 */

const { Pool } = require('pg');
const path = require('path');

let pool = null;

/**
 * Initialise the PostgreSQL connection pool.
 * Reads DATABASE_URL from process.env or falls back to
 * WHATSAPP_GATEWAY_DB_URL, or reads the parent .env file.
 */
function initDb() {
  const connectionString =
    process.env.DATABASE_URL ||
    process.env.WHATSAPP_GATEWAY_DB_URL ||
    'postgres://sis_user:sis_local_password@localhost:5432/sis_db';

  pool = new Pool({
    connectionString,
    max: 5,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  });

  pool.on('error', (err) => {
    console.error('[DB] Unexpected pool error:', err.message);
  });

  console.log('[DB] PostgreSQL pool initialised');
  return pool;
}

/**
 * Get the current pool (initialise if needed).
 * @returns {Pool}
 */
function getPool() {
  if (!pool) initDb();
  return pool;
}

/**
 * Record a successful WhatsApp connection for a school.
 * Creates or updates the school_whatsapp_integrations row.
 *
 * @param {string} schoolId - UUID of the school (tenant)
 * @param {string} sessionId - Baileys session identifier
 * @param {string} phoneNumber - Connected WhatsApp phone number
 */
async function markConnected(schoolId, sessionId, phoneNumber) {
  const db = getPool();
  try {
    // Try UPDATE first
    const result = await db.query(
      `UPDATE school_whatsapp_integrations
       SET baileys_session_id = $1,
           baileys_phone_number = $2,
           is_active = true,
           connected_at = NOW(),
           disconnected_at = NULL
       WHERE school_id = $3`,
      [sessionId, phoneNumber, schoolId]
    );

    // If no row existed, INSERT
    if (result.rowCount === 0) {
      await db.query(
        `INSERT INTO school_whatsapp_integrations (school_id, baileys_session_id, baileys_phone_number, is_active, connected_at)
         VALUES ($1, $2, $3, true, NOW())
         ON CONFLICT (school_id) DO UPDATE
         SET baileys_session_id = $2,
             baileys_phone_number = $3,
             is_active = true,
             connected_at = NOW(),
             disconnected_at = NULL`,
        [schoolId, sessionId, phoneNumber]
      );
    }

    console.log(`[DB] Marked school ${schoolId} as connected (phone: ${phoneNumber})`);
  } catch (err) {
    // Table may not exist yet — don't crash the gateway
    console.warn(`[DB] markConnected failed (table may not exist): ${err.message}`);
  }
}

/**
 * Record a WhatsApp disconnection for a school.
 *
 * @param {string} schoolId - UUID of the school (tenant)
 */
async function markDisconnected(schoolId) {
  const db = getPool();
  try {
    await db.query(
      `UPDATE school_whatsapp_integrations
       SET is_active = false, disconnected_at = NOW()
       WHERE school_id = $1`,
      [schoolId]
    );
    console.log(`[DB] Marked school ${schoolId} as disconnected`);
  } catch (err) {
    console.warn(`[DB] markDisconnected failed: ${err.message}`);
  }
}

/**
 * Get all schools that were previously connected (for auto-reconnect on startup).
 * @returns {Promise<Array<{ school_id: string }>>}
 */
async function getActiveSchools() {
  const db = getPool();
  try {
    const { rows } = await db.query(
      `SELECT school_id FROM school_whatsapp_integrations WHERE is_active = true`
    );
    return rows;
  } catch (err) {
    console.warn(`[DB] getActiveSchools failed: ${err.message}`);
    return [];
  }
}

/**
 * Gracefully close the pool.
 */
async function closeDb() {
  if (pool) {
    await pool.end();
    console.log('[DB] Pool closed');
  }
}

module.exports = {
  initDb,
  getPool,
  markConnected,
  markDisconnected,
  getActiveSchools,
  closeDb,
};
