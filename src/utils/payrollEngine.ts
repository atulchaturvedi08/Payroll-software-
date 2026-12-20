import {
  AttendanceRecord,
  CompanyProfile,
  ComputedPayrollRow,
  DepartmentSummaryRow,
  Employee,
  InvoiceSettings,
  PayrollHeadersConfig,
  RateSummaryRow,
} from '../types/payroll';
import { buildDefaultDailyMarks, getDaysInMonth } from './formatters';

export function getLwfCaps(capYear: '2025' | '2026'): {
  eeCap: number;
  erCap: number;
  rate: number;
} {
  if (capYear === '2025') {
    return { eeCap: 34, erCap: 68, rate: 0.002 };
  }
  // Haryana Notification No. HLWB/REV/2026/3436 (effective 1 Jan 2026)
  return { eeCap: 35, erCap: 70, rate: 0.002 };
}

export function createDefaultAttendance(
  employeeId: string,
  monthKey: string
): AttendanceRecord {
  const monthDays = getDaysInMonth(monthKey);
  const paidDays = monthDays;
  return {
    employeeId,
    month: monthKey,
    monthDays,
    paidDays,
    weeklyOffs: 4,
    holidays: 0,
    otHours: 0,
    incentive: 0,
    arrear: 0,
    advance: 0,
    fine: 0,
    damageLoss: 0,
    tds: 0,
    otherDeduction: 0,
    remarks: '',
    paymentMode: 'Bank Transfer',
    paymentDate: `${monthKey}-${String(Math.min(7, monthDays)).padStart(2, '0')}`,
    dailyMarks: buildDefaultDailyMarks(monthKey, paidDays),
  };
}

export function computeEmployeePayroll(
  employee: Employee,
  rawAttendance: AttendanceRecord | undefined,
  company: CompanyProfile,
  monthKey: string,
  headers?: PayrollHeadersConfig
): ComputedPayrollRow {
  const monthDays = getDaysInMonth(monthKey);
  const attendance: AttendanceRecord = rawAttendance
    ? { ...rawAttendance, monthDays }
    : createDefaultAttendance(employee.id, monthKey);

  const paidDays = Math.max(0, Math.min(monthDays, Number(attendance.paidDays) || 0));
  const ncpDays = Math.max(0, Number((monthDays - paidDays).toFixed(2)));
  const otHours = Math.max(0, Number(attendance.otHours) || 0);

  // Convert daily rate to monthly equivalent using standard 26-day divisor for daily workers
  const baseFactor = employee.rateType === 'Daily' ? 26 : 1;
  const fixedBasic = Math.round(employee.basicRate * baseFactor);
  const fixedDa = Math.round(employee.daRate * baseFactor);
  const fixedHra = Math.round(employee.hraRate * baseFactor);
  const fixedConveyance = Math.round(employee.conveyanceRate * baseFactor);
  const fixedOther = Math.round(employee.otherAllowanceRate * baseFactor);
  const fixedGross =
    fixedBasic + fixedDa + fixedHra + fixedConveyance + fixedOther;

  const ratio = employee.rateType === 'Daily' ? paidDays : paidDays / monthDays;
  const effectiveDailyRate =
    employee.rateType === 'Daily'
      ? Number(
          (
            employee.basicRate +
            employee.daRate +
            employee.hraRate +
            employee.conveyanceRate +
            employee.otherAllowanceRate
          ).toFixed(2)
        )
      : Number((fixedGross / 26).toFixed(2));

  const hidden = new Set(headers?.hiddenHeads || []);
  const isHidden = (k: Parameters<typeof hidden.has>[0]) => hidden.has(k);

  const earnedBasic = isHidden('basic')
    ? 0
    : Math.round((employee.rateType === 'Daily' ? employee.basicRate : fixedBasic) * ratio);
  const earnedDa = isHidden('da')
    ? 0
    : Math.round((employee.rateType === 'Daily' ? employee.daRate : fixedDa) * ratio);
  const earnedHra = isHidden('hra')
    ? 0
    : Math.round((employee.rateType === 'Daily' ? employee.hraRate : fixedHra) * ratio);
  const earnedConveyance = isHidden('conveyance')
    ? 0
    : Math.round(
        (employee.rateType === 'Daily' ? employee.conveyanceRate : fixedConveyance) *
          ratio
      );
  const earnedOther = isHidden('otherAllowance')
    ? 0
    : Math.round(
        (employee.rateType === 'Daily'
          ? employee.otherAllowanceRate
          : fixedOther) * ratio
      );

  // OT calculation based on fixed Basic+DA per hour (26 days * workingHoursPerDay)
  const workingHours = company.workingHoursPerDay || 8;
  const hourlyBase = (fixedBasic + fixedDa) / (26 * workingHours);
  const otAmount = isHidden('overtime')
    ? 0
    : Math.round(otHours * hourlyBase * (employee.statutory.overtimeMultiplier || 2));

  const incentive = isHidden('incentive') ? 0 : Math.round(Number(attendance.incentive) || 0);
  const arrear = isHidden('arrear') ? 0 : Math.round(Number(attendance.arrear) || 0);

  const customVals = attendance.customValues || {};
  const enabledCustomCols = (headers?.customColumns || []).filter((c) => c.enabled);
  const customEarnings = enabledCustomCols
    .filter((c) => c.type === 'earning')
    .map((c) => ({ id: c.id, label: c.label, amount: Math.round(Number(customVals[c.id]) || 0) }));
  const customDeductions = enabledCustomCols
    .filter((c) => c.type === 'deduction')
    .map((c) => ({ id: c.id, label: c.label, amount: Math.round(Number(customVals[c.id]) || 0) }));
  const customEarningsTotal = customEarnings.reduce((s, c) => s + c.amount, 0);
  const customDeductionsTotal = customDeductions.reduce((s, c) => s + c.amount, 0);

  const grossWages =
    earnedBasic +
    earnedDa +
    earnedHra +
    earnedConveyance +
    earnedOther +
    otAmount +
    incentive +
    arrear +
    customEarningsTotal;

  // --- PF Calculation (per-employee statutory mode) ---
  const pfCeiling = company.pfWageCeiling || 15000;
  const earnedBasicDa = earnedBasic + earnedDa;
  let epfWages = 0;
  let epsWages = 0;
  let edliWages = 0;
  let pfEmployee = 0;
  let pfEmployerEpf = 0;
  let pfEmployerEps = 0;
  let pfAdminCharges = 0;
  let pfEdliCharges = 0;

  if (!isHidden('pf') && employee.statutory.pfMode !== 'exempt' && earnedBasicDa > 0) {
    epfWages =
      employee.statutory.pfMode === 'capped'
        ? Math.min(earnedBasicDa, pfCeiling)
        : earnedBasicDa;
    epsWages = Math.min(epfWages, pfCeiling);
    edliWages = Math.min(epfWages, pfCeiling);

    const eeRate = (employee.statutory.pfEmployeeRate || 12) / 100;
    pfEmployee = Math.round(epfWages * eeRate);
    // Standard EPFO split: EPS 8.33% on EPS wages (max ₹1,250), EPF A/c 01 = 12% of EPF wages minus EPS
    pfEmployerEps = Math.min(1250, Math.round(epsWages * 0.0833));
    const total12Employer = Math.round(epfWages * 0.12);
    pfEmployerEpf = Math.max(0, total12Employer - pfEmployerEps);
    pfAdminCharges = Math.round(epfWages * 0.005);
    pfEdliCharges = Math.round(edliWages * 0.005);
  }
  const pfEdliAdmin = 0;
  const pfEmployerTotal =
    pfEmployerEpf + pfEmployerEps + pfAdminCharges + pfEdliCharges + pfEdliAdmin;
  const pfTotalChallan = pfEmployee + pfEmployerTotal;

  // --- ESIC Calculation (per-employee statutory mode) ---
  // Note: OT excluded from ESIC contribution ceiling eligibility check in many audits, but earned on regular gross + incentive
  const esicCeiling = company.esicWageCeiling || 21000;
  let esicApplicable = false;
  let esicWages = 0;
  let esicEmployee = 0;
  let esicEmployer = 0;

  if (!isHidden('esic')) {
    if (employee.statutory.esicMode === 'actual') {
      esicApplicable = grossWages > 0;
      esicWages = grossWages;
    } else if (employee.statutory.esicMode === 'capped') {
      esicApplicable = fixedGross <= esicCeiling && grossWages > 0;
      esicWages = esicApplicable ? grossWages : 0;
    }
  }

  if (esicApplicable) {
    // ESIC rule: rounded up to next higher rupee
    esicEmployee = Math.ceil(esicWages * 0.0075);
    esicEmployer = Math.ceil(esicWages * 0.0325);
  }

  // --- Haryana LWF Calculation ---
  const lwfCaps = getLwfCaps(company.lwfCapYear || '2026');
  const lwfApplicable = !isHidden('lwf') && Boolean(employee.statutory.lwfEnabled) && grossWages > 0;
  const lwfEmployee = lwfApplicable
    ? Math.min(lwfCaps.eeCap, Math.round(grossWages * lwfCaps.rate))
    : 0;
  const lwfEmployer = lwfApplicable
    ? Math.min(lwfCaps.erCap, lwfEmployee * 2)
    : 0;

  // --- Provisions (Bonus & Gratuity) ---
  const bonusAmount =
    employee.statutory.bonusPercent > 0
      ? Math.round(earnedBasicDa * (employee.statutory.bonusPercent / 100))
      : 0;
  const gratuityAmount = employee.statutory.gratuityEnabled
    ? Math.round(earnedBasicDa * 0.0481) // 15/26/12 ≈ 4.81%
    : 0;

  // --- Other Deductions ---
  const advance = isHidden('advance') ? 0 : Math.round(Number(attendance.advance) || 0);
  const fine = isHidden('fine') ? 0 : Math.round(Number(attendance.fine) || 0);
  const damageLoss = isHidden('damageLoss') ? 0 : Math.round(Number(attendance.damageLoss) || 0);
  const tds = isHidden('tds') ? 0 : Math.round(Number(attendance.tds) || 0);
  const otherDeduction = isHidden('otherDeduction')
    ? 0
    : Math.round(Number(attendance.otherDeduction) || 0);

  const totalDeductions =
    pfEmployee +
    esicEmployee +
    lwfEmployee +
    advance +
    fine +
    damageLoss +
    tds +
    otherDeduction +
    customDeductionsTotal;

  const netPayable = Math.max(0, grossWages - totalDeductions);
  const employerStatutoryTotal = pfEmployerTotal + esicEmployer + lwfEmployer;
  const totalCtc =
    grossWages + employerStatutoryTotal + bonusAmount + gratuityAmount;

  const minWageBenchmark = company.minWagesMonthly[employee.skillCategory] || 0;
  const isBelowMinWage = fixedGross < minWageBenchmark;

  return {
    employee,
    attendance,
    monthDays,
    paidDays,
    ncpDays,
    otHours,
    fixedBasic,
    fixedDa,
    fixedHra,
    fixedConveyance,
    fixedOther,
    fixedGross,
    effectiveDailyRate,
    earnedBasic,
    earnedDa,
    earnedHra,
    earnedConveyance,
    earnedOther,
    otAmount,
    incentive,
    arrear,
    grossWages,
    epfWages,
    epsWages,
    edliWages,
    pfEmployee,
    pfEmployerEpf,
    pfEmployerEps,
    pfAdminCharges,
    pfEdliCharges,
    pfEdliAdmin,
    pfEmployerTotal,
    pfTotalChallan,
    esicApplicable,
    esicWages,
    esicEmployee,
    esicEmployer,
    lwfApplicable,
    lwfEmployee,
    lwfEmployer,
    bonusAmount,
    gratuityAmount,
    advance,
    fine,
    damageLoss,
    tds,
    otherDeduction,
    customEarnings,
    customDeductions,
    customEarningsTotal,
    customDeductionsTotal,
    totalDeductions,
    netPayable,
    employerStatutoryTotal,
    totalCtc,
    minWageBenchmark,
    isBelowMinWage,
  };
}

export function aggregatePayrollTotals(rows: ComputedPayrollRow[]) {
  return rows.reduce(
    (acc, r) => ({
      headcount: acc.headcount + 1,
      paidDays: acc.paidDays + r.paidDays,
      ncpDays: acc.ncpDays + r.ncpDays,
      otHours: acc.otHours + r.otHours,
      fixedGross: acc.fixedGross + r.fixedGross,
      earnedBasic: acc.earnedBasic + r.earnedBasic,
      earnedDa: acc.earnedDa + r.earnedDa,
      earnedHra: acc.earnedHra + r.earnedHra,
      earnedConveyance: acc.earnedConveyance + r.earnedConveyance,
      earnedOther: acc.earnedOther + r.earnedOther,
      otAmount: acc.otAmount + r.otAmount,
      incentive: acc.incentive + r.incentive,
      arrear: acc.arrear + r.arrear,
      grossWages: acc.grossWages + r.grossWages,
      epfWages: acc.epfWages + r.epfWages,
      epsWages: acc.epsWages + r.epsWages,
      edliWages: acc.edliWages + r.edliWages,
      pfEmployee: acc.pfEmployee + r.pfEmployee,
      pfEmployerEpf: acc.pfEmployerEpf + r.pfEmployerEpf,
      pfEmployerEps: acc.pfEmployerEps + r.pfEmployerEps,
      pfAdminCharges: acc.pfAdminCharges + r.pfAdminCharges,
      pfEdliCharges: acc.pfEdliCharges + r.pfEdliCharges,
      pfEmployerTotal: acc.pfEmployerTotal + r.pfEmployerTotal,
      pfTotalChallan: acc.pfTotalChallan + r.pfTotalChallan,
      esicWages: acc.esicWages + r.esicWages,
      esicEmployee: acc.esicEmployee + r.esicEmployee,
      esicEmployer: acc.esicEmployer + r.esicEmployer,
      esicTotal: acc.esicTotal + r.esicEmployee + r.esicEmployer,
      lwfEmployee: acc.lwfEmployee + r.lwfEmployee,
      lwfEmployer: acc.lwfEmployer + r.lwfEmployer,
      lwfTotal: acc.lwfTotal + r.lwfEmployee + r.lwfEmployer,
      bonusAmount: acc.bonusAmount + r.bonusAmount,
      gratuityAmount: acc.gratuityAmount + r.gratuityAmount,
      advance: acc.advance + r.advance,
      fine: acc.fine + r.fine,
      damageLoss: acc.damageLoss + r.damageLoss,
      tds: acc.tds + r.tds,
      otherDeduction: acc.otherDeduction + r.otherDeduction,
      customEarningsTotal: acc.customEarningsTotal + r.customEarningsTotal,
      customDeductionsTotal: acc.customDeductionsTotal + r.customDeductionsTotal,
      totalDeductions: acc.totalDeductions + r.totalDeductions,
      netPayable: acc.netPayable + r.netPayable,
      employerStatutoryTotal:
        acc.employerStatutoryTotal + r.employerStatutoryTotal,
      totalCtc: acc.totalCtc + r.totalCtc,
      belowMinWageCount: acc.belowMinWageCount + (r.isBelowMinWage ? 1 : 0),
    }),
    {
      headcount: 0,
      paidDays: 0,
      ncpDays: 0,
      otHours: 0,
      fixedGross: 0,
      earnedBasic: 0,
      earnedDa: 0,
      earnedHra: 0,
      earnedConveyance: 0,
      earnedOther: 0,
      otAmount: 0,
      incentive: 0,
      arrear: 0,
      grossWages: 0,
      epfWages: 0,
      epsWages: 0,
      edliWages: 0,
      pfEmployee: 0,
      pfEmployerEpf: 0,
      pfEmployerEps: 0,
      pfAdminCharges: 0,
      pfEdliCharges: 0,
      pfEmployerTotal: 0,
      pfTotalChallan: 0,
      esicWages: 0,
      esicEmployee: 0,
      esicEmployer: 0,
      esicTotal: 0,
      lwfEmployee: 0,
      lwfEmployer: 0,
      lwfTotal: 0,
      bonusAmount: 0,
      gratuityAmount: 0,
      advance: 0,
      fine: 0,
      damageLoss: 0,
      tds: 0,
      otherDeduction: 0,
      customEarningsTotal: 0,
      customDeductionsTotal: 0,
      totalDeductions: 0,
      netPayable: 0,
      employerStatutoryTotal: 0,
      totalCtc: 0,
      belowMinWageCount: 0,
    }
  );
}

export function computeDepartmentSummary(
  rows: ComputedPayrollRow[]
): DepartmentSummaryRow[] {
  const map = new Map<string, DepartmentSummaryRow>();
  for (const r of rows) {
    const dept = r.employee.department || 'General';
    const existing = map.get(dept) || {
      department: dept,
      headcount: 0,
      paidDays: 0,
      otHours: 0,
      earnedBasicDa: 0,
      grossWages: 0,
      pfEmployee: 0,
      pfEmployerTotal: 0,
      esicEmployee: 0,
      esicEmployer: 0,
      lwfEmployee: 0,
      lwfEmployer: 0,
      otherDeductions: 0,
      totalDeductions: 0,
      netPayable: 0,
      bonusAmount: 0,
      gratuityAmount: 0,
      totalCtc: 0,
    };
    existing.headcount += 1;
    existing.paidDays += r.paidDays;
    existing.otHours += r.otHours;
    existing.earnedBasicDa += r.earnedBasic + r.earnedDa;
    existing.grossWages += r.grossWages;
    existing.pfEmployee += r.pfEmployee;
    existing.pfEmployerTotal += r.pfEmployerTotal;
    existing.esicEmployee += r.esicEmployee;
    existing.esicEmployer += r.esicEmployer;
    existing.lwfEmployee += r.lwfEmployee;
    existing.lwfEmployer += r.lwfEmployer;
    existing.otherDeductions +=
      r.advance + r.fine + r.damageLoss + r.tds + r.otherDeduction;
    existing.totalDeductions += r.totalDeductions;
    existing.netPayable += r.netPayable;
    existing.bonusAmount += r.bonusAmount;
    existing.gratuityAmount += r.gratuityAmount;
    existing.totalCtc += r.totalCtc;
    map.set(dept, existing);
  }
  return Array.from(map.values()).sort((a, b) => b.totalCtc - a.totalCtc);
}

export function computeRateSummary(
  rows: ComputedPayrollRow[]
): RateSummaryRow[] {
  const map = new Map<string, RateSummaryRow>();
  for (const r of rows) {
    const key = `${r.employee.skillCategory}|${r.employee.rateType}|${r.fixedGross}`;
    const existing = map.get(key) || {
      key,
      skillCategory: r.employee.skillCategory,
      rateType: r.employee.rateType,
      fixedGross: r.fixedGross,
      dailyRate: r.effectiveDailyRate,
      minWageBenchmark: r.minWageBenchmark,
      compliant: !r.isBelowMinWage,
      headcount: 0,
      paidDays: 0,
      otHours: 0,
      grossWages: 0,
      pfTotal: 0,
      esicTotal: 0,
      lwfTotal: 0,
      netPayable: 0,
      totalCtc: 0,
    };
    existing.headcount += 1;
    existing.paidDays += r.paidDays;
    existing.otHours += r.otHours;
    existing.grossWages += r.grossWages;
    existing.pfTotal += r.pfEmployee + r.pfEmployerTotal;
    existing.esicTotal += r.esicEmployee + r.esicEmployer;
    existing.lwfTotal += r.lwfEmployee + r.lwfEmployer;
    existing.netPayable += r.netPayable;
    existing.totalCtc += r.totalCtc;
    map.set(key, existing);
  }
  return Array.from(map.values()).sort((a, b) => a.fixedGross - b.fixedGross);
}

export function computeInvoiceTotals(
  rows: ComputedPayrollRow[],
  settings: InvoiceSettings
) {
  const totals = aggregatePayrollTotals(rows);
  const grossWages = totals.grossWages;
  const reimbPf = settings.includeReimbursablePf ? totals.pfEmployerTotal : 0;
  const reimbEsic = settings.includeReimbursableEsic ? totals.esicEmployer : 0;
  const reimbLwf = settings.includeReimbursableLwf ? totals.lwfEmployer : 0;
  const reimbBonus = settings.includeBonusProvision ? totals.bonusAmount : 0;
  const reimbGratuity = settings.includeGratuityProvision
    ? totals.gratuityAmount
    : 0;

  const statutorySubtotal =
    reimbPf + reimbEsic + reimbLwf + reimbBonus + reimbGratuity;
  const serviceBase = settings.includeServiceChargeOnStatutory
    ? grossWages + statutorySubtotal
    : grossWages;
  const serviceChargeAmount = Math.round(
    (serviceBase * (settings.serviceChargePercent || 0)) / 100
  );

  const taxableValue = grossWages + statutorySubtotal + serviceChargeAmount;
  const gstRate = settings.gstRate ?? 18;
  const cgst =
    settings.gstType === 'CGST_SGST'
      ? Math.round((taxableValue * (gstRate / 2)) / 100)
      : 0;
  const sgst =
    settings.gstType === 'CGST_SGST'
      ? Math.round((taxableValue * (gstRate / 2)) / 100)
      : 0;
  const igst =
    settings.gstType === 'IGST'
      ? Math.round((taxableValue * gstRate) / 100)
      : 0;
  const totalGst = cgst + sgst + igst;
  const grandTotal = taxableValue + totalGst;

  return {
    headcount: totals.headcount,
    paidDays: totals.paidDays,
    grossWages,
    reimbPf,
    reimbEsic,
    reimbLwf,
    reimbBonus,
    reimbGratuity,
    statutorySubtotal,
    serviceChargeAmount,
    taxableValue,
    cgst,
    sgst,
    igst,
    totalGst,
    grandTotal,
  };
}
