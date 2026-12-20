import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const clients = pgTable(
  'clients',
  {
    id: text('id').primaryKey(),
    companyName: text('company_name').notNull(),
    contactName: text('contact_name').notNull(),
    email: text('email').notNull().unique(),
    mobile: text('mobile').notNull().default(''),
    clientType: text('client_type').notNull().default('Manpower Contractor'),
    city: text('city').notNull().default('Gurugram'),
    state: text('state').notNull().default('Haryana'),
    address: text('address').notNull().default(''),
    gstNumber: text('gst_number').notNull().default(''),
    panNumber: text('pan_number').notNull().default(''),
    aadhaarNumber: text('aadhaar_number').notNull().default(''),
    udyamNumber: text('udyam_number').notNull().default(''),
    planId: text('plan_id').notNull().default('starter'),
    subscriptionStatus: text('subscription_status').notNull().default('pending'),
    subscriptionPrice: integer('subscription_price').notNull().default(999),
    maxEmployees: integer('max_employees').notNull().default(50),
    subscriptionStartDate: text('subscription_start_date'),
    subscriptionEndDate: text('subscription_end_date'),
    kycStatus: text('kyc_status').notNull().default('pending'),
    kycRemarks: text('kyc_remarks').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('clients_status_idx').on(table.subscriptionStatus, table.kycStatus),
    index('clients_created_idx').on(table.createdAt),
  ]
);

export const kycDocuments = pgTable(
  'kyc_documents',
  {
    id: serial('id').primaryKey(),
    clientId: text('client_id')
      .notNull()
      .references(() => clients.id, { onDelete: 'cascade' }),
    docType: text('doc_type').notNull(), // gst | pan | aadhaar | udyam
    originalName: text('original_name').notNull(),
    storedFileName: text('stored_file_name').notNull(),
    mimeType: text('mime_type').notNull(),
    sizeBytes: integer('size_bytes').notNull().default(0),
    status: text('status').notNull().default('pending'),
    remarks: text('remarks'),
    uploadedAt: timestamp('uploaded_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('kyc_client_doc_unique').on(table.clientId, table.docType)]
);

export const opsMembers = pgTable('ops_members', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  mobile: text('mobile').notNull().default(''),
  designation: text('designation').notNull().default('Ops Support Executive'),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const opsClientMappings = pgTable(
  'ops_client_mappings',
  {
    id: serial('id').primaryKey(),
    opsId: text('ops_id')
      .notNull()
      .references(() => opsMembers.id, { onDelete: 'cascade' }),
    clientId: text('client_id')
      .notNull()
      .references(() => clients.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('ops_client_unique').on(table.opsId, table.clientId),
    index('ops_client_client_idx').on(table.clientId),
  ]
);

export const supportNotes = pgTable(
  'support_notes',
  {
    id: text('id').primaryKey(),
    clientId: text('client_id')
      .notNull()
      .references(() => clients.id, { onDelete: 'cascade' }),
    authorName: text('author_name').notNull(),
    authorEmail: text('author_email').notNull(),
    authorRole: text('author_role').notNull(),
    message: text('message').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('support_notes_client_created_idx').on(table.clientId, table.createdAt)]
);

export const users = pgTable(
  'users',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull().unique(),
    email: text('email').notNull().unique(),
    name: text('name').notNull(),
    role: text('role').notNull(), // super_admin | client | ops_support | supervisor
    clientId: text('client_id'),
    opsId: text('ops_id'),
    supervisorId: text('supervisor_id'),
    principalPartyId: text('principal_party_id'),
    clientSiteId: text('client_site_id'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('users_role_client_idx').on(table.role, table.clientId)]
);

export const emailOtps = pgTable(
  'email_otps',
  {
    id: serial('id').primaryKey(),
    email: text('email').notNull().unique(),
    codeHash: text('code_hash').notNull(),
    expiresAt: timestamp('expires_at').notNull(),
    attempts: integer('attempts').notNull().default(0),
    lastSentAt: timestamp('last_sent_at').defaultNow().notNull(),
  },
  (table) => [index('email_otps_expires_idx').on(table.expiresAt)]
);

export const sessions = pgTable(
  'sessions',
  {
    tokenHash: text('token_hash').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
    name: text('name').notNull(),
    role: text('role').notNull(),
    clientId: text('client_id'),
    opsId: text('ops_id'),
    supervisorId: text('supervisor_id'),
    principalPartyId: text('principal_party_id'),
    clientSiteId: text('client_site_id'),
    expiresAt: timestamp('expires_at').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('sessions_expires_idx').on(table.expiresAt),
    index('sessions_user_idx').on(table.userId),
    index('sessions_supervisor_idx').on(table.supervisorId),
  ]
);

export const supervisors = pgTable(
  'supervisors',
  {
    id: text('id').primaryKey(),
    clientId: text('client_id')
      .notNull()
      .references(() => clients.id, { onDelete: 'cascade' }),
    principalPartyId: text('principal_party_id').notNull(),
    clientSiteId: text('client_site_id').notNull(),
    name: text('name').notNull(),
    email: text('email').notNull().unique(),
    mobile: text('mobile').notNull().default(''),
    active: boolean('active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('supervisors_client_site_idx').on(table.clientId, table.clientSiteId),
    index('supervisors_party_idx').on(table.clientId, table.principalPartyId),
  ]
);

export const employeeRecords = pgTable(
  'employee_records',
  {
    id: text('id').primaryKey(),
    clientId: text('client_id')
      .notNull()
      .references(() => clients.id, { onDelete: 'cascade' }),
    clientSiteId: text('client_site_id').notNull(),
    empCode: text('emp_code').notNull(),
    name: text('name').notNull(),
    department: text('department').notNull().default('Production'),
    designation: text('designation').notNull().default('Helper'),
    skillCategory: text('skill_category').notNull().default('Unskilled'),
    status: text('status').notNull().default('Active'),
    mobile: text('mobile').notNull().default(''),
    doj: text('doj').notNull().default(''),
    doe: text('doe'),
    rejoinDate: text('rejoin_date'),
    fixedMonthlyGross: numeric('fixed_monthly_gross', { precision: 12, scale: 2 })
      .notNull()
      .default('0'),
    addedBySupervisorId: text('added_by_supervisor_id'),
    payloadJson: jsonb('payload_json').notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('emp_client_code_unique').on(table.clientId, table.empCode),
    index('emp_client_site_status_idx').on(table.clientId, table.clientSiteId, table.status),
    index('emp_supervisor_idx').on(table.addedBySupervisorId),
    index('emp_name_idx').on(table.clientId, table.name),
  ]
);

export const employmentEvents = pgTable(
  'employment_events',
  {
    id: serial('id').primaryKey(),
    clientId: text('client_id')
      .notNull()
      .references(() => clients.id, { onDelete: 'cascade' }),
    clientSiteId: text('client_site_id').notNull(),
    employeeId: text('employee_id').notNull(),
    empCode: text('emp_code').notNull(),
    action: text('action').notNull(), // joined | exited | rejoined
    eventDate: text('event_date').notNull(),
    remarks: text('remarks').notNull().default(''),
    actorName: text('actor_name').notNull().default(''),
    actorRole: text('actor_role').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('emp_events_client_emp_idx').on(table.clientId, table.employeeId),
    index('emp_events_site_date_idx').on(table.clientId, table.clientSiteId, table.eventDate),
  ]
);

export const clientWorkspaces = pgTable('client_workspaces', {
  clientId: text('client_id')
    .primaryKey()
    .references(() => clients.id, { onDelete: 'cascade' }),
  stateJson: jsonb('state_json').notNull(),
  version: integer('version').notNull().default(1),
  updatedByEmail: text('updated_by_email').notNull().default(''),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});
