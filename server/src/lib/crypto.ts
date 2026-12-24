import crypto from 'node:crypto';
import argon2 from 'argon2';

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });
}

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}

export function generateOpaqueToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function constantTimeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export interface QrPayload {
  gymId: string;
  issuedAt: number; // unix seconds
  nonce: string;
}

export function signQrToken(gymId: string, qrSecret: string, nowSeconds = Math.floor(Date.now() / 1000)): string {
  const payload: QrPayload = {
    gymId,
    issuedAt: nowSeconds,
    nonce: crypto.randomBytes(8).toString('hex'),
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', qrSecret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyQrToken(
  token: string,
  expectedGymId: string,
  qrSecret: string,
  ttlSeconds: number,
  nowSeconds = Math.floor(Date.now() / 1000)
): { valid: true; payload: QrPayload } | { valid: false; reason: string } {
  const parts = token.split('.');
  if (parts.length !== 2) return { valid: false, reason: 'Malformed QR token' };

  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', qrSecret).update(encoded).digest('base64url');
  if (!constantTimeEqual(sig, expectedSig)) {
    return { valid: false, reason: 'Invalid QR signature' };
  }

  let payload: QrPayload;
  try {
    payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as QrPayload;
  } catch {
    return { valid: false, reason: 'Corrupt QR payload' };
  }

  if (payload.gymId !== expectedGymId) {
    return { valid: false, reason: 'QR code belongs to another gym' };
  }

  const age = nowSeconds - payload.issuedAt;
  if (age < -5 || age > ttlSeconds) {
    return { valid: false, reason: 'QR code expired. Please scan the latest desk code.' };
  }

  return { valid: true, payload };
}
