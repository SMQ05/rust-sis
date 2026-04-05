'use strict';

/**
 * Phone number formatting utilities for WhatsApp.
 * Handles Pakistan (+92) and international formats.
 */

/**
 * Format a phone number for WhatsApp (adds @s.whatsapp.net suffix).
 * @param {string} phone - Raw phone number input
 * @returns {string} WhatsApp JID (e.g. "923001234567@s.whatsapp.net")
 */
function formatPhoneForWhatsApp(phone) {
  const cleaned = cleanPhone(phone);
  return `${cleaned}@s.whatsapp.net`;
}

/**
 * Clean and normalize a phone number to international digits only.
 * Handles:
 *   03001234567  → 923001234567   (Pakistan local)
 *   +923001234567 → 923001234567
 *   00923001234567 → 923001234567
 *   923001234567  → 923001234567
 *   +1234567890   → 1234567890    (international)
 *
 * @param {string} phone
 * @returns {string} digits-only international number
 */
function cleanPhone(phone) {
  if (!phone || typeof phone !== 'string') {
    throw new Error('Invalid phone number: must be a non-empty string');
  }

  // Strip all non-digit characters except leading +
  let cleaned = phone.trim();

  // Remove leading +
  if (cleaned.startsWith('+')) {
    cleaned = cleaned.slice(1);
  }

  // Remove leading 00 (international dialing prefix)
  if (cleaned.startsWith('00')) {
    cleaned = cleaned.slice(2);
  }

  // Strip remaining non-digit chars (spaces, dashes, parentheses)
  cleaned = cleaned.replace(/\D/g, '');

  // Pakistan local format: starts with 0 and is 11 digits → replace leading 0 with 92
  if (cleaned.startsWith('0') && cleaned.length === 11) {
    cleaned = '92' + cleaned.slice(1);
  }

  if (cleaned.length < 7 || cleaned.length > 15) {
    throw new Error(`Invalid phone number length: ${cleaned} (${cleaned.length} digits)`);
  }

  return cleaned;
}

/**
 * Validate whether a string looks like a valid phone number.
 * @param {string} phone
 * @returns {{ valid: boolean, error?: string, cleaned?: string }}
 */
function validatePhone(phone) {
  try {
    const cleaned = cleanPhone(phone);
    return { valid: true, cleaned };
  } catch (err) {
    return { valid: false, error: err.message };
  }
}

/**
 * Check if a phone number is a Pakistan number.
 * @param {string} phone
 * @returns {boolean}
 */
function isPakistanNumber(phone) {
  try {
    const cleaned = cleanPhone(phone);
    return cleaned.startsWith('92');
  } catch {
    return false;
  }
}

module.exports = {
  formatPhoneForWhatsApp,
  cleanPhone,
  validatePhone,
  isPakistanNumber,
};
