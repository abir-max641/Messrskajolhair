// Server-side admin authentication.
// The admin password and the session secret live only in Vercel environment
// variables (ADMIN_PASSWORD, SESSION_SECRET). Nothing secret is sent to the browser.
import crypto from 'node:crypto';
import { fail } from './util.js';

const COOKIE = 'kh_session';
const MAX_AGE_S = 60 * 60 * 24 * 7; // 7 days

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) throw Object.assign(new Error('SESSION_SECRET is not configured (min 16 characters).'), { status: 500 });
  return s;
}

const b64u = (buf) => Buffer.from(buf).toString('base64url');
const sign = (data) => crypto.createHmac('sha256', secret()).update(data).digest('base64url');

function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function passwordOk(input) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) throw Object.assign(new Error('ADMIN_PASSWORD is not configured.'), { status: 500 });
  return safeEqual(input ?? '', expected);
}

export function makeToken() {
  const payload = b64u(JSON.stringify({ exp: Date.now() + MAX_AGE_S * 1000, n: crypto.randomBytes(8).toString('hex') }));
  return `${payload}.${sign(payload)}`;
}

export function verifyToken(token) {
  if (typeof token !== 'string' || !token.includes('.')) return false;
  const [payload, sig] = token.split('.');
  let expected;
  try {
    expected = sign(payload);
  } catch {
    return false;
  }
  const a = Buffer.from(sig || '');
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const { exp } = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return typeof exp === 'number' && exp > Date.now();
  } catch {
    return false;
  }
}

function parseCookies(header = '') {
  const out = {};
  for (const part of String(header).split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

const isLocal = (req) => /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(String(req.headers.host || ''));

export function setSessionCookie(req, res) {
  const flags = [`${COOKIE}=${makeToken()}`, 'HttpOnly', 'SameSite=Strict', 'Path=/', `Max-Age=${MAX_AGE_S}`];
  if (!isLocal(req)) flags.push('Secure');
  res.setHeader('Set-Cookie', flags.join('; '));
}

export function clearSessionCookie(req, res) {
  const flags = [`${COOKIE}=`, 'HttpOnly', 'SameSite=Strict', 'Path=/', 'Max-Age=0'];
  if (!isLocal(req)) flags.push('Secure');
  res.setHeader('Set-Cookie', flags.join('; '));
}

export function isAdmin(req) {
  return verifyToken(parseCookies(req.headers.cookie)[COOKIE]);
}

/** CSRF defence: cookie is SameSite=Strict, and writes also need a custom header + same-origin Origin. */
export function csrfOk(req) {
  if (req.method === 'GET' || req.method === 'HEAD') return true;
  if (req.headers['x-requested-with'] !== 'kajol-admin') return false;
  const origin = req.headers.origin;
  if (origin) {
    try {
      if (new URL(origin).host !== req.headers.host) return false;
    } catch {
      return false;
    }
  }
  return true;
}

/** Returns true when the request is an authorised admin request; otherwise sends the error. */
export function requireAdmin(req, res) {
  if (!isAdmin(req)) {
    fail(res, 401, 'Not signed in.');
    return false;
  }
  if (!csrfOk(req)) {
    fail(res, 403, 'Blocked: invalid request origin.');
    return false;
  }
  return true;
}
