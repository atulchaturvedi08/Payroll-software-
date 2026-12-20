import {
  ClientSite,
  CompanyProfile,
  ComputedPayrollRow,
  Employee,
} from '../types/payroll';
import {
  formatDateIN,
  formatNumberIN,
  getDaysInMonth,
  getMonthLabel,
  maskAadhaar,
} from './formatters';

export type ComplianceStateCode = 'HR' | 'UP' | 'RJ' | 'CENTRAL';

export interface ComplianceStateMeta {
  code: ComplianceStateCode;
  name: string;
  shortLabel: string;
  authority: string;
  clraActLabel: string;
  shopsActLabel: string;
  minWagesLabel: string;
  lwfStatus: string;
  lwfApplicable: boolean;
  preservationRule: string;
}

export const COMPLIANCE_STATES: Record<ComplianceStateCode, ComplianceStateMeta> = {
  HR: {
    code: 'HR',
    name: 'Haryana',
    shortLabel: 'Haryana',
    authority: 'Labour Department, Government of Haryana (hrylabour.gov.in)',
    clraActLabel: 'Punjab/Haryana Contract Labour (R&A) Rules, 1975',
    shopsActLabel: 'Punjab/Haryana Shops & Commercial Establishments Rules',
    minWagesLabel: 'Haryana Minimum Wages Rules, 1966',
    lwfStatus: 'Applicable — EE 0.2% (cap ₹35 in 2026 / ₹34 in 2025), ER 2×',
    lwfApplicable: true,
    preservationRule: 'Preserve for minimum 3 years under Haryana CLRA Rules.',
  },
  UP: {
    code: 'UP',
    name: 'Uttar Pradesh',
    shortLabel: 'Uttar Pradesh',
    authority: 'Labour Commissioner, Government of Uttar Pradesh (uplabour.gov.in)',
    clraActLabel: 'U.P. Contract Labour (R&A) Rules, 1975',
    shopsActLabel: 'U.P. Dookan Aur Vanijya Adhishthan Niyamawali, 1963',
    minWagesLabel: 'U.P. Minimum Wages Rules, 1952',
    lwfStatus: 'Not Applicable (No mandatory State LWF deduction in U.P.)',
    lwfApplicable: false,
    preservationRule: 'Preserve for minimum 3 years under U.P. CLRA Rules, 1975.',
  },
  RJ: {
    code: 'RJ',
    name: 'Rajasthan',
    shortLabel: 'Rajasthan',
    authority: 'Labour Department, Government of Rajasthan (labour.rajasthan.gov.in)',
    clraActLabel: 'Rajasthan Contract Labour (R&A) Rules, 1971',
    shopsActLabel: 'Rajasthan Shops & Commercial Establishments Rules, 1959',
    minWagesLabel: 'Rajasthan Minimum Wages Rules, 1959',
    lwfStatus: 'Not Applicable (No mandatory State LWF deduction in Rajasthan)',
    lwfApplicable: false,
    preservationRule: 'Preserve for minimum 3 years under Rajasthan CLRA Rules, 1971.',
  },
  CENTRAL: {
    code: 'CENTRAL',
    name: 'Central (Ease of Compliance)',
    shortLabel: 'Central 2017',
    authority: 'Ministry of Labour & Employment, Government of India',
    clraActLabel: 'Ease of Compliance to Maintain Registers under Various Labour Laws Rules, 2017',
    shopsActLabel: 'Central Labour Register Consolidation',
    minWagesLabel: 'Minimum Wages (Central) Rules',
    lwfStatus: 'State-specific (Refer Haryana / UP / Rajasthan tab)',
    lwfApplicable: false,
    preservationRule: 'Preserve for minimum 5 years under Ease of Compliance Rules, 2017.',
  },
};

export interface ComplianceFormDef {
  id: string;
  state: ComplianceStateCode;
  code: string;
  sheetName: string; // max 31 chars for Excel
  title: string;
  rule: string;
  category: 'CLRA' | 'SHOPS' | 'MIN_WAGES' | 'LWF' | 'BONUS' | 'EASE2017';
  orientation: 'portrait' | 'landscape';
  template:
    | 'XII'
    | 'XIII'
    | 'XIV'
    | 'XV'
    | 'XVI'
    | 'XVII'
    | 'XVIII'
    | 'XIX'
    | 'XX'
    | 'XXI'
    | 'XXII'
    | 'XXIII'
    | 'XXIV'
    | 'XXV'
    | 'LWF_HR'
    | 'SHOPS_EMP'
    | 'SHOPS_WAGE'
    | 'SHOPS_DED'
    | 'SHOPS_LEAVE'
    | 'MW_WAGES'
    | 'MW_OT'
    | 'BONUS_C';
}

function buildClraFormsForState(state: 'HR' | 'UP' | 'RJ'): ComplianceFormDef[] {
  const m = COMPLIANCE_STATES[state];
  const prefix = state;
  const tag = state === 'HR' ? 'HR' : state === 'UP' ? 'UP' : 'RJ';
  return [
    { id: `${prefix}_XII`, state, code: `${tag} Form XII`, sheetName: `${tag} Form XII`, title: 'Register of Contractors', rule: `Rule 74 — ${m.clraActLabel}`, category: 'CLRA', orientation: 'landscape', template: 'XII' },
    { id: `${prefix}_XIII`, state, code: `${tag} Form XIII`, sheetName: `${tag} Form XIII`, title: 'Register of Workmen Employed by Contractor', rule: `Rule 75 — ${m.clraActLabel}`, category: 'CLRA', orientation: 'landscape', template: 'XIII' },
    { id: `${prefix}_XIV`, state, code: `${tag} Form XIV`, sheetName: `${tag} Form XIV`, title: 'Employment Card Register', rule: `Rule 76 — ${m.clraActLabel}`, category: 'CLRA', orientation: 'landscape', template: 'XIV' },
    { id: `${prefix}_XV`, state, code: `${tag} Form XV`, sheetName: `${tag} Form XV`, title: 'Service Certificate Register', rule: `Rule 77 — ${m.clraActLabel}`, category: 'CLRA', orientation: 'landscape', template: 'XV' },
    { id: `${prefix}_XVI`, state, code: `${tag} Form XVI`, sheetName: `${tag} Form XVI`, title: 'Muster Roll (Daily Attendance 1–31)', rule: `Rule 78(1)(a)(i) — ${m.clraActLabel}`, category: 'CLRA', orientation: 'landscape', template: 'XVI' },
    { id: `${prefix}_XVII`, state, code: `${tag} Form XVII`, sheetName: `${tag} Form XVII`, title: 'Register of Wages', rule: `Rule 78(1)(a)(i) — ${m.clraActLabel}`, category: 'CLRA', orientation: 'landscape', template: 'XVII' },
    { id: `${prefix}_XVIII`, state, code: `${tag} Form XVIII`, sheetName: `${tag} Form XVIII`, title: 'Register of Wages-cum-Muster Roll', rule: `Rule 78(1)(a)(i) — ${m.clraActLabel}`, category: 'CLRA', orientation: 'landscape', template: 'XVIII' },
    { id: `${prefix}_XIX`, state, code: `${tag} Form XIX`, sheetName: `${tag} Form XIX`, title: 'Wage Slip Register', rule: `Rule 78(1)(b) — ${m.clraActLabel}`, category: 'CLRA', orientation: 'landscape', template: 'XIX' },
    { id: `${prefix}_XX`, state, code: `${tag} Form XX`, sheetName: `${tag} Form XX`, title: 'Register of Deductions for Damage or Loss', rule: `Rule 78(1)(a)(ii) — ${m.clraActLabel}`, category: 'CLRA', orientation: 'landscape', template: 'XX' },
    { id: `${prefix}_XXI`, state, code: `${tag} Form XXI`, sheetName: `${tag} Form XXI`, title: 'Register of Fines', rule: `Rule 78(1)(a)(ii) — ${m.clraActLabel}`, category: 'CLRA', orientation: 'landscape', template: 'XXI' },
    { id: `${prefix}_XXII`, state, code: `${tag} Form XXII`, sheetName: `${tag} Form XXII`, title: 'Register of Advances', rule: `Rule 78(1)(a)(ii) — ${m.clraActLabel}`, category: 'CLRA', orientation: 'landscape', template: 'XXII' },
    { id: `${prefix}_XXIII`, state, code: `${tag} Form XXIII`, sheetName: `${tag} Form XXIII`, title: 'Register of Overtime', rule: `Rule 78(1)(a)(iii) — ${m.clraActLabel}`, category: 'CLRA', orientation: 'landscape', template: 'XXIII' },
    { id: `${prefix}_XXIV`, state, code: `${tag} Form XXIV`, sheetName: `${tag} Form XXIV`, title: 'Half-Yearly Return of Contractor', rule: `Rule 82(1) — ${m.clraActLabel}`, category: 'CLRA', orientation: 'portrait', template: 'XXIV' },
    { id: `${prefix}_XXV`, state, code: `${tag} Form XXV`, sheetName: `${tag} Form XXV`, title: 'Annual Return of Principal Employer', rule: `Rule 82(2) — ${m.clraActLabel}`, category: 'CLRA', orientation: 'portrait', template: 'XXV' },
  ];
}

export const ALL_COMPLIANCE_FORMS: ComplianceFormDef[] = [
  // ─── HARYANA ────────────────────────────────────────────────────────────────
  ...buildClraFormsForState('HR'),
  { id: 'HR_LWF_A', state: 'HR', code: 'HR LWF Form A', sheetName: 'HR LWF Form A', title: 'Labour Welfare Fund Statement', rule: 'Haryana Labour Welfare Fund Act, 1965 (0.2% EE / 2× ER)', category: 'LWF', orientation: 'landscape', template: 'LWF_HR' },
  { id: 'HR_SE_D', state: 'HR', code: 'HR S&E Form D', sheetName: 'HR S&E Form D', title: 'Register of Employees (Shops & Est.)', rule: 'Rule 5 — Haryana Shops & Commercial Establishments Rules', category: 'SHOPS', orientation: 'landscape', template: 'SHOPS_EMP' },
  { id: 'HR_SE_E', state: 'HR', code: 'HR S&E Form E', sheetName: 'HR S&E Form E', title: 'Register of Wages & Deductions (S&E)', rule: 'Haryana Shops & Commercial Establishments Rules', category: 'SHOPS', orientation: 'landscape', template: 'SHOPS_WAGE' },
  { id: 'HR_MW_X', state: 'HR', code: 'HR MW Form X', sheetName: 'HR MW Form X', title: 'Register of Wages (Minimum Wages)', rule: 'Rule 26(1) — Haryana Minimum Wages Rules, 1966', category: 'MIN_WAGES', orientation: 'landscape', template: 'MW_WAGES' },
  { id: 'HR_BONUS_C', state: 'HR', code: 'HR Bonus Form C', sheetName: 'HR Bonus Form C', title: 'Bonus Paid to Employees', rule: 'Rule 4(c) — Payment of Bonus Rules (Haryana)', category: 'BONUS', orientation: 'landscape', template: 'BONUS_C' },

  // ─── UTTAR PRADESH ──────────────────────────────────────────────────────────
  ...buildClraFormsForState('UP'),
  { id: 'UP_SE_G', state: 'UP', code: 'UP S&E Form G', sheetName: 'UP S&E Form G', title: 'Register of Attendance & Wages', rule: 'Rule 18 — U.P. Dookan Aur Vanijya Adhishthan Niyamawali, 1963', category: 'SHOPS', orientation: 'landscape', template: 'SHOPS_WAGE' },
  { id: 'UP_SE_H', state: 'UP', code: 'UP S&E Form H', sheetName: 'UP S&E Form H', title: 'Register of Holidays & Leave with Wages', rule: 'Rule 18 — U.P. Dookan Aur Vanijya Adhishthan Niyamawali, 1963', category: 'SHOPS', orientation: 'landscape', template: 'SHOPS_LEAVE' },
  { id: 'UP_MW_IV', state: 'UP', code: 'UP MW Form IV', sheetName: 'UP MW Form IV', title: 'Overtime Register for Workers', rule: 'Rule 25(2) — U.P. Minimum Wages Rules, 1952', category: 'MIN_WAGES', orientation: 'landscape', template: 'MW_OT' },
  { id: 'UP_BONUS_C', state: 'UP', code: 'UP Bonus Form C', sheetName: 'UP Bonus Form C', title: 'Bonus Paid to Employees', rule: 'Rule 4(c) — Payment of Bonus Rules (U.P.)', category: 'BONUS', orientation: 'landscape', template: 'BONUS_C' },

  // ─── RAJASTHAN ──────────────────────────────────────────────────────────────
  ...buildClraFormsForState('RJ'),
  { id: 'RJ_SE_12', state: 'RJ', code: 'RJ S&E Form 12', sheetName: 'RJ S&E Form 12', title: 'Register of Employment & Remuneration', rule: 'Rule 22 — Rajasthan Shops & Commercial Establishments Rules, 1959', category: 'SHOPS', orientation: 'landscape', template: 'SHOPS_WAGE' },
  { id: 'RJ_SE_13', state: 'RJ', code: 'RJ S&E Form 13', sheetName: 'RJ S&E Form 13', title: 'Register of Deductions & Fines', rule: 'Rule 22 — Rajasthan Shops & Commercial Establishments Rules, 1959', category: 'SHOPS', orientation: 'landscape', template: 'SHOPS_DED' },
  { id: 'RJ_MW_XI', state: 'RJ', code: 'RJ MW Form XI', sheetName: 'RJ MW Form XI', title: 'Register of Wages (Minimum Wages)', rule: 'Rule 26(1) — Rajasthan Minimum Wages Rules, 1959', category: 'MIN_WAGES', orientation: 'landscape', template: 'MW_WAGES' },
  { id: 'RJ_BONUS_C', state: 'RJ', code: 'RJ Bonus Form C', sheetName: 'RJ Bonus Form C', title: 'Bonus Paid to Employees', rule: 'Rule 4(c) — Payment of Bonus Rules (Rajasthan)', category: 'BONUS', orientation: 'landscape', template: 'BONUS_C' },

  // ─── CENTRAL (EASE OF COMPLIANCE 2017) ─────────────────────────────────────
  { id: 'CEN_A', state: 'CENTRAL', code: 'Central Form A', sheetName: 'Central Form A', title: 'Employee Register', rule: 'Ease of Compliance Rules, 2017 (Part A)', category: 'EASE2017', orientation: 'landscape', template: 'XIII' },
  { id: 'CEN_B', state: 'CENTRAL', code: 'Central Form B', sheetName: 'Central Form B', title: 'Wage Register', rule: 'Ease of Compliance Rules, 2017 (Part B)', category: 'EASE2017', orientation: 'landscape', template: 'XVII' },
  { id: 'CEN_C', state: 'CENTRAL', code: 'Central Form C', sheetName: 'Central Form C', title: 'Register of Loan / Recoveries', rule: 'Ease of Compliance Rules, 2017 (Part C)', category: 'EASE2017', orientation: 'landscape', template: 'XXII' },
  { id: 'CEN_D', state: 'CENTRAL', code: 'Central Form D', sheetName: 'Central Form D', title: 'Attendance Register', rule: 'Ease of Compliance Rules, 2017 (Part D)', category: 'EASE2017', orientation: 'landscape', template: 'XVI' },
];

export function detectStateCode(stateName?: string): ComplianceStateCode {
  const s = (stateName || '').toLowerCase().trim();
  if (s.includes('uttar') || s === 'up' || s === 'u.p.' || s.startsWith('up ')) return 'UP';
  if (s.includes('rajasthan') || s === 'rj' || s.startsWith('raj')) return 'RJ';
  return 'HR';
}

export interface BuiltComplianceTable {
  headers: string[];
  rows: (string | number)[][];
}

export interface ComplianceTotalsSummary {
  headcount: number;
  paidDays: number;
  otHours: number;
  grossWages: number;
  netPayable: number;
  pfEmployee: number;
  pfTotalChallan: number;
  esicEmployee: number;
  esicTotal: number;
  lwfEmployee: number;
  lwfEmployer: number;
  lwfTotal: number;
  totalDeductions: number;
  bonusAmount: number;
}

export function buildComplianceFormTable(
  form: ComplianceFormDef,
  ctx: {
    payrollRows: ComputedPayrollRow[];
    company: CompanyProfile;
    clients: ClientSite[];
    employees: Employee[];
    activeClient?: ClientSite;
    selectedMonth: string;
    totals: ComplianceTotalsSummary;
  }
): BuiltComplianceTable {
  const { payrollRows, company, clients, employees, activeClient, selectedMonth, totals } = ctx;
  const stateMeta = COMPLIANCE_STATES[form.state];
  const monthLabel = getMonthLabel(selectedMonth);
  const monthDays = getDaysInMonth(selectedMonth);
  const siteName = activeClient?.name || 'All Client Sites';
  const siteState = activeClient?.state || stateMeta.name;

  switch (form.template) {
    case 'XII':
      return {
        headers: ['Sr', 'Contractor Name', 'Address', 'CLRA Lic No', 'Nature of Work', 'Principal Employer', 'Site / State', 'Contract Period', 'Max Workmen'],
        rows: clients.length
          ? clients.map((c, i) => [
              i + 1,
              company.name,
              `${company.address}, ${company.city}`,
              company.clraLicenseNo || '—',
              'Contract Manpower Supply',
              c.principalEmployer,
              `${c.name} (${c.state || siteState})`,
              c.contractPeriod,
              employees.filter((e) => e.clientSiteId === c.id).length,
            ])
          : [[1, company.name, `${company.address}, ${company.city}`, company.clraLicenseNo || '—', 'Contract Manpower Supply', activeClient?.principalEmployer || '—', siteName, '—', 0]],
      };

    case 'XIII':
    case 'SHOPS_EMP':
      return {
        headers: ['Sr', 'Emp Code', 'Name', 'Father/Husband', 'Gender', 'DOB', 'Designation', 'Skill', 'DOJ', 'Mobile', 'UAN', 'ESIC IP', 'Aadhaar', 'PAN', 'Status'],
        rows: payrollRows.length
          ? payrollRows.map((r, i) => [
              i + 1,
              r.employee.empCode,
              r.employee.name,
              r.employee.fatherOrHusbandName,
              r.employee.gender,
              formatDateIN(r.employee.dob),
              r.employee.designation,
              r.employee.skillCategory,
              formatDateIN(r.employee.doj),
              r.employee.mobile || '—',
              r.employee.uan || '—',
              r.employee.esicIp || '—',
              maskAadhaar(r.employee.aadhaar),
              r.employee.pan || '—',
              r.employee.status,
            ])
          : [[1, '—', 'No employees found for selected site', '—', '—', '—', '—', '—', '—', '—', '—', '—', '—', '—', '—']],
      };

    case 'XIV':
      return {
        headers: ['Sr', 'Card No', 'Worker Name', 'Father/Husband', 'Designation', 'Site / State', 'Rate Type', 'Monthly Equiv. Rate', 'Wage Period', 'DOJ'],
        rows: payrollRows.length
          ? payrollRows.map((r, i) => {
              const site = clients.find((c) => c.id === r.employee.clientSiteId);
              return [
                i + 1,
                r.employee.empCode,
                r.employee.name,
                r.employee.fatherOrHusbandName,
                r.employee.designation,
                site ? `${site.name} (${site.state || stateMeta.name})` : siteName,
                r.employee.rateType,
                formatNumberIN(r.fixedGross),
                monthLabel,
                formatDateIN(r.employee.doj),
              ];
            })
          : [[1, '—', 'No records', '—', '—', siteName, '—', 0, monthLabel, '—']],
      };

    case 'XV':
      return {
        headers: ['Sr', 'Emp Code', 'Name', 'Father/Husband', 'Nature of Work', 'DOJ', 'DOE / Status', 'Total Service', 'Last Monthly Gross', 'Conduct / Remarks'],
        rows: payrollRows.length
          ? payrollRows.map((r, i) => [
              i + 1,
              r.employee.empCode,
              r.employee.name,
              r.employee.fatherOrHusbandName,
              r.employee.designation,
              formatDateIN(r.employee.doj),
              r.employee.doe ? formatDateIN(r.employee.doe) : r.employee.status,
              r.employee.doe ? 'Completed' : 'Continuing',
              formatNumberIN(r.fixedGross),
              'Satisfactory',
            ])
          : [[1, '—', 'No records', '—', '—', '—', '—', '—', 0, '—']],
      };

    case 'XVI': {
      const dayHeaders = Array.from({ length: monthDays }, (_, idx) => String(idx + 1));
      return {
        headers: ['Sr', 'Code', 'Name', 'Desig', ...dayHeaders, 'Paid', 'WO/H', 'NCP', 'OT Hrs'],
        rows: payrollRows.length
          ? payrollRows.map((r, i) => {
              const marks = r.attendance.dailyMarks || [];
              return [
                i + 1,
                r.employee.empCode,
                r.employee.name,
                r.employee.designation,
                ...dayHeaders.map((_, idx) => marks[idx] || 'P'),
                r.paidDays,
                (r.attendance.weeklyOffs || 0) + (r.attendance.holidays || 0),
                r.ncpDays,
                r.otHours,
              ];
            })
          : [[1, '—', 'No attendance records', '—', ...dayHeaders.map(() => '—'), 0, 0, 0, 0]],
      };
    }

    case 'XVII':
    case 'XVIII':
    case 'SHOPS_WAGE':
    case 'MW_WAGES':
      return {
        headers: [
          'Sr',
          'Code',
          'Name',
          'Desig / Skill',
          'Paid Days',
          'Rate/Day',
          'Basic',
          'DA',
          'HRA+Oth',
          'OT Hrs/Amt',
          'Gross',
          'PF EE',
          'ESIC EE',
          stateMeta.lwfApplicable || form.state === 'CENTRAL' ? 'LWF EE' : 'LWF (N/A)',
          'Adv/Fine/Oth',
          'Total Ded.',
          'Net Paid',
          'Pay Date',
        ],
        rows: payrollRows.length
          ? payrollRows.map((r, i) => [
              i + 1,
              r.employee.empCode,
              r.employee.name,
              `${r.employee.designation} (${r.employee.skillCategory})`,
              r.paidDays,
              formatNumberIN(r.effectiveDailyRate),
              formatNumberIN(r.earnedBasic),
              formatNumberIN(r.earnedDa),
              formatNumberIN(r.earnedHra + r.earnedConveyance + r.earnedOther),
              `${r.otHours}h / ${formatNumberIN(r.otAmount)}`,
              formatNumberIN(r.grossWages),
              formatNumberIN(r.pfEmployee),
              formatNumberIN(r.esicEmployee),
              stateMeta.lwfApplicable || form.state === 'CENTRAL' ? formatNumberIN(r.lwfEmployee) : 0,
              formatNumberIN(r.advance + r.fine + r.damageLoss + r.tds + r.otherDeduction),
              formatNumberIN(r.totalDeductions),
              formatNumberIN(r.netPayable),
              formatDateIN(r.attendance.paymentDate),
            ])
          : [[1, '—', 'No payroll records', '—', 0, 0, 0, 0, 0, '0h / 0', 0, 0, 0, 0, 0, 0, 0, '—']],
      };

    case 'XIX':
      return {
        headers: ['Sr', 'Code', 'Name', 'Days Worked', 'Gross Wages', 'PF EE', 'ESIC EE', 'LWF EE', 'Other Ded.', 'Total Ded.', 'Net Payable', 'Mode', 'Issued Date'],
        rows: payrollRows.length
          ? payrollRows.map((r, i) => [
              i + 1,
              r.employee.empCode,
              r.employee.name,
              r.paidDays,
              formatNumberIN(r.grossWages),
              formatNumberIN(r.pfEmployee),
              formatNumberIN(r.esicEmployee),
              stateMeta.lwfApplicable || form.state === 'CENTRAL' ? formatNumberIN(r.lwfEmployee) : 0,
              formatNumberIN(r.advance + r.fine + r.damageLoss + r.tds + r.otherDeduction),
              formatNumberIN(r.totalDeductions),
              formatNumberIN(r.netPayable),
              r.attendance.paymentMode,
              formatDateIN(r.attendance.paymentDate),
            ])
          : [[1, '—', 'No slips for period', 0, 0, 0, 0, 0, 0, 0, 0, '—', '—']],
      };

    case 'XX': {
      const dmg = payrollRows.filter((r) => r.damageLoss > 0);
      return {
        headers: ['Sr', 'Code', 'Name', 'Designation', 'Particulars of Damage / Loss', 'Amount (INR)', 'Installments', 'Date of Recovery', 'Remarks'],
        rows: dmg.length
          ? dmg.map((r, i) => [
              i + 1,
              r.employee.empCode,
              r.employee.name,
              r.employee.designation,
              r.attendance.remarks || 'Material / Equipment Loss',
              formatNumberIN(r.damageLoss),
              '1',
              formatDateIN(r.attendance.paymentDate),
              'Recovered from wages',
            ])
          : [[1, '—', `NIL — No damage/loss deductions recorded (${stateMeta.name})`, '—', '—', 0, '—', '—', 'NIL Return']],
      };
    }

    case 'XXI': {
      const fines = payrollRows.filter((r) => r.fine > 0);
      return {
        headers: ['Sr', 'Code', 'Name', 'Designation', 'Act / Omission for Fine', 'Wage Period', 'Fine Amount', 'Realised Date'],
        rows: fines.length
          ? fines.map((r, i) => [
              i + 1,
              r.employee.empCode,
              r.employee.name,
              r.employee.designation,
              r.attendance.remarks || 'Safety / Discipline Rule',
              monthLabel,
              formatNumberIN(r.fine),
              formatDateIN(r.attendance.paymentDate),
            ])
          : [[1, '—', `NIL — No fines imposed during this period (${stateMeta.name})`, '—', '—', monthLabel, 0, '—']],
      };
    }

    case 'SHOPS_DED': {
      const deds = payrollRows.filter((r) => r.damageLoss > 0 || r.fine > 0 || r.advance > 0);
      return {
        headers: ['Sr', 'Code', 'Name', 'Designation', 'Damage/Loss', 'Fine', 'Advance', 'Total Recovery', 'Date', 'Remarks'],
        rows: deds.length
          ? deds.map((r, i) => [
              i + 1,
              r.employee.empCode,
              r.employee.name,
              r.employee.designation,
              formatNumberIN(r.damageLoss),
              formatNumberIN(r.fine),
              formatNumberIN(r.advance),
              formatNumberIN(r.damageLoss + r.fine + r.advance),
              formatDateIN(r.attendance.paymentDate),
              r.attendance.remarks || 'As per register',
            ])
          : [[1, '—', `NIL — No deductions/fines recorded (${stateMeta.name})`, '—', 0, 0, 0, 0, '—', 'NIL Return']],
      };
    }

    case 'XXII': {
      const adv = payrollRows.filter((r) => r.advance > 0);
      return {
        headers: ['Sr', 'Code', 'Name', 'Designation', 'Advance Paid (INR)', 'Purpose', 'Recovery Month', 'Installments', 'Balance'],
        rows: adv.length
          ? adv.map((r, i) => [
              i + 1,
              r.employee.empCode,
              r.employee.name,
              r.employee.designation,
              formatNumberIN(r.advance),
              r.attendance.remarks || 'Salary Advance',
              monthLabel,
              '1',
              0,
            ])
          : [[1, '—', `NIL — No advances/loans recovered (${stateMeta.name})`, '—', 0, '—', monthLabel, '—', 0]],
      };
    }

    case 'XXIII':
    case 'MW_OT': {
      const ot = payrollRows.filter((r) => r.otHours > 0 || r.otAmount > 0);
      return {
        headers: ['Sr', 'Code', 'Name', 'Father/Husband', 'Designation', 'Normal Rate/Day', 'OT Hours', 'OT Multiplier', 'OT Earnings (INR)', 'Paid On'],
        rows: ot.length
          ? ot.map((r, i) => [
              i + 1,
              r.employee.empCode,
              r.employee.name,
              r.employee.fatherOrHusbandName,
              r.employee.designation,
              formatNumberIN(r.effectiveDailyRate),
              r.otHours,
              `${r.employee.statutory.overtimeMultiplier}×`,
              formatNumberIN(r.otAmount),
              formatDateIN(r.attendance.paymentDate),
            ])
          : [[1, '—', `NIL — No overtime worked in ${monthLabel}`, '—', '—', 0, 0, '—', 0, '—']],
      };
    }

    case 'LWF_HR': {
      const eligible = payrollRows.filter((r) => r.lwfApplicable || r.lwfEmployee > 0);
      return {
        headers: ['Sr', 'Emp Code', 'Employee Name', 'Father/Husband', 'Designation', 'Gross Wages', 'EE Contrib. (0.2% cap)', 'ER Contrib. (2×)', 'Total LWF', 'LWF Reg No'],
        rows: eligible.length
          ? eligible.map((r, i) => [
              i + 1,
              r.employee.empCode,
              r.employee.name,
              r.employee.fatherOrHusbandName,
              r.employee.designation,
              formatNumberIN(r.grossWages),
              formatNumberIN(r.lwfEmployee),
              formatNumberIN(r.lwfEmployer),
              formatNumberIN(r.lwfEmployee + r.lwfEmployer),
              company.lwfRegNo || '—',
            ])
          : [[1, '—', 'NIL — No LWF-applicable employees in this period', '—', '—', 0, 0, 0, 0, company.lwfRegNo || '—']],
      };
    }

    case 'SHOPS_LEAVE':
      return {
        headers: ['Sr', 'Emp Code', 'Name', 'Designation', 'DOJ', 'Month Days', 'Present/Paid', 'Weekly Offs', 'Holidays', 'Absent/LWP', 'Earned Leave Est. (1/20)'],
        rows: payrollRows.length
          ? payrollRows.map((r, i) => [
              i + 1,
              r.employee.empCode,
              r.employee.name,
              r.employee.designation,
              formatDateIN(r.employee.doj),
              r.monthDays,
              r.paidDays,
              r.attendance.weeklyOffs || 0,
              r.attendance.holidays || 0,
              r.ncpDays,
              (r.paidDays / 20).toFixed(2),
            ])
          : [[1, '—', 'No records', '—', '—', monthDays, 0, 0, 0, 0, '0.00']],
      };

    case 'BONUS_C':
      return {
        headers: ['Sr', 'Emp Code', 'Employee Name', 'Designation', 'DOJ', 'Paid Days', 'Earned Basic+DA', 'Bonus %', 'Bonus Payable (INR)', 'Disbursement Status'],
        rows: payrollRows.length
          ? payrollRows.map((r, i) => [
              i + 1,
              r.employee.empCode,
              r.employee.name,
              r.employee.designation,
              formatDateIN(r.employee.doj),
              r.paidDays,
              formatNumberIN(r.earnedBasic + r.earnedDa),
              `${r.employee.statutory.bonusPercent ?? 8.33}%`,
              formatNumberIN(r.bonusAmount),
              r.bonusAmount > 0 ? 'Accrued / Payable' : 'Not Eligible',
            ])
          : [[1, '—', 'No employees', '—', '—', 0, 0, '8.33%', 0, '—']],
      };

    case 'XXIV':
      return {
        headers: [`Particulars (${form.code} — Half-Yearly Contractor Return, ${stateMeta.name})`, 'Value'],
        rows: [
          ['Applicable Jurisdiction / Authority', stateMeta.authority],
          ['Name & Address of Contractor', `${company.name}, ${company.address}, ${company.city}, ${company.state}`],
          ['CLRA License Number & Validity', `${company.clraLicenseNo || '—'} (Valid till ${formatDateIN(company.clraValidTill)})`],
          ['Principal Employer & Site', `${activeClient?.principalEmployer || 'All Client Sites'} — ${siteName} (${siteState})`],
          ['Return Period', monthLabel],
          ['Work Order / Contract Ref', activeClient?.workOrderNo || 'Multiple Work Orders'],
          ['Maximum Contract Labour Employed', totals.headcount],
          ['Total Man-Days Worked', totals.paidDays],
          ['Total Overtime Hours', totals.otHours],
          ['Total Gross Wages Paid', `₹${formatNumberIN(totals.grossWages)}`],
          ['Total Net Wages Disbursed', `₹${formatNumberIN(totals.netPayable)}`],
          ['Total EPF Contribution (EE + ER)', `₹${formatNumberIN(totals.pfTotalChallan)}`],
          ['Total ESIC Contribution (EE + ER)', `₹${formatNumberIN(totals.esicTotal)}`],
          ['State LWF Status', stateMeta.lwfApplicable ? `₹${formatNumberIN(totals.lwfTotal)} (EE + ER)` : stateMeta.lwfStatus],
          ['Bonus Provision (8.33% std.)', `₹${formatNumberIN(totals.bonusAmount)}`],
          ['Welfare Facilities (Water / First Aid / Rest Room)', 'Provided at Site'],
        ],
      };

    case 'XXV':
    default:
      return {
        headers: [`Particulars (${form.code} — Annual Principal Employer Return, ${stateMeta.name})`, 'Value'],
        rows: [
          ['Applicable Jurisdiction / Authority', stateMeta.authority],
          ['Principal Employer Name', activeClient?.principalEmployer || clients[0]?.principalEmployer || '—'],
          ['Site / Factory Name & State', `${siteName} (${siteState})`],
          ['Contractor Name', company.name],
          ['Contractor CLRA License', company.clraLicenseNo || '—'],
          ['Work Order / Contract Ref', activeClient?.workOrderNo || 'Multiple Work Orders'],
          ['Contract Period', activeClient?.contractPeriod || 'FY 2026-27'],
          ['Average Daily Strength', totals.headcount],
          ['Total Man-Days (Selected Month)', totals.paidDays],
          ['Total Wages Disbursed (Month)', `₹${formatNumberIN(totals.grossWages)}`],
          ['Net Wages Paid (Bank Transfer)', `₹${formatNumberIN(totals.netPayable)}`],
          [
            'Statutory Compliance Summary',
            stateMeta.lwfApplicable
              ? `PF: ₹${formatNumberIN(totals.pfEmployee)} · ESIC: ₹${formatNumberIN(totals.esicEmployee)} · LWF: ₹${formatNumberIN(totals.lwfEmployee)}`
              : `PF: ₹${formatNumberIN(totals.pfEmployee)} · ESIC: ₹${formatNumberIN(totals.esicEmployee)} · LWF: N/A (${stateMeta.name})`,
          ],
          ['Preservation Mandate', stateMeta.preservationRule],
        ],
      };
  }
}
