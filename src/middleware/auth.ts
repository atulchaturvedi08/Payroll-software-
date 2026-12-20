import type { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { sessions, clients, opsMembers, supervisors } from '../db/schema.ts';
import type { AuthUser, UserRole } from '../types/saas.ts';

export interface AuthRequest extends Request {
  authUser?: AuthUser;
  authTokenHash?: string;
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export const SUPER_ADMIN_EMAILS = new Set(
  [
    process.env['SUPER_ADMIN_EMAIL']?.trim().toLowerCase(),
    'superadmin@paysetu.in',
  ].filter(Boolean) as string[]
);

export async function resolveUserByEmail(emailRaw: string): Promise<AuthUser | null> {
  const email = emailRaw.trim().toLowerCase();
  if (!email) return null;

  if (SUPER_ADMIN_EMAILS.has(email)) {
    return {
      id: 'usr-super-admin',
      email,
      name: 'Super Admin',
      role: 'super_admin',
    };
  }

  try {
    const [ops] = await db
      .select()
      .from(opsMembers)
      .where(eq(opsMembers.email, email))
      .limit(1);

    if (ops && ops.active) {
      return {
        id: ops.id,
        email: ops.email,
        name: ops.name,
        role: 'ops_support',
        opsId: ops.id,
      };
    }

    const [cli] = await db
      .select()
      .from(clients)
      .where(eq(clients.email, email))
      .limit(1);

    if (cli) {
      return {
        id: cli.id,
        email: cli.email,
        name: cli.contactName,
        role: 'client',
        clientId: cli.id,
      };
    }

    const [sup] = await db
      .select()
      .from(supervisors)
      .where(eq(supervisors.email, email))
      .limit(1);

    if (sup && sup.active) {
      return {
        id: sup.id,
        email: sup.email,
        name: sup.name,
        role: 'supervisor',
        clientId: sup.clientId,
        supervisorId: sup.id,
        principalPartyId: sup.principalPartyId,
        clientSiteId: sup.clientSiteId,
      };
    }

    return null;
  } catch (error) {
    console.error('Database user lookup failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty token.' });
    return;
  }

  // 1. Check server-side Email OTP session stored in Cloud SQL
  try {
    const tokenHash = hashToken(token);
    const [sess] = await db
      .select()
      .from(sessions)
      .where(eq(sessions.tokenHash, tokenHash))
      .limit(1);

    if (sess) {
      if (sess.expiresAt.getTime() < Date.now()) {
        await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
        res.status(401).json({ error: 'Session expired. Please sign in again with Email OTP.' });
        return;
      }
      req.authUser = {
        id: sess.supervisorId || sess.clientId || sess.opsId || `usr-${sess.userId}`,
        email: sess.email,
        name: sess.name,
        role: sess.role as UserRole,
        clientId: sess.clientId || undefined,
        opsId: sess.opsId || undefined,
        supervisorId: sess.supervisorId || undefined,
        principalPartyId: sess.principalPartyId || undefined,
        clientSiteId: sess.clientSiteId || undefined,
      };
      req.authTokenHash = tokenHash;
      next();
      return;
    }
  } catch (error) {
    console.error('Session verification error:', error);
    res.status(500).json({ error: 'Database query failed. Please try again later.' });
    return;
  }

  // 2. Fallback: verify Firebase Auth ID token (cryptographic public-key check)
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.email) {
      res.status(401).json({ error: 'Firebase account has no verified email.' });
      return;
    }
    const resolved = await resolveUserByEmail(decoded.email);
    if (!resolved) {
      res.status(403).json({
        error: 'No portal account found for this Google email. Register as a client first.',
      });
      return;
    }
    req.authUser = resolved;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
};

export function requireRole(...roles: UserRole[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.authUser || !roles.includes(req.authUser.role)) {
      res.status(403).json({
        error: 'You do not have permission to access this portal resource.',
      });
      return;
    }
    next();
  };
}
