import * as XLSX from 'xlsx';
import {
  ChallanMeta,
  ClientSite,
  CompanyProfile,
  ComputedPayrollRow,
  DepartmentSummaryRow,
  Employee,
  InvoiceSettings,
  PayrollHeadersConfig,
  RateSummaryRow,
} from '../types/payroll';
import {
  aggregatePayrollTotals,
  computeDepartmentSummary,
  computeInvoiceTotals,
  computeRateSummary,
} from './payrollEngine';
import { formatDateIN, getMonthLabel, numberToIndianWords } from './formatters';

function setAutoColWidths(ws: XLSX.WorkSheet, rows: (string | number)[][]) {
  const colWidths: { wch: number }[] = [];
  for (const row of rows) {
    row.forEach((cell, i) => {
      const len = String(cell ?? '').length;
      if (!colWidths[i] || len + 3 > colWidths[i].wch) {
        colWidths[i] = { wch: Math.min(38, Math.max(8, len + 3)) };
      }
    });
  }
  ws['!cols'] = colWidths;
}

function downloadWorkbook(wb: XLSX.WorkBook, filename: string) {
  XLSX.writeFile(wb, filename);
}

function buildSalarySheetAOA(
  rows: ComputedPayrollRow[],
  company: CompanyProfile,
  clientName: string,
  monthKey: string,
  headers?: PayrollHeadersConfig
): (string | number)[][] {
  const t = aggregatePayrollTotals(rows);
  const customEarnCols = (headers?.customColumns || []).filter((c) => c.enabled && c.type === 'earning');
  const customDedCols = (headers?.customColumns || []).filter((c) => c.enabled && c.type === 'deduction');
  const aoa: (string | number)[][] = [
    [company.name],
    [`${company.address}, ${company.city}, ${company.state} - ${company.pincode} | GSTIN: ${company.gstin} | PF: ${company.pfCode} | ESIC: ${company.esicCode}`],
    [`SALARY SHEET — ${getMonthLabel(monthKey).toUpperCase()} | Client: ${clientName}`],
    [],
    [
      'Sr',
      'Emp Code',
      'Employee Name',
      'Father/Husband',
      'Department',
      'Designation',
      'Skill',
      'Rate Type',
      'UAN',
      'ESIC No',
      'Bank A/C',
      'IFSC',
      'Month Days',
      'Paid Days',
      'NCP Days',
      'OT Hrs',
      'Fixed Gross',
      headers?.basic || 'Basic',
      headers?.da || 'DA',
      headers?.hra || 'HRA',
      headers?.conveyance || 'Conv.',
      headers?.otherAllowance || 'Other',
      headers?.overtime || 'OT Amt',
      headers?.incentive || 'Incentive',
      headers?.arrear || 'Arrear',
      ...customEarnCols.map((c) => c.label),
      'Gross Wages',
      headers?.pf || 'PF (EE)',
      headers?.esic || 'ESIC (EE)',
      headers?.lwf || 'LWF (EE)',
      headers?.advance || 'Advance',
      headers?.fine || 'Fine',
      headers?.damageLoss || 'Damage',
      headers?.tds || 'TDS',
      headers?.otherDeduction || 'Other Ded.',
      ...customDedCols.map((c) => c.label),
      'Total Ded.',
      'Net Payable',
      'PF (ER)',
      'ESIC (ER)',
      'LWF (ER)',
      'Bonus Prov.',
      'Gratuity',
      'Total CTC',
    ],
  ];

  rows.forEach((r, i) => {
    const cv = r.attendance.customValues || {};
    aoa.push([
      i + 1,
      r.employee.empCode,
      r.employee.name,
      r.employee.fatherOrHusbandName,
      r.employee.department,
      r.employee.designation,
      r.employee.skillCategory,
      r.employee.rateType,
      r.employee.uan || '',
      r.employee.esicIp || '',
      r.employee.bankAccount || '',
      r.employee.ifsc || '',
      r.monthDays,
      r.paidDays,
      r.ncpDays,
      r.otHours,
      r.fixedGross,
      r.earnedBasic,
      r.earnedDa,
      r.earnedHra,
      r.earnedConveyance,
      r.earnedOther,
      r.otAmount,
      r.incentive,
      r.arrear,
      ...customEarnCols.map((c) => Number(cv[c.id]) || 0),
      r.grossWages,
      r.pfEmployee,
      r.esicEmployee,
      r.lwfEmployee,
      r.advance,
      r.fine,
      r.damageLoss,
      r.tds,
      r.otherDeduction,
      ...customDedCols.map((c) => Number(cv[c.id]) || 0),
      r.totalDeductions,
      r.netPayable,
      r.pfEmployerTotal,
      r.esicEmployer,
      r.lwfEmployer,
      r.bonusAmount,
      r.gratuityAmount,
      r.totalCtc,
    ]);
  });

  aoa.push([
    '',
    'TOTAL',
    `${t.headcount} Employees`,
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    t.paidDays,
    t.ncpDays,
    t.otHours,
    t.fixedGross,
    t.earnedBasic,
    t.earnedDa,
    t.earnedHra,
    t.earnedConveyance,
    t.earnedOther,
    t.otAmount,
    t.incentive,
    t.arrear,
    ...customEarnCols.map((c) =>
      rows.reduce((s, r) => s + (Number(r.attendance.customValues?.[c.id]) || 0), 0)
    ),
    t.grossWages,
    t.pfEmployee,
    t.esicEmployee,
    t.lwfEmployee,
    t.advance,
    t.fine,
    t.damageLoss,
    t.tds,
    t.otherDeduction,
    ...customDedCols.map((c) =>
      rows.reduce((s, r) => s + (Number(r.attendance.customValues?.[c.id]) || 0), 0)
    ),
    t.totalDeductions,
    t.netPayable,
    t.pfEmployerTotal,
    t.esicEmployer,
    t.lwfEmployer,
    t.bonusAmount,
    t.gratuityAmount,
    t.totalCtc,
  ]);

  return aoa;
}

function buildWagesSheetAOA(
  rows: ComputedPayrollRow[],
  company: CompanyProfile,
  clientName: string,
  monthKey: string
): (string | number)[][] {
  const aoa: (string | number)[][] = [
    [`FORM XVII — REGISTER OF WAGES (Rule 78(1)(a)(i)) — 8 Employees per Page`],
    [`Contractor: ${company.name} | CLRA Lic: ${company.clraLicenseNo} | Principal Employer: ${clientName}`],
    [`Wage Period: ${getMonthLabel(monthKey)} | PF Code: ${company.pfCode} | ESIC Code: ${company.esicCode}`],
    [],
    [
      'Sr',
      'Emp Code',
      'Name of Workman',
      'Designation / Nature of Work',
      'No. of Days Worked',
      'Daily Rate',
      'Basic',
      'DA',
      'HRA + Allow.',
      'OT Hrs / Amt',
      'Total Gross',
      'PF (EE)',
      'ESIC (EE)',
      'LWF (EE)',
      'Other Ded.',
      'Total Ded.',
      'Net Paid',
      'Signature / Thumb Impression',
    ],
  ];

  for (let p = 0; p < rows.length; p += 8) {
    const chunk = rows.slice(p, p + 8);
    const pageNo = Math.floor(p / 8) + 1;
    aoa.push([`--- PAGE ${pageNo} (Rows ${p + 1} to ${p + chunk.length}) ---`]);
    chunk.forEach((r, idx) => {
      aoa.push([
        p + idx + 1,
        r.employee.empCode,
        r.employee.name,
        r.employee.designation,
        r.paidDays,
        r.effectiveDailyRate,
        r.earnedBasic,
        r.earnedDa,
        r.earnedHra + r.earnedConveyance + r.earnedOther,
        `${r.otHours}h / ₹${r.otAmount}`,
        r.grossWages,
        r.pfEmployee,
        r.esicEmployee,
        r.lwfEmployee,
        r.advance + r.fine + r.damageLoss + r.tds + r.otherDeduction,
        r.totalDeductions,
        r.netPayable,
        '',
      ]);
    });
    const pt = aggregatePayrollTotals(chunk);
    aoa.push([
      '',
      '',
      `Page ${pageNo} Subtotal`,
      '',
      pt.paidDays,
      '',
      pt.earnedBasic,
      pt.earnedDa,
      pt.earnedHra + pt.earnedConveyance + pt.earnedOther,
      '',
      pt.grossWages,
      pt.pfEmployee,
      pt.esicEmployee,
      pt.lwfEmployee,
      pt.advance + pt.fine + pt.damageLoss + pt.tds + pt.otherDeduction,
      pt.totalDeductions,
      pt.netPayable,
      '',
    ]);
  }

  const gt = aggregatePayrollTotals(rows);
  aoa.push([]);
  aoa.push([
    '',
    'GRAND TOTAL',
    `${gt.headcount} Employees`,
    '',
    gt.paidDays,
    '',
    gt.earnedBasic,
    gt.earnedDa,
    gt.earnedHra + gt.earnedConveyance + gt.earnedOther,
    `${gt.otHours}h`,
    gt.grossWages,
    gt.pfEmployee,
    gt.esicEmployee,
    gt.lwfEmployee,
    gt.advance + gt.fine + gt.damageLoss + gt.tds + gt.otherDeduction,
    gt.totalDeductions,
    gt.netPayable,
    '',
  ]);
  return aoa;
}

function buildPfAOA(
  rows: ComputedPayrollRow[],
  company: CompanyProfile,
  monthKey: string,
  meta?: ChallanMeta
): (string | number)[][] {
  const pfRows = rows.filter((r) => r.epfWages > 0 || r.employee.statutory.pfMode !== 'exempt');
  const t = aggregatePayrollTotals(pfRows);
  const aoa: (string | number)[][] = [
    [`EPFO COMBINED CHALLAN & ECR BREAKDOWN — ${getMonthLabel(monthKey)}`],
    [`Establishment: ${company.name} | PF Code: ${company.pfCode} | TRRN: ${meta?.pfTrrn || 'Pending'}`],
    [],
    ['A/c 01 (EE Share 12%)', t.pfEmployee, 'A/c 01 (ER EPF)', t.pfEmployerEpf],
    ['A/c 10 (EPS 8.33%)', t.pfEmployerEps, 'A/c 02 (Admin 0.50%)', t.pfAdminCharges],
    ['A/c 21 (EDLI 0.50%)', t.pfEdliCharges, 'TOTAL PF CHALLAN', t.pfTotalChallan],
    [],
    [
      'Sr',
      'Emp Code',
      'UAN',
      'Member Name',
      'Gross Wages',
      'EPF Wages',
      'EPS Wages',
      'EDLI Wages',
      'EE Share (12%)',
      'EPS (8.33%)',
      'ER EPF Diff',
      'Admin (0.5%)',
      'EDLI (0.5%)',
      'NCP Days',
      'Total PF',
    ],
  ];
  pfRows.forEach((r, i) => {
    aoa.push([
      i + 1,
      r.employee.empCode,
      r.employee.uan,
      r.employee.name,
      r.grossWages,
      r.epfWages,
      r.epsWages,
      r.edliWages,
      r.pfEmployee,
      r.pfEmployerEps,
      r.pfEmployerEpf,
      r.pfAdminCharges,
      r.pfEdliCharges,
      r.ncpDays,
      r.pfTotalChallan,
    ]);
  });
  aoa.push([
    '',
    'TOTAL',
    '',
    `${pfRows.length} Members`,
    t.grossWages,
    t.epfWages,
    t.epsWages,
    t.edliWages,
    t.pfEmployee,
    t.pfEmployerEps,
    t.pfEmployerEpf,
    t.pfAdminCharges,
    t.pfEdliCharges,
    t.ncpDays,
    t.pfTotalChallan,
  ]);
  return aoa;
}

function buildEsicAOA(
  rows: ComputedPayrollRow[],
  company: CompanyProfile,
  monthKey: string,
  meta?: ChallanMeta
): (string | number)[][] {
  const esicRows = rows.filter((r) => r.esicApplicable);
  const t = aggregatePayrollTotals(esicRows);
  const aoa: (string | number)[][] = [
    [`ESIC MONTHLY CONTRIBUTION CHALLAN — ${getMonthLabel(monthKey)}`],
    [`Employer: ${company.name} | ESIC Code: ${company.esicCode} | Challan No: ${meta?.esicChallanNo || 'Pending'}`],
    [],
    ['Sr', 'Emp Code', 'IP Number (17 Digit)', 'IP Name', 'No of Days', 'Total Monthly Wages', 'EE (0.75%)', 'ER (3.25%)', 'Total Contribution', 'Reason Code'],
  ];
  esicRows.forEach((r, i) => {
    aoa.push([
      i + 1,
      r.employee.empCode,
      r.employee.esicIp,
      r.employee.name,
      r.paidDays,
      r.esicWages,
      r.esicEmployee,
      r.esicEmployer,
      r.esicEmployee + r.esicEmployer,
      r.paidDays === 0 ? '1 (On Leave)' : '0',
    ]);
  });
  aoa.push([
    '',
    'TOTAL',
    '',
    `${esicRows.length} Covered IPs`,
    t.paidDays,
    t.esicWages,
    t.esicEmployee,
    t.esicEmployer,
    t.esicTotal,
    '',
  ]);
  return aoa;
}

function buildLwfAOA(
  rows: ComputedPayrollRow[],
  company: CompanyProfile,
  monthKey: string,
  meta?: ChallanMeta
): (string | number)[][] {
  const lwfRows = rows.filter((r) => r.lwfApplicable);
  const t = aggregatePayrollTotals(lwfRows);
  const capText = company.lwfCapYear === '2026' ? 'Cap: ₹35 EE / ₹70 ER (2026)' : 'Cap: ₹34 EE / ₹68 ER (2025)';
  const aoa: (string | number)[][] = [
    [`HARYANA LABOUR WELFARE FUND (HLWB) CHALLAN — ${getMonthLabel(monthKey)}`],
    [`Establishment: ${company.name} | HLWB Reg No: ${company.lwfRegNo} | ${capText} | Receipt: ${meta?.lwfReceiptNo || 'Pending'}`],
    [],
    ['Sr', 'Emp Code', 'Employee Name', 'Designation', 'Gross Wages', 'EE Share (0.2%)', 'ER Share (2×)', 'Total LWF'],
  ];
  lwfRows.forEach((r, i) => {
    aoa.push([
      i + 1,
      r.employee.empCode,
      r.employee.name,
      r.employee.designation,
      r.grossWages,
      r.lwfEmployee,
      r.lwfEmployer,
      r.lwfEmployee + r.lwfEmployer,
    ]);
  });
  aoa.push([
    '',
    'TOTAL',
    `${lwfRows.length} Employees`,
    '',
    t.grossWages,
    t.lwfEmployee,
    t.lwfEmployer,
    t.lwfTotal,
  ]);
  return aoa;
}

function buildDeptAOA(
  depts: DepartmentSummaryRow[],
  company: CompanyProfile,
  monthKey: string
): (string | number)[][] {
  const aoa: (string | number)[][] = [
    [`DEPARTMENT-WISE PAYROLL SUMMARY — ${getMonthLabel(monthKey)}`],
    [company.name],
    [],
    ['Department', 'Headcount', 'Paid Days', 'OT Hrs', 'Basic+DA', 'Gross Wages', 'PF (EE)', 'PF (ER)', 'ESIC (EE)', 'ESIC (ER)', 'LWF (EE)', 'LWF (ER)', 'Other Ded.', 'Net Payable', 'Bonus', 'Gratuity', 'Total CTC'],
  ];
  depts.forEach((d) => {
    aoa.push([
      d.department,
      d.headcount,
      d.paidDays,
      d.otHours,
      d.earnedBasicDa,
      d.grossWages,
      d.pfEmployee,
      d.pfEmployerTotal,
      d.esicEmployee,
      d.esicEmployer,
      d.lwfEmployee,
      d.lwfEmployer,
      d.otherDeductions,
      d.netPayable,
      d.bonusAmount,
      d.gratuityAmount,
      d.totalCtc,
    ]);
  });
  return aoa;
}

function buildRateAOA(
  rates: RateSummaryRow[],
  company: CompanyProfile,
  monthKey: string
): (string | number)[][] {
  const aoa: (string | number)[][] = [
    [`RATE-WISE & SKILL CATEGORY SUMMARY — ${getMonthLabel(monthKey)}`],
    [company.name],
    [],
    ['Skill Category', 'Rate Type', 'Monthly Equiv. Rate', 'Daily Rate', 'Haryana Min Wage', 'Compliance', 'Headcount', 'Paid Days', 'OT Hrs', 'Gross Wages', 'Total PF', 'Total ESIC', 'Total LWF', 'Net Payable', 'Total CTC'],
  ];
  rates.forEach((rt) => {
    aoa.push([
      rt.skillCategory,
      rt.rateType,
      rt.fixedGross,
      rt.dailyRate,
      rt.minWageBenchmark,
      rt.compliant ? 'Compliant' : 'Below Min Wage',
      rt.headcount,
      rt.paidDays,
      rt.otHours,
      rt.grossWages,
      rt.pfTotal,
      rt.esicTotal,
      rt.lwfTotal,
      rt.netPayable,
      rt.totalCtc,
    ]);
  });
  return aoa;
}

export function exportSalarySheetExcel(
  rows: ComputedPayrollRow[],
  company: CompanyProfile,
  clientName: string,
  monthKey: string,
  headers?: PayrollHeadersConfig
) {
  const wb = XLSX.utils.book_new();
  const aoa = buildSalarySheetAOA(rows, company, clientName, monthKey, headers);
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  setAutoColWidths(ws, aoa);
  XLSX.utils.book_append_sheet(wb, ws, 'Salary Sheet');
  downloadWorkbook(wb, `Salary_Sheet_${monthKey}.xlsx`);
}

export function exportWagesSheetExcel(
  rows: ComputedPayrollRow[],
  company: CompanyProfile,
  clientName: string,
  monthKey: string
) {
  const wb = XLSX.utils.book_new();
  const aoa = buildWagesSheetAOA(rows, company, clientName, monthKey);
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  setAutoColWidths(ws, aoa);
  XLSX.utils.book_append_sheet(wb, ws, 'Form XVII Wages 8pp');
  downloadWorkbook(wb, `Wages_Sheet_8perPage_${monthKey}.xlsx`);
}

export function exportPfChallanExcel(
  rows: ComputedPayrollRow[],
  company: CompanyProfile,
  monthKey: string,
  meta?: ChallanMeta
) {
  const wb = XLSX.utils.book_new();
  const aoa = buildPfAOA(rows, company, monthKey, meta);
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  setAutoColWidths(ws, aoa);
  XLSX.utils.book_append_sheet(wb, ws, 'PF Challan');
  downloadWorkbook(wb, `PF_Challan_${monthKey}.xlsx`);
}

export function exportEsicChallanExcel(
  rows: ComputedPayrollRow[],
  company: CompanyProfile,
  monthKey: string,
  meta?: ChallanMeta
) {
  const wb = XLSX.utils.book_new();
  const aoa = buildEsicAOA(rows, company, monthKey, meta);
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  setAutoColWidths(ws, aoa);
  XLSX.utils.book_append_sheet(wb, ws, 'ESIC Challan');
  downloadWorkbook(wb, `ESIC_Challan_${monthKey}.xlsx`);
}

export function exportLwfChallanExcel(
  rows: ComputedPayrollRow[],
  company: CompanyProfile,
  monthKey: string,
  meta?: ChallanMeta
) {
  const wb = XLSX.utils.book_new();
  const aoa = buildLwfAOA(rows, company, monthKey, meta);
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  setAutoColWidths(ws, aoa);
  XLSX.utils.book_append_sheet(wb, ws, 'Haryana LWF');
  downloadWorkbook(wb, `Haryana_LWF_Challan_${monthKey}.xlsx`);
}

export function exportDeptSummaryExcel(
  depts: DepartmentSummaryRow[],
  company: CompanyProfile,
  monthKey: string
) {
  const wb = XLSX.utils.book_new();
  const aoa = buildDeptAOA(depts, company, monthKey);
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  setAutoColWidths(ws, aoa);
  XLSX.utils.book_append_sheet(wb, ws, 'Department Summary');
  downloadWorkbook(wb, `Department_Summary_${monthKey}.xlsx`);
}

export function exportRateSummaryExcel(
  rates: RateSummaryRow[],
  company: CompanyProfile,
  monthKey: string
) {
  const wb = XLSX.utils.book_new();
  const aoa = buildRateAOA(rates, company, monthKey);
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  setAutoColWidths(ws, aoa);
  XLSX.utils.book_append_sheet(wb, ws, 'Rate Summary');
  downloadWorkbook(wb, `Rate_Summary_${monthKey}.xlsx`);
}

export function exportEmployeesExcel(employees: Employee[], company: CompanyProfile) {
  const wb = XLSX.utils.book_new();
  const aoa: (string | number)[][] = [
    [`${company.name} — Employee Master Register`],
    [],
    ['Emp Code', 'Name', 'Father/Husband', 'Gender', 'DOB', 'Mobile', 'Department', 'Designation', 'Skill', 'Rate Type', 'Basic', 'DA', 'HRA', 'Conv', 'Other', 'DOJ', 'PF Mode', 'ESIC Mode', 'LWF', 'UAN', 'ESIC IP', 'Aadhaar', 'PAN', 'Bank', 'Account', 'IFSC', 'Status'],
  ];
  employees.forEach((e) => {
    aoa.push([
      e.empCode,
      e.name,
      e.fatherOrHusbandName,
      e.gender,
      formatDateIN(e.dob),
      e.mobile,
      e.department,
      e.designation,
      e.skillCategory,
      e.rateType,
      e.basicRate,
      e.daRate,
      e.hraRate,
      e.conveyanceRate,
      e.otherAllowanceRate,
      formatDateIN(e.doj),
      e.statutory.pfMode,
      e.statutory.esicMode,
      e.statutory.lwfEnabled ? 'Yes' : 'No',
      e.uan,
      e.esicIp,
      e.aadhaar,
      e.pan,
      e.bankName,
      e.bankAccount,
      e.ifsc,
      e.status,
    ]);
  });
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  setAutoColWidths(ws, aoa);
  XLSX.utils.book_append_sheet(wb, ws, 'Employees');
  downloadWorkbook(wb, `Employee_Master_Register.xlsx`);
}

export function exportInvoiceExcel(
  rows: ComputedPayrollRow[],
  company: CompanyProfile,
  client: ClientSite | undefined,
  settings: InvoiceSettings,
  monthKey: string
) {
  const inv = computeInvoiceTotals(rows, settings);
  const wb = XLSX.utils.book_new();
  const aoa: (string | number)[][] = [
    ['TAX INVOICE (MANPOWER SUPPLY SERVICES)'],
    [company.name],
    [`${company.address}, ${company.city}, ${company.state} - ${company.pincode}`],
    [`GSTIN: ${company.gstin} | PAN: ${company.pan} | CLRA: ${company.clraLicenseNo}`],
    [],
    ['Invoice No', settings.invoiceNo, 'Invoice Date', formatDateIN(settings.invoiceDate)],
    ['Bill To', client?.principalEmployer || 'All Client Sites', 'Billing Month', getMonthLabel(monthKey)],
    ['Client GSTIN', client?.gstin || '—', 'Work Order No', client?.workOrderNo || '—'],
    ['SAC Code', client?.sacCode || '998513', 'Place of Supply', settings.placeOfSupply],
    [],
    ['Sr', 'Description', 'SAC', 'Headcount / Man-days', 'Amount (INR)'],
    [1, `Gross Wages / Salaries for Manpower Deployed (${getMonthLabel(monthKey)})`, client?.sacCode || '998513', `${inv.headcount} emp / ${inv.paidDays} days`, inv.grossWages],
  ];
  let sr = 2;
  if (settings.includeReimbursablePf) {
    aoa.push([sr++, 'Employer PF Contribution (EPF+EPS+Admin+EDLI)', client?.sacCode || '998513', '', inv.reimbPf]);
  }
  if (settings.includeReimbursableEsic) {
    aoa.push([sr++, 'Employer ESIC Contribution (3.25%)', client?.sacCode || '998513', '', inv.reimbEsic]);
  }
  if (settings.includeReimbursableLwf) {
    aoa.push([sr++, `Employer Haryana LWF Contribution (${company.lwfCapYear} cap)`, client?.sacCode || '998513', '', inv.reimbLwf]);
  }
  if (settings.includeBonusProvision) {
    aoa.push([sr++, 'Statutory Bonus Provision', client?.sacCode || '998513', '', inv.reimbBonus]);
  }
  if (settings.includeGratuityProvision) {
    aoa.push([sr++, 'Gratuity Provision (4.81%)', client?.sacCode || '998513', '', inv.reimbGratuity]);
  }
  aoa.push([sr++, `Contractor Service Charge @ ${settings.serviceChargePercent}%`, client?.sacCode || '998513', '', inv.serviceChargeAmount]);
  aoa.push([]);
  aoa.push(['', '', '', 'Taxable Value', inv.taxableValue]);
  if (settings.gstType === 'CGST_SGST') {
    aoa.push(['', '', '', `CGST @ ${settings.gstRate / 2}%`, inv.cgst]);
    aoa.push(['', '', '', `SGST @ ${settings.gstRate / 2}%`, inv.sgst]);
  } else {
    aoa.push(['', '', '', `IGST @ ${settings.gstRate}%`, inv.igst]);
  }
  aoa.push(['', '', '', 'GRAND TOTAL (INR)', inv.grandTotal]);
  aoa.push(['Amount in Words', numberToIndianWords(inv.grandTotal)]);
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  setAutoColWidths(ws, aoa);
  XLSX.utils.book_append_sheet(wb, ws, 'Tax Invoice');
  downloadWorkbook(wb, `Tax_Invoice_${settings.invoiceNo.replace(/\//g, '-')}.xlsx`);
}

export function exportComplianceFormExcel(
  title: string,
  subtitle: string,
  headers: string[],
  dataRows: (string | number)[][],
  filename: string
) {
  const wb = XLSX.utils.book_new();
  const aoa: (string | number)[][] = [[title], [subtitle], [], headers, ...dataRows];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  setAutoColWidths(ws, aoa);
  XLSX.utils.book_append_sheet(wb, ws, 'Compliance Form');
  downloadWorkbook(wb, `${filename}.xlsx`);
}

export function exportMasterWorkbookExcel(
  rows: ComputedPayrollRow[],
  company: CompanyProfile,
  client: ClientSite | undefined,
  invoiceSettings: InvoiceSettings,
  monthKey: string,
  meta?: ChallanMeta
) {
  const wb = XLSX.utils.book_new();
  const clientName = client?.name || 'All Client Sites';

  const sheets: { name: string; data: (string | number)[][] }[] = [
    { name: 'Salary Sheet', data: buildSalarySheetAOA(rows, company, clientName, monthKey) },
    { name: 'Wages 8pp (XVII)', data: buildWagesSheetAOA(rows, company, clientName, monthKey) },
    { name: 'PF Challan', data: buildPfAOA(rows, company, monthKey, meta) },
    { name: 'ESIC Challan', data: buildEsicAOA(rows, company, monthKey, meta) },
    { name: 'LWF Haryana', data: buildLwfAOA(rows, company, monthKey, meta) },
    { name: 'Dept Summary', data: buildDeptAOA(computeDepartmentSummary(rows), company, monthKey) },
    { name: 'Rate Summary', data: buildRateAOA(computeRateSummary(rows), company, monthKey) },
  ];

  for (const s of sheets) {
    const ws = XLSX.utils.aoa_to_sheet(s.data);
    setAutoColWidths(ws, s.data);
    XLSX.utils.book_append_sheet(wb, ws, s.name);
  }
  downloadWorkbook(wb, `PaySetu_Master_Pack_${monthKey}.xlsx`);
}

/**
 * Generates authentic EPFO Unified Portal ECR 2.0 (#~# delimited) text file.
 */
export function exportEpfoEcrTxt(rows: ComputedPayrollRow[], monthKey: string) {
  const pfRows = rows.filter((r) => r.epfWages > 0);
  const lines = pfRows.map((r) => {
    const refund = 0;
    return [
      r.employee.uan || '',
      r.employee.name.toUpperCase(),
      r.grossWages,
      r.epfWages,
      r.epsWages,
      r.edliWages,
      r.pfEmployee,
      r.pfEmployerEps,
      r.pfEmployerEpf,
      Math.round(r.ncpDays),
      refund,
    ].join('#~#');
  });
  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `EPFO_ECR_${monthKey}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Generates ESIC portal monthly contribution CSV upload format.
 */
export function exportEsicCsv(rows: ComputedPayrollRow[], monthKey: string) {
  const esicRows = rows.filter((r) => r.esicApplicable);
  const header = 'IP Number,IP Name,No of Days for which wages paid/payable during the month,Total Monthly Wages,Reason Code for Zero workings days,Last Working Day';
  const lines = esicRows.map((r) => {
    const reason = r.paidDays === 0 ? '1' : '0';
    return `"${r.employee.esicIp}","${r.employee.name}",${r.paidDays},${r.esicWages},${reason},""`;
  });
  const blob = new Blob([[header, ...lines].join('\n')], {
    type: 'text/csv;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ESIC_Monthly_Upload_${monthKey}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
