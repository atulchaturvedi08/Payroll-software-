import type { ClientAccount, KycDocType, OpsMember, PlanDef } from '../types/saas.ts';
import { eq, desc, inArray, lt, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  clients,
  clientWorkspaces,
  emailOtps,
  employeeRecords,
  employmentEvents,
  kycDocuments,
  opsClientMappings,
  opsMembers,
  sessions,
  supportNotes,
  users,
} from './schema.ts';
import fs from 'fs';
import path from 'path';

export const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');

export const SUBSCRIPTION_PLANS: PlanDef[] = [
  {
    id: 'starter',
    name: 'Starter Monthly',
    priceMonthly: 999,
    billingCycle: 'per month',
    maxEmployees: 50,
    highlights: [
      'Up to 50 active employees',
      'Salary slips (1, 2, 3 & 4 per A4 page)',
      '8-per-page Form XVII Wages Sheet',
      'PF, ESIC & Haryana LWF Challans',
      'PDF & Excel (.xlsx) downloads',
    ],
  },
  {
    id: 'growth',
    name: 'Growth Business',
    priceMonthly: 2499,
    billingCycle: 'per month',
    maxEmployees: 250,
    highlights: [
      'Up to 250 active employees',
      'All 18 Haryana & Central CLRA forms',
      'EPFO ECR (.txt) & ESIC (.csv) exports',
      'GST Tax Invoice & Contractor billing',
      'Department & Rate-wise summaries',
    ],
  },
  {
    id: 'enterprise',
    name: 'Enterprise Multi-Site',
    priceMonthly: 6999,
    billingCycle: 'per month',
    maxEmployees: 2000,
    highlights: [
      'Up to 2,000 employees across sites',
      'Dedicated Ops Support mapping',
      'Unlimited onboarding document packs',
      'Priority compliance & audit support',
      'Custom billing & SLA assistance',
    ],
  },
];

function createSampleSvgDoc(fileName: string, label: string, company: string, refNo: string) {
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  const target = path.join(UPLOADS_DIR, fileName);
  if (!fs.existsSync(target)) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="460" viewBox="0 0 800 460">
  <rect width="800" height="460" fill="#f8fafc"/>
  <rect x="24" y="24" width="752" height="412" fill="#ffffff" stroke="#1e3a8a" stroke-width="3"/>
  <rect x="24" y="24" width="752" height="72" fill="#1e3a8a"/>
  <text x="52" y="68" fill="#ffffff" font-family="Arial, sans-serif" font-size="24" font-weight="bold">SAMPLE KYC DOCUMENT — ${label}</text>
  <text x="52" y="150" fill="#0f172a" font-family="Arial, sans-serif" font-size="20" font-weight="bold">${company}</text>
  <text x="52" y="196" fill="#334155" font-family="monospace" font-size="18">Registration / Ref No: ${refNo}</text>
  <text x="52" y="246" fill="#475569" font-family="Arial, sans-serif" font-size="15">Uploaded for PaySetu Compliance Client Verification.</text>
  <text x="52" y="388" fill="#64748b" font-family="Arial, sans-serif" font-size="13">Sample preview document stored securely on the server.</text>
</svg>`;
    fs.writeFileSync(target, svg, 'utf-8');
  }
}

let seedChecked = false;

export async function ensureSeedData(): Promise<void> {
  if (seedChecked) return;
  try {
    const existing = await db.select({ id: clients.id }).from(clients).limit(1);
    if (existing.length > 0) {
      seedChecked = true;
      return;
    }

    const docs = [
      { file: 'sample-gst-sbw.svg', label: 'GST CERTIFICATE', company: 'Shree Balaji Workforce Solutions Pvt. Ltd.', ref: '06AABCS8842K1Z5' },
      { file: 'sample-pan-sbw.svg', label: 'PAN CARD', company: 'Shree Balaji Workforce Solutions Pvt. Ltd.', ref: 'AABCS8842K' },
      { file: 'sample-aadhaar-sbw.svg', label: 'AADHAAR CARD (DIRECTOR)', company: 'Ashok Kumar Sharma', ref: 'XXXX XXXX 4418' },
      { file: 'sample-udyam-sbw.svg', label: 'UDYAM REGISTRATION', company: 'Shree Balaji Workforce Solutions Pvt. Ltd.', ref: 'UDYAM-HR-05-0048291' },
      { file: 'sample-gst-hfs.svg', label: 'GST CERTIFICATE', company: 'Haryana Facility & Security Services', ref: '06AADFH4129B1Z1' },
      { file: 'sample-pan-hfs.svg', label: 'PAN CARD', company: 'Haryana Facility & Security Services', ref: 'AADFH4129B' },
      { file: 'sample-aadhaar-hfs.svg', label: 'AADHAAR CARD (PROPRIETOR)', company: 'Rameshwar Hooda', ref: 'XXXX XXXX 9214' },
      { file: 'sample-udyam-hfs.svg', label: 'UDYAM REGISTRATION', company: 'Haryana Facility & Security Services', ref: 'UDYAM-HR-07-0019284' },
    ];
    for (const d of docs) createSampleSvgDoc(d.file, d.label, d.company, d.ref);

    await db
      .insert(clients)
      .values([
        {
          id: 'cli-sbw',
          companyName: 'Shree Balaji Workforce Solutions Pvt. Ltd.',
          contactName: 'Ashok Kumar Sharma',
          email: 'hr@sbwworkforce.in',
          mobile: '9811044210',
          clientType: 'Manpower Contractor',
          city: 'Gurugram',
          state: 'Haryana',
          address: 'Plot No. 118, Sector 3, IMT Manesar, Gurugram, HR 122051',
          gstNumber: '06AABCS8842K1Z5',
          panNumber: 'AABCS8842K',
          aadhaarNumber: '482910384418',
          udyamNumber: 'UDYAM-HR-05-0048291',
          planId: 'growth',
          subscriptionStatus: 'active',
          subscriptionPrice: 2499,
          maxEmployees: 250,
          subscriptionStartDate: '2026-04-01',
          subscriptionEndDate: '2027-03-31',
          kycStatus: 'verified',
          kycRemarks: 'All four statutory certificates verified.',
        },
        {
          id: 'cli-hfs',
          companyName: 'Haryana Facility & Security Services',
          contactName: 'Rameshwar Hooda',
          email: 'accounts@haryanafacility.in',
          mobile: '9896211405',
          clientType: 'Security & Facility',
          city: 'Faridabad',
          state: 'Haryana',
          address: 'SCO 44, Sector 16 Industrial Estate, Faridabad, HR 121002',
          gstNumber: '06AADFH4129B1Z1',
          panNumber: 'AADFH4129B',
          aadhaarNumber: '719283649214',
          udyamNumber: 'UDYAM-HR-07-0019284',
          planId: 'starter',
          subscriptionStatus: 'pending',
          subscriptionPrice: 999,
          maxEmployees: 50,
          kycStatus: 'pending',
          kycRemarks: 'Awaiting Super Admin KYC review & subscription activation.',
        },
        {
          id: 'cli-alp',
          companyName: 'AgroLogi Park Warehousing Pvt. Ltd.',
          contactName: 'Neeraj Bansal',
          email: 'payroll@agrologipark.in',
          mobile: '9812088432',
          clientType: 'Warehouse & Logistics',
          city: 'Sonipat',
          state: 'Haryana',
          address: 'NH-44 Logistics Hub, Kundli, Sonipat, HR 131028',
          gstNumber: '06AABCA6120L1Z9',
          panNumber: 'AABCA6120L',
          aadhaarNumber: '662918274511',
          udyamNumber: 'UDYAM-HR-18-0029140',
          planId: 'enterprise',
          subscriptionStatus: 'expired',
          subscriptionPrice: 6999,
          maxEmployees: 2000,
          subscriptionStartDate: '2025-12-01',
          subscriptionEndDate: '2026-11-30',
          kycStatus: 'verified',
          kycRemarks: 'Renewal pending after November billing cycle.',
        },
      ])
      .onConflictDoNothing();

    await db
      .insert(kycDocuments)
      .values([
        { clientId: 'cli-sbw', docType: 'gst', originalName: 'SBW_GST_Cert.svg', storedFileName: 'sample-gst-sbw.svg', mimeType: 'image/svg+xml', sizeBytes: 1024, status: 'verified' },
        { clientId: 'cli-sbw', docType: 'pan', originalName: 'SBW_PAN_Card.svg', storedFileName: 'sample-pan-sbw.svg', mimeType: 'image/svg+xml', sizeBytes: 1024, status: 'verified' },
        { clientId: 'cli-sbw', docType: 'aadhaar', originalName: 'Director_Aadhaar.svg', storedFileName: 'sample-aadhaar-sbw.svg', mimeType: 'image/svg+xml', sizeBytes: 1024, status: 'verified' },
        { clientId: 'cli-sbw', docType: 'udyam', originalName: 'SBW_Udyam_MSME.svg', storedFileName: 'sample-udyam-sbw.svg', mimeType: 'image/svg+xml', sizeBytes: 1024, status: 'verified' },
        { clientId: 'cli-hfs', docType: 'gst', originalName: 'HFS_GST.svg', storedFileName: 'sample-gst-hfs.svg', mimeType: 'image/svg+xml', sizeBytes: 1024, status: 'pending' },
        { clientId: 'cli-hfs', docType: 'pan', originalName: 'HFS_PAN.svg', storedFileName: 'sample-pan-hfs.svg', mimeType: 'image/svg+xml', sizeBytes: 1024, status: 'pending' },
        { clientId: 'cli-hfs', docType: 'aadhaar', originalName: 'Proprietor_Aadhaar.svg', storedFileName: 'sample-aadhaar-hfs.svg', mimeType: 'image/svg+xml', sizeBytes: 1024, status: 'pending' },
        { clientId: 'cli-hfs', docType: 'udyam', originalName: 'HFS_Udyam.svg', storedFileName: 'sample-udyam-hfs.svg', mimeType: 'image/svg+xml', sizeBytes: 1024, status: 'pending' },
      ])
      .onConflictDoNothing();

    await db
      .insert(opsMembers)
      .values([
        {
          id: 'ops-1',
          name: 'Rahul Mehta',
          email: 'ops.rahul@paysetu.in',
          mobile: '9811223344',
          designation: 'Senior Compliance Executive',
          active: true,
        },
        {
          id: 'ops-2',
          name: 'Priya Saini',
          email: 'ops.priya@paysetu.in',
          mobile: '9811556677',
          designation: 'Payroll Support Specialist',
          active: true,
        },
      ])
      .onConflictDoNothing();

    await db
      .insert(opsClientMappings)
      .values([
        { opsId: 'ops-1', clientId: 'cli-sbw' },
        { opsId: 'ops-1', clientId: 'cli-hfs' },
        { opsId: 'ops-2', clientId: 'cli-alp' },
      ])
      .onConflictDoNothing();

    await db
      .insert(supportNotes)
      .values([
        {
          id: 'note-1',
          clientId: 'cli-sbw',
          authorName: 'Rahul Mehta',
          authorEmail: 'ops.rahul@paysetu.in',
          authorRole: 'ops_support',
          message: 'November Form XVII wages sheet (8/page) and PF ECR verified for Manesar site.',
        },
        {
          id: 'note-2',
          clientId: 'cli-alp',
          authorName: 'Priya Saini',
          authorEmail: 'ops.priya@paysetu.in',
          authorRole: 'ops_support',
          message: 'Shared renewal quote for FY 2026-27 Enterprise Multi-Site plan.',
        },
      ])
      .onConflictDoNothing();

    seedChecked = true;
  } catch (error) {
    console.error('Database seed check failed:', error);
    throw new Error('Database initialization failed. Please try again later.', { cause: error });
  }
}

export async function hydrateClients(clientIds?: string[]): Promise<ClientAccount[]> {
  try {
    const clientRows = clientIds
      ? clientIds.length === 0
        ? []
        : await db
            .select()
            .from(clients)
            .where(inArray(clients.id, clientIds))
            .orderBy(desc(clients.createdAt))
      : await db.select().from(clients).orderBy(desc(clients.createdAt));

    if (clientRows.length === 0) return [];
    const ids = clientRows.map((c) => c.id);

    const [docRows, noteRows] = await Promise.all([
      db.select().from(kycDocuments).where(inArray(kycDocuments.clientId, ids)),
      db
        .select()
        .from(supportNotes)
        .where(inArray(supportNotes.clientId, ids))
        .orderBy(desc(supportNotes.createdAt)),
    ]);

    const docsByClient = new Map<string, ClientAccount['documents']>();
    for (const d of docRows) {
      const m = docsByClient.get(d.clientId) || {};
      m[d.docType as KycDocType] = {
        docType: d.docType as KycDocType,
        originalName: d.originalName,
        storedFileName: d.storedFileName,
        mimeType: d.mimeType,
        sizeBytes: d.sizeBytes,
        uploadedAt: d.uploadedAt.toISOString(),
        status: d.status as 'pending' | 'verified' | 'rejected',
        remarks: d.remarks || undefined,
      };
      docsByClient.set(d.clientId, m);
    }

    const notesByClient = new Map<string, ClientAccount['notes']>();
    for (const n of noteRows) {
      const arr = notesByClient.get(n.clientId) || [];
      arr.push({
        id: n.id,
        authorName: n.authorName,
        authorEmail: n.authorEmail,
        authorRole: n.authorRole as 'super_admin' | 'client' | 'ops_support',
        message: n.message,
        createdAt: n.createdAt.toISOString(),
      });
      notesByClient.set(n.clientId, arr);
    }

    return clientRows.map((c) => ({
      id: c.id,
      companyName: c.companyName,
      contactName: c.contactName,
      email: c.email,
      mobile: c.mobile,
      clientType: c.clientType as ClientAccount['clientType'],
      city: c.city,
      state: c.state,
      address: c.address,
      gstNumber: c.gstNumber,
      panNumber: c.panNumber,
      aadhaarNumber: c.aadhaarNumber,
      udyamNumber: c.udyamNumber,
      planId: c.planId as ClientAccount['planId'],
      subscriptionStatus: c.subscriptionStatus as ClientAccount['subscriptionStatus'],
      subscriptionPrice: c.subscriptionPrice,
      maxEmployees: c.maxEmployees,
      subscriptionStartDate: c.subscriptionStartDate || undefined,
      subscriptionEndDate: c.subscriptionEndDate || undefined,
      kycStatus: c.kycStatus as ClientAccount['kycStatus'],
      kycRemarks: c.kycRemarks || undefined,
      documents: docsByClient.get(c.id) || {},
      notes: notesByClient.get(c.id) || [],
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
    }));
  } catch (error) {
    console.error('Database query failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function hydrateClientById(clientId: string): Promise<ClientAccount | null> {
  const list = await hydrateClients([clientId]);
  return list[0] || null;
}

export async function hydrateOpsTeam(): Promise<OpsMember[]> {
  try {
    const [members, mappings] = await Promise.all([
      db.select().from(opsMembers).orderBy(desc(opsMembers.createdAt)),
      db.select().from(opsClientMappings),
    ]);
    const mapByOps = new Map<string, string[]>();
    for (const m of mappings) {
      const arr = mapByOps.get(m.opsId) || [];
      arr.push(m.clientId);
      mapByOps.set(m.opsId, arr);
    }
    return members.map((m) => ({
      id: m.id,
      name: m.name,
      email: m.email,
      mobile: m.mobile,
      designation: m.designation,
      mappedClientIds: mapByOps.get(m.id) || [],
      active: m.active,
      createdAt: m.createdAt.toISOString(),
    }));
  } catch (error) {
    console.error('Database ops query failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function upsertUserRecord(params: {
  uid: string;
  email: string;
  name: string;
  role: 'super_admin' | 'client' | 'ops_support' | 'supervisor';
  clientId?: string | null;
  opsId?: string | null;
  supervisorId?: string | null;
  principalPartyId?: string | null;
  clientSiteId?: string | null;
}) {
  try {
    const normalizedEmail = params.email.trim().toLowerCase();
    const existingByEmail = await db
      .select()
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);

    if (existingByEmail.length > 0) {
      const [updated] = await db
        .update(users)
        .set({
          name: params.name,
          role: params.role,
          clientId: params.clientId ?? null,
          opsId: params.opsId ?? null,
          supervisorId: params.supervisorId ?? null,
          principalPartyId: params.principalPartyId ?? null,
          clientSiteId: params.clientSiteId ?? null,
        })
        .where(eq(users.id, existingByEmail[0].id))
        .returning();
      return updated;
    }

    const [inserted] = await db
      .insert(users)
      .values({
        uid: params.uid,
        email: normalizedEmail,
        name: params.name,
        role: params.role,
        clientId: params.clientId ?? null,
        opsId: params.opsId ?? null,
        supervisorId: params.supervisorId ?? null,
        principalPartyId: params.principalPartyId ?? null,
        clientSiteId: params.clientSiteId ?? null,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: normalizedEmail,
          name: params.name,
          role: params.role,
          clientId: params.clientId ?? null,
          opsId: params.opsId ?? null,
          supervisorId: params.supervisorId ?? null,
          principalPartyId: params.principalPartyId ?? null,
          clientSiteId: params.clientSiteId ?? null,
        },
      })
      .returning();
    return inserted;
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export const SERVER_DEFAULT_PAYROLL_HEADERS = {
  basic: 'Basic Wages',
  da: 'DA',
  hra: 'HRA',
  conveyance: 'Conveyance',
  otherAllowance: 'Other Allowance',
  overtime: 'Overtime',
  incentive: 'Incentive',
  arrear: 'Arrear',
  pf: 'PF (EE)',
  esic: 'ESIC (EE)',
  lwf: 'LWF (EE)',
  advance: 'Advance',
  fine: 'Fine',
  damageLoss: 'Damage / Loss',
  tds: 'TDS',
  otherDeduction: 'Other Ded.',
  customColumns: [],
};

export function buildBlankWorkspaceForClient(c: {
  companyName: string;
  contactName: string;
  email: string;
  mobile: string;
  city: string;
  state: string;
  address: string;
  gstNumber: string;
  panNumber: string;
}) {
  const now = new Date();
  const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const stateCode = c.gstNumber && c.gstNumber.length >= 2 ? c.gstNumber.slice(0, 2) : '06';
  const shortPrefix = c.companyName
    .replace(/[^A-Za-z0-9]/g, '')
    .slice(0, 3)
    .toUpperCase() || 'INV';

  return {
    version: 1,
    selectedMonth: defaultMonth,
    selectedPrincipalPartyId: '',
    selectedClientId: '',
    company: {
      name: c.companyName,
      tradeName: c.companyName,
      address: c.address || '',
      city: c.city || 'Gurugram',
      state: c.state || 'Haryana',
      stateCode,
      pincode: '',
      phone: c.mobile || '',
      email: c.email || '',
      gstin: c.gstNumber || '',
      pan: c.panNumber || '',
      cin: '',
      pfCode: '',
      esicCode: '',
      lwfRegNo: '',
      clraLicenseNo: '',
      clraValidTill: '',
      bankName: '',
      bankAccount: '',
      ifsc: '',
      bankBranch: '',
      signatoryName: c.contactName || '',
      signatoryDesignation: 'Authorized Signatory',
      lwfCapYear: '2026',
      pfWageCeiling: 15000,
      esicWageCeiling: 21000,
      workingHoursPerDay: 8,
      minWagesMonthly: {
        Unskilled: 11260,
        'Semi-Skilled': 12390,
        Skilled: 13630,
        'Highly Skilled': 15120,
        Supervisory: 18500,
      },
    },
    payrollHeaders: { ...SERVER_DEFAULT_PAYROLL_HEADERS, customColumns: [] },
    principalParties: [],
    clients: [],
    employees: [],
    attendanceByMonth: {},
    challanMetaByMonth: {},
    invoiceSettings: {
      invoiceNo: `${shortPrefix}/2026-27/001`,
      invoiceDate: now.toISOString().slice(0, 10),
      placeOfSupply: `${c.state || 'Haryana'} (${stateCode})`,
      gstType: 'CGST_SGST',
      gstRate: 18,
      serviceChargePercent: 7.5,
      includeReimbursablePf: true,
      includeReimbursableEsic: true,
      includeReimbursableLwf: true,
      includeBonusProvision: true,
      includeGratuityProvision: false,
      includeServiceChargeOnStatutory: false,
      notes: 'Payment due within 15 days of invoice date.',
    },
  };
}

export function validateWorkspacePayload(payload: unknown): {
  ok: boolean;
  error?: string;
} {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { ok: false, error: 'Invalid workspace payload.' };
  }
  const obj = payload as Record<string, unknown>;
  if (!obj['company'] || typeof obj['company'] !== 'object' || Array.isArray(obj['company'])) {
    return { ok: false, error: 'Workspace company profile is missing.' };
  }
  if (!Array.isArray(obj['principalParties'])) {
    return { ok: false, error: 'Workspace principalParties must be an array.' };
  }
  if (!Array.isArray(obj['clients'])) {
    return { ok: false, error: 'Workspace factories/sites must be an array.' };
  }
  if (!Array.isArray(obj['employees'])) {
    return { ok: false, error: 'Workspace employees must be an array.' };
  }

  // Enforce unique PAN across Principal Parties inside this client's isolated workspace
  const seenPans = new Map<string, string>();
  for (const rawParty of obj['principalParties'] as unknown[]) {
    if (!rawParty || typeof rawParty !== 'object') continue;
    const p = rawParty as Record<string, unknown>;
    const pan = String(p['pan'] ?? '').trim().toUpperCase();
    const name = String(p['name'] ?? 'Principal Party').trim();
    if (pan) {
      if (seenPans.has(pan)) {
        return {
          ok: false,
          error: `Duplicate PAN ${pan} found for "${seenPans.get(pan)}" and "${name}". Multiple Principal Parties cannot share the same PAN.`,
        };
      }
      seenPans.set(pan, name);
    }
  }

  return { ok: true };
}

export async function getClientWorkspaceRecord(clientId: string) {
  const [clientRow] = await db
    .select()
    .from(clients)
    .where(eq(clients.id, clientId))
    .limit(1);

  if (!clientRow) {
    return null;
  }

  const [wsRow] = await db
    .select()
    .from(clientWorkspaces)
    .where(eq(clientWorkspaces.clientId, clientId))
    .limit(1);

  if (wsRow) {
    return {
      client: clientRow,
      workspace: wsRow.stateJson,
      initialized: true,
      isSampleEligible: clientRow.id === 'cli-sbw',
      updatedAt: wsRow.updatedAt.toISOString(),
    };
  }

  const blank = buildBlankWorkspaceForClient(clientRow);
  return {
    client: clientRow,
    workspace: blank,
    initialized: false,
    isSampleEligible: clientRow.id === 'cli-sbw',
    updatedAt: null,
  };
}

function computeFixedMonthlyGross(emp: Record<string, unknown>): string {
  const n = (k: string) => {
    const v = Number(emp[k]);
    return Number.isFinite(v) && v >= 0 ? v : 0;
  };
  const sum = n('basicRate') + n('daRate') + n('hraRate') + n('conveyanceRate') + n('otherAllowanceRate');
  const mult = emp['rateType'] === 'Daily' ? 26 : 1;
  return (sum * mult).toFixed(2);
}

export async function syncNormalizedEmployees(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  clientId: string,
  rawEmployees: unknown[]
) {
  const seenCodes = new Set<string>();
  const cleanRows: (typeof employeeRecords.$inferInsert)[] = [];
  const now = new Date();

  for (const item of rawEmployees) {
    if (!item || typeof item !== 'object') continue;
    const emp = item as Record<string, unknown>;
    const id = String(emp['id'] || '').trim();
    const clientSiteId = String(emp['clientSiteId'] || '').trim();
    const empCode = String(emp['empCode'] || '').trim().toUpperCase();
    const name = String(emp['name'] || '').trim();
    if (!id || !clientSiteId || !empCode || !name) continue;
    if (seenCodes.has(empCode)) continue;
    seenCodes.add(empCode);

    cleanRows.push({
      id,
      clientId,
      clientSiteId,
      empCode,
      name,
      department: String(emp['department'] || 'Production').trim(),
      designation: String(emp['designation'] || 'Helper').trim(),
      skillCategory: String(emp['skillCategory'] || 'Unskilled').trim(),
      status: String(emp['status'] || 'Active').trim(),
      mobile: String(emp['mobile'] || '').trim(),
      doj: String(emp['doj'] || '').trim(),
      doe: emp['doe'] ? String(emp['doe']) : null,
      rejoinDate: emp['rejoinDate'] ? String(emp['rejoinDate']) : null,
      fixedMonthlyGross: computeFixedMonthlyGross(emp),
      addedBySupervisorId: emp['addedBySupervisorId'] ? String(emp['addedBySupervisorId']) : null,
      payloadJson: emp,
      updatedAt: now,
    });
  }

  for (const row of cleanRows) {
    await tx
      .insert(employeeRecords)
      .values(row)
      .onConflictDoUpdate({
        target: employeeRecords.id,
        set: {
          clientId: row.clientId,
          clientSiteId: row.clientSiteId,
          empCode: row.empCode,
          name: row.name,
          department: row.department,
          designation: row.designation,
          skillCategory: row.skillCategory,
          status: row.status,
          mobile: row.mobile,
          doj: row.doj,
          doe: row.doe,
          rejoinDate: row.rejoinDate,
          fixedMonthlyGross: row.fixedMonthlyGross,
          addedBySupervisorId: row.addedBySupervisorId,
          payloadJson: row.payloadJson,
          updatedAt: now,
        },
      });
  }
}

export async function saveClientWorkspaceRecord(
  clientId: string,
  stateJson: unknown,
  updatedByEmail: string
) {
  return db.transaction(async (tx) => {
    const [saved] = await tx
      .insert(clientWorkspaces)
      .values({
        clientId,
        stateJson,
        version: 1,
        updatedByEmail,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: clientWorkspaces.clientId,
        set: {
          stateJson,
          version: sql`${clientWorkspaces.version} + 1`,
          updatedByEmail,
          updatedAt: new Date(),
        },
      })
      .returning();

    const wsObj = (stateJson || {}) as Record<string, unknown>;
    if (Array.isArray(wsObj['employees'])) {
      await syncNormalizedEmployees(tx, clientId, wsObj['employees']);
    }
    return saved;
  });
}

/**
 * Race-free atomic workspace mutation using PostgreSQL row-level locking (SELECT ... FOR UPDATE).
 * Prevents lost updates when multiple supervisors/admins add or rejoin employees simultaneously.
 */
export async function mutateClientWorkspaceAtomic<T>(
  clientId: string,
  updatedByEmail: string,
  mutator: (ws: Record<string, unknown>, clientRow: typeof clients.$inferSelect) => {
    nextWorkspace: Record<string, unknown>;
    result: T;
    upsertEmployee?: Record<string, unknown>;
    auditEvent?: {
      clientSiteId: string;
      employeeId: string;
      empCode: string;
      action: 'joined' | 'exited' | 'rejoined';
      eventDate: string;
      remarks: string;
      actorName: string;
      actorRole: string;
    };
  }
): Promise<T> {
  return db.transaction(async (tx) => {
    const [clientRow] = await tx
      .select()
      .from(clients)
      .where(eq(clients.id, clientId))
      .limit(1);

    if (!clientRow) {
      throw new Error('CLIENT_NOT_FOUND');
    }

    // Ensure row exists before taking FOR UPDATE lock
    await tx
      .insert(clientWorkspaces)
      .values({
        clientId,
        stateJson: buildBlankWorkspaceForClient(clientRow),
        version: 1,
        updatedByEmail,
        updatedAt: new Date(),
      })
      .onConflictDoNothing();

    const [locked] = await tx
      .select()
      .from(clientWorkspaces)
      .where(eq(clientWorkspaces.clientId, clientId))
      .for('update');

    const currentWs = (locked?.stateJson || {}) as Record<string, unknown>;
    const { nextWorkspace, result, upsertEmployee, auditEvent } = mutator(currentWs, clientRow);

    await tx
      .update(clientWorkspaces)
      .set({
        stateJson: nextWorkspace,
        version: sql`${clientWorkspaces.version} + 1`,
        updatedByEmail,
        updatedAt: new Date(),
      })
      .where(eq(clientWorkspaces.clientId, clientId));

    if (upsertEmployee) {
      await syncNormalizedEmployees(tx, clientId, [upsertEmployee]);
    }
    if (auditEvent) {
      await tx.insert(employmentEvents).values({
        clientId,
        clientSiteId: auditEvent.clientSiteId,
        employeeId: auditEvent.employeeId,
        empCode: auditEvent.empCode,
        action: auditEvent.action,
        eventDate: auditEvent.eventDate,
        remarks: auditEvent.remarks,
        actorName: auditEvent.actorName,
        actorRole: auditEvent.actorRole,
      });
    }

    return result;
  });
}

export async function pruneExpiredAuthRecords(): Promise<{ deletedSessions: number; deletedOtps: number }> {
  const now = new Date();
  const [delSess, delOtps] = await Promise.all([
    db.delete(sessions).where(lt(sessions.expiresAt, now)).returning({ id: sessions.tokenHash }),
    db.delete(emailOtps).where(lt(emailOtps.expiresAt, now)).returning({ id: emailOtps.id }),
  ]);
  return { deletedSessions: delSess.length, deletedOtps: delOtps.length };
}
