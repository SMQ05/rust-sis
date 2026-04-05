/**
 * TOTP (Time-based One-Time Password) Utilities
 * 
 * Client-side TOTP generation for 2FA
 * Uses the Web Crypto API for security
 */

/**
 * Generate TOTP code from secret
 * This is a simplified implementation - in production, use a library like `otpauth`
 */
export async function generateTOTP(secret: string): Promise<string> {
  // Decode base32 secret
  const key = base32Decode(secret);
  
  // Get current time counter (30-second window)
  const counter = Math.floor(Date.now() / 1000 / 30);
  
  // Generate HMAC-SHA1
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    key,
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"]
  );
  
  const counterBuffer = new ArrayBuffer(8);
  const view = new DataView(counterBuffer);
  view.setBigUint64(0, BigInt(counter), false);
  
  const signature = await crypto.subtle.sign("HMAC", cryptoKey, counterBuffer);
  
  // Dynamic truncation
  const signatureArray = new Uint8Array(signature);
  const offset = signatureArray[signatureArray.length - 1] & 0x0f;
  const code =
    ((signatureArray[offset] & 0x7f) << 24) |
    ((signatureArray[offset + 1] & 0xff) << 16) |
    ((signatureArray[offset + 2] & 0xff) << 8) |
    (signatureArray[offset + 3] & 0xff);
  
  // Modulo to get 6 digits
  return (code % 1000000).toString().padStart(6, "0");
}

/**
 * Validate TOTP code
 */
export async function validateTOTP(
  secret: string,
  code: string,
  window: number = 1
): Promise<boolean> {
  // Check current and adjacent time windows
  for (let i = -window; i <= window; i++) {
    const testCode = await generateTOTPWithOffset(secret, i);
    if (testCode === code) {
      return true;
    }
  }
  return false;
}

async function generateTOTPWithOffset(
  secret: string,
  offset: number
): Promise<string> {
  const key = base32Decode(secret);
  const counter = Math.floor(Date.now() / 1000 / 30) + offset;
  
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    key,
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"]
  );
  
  const counterBuffer = new ArrayBuffer(8);
  const view = new DataView(counterBuffer);
  view.setBigUint64(0, BigInt(counter), false);
  
  const signature = await crypto.subtle.sign("HMAC", cryptoKey, counterBuffer);
  const signatureArray = new Uint8Array(signature);
  const off = signatureArray[signatureArray.length - 1] & 0x0f;
  const code =
    ((signatureArray[off] & 0x7f) << 24) |
    ((signatureArray[off + 1] & 0xff) << 16) |
    ((signatureArray[off + 2] & 0xff) << 8) |
    (signatureArray[off + 3] & 0xff);
  
  return (code % 1000000).toString().padStart(6, "0");
}

/**
 * Decode base32 string to Uint8Array
 */
function base32Decode(str: string): Uint8Array {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const cleaned = str.toUpperCase().replace(/[^A-Z2-7]/g, "");
  
  const result: number[] = [];
  let bits = 0;
  let value = 0;
  
  for (const char of cleaned) {
    value = (value << 5) | alphabet.indexOf(char);
    bits += 5;
    
    if (bits >= 8) {
      result.push((value >> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  
  return new Uint8Array(result);
}

/**
 * Generate QR code URL for TOTP setup
 */
export function generateTOTPUri(
  email: string,
  secret: string,
  issuer: string = "SIS SaaS"
): string {
  const label = encodeURIComponent(`${issuer}:${email}`);
  const params = new URLSearchParams({
    secret: secret.toUpperCase().replace(/[^A-Z2-7]/g, ""),
    issuer: issuer,
    algorithm: "SHA1",
    digits: "6",
    period: "30",
  });
  
  return `otpauth://totp/${label}?${params.toString()}`;
}

/**
 * Generate random TOTP secret
 */
export function generateSecret(length: number = 32): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const array = new Uint8Array(length);
  crypto.getRandomValues(array);
  
  return Array.from(array)
    .map((b) => alphabet[b % alphabet.length])
    .join("");
}
