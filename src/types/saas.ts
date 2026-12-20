export type UserRole = 'super_admin' | 'client' | 'ops_support' | 'supervisor';

export type ClientType =
  | 'Manpower Contractor'
  | 'Factory / Manufacturing'
  | 'Corporate Office'
  | 'Warehouse & Logistics'
  | 'Security & Facility'
  | 'Hospitality & Retail'
  | 'Other';

export const CLIENT_TYPES: ClientType[] = [
  'Manpower Contractor',
  'Factory / Manufacturing',
  'Corporate Office',
  'Warehouse & Logistics',
  'Security & Facility',
  'Hospitality & Retail',
  'Other',
];

export type SubscriptionStatus = 'pending' | 'active' | 'expired' | 'suspended';

export type KycDocType = 'gst' | 'pan' | 'aadhaar' | 'udyam';

export type KycStatus = 'pending' | 'verified' | 'rejected';

export interface PlanDef {
  id: 'starter' | 'growth' | 'enterprise';
  name: string;
  priceMonthly: number;
  billingCycle: string;
  maxEmployees: number;
  highlights: string[];
}

export interface KycDocumentInfo {
  docType: KycDocType;
  originalName: string;
  storedFileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
  status: KycStatus;
  remarks?: string;
}

export interface SupportNote {
  id: string;
  authorName: string;
  authorEmail: string;
  authorRole: UserRole;
  message: string;
  createdAt: string;
}

export interface ClientAccount {
  id: string;
  companyName: string;
  contactName: string;
  email: string;
  mobile: string;
  clientType: ClientType;
  city: string;
  state: string;
  address: string;
  gstNumber: string;
  panNumber: string;
  aadhaarNumber: string;
  udyamNumber: string;
  planId: PlanDef['id'];
  subscriptionStatus: SubscriptionStatus;
  subscriptionPrice: number;
  maxEmployees: number;
  subscriptionStartDate?: string;
  subscriptionEndDate?: string;
  kycStatus: KycStatus;
  kycRemarks?: string;
  documents: Partial<Record<KycDocType, KycDocumentInfo>>;
  notes: SupportNote[];
  createdAt: string;
  updatedAt: string;
}

export interface OpsMember {
  id: string;
  name: string;
  email: string;
  mobile: string;
  designation: string;
  mappedClientIds: string[];
  active: boolean;
  createdAt: string;
}

export interface SupervisorAccount {
  id: string;
  clientId: string;
  principalPartyId: string;
  clientSiteId: string;
  name: string;
  email: string;
  mobile: string;
  active: boolean;
  createdAt: string;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  clientId?: string;
  opsId?: string;
  supervisorId?: string;
  principalPartyId?: string;
  clientSiteId?: string;
}

export interface AdminOverviewResponse {
  kpis: {
    totalClients: number;
    activeSubscriptions: number;
    pendingApprovals: number;
    opsTeamCount: number;
    estimatedMrr: number;
  };
  plans: PlanDef[];
  clients: ClientAccount[];
  opsTeam: OpsMember[];
}
