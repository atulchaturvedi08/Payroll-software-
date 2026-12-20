import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const clients = pgTable('clients', {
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
});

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
  (table) => [uniqueIndex('ops_client_unique').on(table.opsId, table.clientId)]
);

export const supportNotes = pgTable('support_notes', {
  id: text('id').primaryKey(),
  clientId: text('client_id')
    .notNull()
    .references(() => clients.id, { onDelete: 'cascade' }),
  authorName: text('author_name').notNull(),
  authorEmail: text('author_email').notNull(),
  authorRole: text('author_role').notNull(),
  message: text('message').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  role: text('role').notNull(), // super_admin | client | ops_support
  clientId: text('client_id'),
  opsId: text('ops_id'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const emailOtps = pgTable('email_otps', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  codeHash: text('code_hash').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  attempts: integer('attempts').notNull().default(0),
  lastSentAt: timestamp('last_sent_at').defaultNow().notNull(),
});

export const sessions = pgTable('sessions', {
  tokenHash: text('token_hash').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  email: text('email').notNull(),
  name: text('name').notNull(),
  role: text('role').notNull(),
  clientId: text('client_id'),
  opsId: text('ops_id'),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const clientWorkspaces = pgTable('client_workspaces', {
  clientId: text('client_id')
    .primaryKey()
    .references(() => clients.id, { onDelete: 'cascade' }),
  stateJson: jsonb('state_json').notNull(),
  updatedByEmail: text('updated_by_email').notNull().default(''),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});
