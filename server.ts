import 'dotenv/config';
import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import nodemailer from 'nodemailer';
import { eq, and, sql } from 'drizzle-orm';
import { createServer as createViteServer } from 'vite';
import { createPool, db } from './src/db/index.ts';
import {
  clients,
  emailOtps,
  kycDocuments,
  opsClientMappings,
  opsMembers,
  sessions,
  supervisors,
  supportNotes,
} from './src/db/schema.ts';
import {
  ensureSeedData,
  getClientWorkspaceRecord,
  hydrateClientById,
  hydrateClients,
  hydrateOpsTeam,
  mutateClientWorkspaceAtomic,
  pruneExpiredAuthRecords,
  saveClientWorkspaceRecord,
  SUBSCRIPTION_PLANS,
  UPLOADS_DIR,
  upsertUserRecord,
  validateWorkspacePayload,
} from './src/db/repository.ts';
import {
  hashToken,
  requireAuth,
  requireRole,
  resolveUserByEmail,
  type AuthRequest,
} from './src/middleware/auth.ts';
import { createRateLimiter } from './src/middleware/rateLimit.ts';
import { adminAuth } from './src/lib/firebase-admin.ts';
import type {
  ClientType,
  KycDocType,
  KycStatus,
  SubscriptionStatus,
} from './src/types/saas.ts';

const PORT = Number(process.env['PORT'] || 3000);
const SESSION_SECRET =
  process.env['SESSION_SECRET']?.trim() || crypto.randomBytes(32).toString('hex');
const SUPER_ADMIN_EMAIL = (
  process.env['SUPER_ADMIN_EMAIL']?.trim() || 'superadmin@paysetu.in'
).toLowerCase();

const SMTP_HOST = process.env['SMTP_HOST']?.trim() || '';
const SMTP_PORT = Number(process.env['SMTP_PORT'] || 587);
const SMTP_USER = process.env['SMTP_USER']?.trim() || '';
const SMTP_PASS = process.env['SMTP_PASS']?.trim() || '';
const SMTP_FROM = process.env['SMTP_FROM']?.trim() || SMTP_USER || 'no-reply@paysetu.in';
const HAS_SMTP = Boolean(SMTP_HOST && SMTP_USER && SMTP_PASS);

const ALLOWED_MIME = new Set(['application/pdf', 'image/jpeg', 'image/png']);
const ALLOWED_EXT: Record<string, string> = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/png': '.png',
};
const VALID_DOC_TYPES: KycDocType[] = ['gst', 'pan', 'aadhaar', 'udyam'];

function hashOtp(email: string, code: string): string {
  return crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(`${email.toLowerCase()}:${code}`)
    .digest('hex');
}

function constantTimeEq(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function cleanStr(v: unknown, maxLen = 200): string {
  return String(v ?? '').trim().slice(0, maxLen);
}

function safeMimeForDownload(fileName: string, fallback: string): string {
  const ext = path.extname(fileName).toLowerCase();
  if (ext === '.pdf') return 'application/pdf';
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.png') return 'image/png';
  if (ext === '.svg') return 'image/svg+xml';
  return fallback || 'application/octet-stream';
}

function unlinkSafe(fileName?: string) {
  if (!fileName || fileName.startsWith('sample-')) return;
  const resolved = path.resolve(UPLOADS_DIR, path.basename(fileName));
  if (resolved.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(resolved)) {
    try {
      fs.unlinkSync(resolved);
    } catch {
      // ignore
    }
  }
}

async function sendOtpEmail(email: string, name: string, code: string) {
  const transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: SMTP_PORT === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
  await transporter.sendMail({
    from: SMTP_FROM,
    to: email,
    subject: `Your PaySetu Compliance Login OTP: ${code}`,
    text: `Hello ${name},\n\nYour one-time verification code to sign in to PaySetu Compliance is: ${code}\n\nValid for 10 minutes. Do not share it with anyone.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:8px;">
      <h2 style="color:#1e3a8a;margin:0 0 12px;">PaySetu Compliance</h2>
      <p style="color:#334155;font-size:14px;">Hello ${escapeHtml(name)},</p>
      <p style="color:#334155;font-size:14px;">Use this one-time password (OTP) to sign in to your portal:</p>
      <div style="font-family:monospace;font-size:32px;font-weight:bold;letter-spacing:8px;color:#0f172a;background:#f1f5f9;padding:16px;text-align:center;border-radius:6px;margin:18px 0;">${code}</div>
      <p style="color:#64748b;font-size:12px;">Valid for 10 minutes. If you did not request this OTP, please ignore this email.</p>
    </div>`,
  });
}

if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
    filename: (_req, file, cb) => {
      const ext = ALLOWED_EXT[file.mimetype] || '.bin';
      cb(null, `${crypto.randomUUID()}${ext}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME.has(file.mimetype)) {
      return cb(new Error('Only PDF, JPG, and PNG files (max 5MB) are allowed.'));
    }
    cb(null, true);
  },
});

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  const apiLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 300 });
  const authLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 25,
    message: 'Too many authentication attempts. Please wait a minute and try again.',
  });

  // Liveness / readiness endpoint for Cloud Run autoscaling & load balancer probes
  app.get('/api/health', async (_req, res) => {
    try {
      await db.execute(sql`SELECT 1`);
      res.json({ ok: true, db: 'ok', uptimeSec: Math.round(process.uptime()) });
    } catch {
      res.status(503).json({ ok: false, db: 'unavailable' });
    }
  });

  app.use('/api', apiLimiter);
  app.use(['/api/auth/request-otp', '/api/auth/verify-otp', '/api/public/register'], authLimiter);

  // Lazy DB seed on first API call (no eager startup DB probe)
  app.use('/api', async (_req, res, next) => {
    try {
      await ensureSeedData();
      next();
    } catch (error) {
      console.error('API init error:', error);
      res.status(503).json({ error: 'Database is temporarily unavailable. Please try again.' });
    }
  });

  // --- Public Plans & Portal Config ---
  app.get('/api/public/plans', (_req, res) => {
    res.json({
      plans: SUBSCRIPTION_PLANS,
      smtpConfigured: HAS_SMTP,
      demoAccounts: HAS_SMTP
        ? []
        : [
            { role: 'Super Admin', email: SUPER_ADMIN_EMAIL },
            { role: 'Client (Active)', email: 'hr@sbwworkforce.in' },
            { role: 'Client (Pending KYC)', email: 'accounts@haryanafacility.in' },
            { role: 'Ops Support (Rahul)', email: 'ops.rahul@paysetu.in' },
            { role: 'Ops Support (Priya)', email: 'ops.priya@paysetu.in' },
          ],
    });
  });

  // --- Email OTP Authentication (Backed by Cloud SQL) ---
  app.post('/api/auth/request-otp', async (req, res) => {
    try {
      const email = cleanStr(req.body?.email, 160).toLowerCase();
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }

      const user = await resolveUserByEmail(email);
      if (!user) {
        res.status(404).json({
          error: 'No registered account found for this email. Clients can register from the Register page.',
        });
        return;
      }

      const [existing] = await db
        .select()
        .from(emailOtps)
        .where(eq(emailOtps.email, email))
        .limit(1);

      if (existing && Date.now() - existing.lastSentAt.getTime() < 15000) {
        res.status(429).json({ error: 'Please wait 15 seconds before requesting another OTP.' });
        return;
      }

      const code = String(crypto.randomInt(100000, 999999));
      const now = new Date();
      const expiresAt = new Date(now.getTime() + 10 * 60 * 1000);

      await db
        .insert(emailOtps)
        .values({
          email,
          codeHash: hashOtp(email, code),
          expiresAt,
          attempts: 0,
          lastSentAt: now,
        })
        .onConflictDoUpdate({
          target: emailOtps.email,
          set: {
            codeHash: hashOtp(email, code),
            expiresAt,
            attempts: 0,
            lastSentAt: now,
          },
        });

      if (HAS_SMTP) {
        try {
          await sendOtpEmail(email, user.name, code);
          res.json({
            ok: true,
            delivery: 'email',
            message: `6-digit OTP sent to ${email}. Check your inbox (valid 10 min).`,
          });
        } catch {
          res.status(502).json({
            error: 'Could not deliver OTP email via SMTP. Check SMTP environment settings.',
          });
        }
        return;
      }

      res.json({
        ok: true,
        delivery: 'preview',
        previewOtp: code,
        roleHint: user.role,
        message: `Preview mode (configure SMTP secrets for real email delivery) — use OTP below for ${email}.`,
      });
    } catch (error) {
      console.error('Request OTP failed:', error);
      res.status(500).json({ error: 'Failed to generate OTP. Please try again.' });
    }
  });

  app.post('/api/auth/verify-otp', async (req, res) => {
    try {
      const email = cleanStr(req.body?.email, 160).toLowerCase();
      const otp = cleanStr(req.body?.otp, 12).replace(/\D/g, '');
      if (!email || otp.length !== 6) {
        res.status(400).json({ error: 'Enter your email and the 6-digit OTP code.' });
        return;
      }

      const [entry] = await db
        .select()
        .from(emailOtps)
        .where(eq(emailOtps.email, email))
        .limit(1);

      if (!entry) {
        res.status(400).json({ error: 'No active OTP found. Please request a new OTP.' });
        return;
      }
      if (Date.now() > entry.expiresAt.getTime()) {
        await db.delete(emailOtps).where(eq(emailOtps.email, email));
        res.status(400).json({ error: 'OTP has expired. Please request a new code.' });
        return;
      }
      if (entry.attempts >= 5) {
        await db.delete(emailOtps).where(eq(emailOtps.email, email));
        res.status(429).json({ error: 'Too many invalid attempts. Request a new OTP.' });
        return;
      }

      await db
        .update(emailOtps)
        .set({ attempts: entry.attempts + 1 })
        .where(eq(emailOtps.email, email));

      if (!constantTimeEq(entry.codeHash, hashOtp(email, otp))) {
        res.status(401).json({ error: 'Invalid OTP code. Please check and try again.' });
        return;
      }

      await db.delete(emailOtps).where(eq(emailOtps.email, email));

      const authUser = await resolveUserByEmail(email);
      if (!authUser) {
        res.status(404).json({ error: 'Account not found.' });
        return;
      }

      const dbUser = await upsertUserRecord({
        uid: `otp:${email}`,
        email,
        name: authUser.name,
        role: authUser.role,
        clientId: authUser.clientId ?? null,
        opsId: authUser.opsId ?? null,
        supervisorId: authUser.supervisorId ?? null,
        principalPartyId: authUser.principalPartyId ?? null,
        clientSiteId: authUser.clientSiteId ?? null,
      });

      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = hashToken(rawToken);
      const expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000);

      await db.insert(sessions).values({
        tokenHash,
        userId: dbUser.id,
        email: authUser.email,
        name: authUser.name,
        role: authUser.role,
        clientId: authUser.clientId ?? null,
        opsId: authUser.opsId ?? null,
        supervisorId: authUser.supervisorId ?? null,
        principalPartyId: authUser.principalPartyId ?? null,
        clientSiteId: authUser.clientSiteId ?? null,
        expiresAt,
      });

      const client =
        authUser.role === 'client' && authUser.clientId
          ? await hydrateClientById(authUser.clientId)
          : null;

      res.json({ token: rawToken, user: authUser, client });
    } catch (error) {
      console.error('Verify OTP failed:', error);
      res.status(500).json({ error: 'Failed to verify OTP. Please try again.' });
    }
  });

  // --- Firebase Google SSO Exchange (verifies ID token & syncs user to Cloud SQL) ---
  app.post('/api/auth/google', async (req, res) => {
    try {
      const idToken = cleanStr(req.body?.idToken, 4000);
      if (!idToken) {
        res.status(400).json({ error: 'Missing Google ID token.' });
        return;
      }
      const decoded = await adminAuth.verifyIdToken(idToken);
      if (!decoded.email) {
        res.status(401).json({ error: 'Google account has no verified email.' });
        return;
      }
      const authUser = await resolveUserByEmail(decoded.email);
      if (!authUser) {
        res.status(403).json({
          error: `No portal account found for ${decoded.email}. Please register as a client first.`,
        });
        return;
      }
      await upsertUserRecord({
        uid: decoded.uid,
        email: decoded.email,
        name: authUser.name,
        role: authUser.role,
        clientId: authUser.clientId ?? null,
        opsId: authUser.opsId ?? null,
        supervisorId: authUser.supervisorId ?? null,
        principalPartyId: authUser.principalPartyId ?? null,
        clientSiteId: authUser.clientSiteId ?? null,
      });
      const client =
        authUser.role === 'client' && authUser.clientId
          ? await hydrateClientById(authUser.clientId)
          : null;

      res.json({ token: idToken, user: authUser, client });
    } catch (error) {
      console.error('Google auth verification failed:', error);
      res.status(401).json({ error: 'Invalid Google sign-in token.' });
    }
  });

  app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.authUser!;
      const client =
        user.role === 'client' && user.clientId
          ? await hydrateClientById(user.clientId)
          : null;
      res.json({ user, client, plans: SUBSCRIPTION_PLANS });
    } catch {
      res.status(500).json({ error: 'Failed to load profile.' });
    }
  });

  app.post('/api/auth/logout', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (req.authTokenHash) {
        await db.delete(sessions).where(eq(sessions.tokenHash, req.authTokenHash));
      }
      res.json({ ok: true });
    } catch {
      res.json({ ok: true });
    }
  });

  // --- Public Client Registration with GST, PAN, Aadhaar, Udyam Upload ---
  app.post(
    '/api/public/register',
    (req, res, next) => {
      upload.fields([
        { name: 'gstFile', maxCount: 1 },
        { name: 'panFile', maxCount: 1 },
        { name: 'aadhaarFile', maxCount: 1 },
        { name: 'udyamFile', maxCount: 1 },
      ])(req, res, (err) => {
        if (err) {
          res.status(400).json({ error: err.message || 'Invalid file upload.' });
          return;
        }
        next();
      });
    },
    async (req, res) => {
      const files = (req.files || {}) as Record<string, Express.Multer.File[]>;
      const cleanupUploaded = () => {
        Object.values(files).forEach((arr) =>
          arr.forEach((f) => unlinkSafe(f.filename))
        );
      };

      try {
        const companyName = cleanStr(req.body?.companyName, 160);
        const contactName = cleanStr(req.body?.contactName, 120);
        const email = cleanStr(req.body?.email, 160).toLowerCase();
        const mobile = cleanStr(req.body?.mobile, 20);
        const clientType = (cleanStr(req.body?.clientType, 80) || 'Manpower Contractor') as ClientType;
        const city = cleanStr(req.body?.city, 80);
        const state = cleanStr(req.body?.state, 80) || 'Haryana';
        const address = cleanStr(req.body?.address, 260);
        const gstNumber = cleanStr(req.body?.gstNumber, 20).toUpperCase();
        const panNumber = cleanStr(req.body?.panNumber, 15).toUpperCase();
        const aadhaarNumber = cleanStr(req.body?.aadhaarNumber, 20).replace(/\s+/g, '');
        const udyamNumber = cleanStr(req.body?.udyamNumber, 30).toUpperCase();
        const planIdRaw = cleanStr(req.body?.planId, 20);

        if (!companyName || !contactName || !email || !mobile) {
          cleanupUploaded();
          res.status(400).json({ error: 'Company name, contact person, email, and mobile are required.' });
          return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          cleanupUploaded();
          res.status(400).json({ error: 'Invalid email format.' });
          return;
        }
        if (await resolveUserByEmail(email)) {
          cleanupUploaded();
          res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
          return;
        }
        if (
          !files.gstFile?.[0] ||
          !files.panFile?.[0] ||
          !files.aadhaarFile?.[0] ||
          !files.udyamFile?.[0]
        ) {
          cleanupUploaded();
          res.status(400).json({
            error: 'Please upload all 4 KYC documents: GST Certificate, PAN Card, Aadhaar Card, and Udyam Certificate.',
          });
          return;
        }

        const plan = SUBSCRIPTION_PLANS.find((p) => p.id === planIdRaw) || SUBSCRIPTION_PLANS[0];
        const clientId = `cli-${crypto.randomUUID().slice(0, 8)}`;

        await db.insert(clients).values({
          id: clientId,
          companyName,
          contactName,
          email,
          mobile,
          clientType,
          city,
          state,
          address,
          gstNumber,
          panNumber,
          aadhaarNumber,
          udyamNumber,
          planId: plan.id,
          subscriptionStatus: 'pending',
          subscriptionPrice: plan.priceMonthly,
          maxEmployees: plan.maxEmployees,
          kycStatus: 'pending',
          kycRemarks: 'Submitted via online registration. Awaiting Super Admin verification.',
        });

        const docPairs: [KycDocType, Express.Multer.File][] = [
          ['gst', files.gstFile[0]],
          ['pan', files.panFile[0]],
          ['aadhaar', files.aadhaarFile[0]],
          ['udyam', files.udyamFile[0]],
        ];
        await db.insert(kycDocuments).values(
          docPairs.map(([docType, file]) => ({
            clientId,
            docType,
            originalName: cleanStr(file.originalname, 120),
            storedFileName: file.filename,
            mimeType: file.mimetype,
            sizeBytes: file.size,
            status: 'pending',
          }))
        );

        const client = await hydrateClientById(clientId);
        res.status(201).json({
          ok: true,
          message: 'Registration & KYC documents saved! Sign in with Email OTP to track approval status.',
          client,
        });
      } catch (error) {
        cleanupUploaded();
        console.error('Client registration failed:', error);
        res.status(500).json({ error: 'Registration failed. Please try again.' });
      }
    }
  );

  // --- Protected KYC Document Serving (RBAC + Path Confinement) ---
  app.get('/api/documents/:clientId/:docType', requireAuth, async (req: AuthRequest, res) => {
    try {
      const clientId = cleanStr(req.params['clientId'], 60);
      const docType = cleanStr(req.params['docType'], 20) as KycDocType;
      if (!VALID_DOC_TYPES.includes(docType)) {
        res.status(400).json({ error: 'Invalid document type.' });
        return;
      }

      const user = req.authUser!;
      if (user.role === 'client' && user.clientId !== clientId) {
        res.status(403).json({ error: 'Access denied.' });
        return;
      }
      if (user.role === 'ops_support') {
        const [mapping] = await db
          .select()
          .from(opsClientMappings)
          .where(
            and(
              eq(opsClientMappings.opsId, user.opsId || ''),
              eq(opsClientMappings.clientId, clientId)
            )
          )
          .limit(1);
        if (!mapping) {
          res.status(403).json({ error: 'This client is not mapped to your Ops Support account.' });
          return;
        }
      }

      const [doc] = await db
        .select()
        .from(kycDocuments)
        .where(and(eq(kycDocuments.clientId, clientId), eq(kycDocuments.docType, docType)))
        .limit(1);

      if (!doc) {
        res.status(404).json({ error: 'Document not found.' });
        return;
      }

      const safeBase = path.basename(doc.storedFileName);
      const resolvedPath = path.resolve(UPLOADS_DIR, safeBase);
      if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolvedPath)) {
        res.status(404).json({ error: 'Document file missing on server.' });
        return;
      }

      res.setHeader('Content-Type', safeMimeForDownload(safeBase, doc.mimeType));
      res.setHeader('Content-Disposition', `inline; filename="${safeBase}"`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.sendFile(resolvedPath);
    } catch (error) {
      console.error('Document serve failed:', error);
      res.status(500).json({ error: 'Failed to load document.' });
    }
  });

  // --- Client Portal Routes ---
  app.get('/api/client/me', requireAuth, requireRole('client'), async (req: AuthRequest, res) => {
    try {
      const client = await hydrateClientById(req.authUser!.clientId || '');
      if (!client) {
        res.status(404).json({ error: 'Client record not found.' });
        return;
      }
      res.json({ client, plans: SUBSCRIPTION_PLANS });
    } catch {
      res.status(500).json({ error: 'Failed to fetch client account.' });
    }
  });

  app.post('/api/client/request-activation', requireAuth, requireRole('client'), async (req: AuthRequest, res) => {
    try {
      const clientId = req.authUser!.clientId || '';
      const planId = cleanStr(req.body?.planId, 20);
      const plan = SUBSCRIPTION_PLANS.find((p) => p.id === planId);

      const [existing] = await db.select().from(clients).where(eq(clients.id, clientId)).limit(1);
      if (!existing) {
        res.status(404).json({ error: 'Client record not found.' });
        return;
      }

      await db
        .update(clients)
        .set({
          planId: plan ? plan.id : existing.planId,
          subscriptionPrice: plan ? plan.priceMonthly : existing.subscriptionPrice,
          maxEmployees: plan ? plan.maxEmployees : existing.maxEmployees,
          updatedAt: new Date(),
        })
        .where(eq(clients.id, clientId));

      await db.insert(supportNotes).values({
        id: `note-${crypto.randomUUID().slice(0, 8)}`,
        clientId,
        authorName: existing.contactName,
        authorEmail: existing.email,
        authorRole: 'client',
        message: `Requested subscription activation/upgrade for ${plan?.name || existing.planId} plan.`,
      });

      const updated = await hydrateClientById(clientId);
      res.json({ ok: true, client: updated });
    } catch {
      res.status(500).json({ error: 'Failed to submit activation request.' });
    }
  });

  app.post(
    '/api/client/documents/:docType',
    requireAuth,
    requireRole('client'),
    (req, res, next) => {
      upload.single('file')(req, res, (err) => {
        if (err) {
          res.status(400).json({ error: err.message || 'Invalid file upload.' });
          return;
        }
        next();
      });
    },
    async (req: AuthRequest, res) => {
      try {
        const docType = cleanStr(req.params['docType'], 20) as KycDocType;
        if (!VALID_DOC_TYPES.includes(docType)) {
          if (req.file) unlinkSafe(req.file.filename);
          res.status(400).json({ error: 'Invalid document type.' });
          return;
        }
        if (!req.file) {
          res.status(400).json({ error: 'Please select a PDF, JPG, or PNG file.' });
          return;
        }

        const clientId = req.authUser!.clientId || '';
        const [prev] = await db
          .select()
          .from(kycDocuments)
          .where(and(eq(kycDocuments.clientId, clientId), eq(kycDocuments.docType, docType)))
          .limit(1);

        if (prev) unlinkSafe(prev.storedFileName);

        await db
          .insert(kycDocuments)
          .values({
            clientId,
            docType,
            originalName: cleanStr(req.file.originalname, 120),
            storedFileName: req.file.filename,
            mimeType: req.file.mimetype,
            sizeBytes: req.file.size,
            status: 'pending',
          })
          .onConflictDoUpdate({
            target: [kycDocuments.clientId, kycDocuments.docType],
            set: {
              originalName: cleanStr(req.file.originalname, 120),
              storedFileName: req.file.filename,
              mimeType: req.file.mimetype,
              sizeBytes: req.file.size,
              status: 'pending',
              uploadedAt: new Date(),
            },
          });

        await db
          .update(clients)
          .set({ kycStatus: 'pending', updatedAt: new Date() })
          .where(eq(clients.id, clientId));

        const updated = await hydrateClientById(clientId);
        res.json({ ok: true, client: updated });
      } catch (error) {
        if (req.file) unlinkSafe(req.file.filename);
        console.error('Document re-upload failed:', error);
        res.status(500).json({ error: 'Failed to upload document.' });
      }
    }
  );

  // --- Client Isolated Payroll Workspace Routes (Strictly Own client_id ONLY) ---
  app.get('/api/workspace', requireAuth, requireRole('client'), async (req: AuthRequest, res) => {
    try {
      const clientId = req.authUser!.clientId || '';
      if (!clientId) {
        res.status(403).json({ error: 'No client account linked to this session.' });
        return;
      }
      const record = await getClientWorkspaceRecord(clientId);
      if (!record) {
        res.status(404).json({ error: 'Client record not found.' });
        return;
      }
      if (record.client.subscriptionStatus !== 'active') {
        res.status(403).json({ error: 'An active subscription is required to access the payroll workspace.' });
        return;
      }
      res.json({
        workspace: record.workspace,
        initialized: record.initialized,
        isSampleEligible: record.isSampleEligible,
        updatedAt: record.updatedAt,
        clientCompanyName: record.client.companyName,
      });
    } catch (error) {
      console.error('Load client workspace failed:', error);
      res.status(500).json({ error: 'Failed to load your payroll workspace.' });
    }
  });

  app.put('/api/workspace', requireAuth, requireRole('client'), async (req: AuthRequest, res) => {
    try {
      const clientId = req.authUser!.clientId || '';
      if (!clientId) {
        res.status(403).json({ error: 'No client account linked to this session.' });
        return;
      }
      const [clientRow] = await db.select().from(clients).where(eq(clients.id, clientId)).limit(1);
      if (!clientRow) {
        res.status(404).json({ error: 'Client record not found.' });
        return;
      }
      if (clientRow.subscriptionStatus !== 'active') {
        res.status(403).json({ error: 'An active subscription is required to save payroll data.' });
        return;
      }
      const payload = req.body?.workspace;
      const check = validateWorkspacePayload(payload);
      if (!check.ok) {
        res.status(400).json({ error: check.error });
        return;
      }
      const saved = await saveClientWorkspaceRecord(clientId, payload, req.authUser!.email);
      res.json({ ok: true, updatedAt: saved.updatedAt.toISOString() });
    } catch (error) {
      console.error('Save client workspace failed:', error);
      res.status(500).json({ error: 'Failed to save your payroll workspace.' });
    }
  });

  // --- Super Admin Routes ---
  app.get('/api/admin/clients/:clientId/workspace', requireAuth, requireRole('super_admin'), async (req, res) => {
    try {
      const clientId = cleanStr(req.params['clientId'], 60);
      const record = await getClientWorkspaceRecord(clientId);
      if (!record) {
        res.status(404).json({ error: 'Client not found.' });
        return;
      }
      res.json({
        workspace: record.workspace,
        initialized: record.initialized,
        isSampleEligible: record.isSampleEligible,
        updatedAt: record.updatedAt,
        clientCompanyName: record.client.companyName,
      });
    } catch (error) {
      console.error('Super Admin load client workspace failed:', error);
      res.status(500).json({ error: 'Failed to load client workspace.' });
    }
  });

  app.put('/api/admin/clients/:clientId/workspace', requireAuth, requireRole('super_admin'), async (req: AuthRequest, res) => {
    try {
      const clientId = cleanStr(req.params['clientId'], 60);
      const [clientRow] = await db.select().from(clients).where(eq(clients.id, clientId)).limit(1);
      if (!clientRow) {
        res.status(404).json({ error: 'Client not found.' });
        return;
      }
      const payload = req.body?.workspace;
      const check = validateWorkspacePayload(payload);
      if (!check.ok) {
        res.status(400).json({ error: check.error });
        return;
      }
      const saved = await saveClientWorkspaceRecord(clientId, payload, req.authUser!.email);
      res.json({ ok: true, updatedAt: saved.updatedAt.toISOString() });
    } catch (error) {
      console.error('Super Admin save client workspace failed:', error);
      res.status(500).json({ error: 'Failed to save client workspace.' });
    }
  });

  app.get('/api/admin/overview', requireAuth, requireRole('super_admin'), async (_req, res) => {
    try {
      const [allClients, opsList] = await Promise.all([
        hydrateClients(),
        hydrateOpsTeam(),
      ]);
      const activeClients = allClients.filter((c) => c.subscriptionStatus === 'active');
      const pendingClients = allClients.filter(
        (c) => c.subscriptionStatus === 'pending' || c.kycStatus === 'pending'
      );
      const estimatedMrr = activeClients.reduce((s, c) => s + (c.subscriptionPrice || 0), 0);

      res.json({
        kpis: {
          totalClients: allClients.length,
          activeSubscriptions: activeClients.length,
          pendingApprovals: pendingClients.length,
          opsTeamCount: opsList.filter((o) => o.active).length,
          estimatedMrr,
        },
        plans: SUBSCRIPTION_PLANS,
        clients: allClients,
        opsTeam: opsList,
      });
    } catch {
      res.status(500).json({ error: 'Failed to load admin overview.' });
    }
  });

  app.post('/api/admin/clients', requireAuth, requireRole('super_admin'), async (req, res) => {
    try {
      const companyName = cleanStr(req.body?.companyName, 160);
      const contactName = cleanStr(req.body?.contactName, 120);
      const email = cleanStr(req.body?.email, 160).toLowerCase();
      const mobile = cleanStr(req.body?.mobile, 20);
      const clientType = (cleanStr(req.body?.clientType, 80) || 'Manpower Contractor') as ClientType;
      const planId = cleanStr(req.body?.planId, 20) || 'starter';
      const activateNow = Boolean(req.body?.activateNow);

      if (!companyName || !contactName || !email) {
        res.status(400).json({ error: 'Company name, contact name, and email are required.' });
        return;
      }
      if (await resolveUserByEmail(email)) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const plan = SUBSCRIPTION_PLANS.find((p) => p.id === planId) || SUBSCRIPTION_PLANS[0];
      const now = new Date();
      const nextMonth = new Date(now);
      nextMonth.setMonth(nextMonth.getMonth() + 1);
      const clientId = `cli-${crypto.randomUUID().slice(0, 8)}`;

      await db.insert(clients).values({
        id: clientId,
        companyName,
        contactName,
        email,
        mobile,
        clientType,
        city: cleanStr(req.body?.city, 80) || 'Gurugram',
        state: cleanStr(req.body?.state, 80) || 'Haryana',
        address: cleanStr(req.body?.address, 260),
        gstNumber: cleanStr(req.body?.gstNumber, 20).toUpperCase(),
        panNumber: cleanStr(req.body?.panNumber, 15).toUpperCase(),
        aadhaarNumber: cleanStr(req.body?.aadhaarNumber, 20),
        udyamNumber: cleanStr(req.body?.udyamNumber, 30).toUpperCase(),
        planId: plan.id,
        subscriptionStatus: activateNow ? 'active' : 'pending',
        subscriptionPrice: plan.priceMonthly,
        maxEmployees: plan.maxEmployees,
        subscriptionStartDate: activateNow ? now.toISOString().slice(0, 10) : null,
        subscriptionEndDate: activateNow ? nextMonth.toISOString().slice(0, 10) : null,
        kycStatus: activateNow ? 'verified' : 'pending',
        kycRemarks: activateNow
          ? 'Created and activated directly by Super Admin.'
          : 'Awaiting KYC upload & review.',
      });

      const created = await hydrateClientById(clientId);
      res.status(201).json({ ok: true, client: created });
    } catch {
      res.status(500).json({ error: 'Failed to create client.' });
    }
  });

  app.patch('/api/admin/clients/:clientId/subscription', requireAuth, requireRole('super_admin'), async (req, res) => {
    try {
      const clientId = cleanStr(req.params['clientId'], 60);
      const [existing] = await db.select().from(clients).where(eq(clients.id, clientId)).limit(1);
      if (!existing) {
        res.status(404).json({ error: 'Client not found.' });
        return;
      }

      const validStatuses: SubscriptionStatus[] = ['pending', 'active', 'expired', 'suspended'];
      const nextStatus = validStatuses.includes(req.body?.subscriptionStatus)
        ? (req.body.subscriptionStatus as SubscriptionStatus)
        : (existing.subscriptionStatus as SubscriptionStatus);

      const plan = SUBSCRIPTION_PLANS.find((p) => p.id === req.body?.planId);
      let startDate = req.body?.subscriptionStartDate
        ? cleanStr(req.body.subscriptionStartDate, 20)
        : existing.subscriptionStartDate;
      let endDate = req.body?.subscriptionEndDate
        ? cleanStr(req.body.subscriptionEndDate, 20)
        : existing.subscriptionEndDate;

      if (nextStatus === 'active' && !startDate) {
        const s = new Date();
        const e = new Date(s);
        e.setDate(e.getDate() + 30);
        startDate = s.toISOString().slice(0, 10);
        endDate = e.toISOString().slice(0, 10);
      }

      await db
        .update(clients)
        .set({
          subscriptionStatus: nextStatus,
          planId: plan ? plan.id : existing.planId,
          subscriptionPrice:
            Number.isFinite(Number(req.body?.subscriptionPrice)) && Number(req.body.subscriptionPrice) >= 0
              ? Number(req.body.subscriptionPrice)
              : plan
                ? plan.priceMonthly
                : existing.subscriptionPrice,
          maxEmployees:
            Number.isFinite(Number(req.body?.maxEmployees)) && Number(req.body.maxEmployees) > 0
              ? Number(req.body.maxEmployees)
              : plan
                ? plan.maxEmployees
                : existing.maxEmployees,
          subscriptionStartDate: startDate || null,
          subscriptionEndDate: endDate || null,
          updatedAt: new Date(),
        })
        .where(eq(clients.id, clientId));

      const updated = await hydrateClientById(clientId);
      res.json({ ok: true, client: updated });
    } catch {
      res.status(500).json({ error: 'Failed to update subscription.' });
    }
  });

  app.patch('/api/admin/clients/:clientId/kyc', requireAuth, requireRole('super_admin'), async (req, res) => {
    try {
      const clientId = cleanStr(req.params['clientId'], 60);
      const kycStatus = cleanStr(req.body?.kycStatus, 20) as KycStatus;
      const remarks = cleanStr(req.body?.remarks, 300);
      if (!['pending', 'verified', 'rejected'].includes(kycStatus)) {
        res.status(400).json({ error: 'Invalid KYC status.' });
        return;
      }

      await db
        .update(clients)
        .set({ kycStatus, kycRemarks: remarks, updatedAt: new Date() })
        .where(eq(clients.id, clientId));

      await db
        .update(kycDocuments)
        .set({ status: kycStatus, remarks: remarks || null })
        .where(eq(kycDocuments.clientId, clientId));

      const updated = await hydrateClientById(clientId);
      res.json({ ok: true, client: updated });
    } catch {
      res.status(500).json({ error: 'Failed to update KYC status.' });
    }
  });

  app.post('/api/admin/ops', requireAuth, requireRole('super_admin'), async (req, res) => {
    try {
      const name = cleanStr(req.body?.name, 120);
      const email = cleanStr(req.body?.email, 160).toLowerCase();
      const mobile = cleanStr(req.body?.mobile, 20);
      const designation = cleanStr(req.body?.designation, 120) || 'Ops Support Executive';

      if (!name || !email) {
        res.status(400).json({ error: 'Name and email are required.' });
        return;
      }
      if (await resolveUserByEmail(email)) {
        res.status(409).json({ error: 'This email is already registered.' });
        return;
      }

      const opsId = `ops-${crypto.randomUUID().slice(0, 8)}`;
      const [created] = await db
        .insert(opsMembers)
        .values({ id: opsId, name, email, mobile, designation, active: true })
        .returning();

      res.status(201).json({
        ok: true,
        ops: {
          id: created.id,
          name: created.name,
          email: created.email,
          mobile: created.mobile,
          designation: created.designation,
          mappedClientIds: [],
          active: created.active,
          createdAt: created.createdAt.toISOString(),
        },
      });
    } catch {
      res.status(500).json({ error: 'Failed to create Ops Support member.' });
    }
  });

  app.patch('/api/admin/ops/:opsId/mapping', requireAuth, requireRole('super_admin'), async (req, res) => {
    try {
      const opsId = cleanStr(req.params['opsId'], 60);
      const [ops] = await db.select().from(opsMembers).where(eq(opsMembers.id, opsId)).limit(1);
      if (!ops) {
        res.status(404).json({ error: 'Ops support member not found.' });
        return;
      }

      const allClients = await db.select({ id: clients.id }).from(clients);
      const validIds = new Set(allClients.map((c) => c.id));
      const rawIds: string[] = Array.isArray(req.body?.mappedClientIds)
        ? req.body.mappedClientIds
            .map((id: unknown) => cleanStr(id, 60))
            .filter((id: string) => validIds.has(id))
        : [];

      await db.delete(opsClientMappings).where(eq(opsClientMappings.opsId, opsId));
      if (rawIds.length > 0) {
        await db
          .insert(opsClientMappings)
          .values(rawIds.map((clientId) => ({ opsId, clientId })))
          .onConflictDoNothing();
      }

      res.json({
        ok: true,
        ops: {
          id: ops.id,
          name: ops.name,
          email: ops.email,
          mobile: ops.mobile,
          designation: ops.designation,
          mappedClientIds: rawIds,
          active: ops.active,
          createdAt: ops.createdAt.toISOString(),
        },
      });
    } catch {
      res.status(500).json({ error: 'Failed to update client mapping.' });
    }
  });

  app.delete('/api/admin/ops/:opsId', requireAuth, requireRole('super_admin'), async (req, res) => {
    try {
      const opsId = cleanStr(req.params['opsId'], 60);
      await db.delete(opsMembers).where(eq(opsMembers.id, opsId));
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Failed to remove Ops member.' });
    }
  });

  // --- Ops Support Team Routes (Strictly Mapped Clients ONLY) ---
  app.get('/api/ops/clients', requireAuth, requireRole('ops_support'), async (req: AuthRequest, res) => {
    try {
      const opsId = req.authUser!.opsId || '';
      const [ops] = await db.select().from(opsMembers).where(eq(opsMembers.id, opsId)).limit(1);
      if (!ops) {
        res.status(404).json({ error: 'Ops profile not found.' });
        return;
      }
      const mappings = await db
        .select({ clientId: opsClientMappings.clientId })
        .from(opsClientMappings)
        .where(eq(opsClientMappings.opsId, opsId));
      const mappedIds = mappings.map((m) => m.clientId);
      const mappedClients = await hydrateClients(mappedIds);

      res.json({
        opsProfile: {
          id: ops.id,
          name: ops.name,
          email: ops.email,
          mobile: ops.mobile,
          designation: ops.designation,
          mappedClientIds: mappedIds,
          active: ops.active,
          createdAt: ops.createdAt.toISOString(),
        },
        clients: mappedClients,
      });
    } catch {
      res.status(500).json({ error: 'Failed to load mapped clients.' });
    }
  });

  app.post('/api/ops/clients/:clientId/notes', requireAuth, requireRole('ops_support'), async (req: AuthRequest, res) => {
    try {
      const clientId = cleanStr(req.params['clientId'], 60);
      const message = cleanStr(req.body?.message, 600);
      if (!message) {
        res.status(400).json({ error: 'Note message cannot be empty.' });
        return;
      }

      const opsId = req.authUser!.opsId || '';
      const [mapping] = await db
        .select()
        .from(opsClientMappings)
        .where(
          and(
            eq(opsClientMappings.opsId, opsId),
            eq(opsClientMappings.clientId, clientId)
          )
        )
        .limit(1);

      if (!mapping) {
        res.status(403).json({ error: 'You are not mapped to this client.' });
        return;
      }

      await db.insert(supportNotes).values({
        id: `note-${crypto.randomUUID().slice(0, 8)}`,
        clientId,
        authorName: req.authUser!.name,
        authorEmail: req.authUser!.email,
        authorRole: 'ops_support',
        message,
      });

      const updated = await hydrateClientById(clientId);
      res.json({ ok: true, client: updated });
    } catch {
      res.status(500).json({ error: 'Failed to add support note.' });
    }
  });

  // --- Supervisor Management (Client owns own supervisors; Super Admin specifies clientId) ---
  app.get('/api/supervisors', requireAuth, requireRole('client', 'super_admin'), async (req: AuthRequest, res) => {
    try {
      const user = req.authUser!;
      const targetClientId =
        user.role === 'super_admin'
          ? cleanStr(req.query['clientId'], 60)
          : user.clientId || '';
      if (!targetClientId) {
        res.status(400).json({ error: 'Missing client identifier.' });
        return;
      }
      const rows = await db
        .select()
        .from(supervisors)
        .where(eq(supervisors.clientId, targetClientId));

      res.json({
        supervisors: rows.map((s) => ({
          id: s.id,
          clientId: s.clientId,
          principalPartyId: s.principalPartyId,
          clientSiteId: s.clientSiteId,
          name: s.name,
          email: s.email,
          mobile: s.mobile,
          active: s.active,
          createdAt: s.createdAt.toISOString(),
        })),
      });
    } catch (error) {
      console.error('List supervisors failed:', error);
      res.status(500).json({ error: 'Failed to load supervisors.' });
    }
  });

  app.post('/api/supervisors', requireAuth, requireRole('client', 'super_admin'), async (req: AuthRequest, res) => {
    try {
      const user = req.authUser!;
      const targetClientId =
        user.role === 'super_admin'
          ? cleanStr(req.body?.clientId, 60)
          : user.clientId || '';
      const principalPartyId = cleanStr(req.body?.principalPartyId, 80);
      const clientSiteId = cleanStr(req.body?.clientSiteId, 80);
      const name = cleanStr(req.body?.name, 120);
      const email = cleanStr(req.body?.email, 160).toLowerCase();
      const mobile = cleanStr(req.body?.mobile, 20);

      if (!targetClientId || !principalPartyId || !clientSiteId || !name || !email) {
        res.status(400).json({ error: 'Principal Party, Factory, Name, and Email are required.' });
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'Enter a valid email address for the supervisor.' });
        return;
      }

      // Check role-global email uniqueness so supervisor cannot collide with another login
      if (await resolveUserByEmail(email)) {
        res.status(409).json({ error: 'This email is already registered on the portal.' });
        return;
      }
      const [existingAny] = await db
        .select({ id: supervisors.id })
        .from(supervisors)
        .where(eq(supervisors.email, email))
        .limit(1);
      if (existingAny) {
        res.status(409).json({ error: 'A supervisor with this email already exists.' });
        return;
      }

      // Verify the Principal Party & Factory belong to this client's workspace
      const record = await getClientWorkspaceRecord(targetClientId);
      if (!record) {
        res.status(404).json({ error: 'Client record not found.' });
        return;
      }
      const ws = (record.workspace || {}) as {
        principalParties?: { id: string }[];
        clients?: { id: string; principalPartyId?: string }[];
      };
      const factoryOk = (ws.clients || []).some(
        (c) => c.id === clientSiteId && (!c.principalPartyId || c.principalPartyId === principalPartyId)
      );
      if (!factoryOk) {
        res.status(400).json({ error: 'Selected factory does not belong to your workspace.' });
        return;
      }

      const id = `sup-${crypto.randomUUID().slice(0, 8)}`;
      const [created] = await db
        .insert(supervisors)
        .values({
          id,
          clientId: targetClientId,
          principalPartyId,
          clientSiteId,
          name,
          email,
          mobile,
          active: true,
        })
        .returning();

      res.status(201).json({
        ok: true,
        supervisor: {
          id: created.id,
          clientId: created.clientId,
          principalPartyId: created.principalPartyId,
          clientSiteId: created.clientSiteId,
          name: created.name,
          email: created.email,
          mobile: created.mobile,
          active: created.active,
          createdAt: created.createdAt.toISOString(),
        },
      });
    } catch (error) {
      console.error('Create supervisor failed:', error);
      res.status(500).json({ error: 'Failed to create supervisor.' });
    }
  });

  app.patch('/api/supervisors/:supervisorId', requireAuth, requireRole('client', 'super_admin'), async (req: AuthRequest, res) => {
    try {
      const user = req.authUser!;
      const supervisorId = cleanStr(req.params['supervisorId'], 60);
      const [existing] = await db
        .select()
        .from(supervisors)
        .where(eq(supervisors.id, supervisorId))
        .limit(1);

      if (!existing) {
        res.status(404).json({ error: 'Supervisor not found.' });
        return;
      }
      if (user.role === 'client' && existing.clientId !== user.clientId) {
        res.status(403).json({ error: 'Access denied.' });
        return;
      }

      const nextActive =
        typeof req.body?.active === 'boolean' ? req.body.active : existing.active;
      const nextName = req.body?.name ? cleanStr(req.body.name, 120) : existing.name;
      const nextMobile =
        req.body?.mobile !== undefined ? cleanStr(req.body.mobile, 20) : existing.mobile;

      const [updated] = await db
        .update(supervisors)
        .set({ active: nextActive, name: nextName, mobile: nextMobile })
        .where(eq(supervisors.id, supervisorId))
        .returning();

      if (!nextActive) {
        await db.delete(sessions).where(eq(sessions.supervisorId, supervisorId));
      }

      res.json({
        ok: true,
        supervisor: {
          id: updated.id,
          clientId: updated.clientId,
          principalPartyId: updated.principalPartyId,
          clientSiteId: updated.clientSiteId,
          name: updated.name,
          email: updated.email,
          mobile: updated.mobile,
          active: updated.active,
          createdAt: updated.createdAt.toISOString(),
        },
      });
    } catch (error) {
      console.error('Update supervisor failed:', error);
      res.status(500).json({ error: 'Failed to update supervisor.' });
    }
  });

  app.delete('/api/supervisors/:supervisorId', requireAuth, requireRole('client', 'super_admin'), async (req: AuthRequest, res) => {
    try {
      const user = req.authUser!;
      const supervisorId = cleanStr(req.params['supervisorId'], 60);
      const [existing] = await db
        .select()
        .from(supervisors)
        .where(eq(supervisors.id, supervisorId))
        .limit(1);

      if (!existing) {
        res.status(404).json({ error: 'Supervisor not found.' });
        return;
      }
      if (user.role === 'client' && existing.clientId !== user.clientId) {
        res.status(403).json({ error: 'Access denied.' });
        return;
      }

      await db.delete(sessions).where(eq(sessions.supervisorId, supervisorId));
      await db.delete(supervisors).where(eq(supervisors.id, supervisorId));
      res.json({ ok: true });
    } catch (error) {
      console.error('Delete supervisor failed:', error);
      res.status(500).json({ error: 'Failed to delete supervisor.' });
    }
  });

  // --- Supervisor Portal Routes (Strictly Locked to Assigned Principal Party + Factory ONLY) ---
  app.get('/api/supervisor/factory', requireAuth, requireRole('supervisor'), async (req: AuthRequest, res) => {
    try {
      const user = req.authUser!;
      if (!user.clientId || !user.clientSiteId || !user.supervisorId) {
        res.status(403).json({ error: 'Supervisor factory assignment missing.' });
        return;
      }
      const [supRow] = await db
        .select()
        .from(supervisors)
        .where(eq(supervisors.id, user.supervisorId))
        .limit(1);
      if (!supRow || !supRow.active) {
        res.status(403).json({ error: 'Supervisor account is inactive.' });
        return;
      }

      const record = await getClientWorkspaceRecord(supRow.clientId);
      if (!record) {
        res.status(404).json({ error: 'Client workspace not found.' });
        return;
      }

      const ws = (record.workspace || {}) as {
        company?: { name?: string };
        principalParties?: { id: string; name: string; code: string; pan: string }[];
        clients?: { id: string; name: string; factoryCode?: string; city?: string; state?: string; principalPartyId?: string }[];
        employees?: { clientSiteId: string }[];
      };

      const party = (ws.principalParties || []).find((p) => p.id === supRow.principalPartyId) || null;
      const factory = (ws.clients || []).find((c) => c.id === supRow.clientSiteId) || null;
      if (!factory) {
        res.status(404).json({ error: 'Assigned factory no longer exists in client workspace.' });
        return;
      }

      const employees = (ws.employees || []).filter((e) => e.clientSiteId === supRow.clientSiteId);

      res.json({
        supervisor: {
          id: supRow.id,
          name: supRow.name,
          email: supRow.email,
          mobile: supRow.mobile,
        },
        clientCompanyName: record.client.companyName,
        party,
        factory,
        employees,
      });
    } catch (error) {
      console.error('Supervisor factory load failed:', error);
      res.status(500).json({ error: 'Failed to load assigned factory.' });
    }
  });

  app.post('/api/supervisor/employees', requireAuth, requireRole('supervisor'), async (req: AuthRequest, res) => {
    try {
      const user = req.authUser!;
      if (!user.clientId || !user.clientSiteId || !user.supervisorId) {
        res.status(403).json({ error: 'Supervisor factory assignment missing.' });
        return;
      }
      const [supRow] = await db
        .select()
        .from(supervisors)
        .where(eq(supervisors.id, user.supervisorId))
        .limit(1);
      if (!supRow || !supRow.active) {
        res.status(403).json({ error: 'Supervisor account is inactive.' });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const name = cleanStr(body['name'], 120);
      if (!name) {
        res.status(400).json({ error: 'Employee name is required.' });
        return;
      }

      const validSkills = new Set(['Unskilled', 'Semi-Skilled', 'Skilled', 'Highly Skilled', 'Supervisory']);
      const skillRaw = cleanStr(body['skillCategory'], 30);
      const skillCategory = validSkills.has(skillRaw) ? skillRaw : 'Unskilled';
      const rateType = body['rateType'] === 'Daily' ? 'Daily' : 'Monthly';
      const doj = cleanStr(body['doj'], 20) || new Date().toISOString().slice(0, 10);
      const nowIso = new Date().toISOString();
      const num = (v: unknown) => {
        const n = Number(v);
        return Number.isFinite(n) && n >= 0 ? Math.min(n, 10000000) : 0;
      };
      const empCodeInput = cleanStr(body['empCode'], 30).toUpperCase();
      const defaultDoc = { status: 'pending' as const };

      const newEmp = await mutateClientWorkspaceAtomic(supRow.clientId, supRow.email, (ws) => {
        const existingEmployees = Array.isArray(ws['employees'])
          ? (ws['employees'] as Record<string, unknown>[])
          : [];
        const clientsList = Array.isArray(ws['clients'])
          ? (ws['clients'] as { id: string; factoryCode?: string }[])
          : [];
        const factory = clientsList.find((c) => c.id === supRow.clientSiteId);
        if (!factory) {
          throw new Error('FACTORY_NOT_FOUND');
        }

        const prefix =
          (factory.factoryCode || 'EMP').replace(/[^A-Z0-9]/gi, '').slice(0, 4).toUpperCase() || 'EMP';
        const empCode =
          empCodeInput || `${prefix}-${String(existingEmployees.length + 1).padStart(3, '0')}`;

        if (existingEmployees.some((e) => String(e['empCode'] || '').toUpperCase() === empCode)) {
          throw new Error(`DUPLICATE_CODE:${empCode}`);
        }

        const empObj: Record<string, unknown> = {
          id: `emp-${crypto.randomUUID().slice(0, 8)}`,
          empCode,
          name,
          fatherOrHusbandName: cleanStr(body['fatherOrHusbandName'], 120),
          gender: body['gender'] === 'Female' ? 'Female' : body['gender'] === 'Other' ? 'Other' : 'Male',
          dob: cleanStr(body['dob'], 20) || '1995-01-01',
          mobile: cleanStr(body['mobile'], 20),
          email: cleanStr(body['email'], 160),
          presentAddress: cleanStr(body['presentAddress'], 260),
          permanentAddress: cleanStr(body['permanentAddress'], 260),
          aadhaar: cleanStr(body['aadhaar'], 20).replace(/\s+/g, ''),
          pan: cleanStr(body['pan'], 15).toUpperCase(),
          uan: cleanStr(body['uan'], 20),
          esicIp: cleanStr(body['esicIp'], 25),
          bankName: cleanStr(body['bankName'], 80),
          bankAccount: cleanStr(body['bankAccount'], 40),
          ifsc: cleanStr(body['ifsc'], 20).toUpperCase(),
          // Server strictly locks clientSiteId to supervisor's assigned factory
          clientSiteId: supRow.clientSiteId,
          department: cleanStr(body['department'], 80) || 'Production',
          designation: cleanStr(body['designation'], 80) || 'Helper',
          skillCategory,
          rateType,
          basicRate: num(body['basicRate']),
          daRate: num(body['daRate']),
          hraRate: num(body['hraRate']),
          conveyanceRate: num(body['conveyanceRate']),
          otherAllowanceRate: num(body['otherAllowanceRate']),
          doj,
          status: 'Active',
          addedBySupervisorId: supRow.id,
          addedBySupervisorName: supRow.name,
          employmentHistory: [
            {
              action: 'joined',
              date: doj,
              remarks: `Added by Supervisor (${supRow.name})`,
              byName: supRow.name,
              byRole: 'supervisor',
              timestamp: nowIso,
            },
          ],
          nomineeName: cleanStr(body['nomineeName'], 120),
          nomineeRelation: cleanStr(body['nomineeRelation'], 40),
          emergencyContact: cleanStr(body['emergencyContact'], 20),
          statutory: {
            pfMode: 'capped',
            pfEmployeeRate: 12,
            esicMode: 'capped',
            lwfEnabled: true,
            bonusPercent: 8.33,
            gratuityEnabled: false,
            overtimeMultiplier: 2,
          },
          documents: {
            aadhaar: defaultDoc,
            pan: defaultDoc,
            bankProof: defaultDoc,
            photo: defaultDoc,
            qualification: defaultDoc,
            policeVerification: defaultDoc,
            medicalFitness: defaultDoc,
            signedForm11: defaultDoc,
          },
        };

        return {
          nextWorkspace: {
            ...ws,
            employees: [empObj, ...existingEmployees],
          },
          result: empObj,
          upsertEmployee: empObj,
          auditEvent: {
            clientSiteId: supRow.clientSiteId,
            employeeId: String(empObj['id']),
            empCode,
            action: 'joined',
            eventDate: doj,
            remarks: `Added by Supervisor (${supRow.name})`,
            actorName: supRow.name,
            actorRole: 'supervisor',
          },
        };
      });

      res.status(201).json({ ok: true, employee: newEmp });
    } catch (error) {
      const msg = error instanceof Error ? error.message : '';
      if (msg === 'FACTORY_NOT_FOUND') {
        res.status(404).json({ error: 'Assigned factory not found.' });
        return;
      }
      if (msg.startsWith('DUPLICATE_CODE:')) {
        res.status(409).json({ error: `Employee code "${msg.slice(15)}" already exists.` });
        return;
      }
      console.error('Supervisor add employee failed:', error);
      res.status(500).json({ error: 'Failed to add employee.' });
    }
  });

  app.patch('/api/supervisor/employees/:empId/status', requireAuth, requireRole('supervisor'), async (req: AuthRequest, res) => {
    try {
      const user = req.authUser!;
      const empId = cleanStr(req.params['empId'], 60);
      const action = cleanStr(req.body?.action, 20); // 'rejoin' | 'unrejoin'
      const date = cleanStr(req.body?.date, 20) || new Date().toISOString().slice(0, 10);
      const remarks = cleanStr(req.body?.remarks, 240);

      if (action !== 'rejoin' && action !== 'unrejoin') {
        res.status(400).json({ error: 'Action must be "rejoin" or "unrejoin".' });
        return;
      }

      const [supRow] = await db
        .select()
        .from(supervisors)
        .where(eq(supervisors.id, user.supervisorId || ''))
        .limit(1);
      if (!supRow || !supRow.active) {
        res.status(403).json({ error: 'Supervisor account is inactive.' });
        return;
      }

      const updatedEmp = await mutateClientWorkspaceAtomic(supRow.clientId, supRow.email, (ws) => {
        const existingEmployees = Array.isArray(ws['employees'])
          ? (ws['employees'] as Record<string, unknown>[])
          : [];

        const idx = existingEmployees.findIndex(
          (e) => e['id'] === empId && e['clientSiteId'] === supRow.clientSiteId
        );
        if (idx === -1) {
          throw new Error('EMPLOYEE_NOT_FOUND');
        }

        const prevEmp = existingEmployees[idx];
        const prevHist = Array.isArray(prevEmp['employmentHistory'])
          ? (prevEmp['employmentHistory'] as Record<string, unknown>[])
          : [];
        const nowIso = new Date().toISOString();

        const nextEmp: Record<string, unknown> =
          action === 'unrejoin'
            ? {
                ...prevEmp,
                status: 'Exited',
                doe: date,
                employmentHistory: [
                  ...prevHist,
                  {
                    action: 'exited',
                    date,
                    remarks: remarks || 'Marked Unrejoin / Exit by supervisor',
                    byName: supRow.name,
                    byRole: 'supervisor',
                    timestamp: nowIso,
                  },
                ],
              }
            : {
                ...prevEmp,
                status: 'Active',
                rejoinDate: date,
                doe: undefined,
                employmentHistory: [
                  ...prevHist,
                  {
                    action: 'rejoined',
                    date,
                    remarks: remarks || 'Rejoined by supervisor',
                    byName: supRow.name,
                    byRole: 'supervisor',
                    timestamp: nowIso,
                  },
                ],
              };

        const nextEmployees = [...existingEmployees];
        nextEmployees[idx] = nextEmp;

        return {
          nextWorkspace: { ...ws, employees: nextEmployees },
          result: nextEmp,
          upsertEmployee: nextEmp,
          auditEvent: {
            clientSiteId: supRow.clientSiteId,
            employeeId: empId,
            empCode: String(prevEmp['empCode'] || ''),
            action: action === 'unrejoin' ? 'exited' : 'rejoined',
            eventDate: date,
            remarks: remarks || (action === 'unrejoin' ? 'Marked Unrejoin / Exit by supervisor' : 'Rejoined by supervisor'),
            actorName: supRow.name,
            actorRole: 'supervisor',
          },
        };
      });

      res.json({ ok: true, employee: updatedEmp });
    } catch (error) {
      if (error instanceof Error && error.message === 'EMPLOYEE_NOT_FOUND') {
        res.status(404).json({ error: 'Employee not found in your assigned factory.' });
        return;
      }
      console.error('Supervisor employee rejoin/unrejoin failed:', error);
      res.status(500).json({ error: 'Failed to update employee status.' });
    }
  });

  // Periodic cleanup of expired OTPs & sessions so tables stay compact at scale
  const cleanupTimer = setInterval(() => {
    pruneExpiredAuthRecords().catch(() => {
      // non-fatal background maintenance
    });
  }, 15 * 60 * 1000);
  cleanupTimer.unref();

  const isProd = process.env['NODE_ENV'] === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`PaySetu Compliance server running on http://localhost:${PORT}`);
    console.log(
      HAS_SMTP
        ? `Email OTP delivery: SMTP (${SMTP_HOST})`
        : 'Email OTP delivery: Preview mode (configure SMTP_* in Secrets for live email OTP)'
    );
  });

  // Graceful shutdown for Cloud Run rolling deploys / horizontal autoscaling
  const shutdown = (signal: string) => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    clearInterval(cleanupTimer);
    server.close(async () => {
      try {
        await createPool().end();
      } catch {
        // ignore pool close errors
      }
      process.exit(0);
    });
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
