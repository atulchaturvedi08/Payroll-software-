export type SkillCategory =
  | 'Unskilled'
  | 'Semi-Skilled'
  | 'Skilled'
  | 'Highly Skilled'
  | 'Supervisory';

export type RateType = 'Monthly' | 'Daily';

export type StatutoryMode = 'capped' | 'actual' | 'exempt';

export type SlipDensity = 1 | 2 | 3 | 4;

export type LwfCapYear = '2026' | '2025';

export type DocumentKey =
  | 'aadhaar'
  | 'pan'
  | 'bankProof'
  | 'photo'
  | 'qualification'
  | 'policeVerification'
  | 'medicalFitness'
  | 'signedForm11';

export type DocumentStatus = 'verified' | 'pending' | 'na';

export type NavRoute =
  | 'sites'
  | 'dashboard'
  | 'employees'
  | 'onboarding'
  | 'payroll'
  | 'slips'
  | 'salary-sheet'
  | 'wages-sheet'
  | 'btr-sheets'
  | 'pf-challan'
  | 'esic-challan'
  | 'lwf-challan'
  | 'compliance-forms'
  | 'dept-summary'
  | 'rate-summary'
  | 'invoice'
  | 'settings';

export type PayrollStandardHeadKey =
  | 'basic'
  | 'da'
  | 'hra'
  | 'conveyance'
  | 'otherAllowance'
  | 'overtime'
  | 'incentive'
  | 'arrear'
  | 'pf'
  | 'esic'
  | 'lwf'
  | 'advance'
  | 'fine'
  | 'damageLoss'
  | 'tds'
  | 'otherDeduction';

export interface CustomPayrollColumn {
  id: string;
  label: string;
  type: 'earning' | 'deduction';
  enabled: boolean;
}

export interface PayrollHeadersConfig {
  basic: string;
  da: string;
  hra: string;
  conveyance: string;
  otherAllowance: string;
  overtime: string;
  incentive: string;
  arrear: string;
  pf: string;
  esic: string;
  lwf: string;
  advance: string;
  fine: string;
  damageLoss: string;
  tds: string;
  otherDeduction: string;
  customColumns: CustomPayrollColumn[];
  hiddenHeads?: PayrollStandardHeadKey[];
}

export type BtrBankFormat = 'generic' | 'hdfc' | 'icici' | 'sbi';

export interface BtrExportOptions {
  format: BtrBankFormat;
  debitAccountNo: string;
  paymentDate: string; // YYYY-MM-DD
  narration: string;
  skipZeroNet: boolean;
  skipInvalidBank: boolean;
}

export interface PrincipalParty {
  id: string;
  name: string;
  code: string;
  gstin: string;
  pan: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  state: string;
}

export interface StatutoryConfig {
  pfMode: StatutoryMode; // capped (₹15,000), actual basic+DA, or exempt
  pfEmployeeRate: number; // default 12%
  esicMode: StatutoryMode; // capped (₹21,000 gross eligibility), actual gross, or exempt
  lwfEnabled: boolean;
  bonusPercent: number; // default 8.33%
  gratuityEnabled: boolean;
  overtimeMultiplier: 1 | 2; // 1x or 2x hourly wage
}

export interface DocumentRecord {
  status: DocumentStatus;
  refNo?: string;
  updatedAt?: string;
}

export interface Employee {
  id: string;
  empCode: string;
  name: string;
  fatherOrHusbandName: string;
  gender: 'Male' | 'Female' | 'Other';
  dob: string; // YYYY-MM-DD
  mobile: string;
  email: string;
  presentAddress: string;
  permanentAddress: string;
  aadhaar: string;
  pan: string;
  uan: string;
  esicIp: string;
  bankName: string;
  bankAccount: string;
  ifsc: string;
  clientSiteId: string;
  department: string;
  designation: string;
  skillCategory: SkillCategory;
  rateType: RateType;
  basicRate: number; // monthly amount or daily rate when rateType === 'Daily'
  daRate: number;
  hraRate: number;
  conveyanceRate: number;
  otherAllowanceRate: number;
  doj: string; // YYYY-MM-DD
  doe?: string; // date of exit (unrejoin)
  rejoinDate?: string; // latest rejoin date
  status: 'Active' | 'Exited' | 'On Leave';
  employmentHistory?: EmploymentHistoryEvent[];
  addedBySupervisorId?: string;
  addedBySupervisorName?: string;
  nomineeName: string;
  nomineeRelation: string;
  emergencyContact: string;
  statutory: StatutoryConfig;
  documents: Record<DocumentKey, DocumentRecord>;
}

export interface EmploymentHistoryEvent {
  action: 'joined' | 'exited' | 'rejoined';
  date: string; // YYYY-MM-DD
  remarks?: string;
  byName?: string;
  byRole?: string;
  timestamp: string;
}

export interface AttendanceRecord {
  employeeId: string;
  month: string; // YYYY-MM
  monthDays: number;
  paidDays: number;
  weeklyOffs: number;
  holidays: number;
  otHours: number;
  incentive: number;
  arrear: number;
  advance: number;
  fine: number;
  damageLoss: number;
  tds: number;
  otherDeduction: number;
  remarks: string;
  paymentMode: 'Bank Transfer' | 'NEFT' | 'Cheque' | 'Cash';
  paymentDate: string; // YYYY-MM-DD
  dailyMarks?: string[]; // 31 entries: 'P' | 'A' | 'WO' | 'H' | 'L' | 'HD'
  customValues?: Record<string, number>; // user-added custom earning/deduction column amounts
}

export interface MinimumWageSchedule {
  Unskilled: number;
  'Semi-Skilled': number;
  Skilled: number;
  'Highly Skilled': number;
  Supervisory: number;
}

export interface ClientSite {
  id: string;
  principalPartyId?: string;
  factoryCode?: string;
  name: string;
  principalEmployer: string;
  address: string;
  city: string;
  state: string;
  stateCode: string;
  gstin: string;
  workOrderNo: string;
  contractPeriod: string;
  serviceChargePercent: number;
  sacCode: string;
}

export interface CompanyProfile {
  name: string;
  tradeName: string;
  address: string;
  city: string;
  state: string;
  stateCode: string;
  pincode: string;
  phone: string;
  email: string;
  gstin: string;
  pan: string;
  cin: string;
  pfCode: string;
  esicCode: string;
  lwfRegNo: string;
  clraLicenseNo: string;
  clraValidTill: string;
  bankName: string;
  bankAccount: string;
  ifsc: string;
  bankBranch: string;
  signatoryName: string;
  signatoryDesignation: string;
  lwfCapYear: LwfCapYear;
  pfWageCeiling: number;
  esicWageCeiling: number;
  workingHoursPerDay: number;
  minWagesMonthly: MinimumWageSchedule;
}

export interface ChallanMeta {
  pfTrrn: string;
  pfChallanDate: string;
  pfDueDate: string;
  esicChallanNo: string;
  esicChallanDate: string;
  esicDueDate: string;
  lwfReceiptNo: string;
  lwfPaymentDate: string;
  lwfDueDate: string;
}

export interface InvoiceSettings {
  invoiceNo: string;
  invoiceDate: string; // YYYY-MM-DD
  placeOfSupply: string;
  gstType: 'CGST_SGST' | 'IGST';
  gstRate: number; // default 18%
  serviceChargePercent: number;
  includeReimbursablePf: boolean;
  includeReimbursableEsic: boolean;
  includeReimbursableLwf: boolean;
  includeBonusProvision: boolean;
  includeGratuityProvision: boolean;
  includeServiceChargeOnStatutory: boolean;
  notes: string;
}

export interface WorkspaceState {
  version: number;
  selectedMonth: string; // YYYY-MM
  selectedPrincipalPartyId: string; // '' when none selected
  selectedClientId: string; // '' when none selected, 'ALL', or client site id
  company: CompanyProfile;
  principalParties: PrincipalParty[];
  clients: ClientSite[];
  payrollHeaders: PayrollHeadersConfig;
  employees: Employee[];
  attendanceByMonth: Record<string, Record<string, AttendanceRecord>>;
  challanMetaByMonth: Record<string, ChallanMeta>;
  invoiceSettings: InvoiceSettings;
}

export interface ComputedPayrollRow {
  employee: Employee;
  attendance: AttendanceRecord;
  monthDays: number;
  paidDays: number;
  ncpDays: number;
  otHours: number;

  // Fixed monthly equivalents (for display & rate summary)
  fixedBasic: number;
  fixedDa: number;
  fixedHra: number;
  fixedConveyance: number;
  fixedOther: number;
  fixedGross: number;
  effectiveDailyRate: number;

  // Earned / prorated
  earnedBasic: number;
  earnedDa: number;
  earnedHra: number;
  earnedConveyance: number;
  earnedOther: number;
  otAmount: number;
  incentive: number;
  arrear: number;
  grossWages: number;

  // Statutory wages & contributions
  epfWages: number;
  epsWages: number;
  edliWages: number;
  pfEmployee: number;
  pfEmployerEpf: number; // A/c 01 (3.67% or diff)
  pfEmployerEps: number; // A/c 10 (8.33% capped ₹1250)
  pfAdminCharges: number; // A/c 02 (0.50%)
  pfEdliCharges: number; // A/c 21 (0.50%)
  pfEdliAdmin: number; // A/c 22 (0%)
  pfEmployerTotal: number;
  pfTotalChallan: number;

  esicApplicable: boolean;
  esicWages: number;
  esicEmployee: number; // 0.75% rounded up
  esicEmployer: number; // 3.25% rounded up

  lwfApplicable: boolean;
  lwfEmployee: number; // 0.2% cap ₹35 (2026) / ₹34 (2025)
  lwfEmployer: number; // 2x cap ₹70 (2026) / ₹68 (2025)

  // Provisions
  bonusAmount: number;
  gratuityAmount: number;

  // Other deductions
  advance: number;
  fine: number;
  damageLoss: number;
  tds: number;
  otherDeduction: number;

  // Custom user-defined columns
  customEarnings: { id: string; label: string; amount: number }[];
  customDeductions: { id: string; label: string; amount: number }[];
  customEarningsTotal: number;
  customDeductionsTotal: number;

  totalDeductions: number;
  netPayable: number;
  employerStatutoryTotal: number;
  totalCtc: number;

  minWageBenchmark: number;
  isBelowMinWage: boolean;
}

export interface DepartmentSummaryRow {
  department: string;
  headcount: number;
  paidDays: number;
  otHours: number;
  earnedBasicDa: number;
  grossWages: number;
  pfEmployee: number;
  pfEmployerTotal: number;
  esicEmployee: number;
  esicEmployer: number;
  lwfEmployee: number;
  lwfEmployer: number;
  otherDeductions: number;
  totalDeductions: number;
  netPayable: number;
  bonusAmount: number;
  gratuityAmount: number;
  totalCtc: number;
}

export interface RateSummaryRow {
  key: string;
  skillCategory: SkillCategory;
  rateType: RateType;
  fixedGross: number;
  dailyRate: number;
  minWageBenchmark: number;
  compliant: boolean;
  headcount: number;
  paidDays: number;
  otHours: number;
  grossWages: number;
  pfTotal: number;
  esicTotal: number;
  lwfTotal: number;
  netPayable: number;
  totalCtc: number;
}
