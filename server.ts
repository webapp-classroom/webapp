import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import {
  authenticateUser,
  createSessionToken,
  getUserById,
  parseCookieHeader,
  registerUser,
  resetUserPassword,
  verifySessionToken,
} from './server/auth.ts';
import type { PublicUser } from './server/auth.ts';
import {
  addExpense,
  addInventoryItem,
  addMenuItem,
  addStaffMember,
  createOrder,
  createUserWorkspaceDb,
  deleteExpense,
  deleteInventoryItem,
  deleteMenuItem,
  deleteStaffMember,
  loadUserDb,
  resetUserDb,
  updateInventoryItem,
  updateMenuItem,
  updateOrder,
  updateSettings,
  updateStaffMember,
} from './server/db.ts';

const SESSION_COOKIE = 'dastarkhwan_sid';

interface AuthenticatedRequest extends Request {
  authUser?: PublicUser;
}

function isSecureRequest(req: Request): boolean {
  return req.secure || req.headers['x-forwarded-proto'] === 'https';
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const maxAge = 7 * 24 * 60 * 60;
  if (isSecureRequest(req)) {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=None; Partitioned`
    );
  } else {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax`
    );
  }
}

function clearSessionCookie(req: Request, res: Response): void {
  if (isSecureRequest(req)) {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
    );
  } else {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`
    );
  }
}

function extractSessionUser(req: Request): {
  user: PublicUser | null;
  viaCookie: boolean;
} {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearerToken = authHeader.slice(7).trim();
    const uid = verifySessionToken(bearerToken);
    if (uid) {
      return { user: getUserById(uid), viaCookie: false };
    }
  }
  const cookieToken = parseCookieHeader(req.headers.cookie, SESSION_COOKIE);
  if (cookieToken) {
    const uid = verifySessionToken(cookieToken);
    if (uid) {
      return { user: getUserById(uid), viaCookie: true };
    }
  }
  return { user: null, viaCookie: false };
}

function hasValidCsrfGuard(req: Request): boolean {
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') {
    return true;
  }
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host) as
    | string
    | undefined;
  if (typeof origin === 'string' && typeof host === 'string') {
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }
  return false;
}

function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const { user, viaCookie } = extractSessionUser(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  if (
    viaCookie &&
    ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) &&
    !hasValidCsrfGuard(req)
  ) {
    res.status(403).json({ error: 'Forbidden: CSRF verification failed.' });
    return;
  }
  req.authUser = user;
  next();
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Authentication Routes
  app.get('/api/auth/me', (req: AuthenticatedRequest, res) => {
    const { user } = extractSessionUser(req);
    if (!user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    res.json({ user });
  });

  app.post('/api/auth/register', (req, res) => {
    const { name, email, password, restaurantName, recoveryPin } =
      req.body ?? {};
    const result = registerUser({
      name: String(name ?? ''),
      email: String(email ?? ''),
      password: String(password ?? ''),
      restaurantName: String(restaurantName ?? ''),
      recoveryPin: String(recoveryPin ?? ''),
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    createUserWorkspaceDb(result.user.id, {
      ownerName: result.user.name,
      restaurantName: result.user.restaurantName,
    });

    const token = createSessionToken(result.user.id);
    setSessionCookie(req, res, token);
    res.status(201).json({ user: result.user, token });
  });

  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body ?? {};
    const result = authenticateUser({
      email: String(email ?? ''),
      password: String(password ?? ''),
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    const token = createSessionToken(result.user.id);
    setSessionCookie(req, res, token);
    res.json({ user: result.user, token });
  });

  app.post('/api/auth/forgot-password', (req, res) => {
    const { email, recoveryPin, newPassword } = req.body ?? {};
    const result = resetUserPassword({
      email: String(email ?? ''),
      recoveryPin: String(recoveryPin ?? ''),
      newPassword: String(newPassword ?? ''),
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.json({
      ok: true,
      message: 'Password updated successfully. You can now sign in.',
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  // Protected POS Workspace Routes (scoped strictly to authenticated user)
  app.get('/api/state', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const db = loadUserDb(user.id, {
      ownerName: user.name,
      restaurantName: user.restaurantName,
    });
    res.json(db);
  });

  app.post('/api/demo/reset', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const db = resetUserDb(user.id, {
      ownerName: user.name,
      restaurantName: user.restaurantName,
    });
    res.json(db);
  });

  app.post('/api/orders', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const { items, orderType } = req.body ?? {};
    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: 'Order must include at least one item.' });
      return;
    }
    if (orderType !== 'dine-in' && orderType !== 'takeaway') {
      res.status(400).json({ error: 'Invalid order type.' });
      return;
    }
    const result = createOrder(user.id, req.body);
    res.status(201).json(result);
  });

  app.patch('/api/orders/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const result = updateOrder(user.id, req.params.id, req.body ?? {});
    if (!result) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    res.json(result);
  });

  app.post('/api/menu', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const { name, price, category } = req.body ?? {};
    if (!name || typeof price !== 'number' || !category) {
      res.status(400).json({ error: 'Name, price, and category are required.' });
      return;
    }
    const created = addMenuItem(user.id, {
      name: String(name).trim(),
      description: String(req.body.description ?? '').trim(),
      price: Math.max(0, Number(price)),
      category,
      imageUrl: req.body.imageUrl || undefined,
      available: req.body.available !== false,
      prepTimeMins: Number(req.body.prepTimeMins ?? 15),
      recipe: Array.isArray(req.body.recipe) ? req.body.recipe : [],
    });
    res.status(201).json(created);
  });

  app.patch('/api/menu/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const updated = updateMenuItem(user.id, req.params.id, req.body ?? {});
    if (!updated) {
      res.status(404).json({ error: 'Menu item not found.' });
      return;
    }
    res.json(updated);
  });

  app.delete('/api/menu/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const ok = deleteMenuItem(user.id, req.params.id);
    if (!ok) {
      res.status(404).json({ error: 'Menu item not found.' });
      return;
    }
    res.json({ deleted: true });
  });

  app.post('/api/inventory', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const { name, unit, quantity, minThreshold, costPerUnit, category } =
      req.body ?? {};
    if (!name || !unit) {
      res.status(400).json({ error: 'Ingredient name and unit are required.' });
      return;
    }
    const created = addInventoryItem(user.id, {
      name: String(name).trim(),
      unit: String(unit).trim(),
      quantity: Math.max(0, Number(quantity ?? 0)),
      minThreshold: Math.max(0, Number(minThreshold ?? 5)),
      costPerUnit: Math.max(0, Number(costPerUnit ?? 0)),
      category: String(category ?? 'Dry Staples'),
    });
    res.status(201).json(created);
  });

  app.patch(
    '/api/inventory/:id',
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      const user = req.authUser!;
      const updated = updateInventoryItem(
        user.id,
        req.params.id,
        req.body ?? {}
      );
      if (!updated) {
        res.status(404).json({ error: 'Inventory item not found.' });
        return;
      }
      res.json(updated);
    }
  );

  app.delete(
    '/api/inventory/:id',
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      const user = req.authUser!;
      const ok = deleteInventoryItem(user.id, req.params.id);
      if (!ok) {
        res.status(404).json({ error: 'Inventory item not found.' });
        return;
      }
      res.json({ deleted: true });
    }
  );

  app.post('/api/expenses', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const { title, category, amount, date, branchId, notes } = req.body ?? {};
    if (!title || typeof amount !== 'number') {
      res.status(400).json({ error: 'Title and amount are required.' });
      return;
    }
    const created = addExpense(user.id, {
      branchId: branchId || loadUserDb(user.id).settings.activeBranchId,
      title: String(title).trim(),
      category: String(category || 'Operations'),
      amount: Math.max(0, Number(amount)),
      date: date || new Date().toISOString(),
      notes: notes ? String(notes).trim() : undefined,
    });
    res.status(201).json(created);
  });

  app.delete(
    '/api/expenses/:id',
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      const user = req.authUser!;
      const ok = deleteExpense(user.id, req.params.id);
      if (!ok) {
        res.status(404).json({ error: 'Expense not found.' });
        return;
      }
      res.json({ deleted: true });
    }
  );

  app.post('/api/staff', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const { name, role, pin, branchId, shiftLabel, phone } = req.body ?? {};
    if (!name || !role) {
      res.status(400).json({ error: 'Staff name and role are required.' });
      return;
    }
    const created = addStaffMember(user.id, {
      name: String(name).trim(),
      role,
      pin: String(pin || '0000').slice(0, 6),
      branchId: branchId || loadUserDb(user.id).settings.activeBranchId,
      active: req.body.active !== false,
      shiftLabel: String(shiftLabel || 'Standard Shift'),
      phone: String(phone || '0300-0000000'),
    });
    res.status(201).json(created);
  });

  app.patch('/api/staff/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const updated = updateStaffMember(user.id, req.params.id, req.body ?? {});
    if (!updated) {
      res.status(404).json({ error: 'Staff member not found.' });
      return;
    }
    res.json(updated);
  });

  app.delete(
    '/api/staff/:id',
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      const user = req.authUser!;
      const ok = deleteStaffMember(user.id, req.params.id);
      if (!ok) {
        res.status(404).json({ error: 'Staff member not found.' });
        return;
      }
      res.json({ deleted: true });
    }
  );

  app.patch('/api/settings', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const updated = updateSettings(user.id, req.body ?? {});
    res.json(updated);
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (!isProd || !fs.existsSync(distDir)) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Dastarkhwan POS server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
