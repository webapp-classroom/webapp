import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  restaurantName: string;
  passwordHash: string;
  recoveryPinHash: string;
  createdAt: string;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  restaurantName: string;
  createdAt: string;
}

interface UsersStore {
  users: Record<string, UserAccount>;
  emailToId: Record<string, string>;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');

// Session signing secret: reads process.env.SESSION_SECRET with an in-memory CSPRNG fallback
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const resetAttempts = new Map<string, { count: number; lockedUntil: number }>();

let usersCache: UsersStore | null = null;

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadUsersStore(): UsersStore {
  if (usersCache) return usersCache;
  ensureDataDir();
  if (fs.existsSync(USERS_FILE)) {
    try {
      const raw = fs.readFileSync(USERS_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as UsersStore;
      if (parsed && parsed.users && parsed.emailToId) {
        usersCache = parsed;
        return usersCache;
      }
    } catch (err) {
      console.error('Failed to parse users.json, initializing fresh store:', err);
    }
  }
  usersCache = { users: {}, emailToId: {} };
  saveUsersStore(usersCache);
  return usersCache;
}

function saveUsersStore(store: UsersStore): void {
  ensureDataDir();
  usersCache = store;
  fs.writeFileSync(USERS_FILE, JSON.stringify(store, null, 2), 'utf-8');
}

export function hashSecret(secret: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(secret, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifySecret(secret: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, hexKey] = parts;
  if (!salt || !hexKey) return false;
  try {
    const keyBuf = Buffer.from(hexKey, 'hex');
    const derivedBuf = crypto.scryptSync(secret, salt, 64);
    if (keyBuf.length !== derivedBuf.length) return false;
    return crypto.timingSafeEqual(keyBuf, derivedBuf);
  } catch {
    return false;
  }
}

export function toPublicUser(user: UserAccount): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    restaurantName: user.restaurantName,
    createdAt: user.createdAt,
  };
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function registerUser(input: {
  name: string;
  email: string;
  password: string;
  restaurantName: string;
  recoveryPin: string;
}): { user: PublicUser } | { error: string; status: number } {
  const name = input.name.trim();
  const email = normalizeEmail(input.email);
  const restaurantName =
    input.restaurantName.trim() || `${name}'s Restaurant`;
  const password = input.password;
  const recoveryPin = input.recoveryPin.trim();

  if (name.length < 2 || name.length > 80) {
    return { error: 'Full name must be between 2 and 80 characters.', status: 400 };
  }
  if (!isValidEmail(email) || email.length > 120) {
    return { error: 'Please enter a valid email address.', status: 400 };
  }
  if (password.length < 8 || password.length > 128) {
    return {
      error: 'Password must be at least 8 characters long.',
      status: 400,
    };
  }
  if (!/^\d{4,6}$/.test(recoveryPin)) {
    return {
      error: 'Recovery PIN must be 4 to 6 digits (used for password reset).',
      status: 400,
    };
  }

  const store = loadUsersStore();
  if (store.emailToId[email]) {
    return {
      error: 'An account with this email already exists. Please sign in.',
      status: 409,
    };
  }

  const id = `usr_${crypto.randomBytes(10).toString('hex')}`;
  const account: UserAccount = {
    id,
    name,
    email,
    restaurantName,
    passwordHash: hashSecret(password),
    recoveryPinHash: hashSecret(recoveryPin),
    createdAt: new Date().toISOString(),
  };

  store.users[id] = account;
  store.emailToId[email] = id;
  saveUsersStore(store);

  return { user: toPublicUser(account) };
}

export function authenticateUser(input: {
  email: string;
  password: string;
}): { user: PublicUser } | { error: string; status: number } {
  const email = normalizeEmail(input.email);
  const password = input.password;

  if (!isValidEmail(email) || !password) {
    return { error: 'Email and password are required.', status: 400 };
  }

  const store = loadUsersStore();
  const userId = store.emailToId[email];
  const account = userId ? store.users[userId] : undefined;

  if (!account || !verifySecret(password, account.passwordHash)) {
    return { error: 'Invalid email or password.', status: 401 };
  }

  return { user: toPublicUser(account) };
}

export function resetUserPassword(input: {
  email: string;
  recoveryPin: string;
  newPassword: string;
}): { user: PublicUser } | { error: string; status: number } {
  const email = normalizeEmail(input.email);
  const recoveryPin = input.recoveryPin.trim();
  const newPassword = input.newPassword;

  if (!isValidEmail(email)) {
    return { error: 'Enter a valid email address.', status: 400 };
  }
  if (!/^\d{4,6}$/.test(recoveryPin)) {
    return { error: 'Enter your 4 to 6 digit Recovery PIN.', status: 400 };
  }
  if (newPassword.length < 8 || newPassword.length > 128) {
    return {
      error: 'New password must be at least 8 characters long.',
      status: 400,
    };
  }

  const now = Date.now();
  const attempt = resetAttempts.get(email);
  if (attempt && attempt.lockedUntil > now) {
    return {
      error: 'Too many failed reset attempts. Please try again in 15 minutes.',
      status: 429,
    };
  }

  const store = loadUsersStore();
  const userId = store.emailToId[email];
  const account = userId ? store.users[userId] : undefined;

  if (!account || !verifySecret(recoveryPin, account.recoveryPinHash)) {
    const nextCount = (attempt?.count ?? 0) + 1;
    resetAttempts.set(email, {
      count: nextCount,
      lockedUntil: nextCount >= 5 ? now + 15 * 60 * 1000 : 0,
    });
    return {
      error: 'Email or Recovery PIN did not match our records.',
      status: 401,
    };
  }

  resetAttempts.delete(email);
  account.passwordHash = hashSecret(newPassword);
  store.users[account.id] = account;
  saveUsersStore(store);

  return { user: toPublicUser(account) };
}

export function getUserById(userId: string): PublicUser | null {
  if (!/^[a-zA-Z0-9_-]+$/.test(userId)) return null;
  const store = loadUsersStore();
  const account = store.users[userId];
  return account ? toPublicUser(account) : null;
}

export function createSessionToken(userId: string): string {
  const exp = Date.now() + SESSION_TTL_MS;
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp })).toString(
    'base64url'
  );
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf-8')
    ) as { uid?: string; exp?: number };
    if (
      typeof parsed.uid !== 'string' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < Date.now()
    ) {
      return null;
    }
    return parsed.uid;
  } catch {
    return null;
  }
}

export function parseCookieHeader(
  cookieHeader: string | undefined,
  name: string
): string | null {
  if (!cookieHeader) return null;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(pair.slice(idx + 1).trim());
    }
  }
  return null;
}
