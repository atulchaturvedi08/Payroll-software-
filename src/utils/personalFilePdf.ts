import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  ClientSite,
  CompanyProfile,
  DocumentKey,
  Employee,
} from '../types/payroll';
import {
  formatDateIN,
  formatNumberIN,
  getDocumentChecklistLabel,
  maskAadhaar,
} from './formatters';

const PAGE_W = 210; // A4 portrait (mm)
const PAGE_H = 297;
const BLUE_900: [number, number, number] = [30, 58, 138];
const SLATE_900: [number, number, number] = [15, 23, 42];
const SLATE_700: [number, number, number] = [51, 65, 85];
const SLATE_500: [number, number, number] = [100, 116, 139];
const SLATE_300: [number, number, number] = [203, 213, 225];
const SLATE_100: [number, number, number] = [241, 245, 249];

const DOC_KEYS: DocumentKey[] = [
  'aadhaar',
  'pan',
  'bankProof',
  'photo',
  'qualification',
  'policeVerification',
  'medicalFitness',
  'signedForm11',
];

function rs(val: number): string {
  return `Rs. ${formatNumberIN(val)}`;
}

function getLastY(doc: jsPDF, fallback = 120): number {
  return (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || fallback;
}

function drawHeader(
  doc: jsPDF,
  title: string,
  subtitle: string,
  company: CompanyProfile
) {
  doc.setFillColor(BLUE_900[0], BLUE_900[1], BLUE_900[2]);
  doc.rect(0, 0, PAGE_W, 18, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text(company.name.toUpperCase(), 10, 8);
  doc.setFontSize(7.2);
  doc.setFont('helvetica', 'normal');
  const addrLine = `${company.address}, ${company.city}, ${company.state} - ${company.pincode} | GSTIN: ${company.gstin} | PF: ${company.pfCode} | ESIC: ${company.esicCode}`;
  doc.text(doc.splitTextToSize(addrLine, PAGE_W - 20)[0] || addrLine, 10, 13.5);

  doc.setTextColor(SLATE_900[0], SLATE_900[1], SLATE_900[2]);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text(title, 10, 25);
  doc.setFontSize(7.8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(SLATE_500[0], SLATE_500[1], SLATE_500[2]);
  doc.text(subtitle, 10, 29.5);
  doc.setDrawColor(SLATE_300[0], SLATE_300[1], SLATE_300[2]);
  doc.setLineWidth(0.3);
  doc.line(10, 31.5, PAGE_W - 10, 31.5);
}

function drawSignatures(doc: jsPDF, employee: Employee, company: CompanyProfile, y = 268) {
  doc.setDrawColor(SLATE_300[0], SLATE_300[1], SLATE_300[2]);
  doc.setLineWidth(0.3);
  doc.line(12, y - 4, 78, y - 4);
  doc.line(130, y - 4, 198, y - 4);

  doc.setTextColor(SLATE_900[0], SLATE_900[1], SLATE_900[2]);
  doc.setFontSize(8.2);
  doc.setFont('helvetica', 'bold');
  doc.text('Employee Signature / Thumb Impression', 12, y);
  doc.text(`For ${company.name}`, 198, y, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  doc.setTextColor(SLATE_500[0], SLATE_500[1], SLATE_500[2]);
  doc.text(`${employee.name} (${employee.empCode})`, 12, y + 4.5);
  doc.text(`${company.signatoryName || 'Authorized Signatory'} | ${company.signatoryDesignation || 'HR'}`, 198, y + 4.5, { align: 'right' });
}

function addPageFooters(doc: jsPDF, employee: Employee, company: CompanyProfile) {
  const totalPages = doc.getNumberOfPages();
  const generatedOn = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.line(10, PAGE_H - 12, PAGE_W - 10, PAGE_H - 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(SLATE_500[0], SLATE_500[1], SLATE_500[2]);
    doc.text(
      `Personal File: ${employee.empCode} - ${employee.name} | ${company.name} | Generated: ${generatedOn}`,
      10,
      PAGE_H - 7.5
    );
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(BLUE_900[0], BLUE_900[1], BLUE_900[2]);
    doc.text(`Page ${i} of ${totalPages}`, PAGE_W - 10, PAGE_H - 7.5, { align: 'right' });
  }
}

function drawFormPage(
  doc: jsPDF,
  title: string,
  employee: Employee,
  company: CompanyProfile,
  client: ClientSite | undefined,
  kvRows: [string, string][],
  paragraphs: string[]
) {
  doc.addPage('a4', 'portrait');
  drawHeader(
    doc,
    title.toUpperCase(),
    `Employee: ${employee.name} (${employee.empCode}) | Site: ${client?.principalEmployer || 'Manpower Deployment'}`,
    company
  );

  autoTable(doc, {
    startY: 35,
    margin: { left: 12, right: 12 },
    theme: 'grid',
    headStyles: { fillColor: SLATE_100, textColor: SLATE_900, fontSize: 8, fontStyle: 'bold' },
    bodyStyles: { fontSize: 7.8, textColor: SLATE_900, cellPadding: 2.2 },
    columnStyles: { 0: { cellWidth: 64, fontStyle: 'bold', fillColor: [248, 250, 252] } },
    head: [['Field', 'Particulars']],
    body: [
      ...kvRows,
      ['Aadhaar (Masked)', maskAadhaar(employee.aadhaar)],
      ['PAN / UAN / ESIC', `${employee.pan || '-'} / ${employee.uan || '-'} / ${employee.esicIp || '-'}`],
    ],
  });

  let y = getLastY(doc, 130) + 10;
  doc.setFontSize(8.8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(SLATE_700[0], SLATE_700[1], SLATE_700[2]);
  for (const para of paragraphs) {
    const split = doc.splitTextToSize(para, 186);
    if (y + split.length * 5 > 250) {
      doc.addPage('a4', 'portrait');
      drawHeader(doc, `${title.toUpperCase()} (CONT.)`, `Employee: ${employee.name} (${employee.empCode})`, company);
      y = 38;
    }
    doc.text(split, 12, y);
    y += split.length * 4.8 + 4.5;
  }

  drawSignatures(doc, employee, company, 268);
}

/**
 * Generates a single print-ready 11-page A4 Employee Personal File (Dossier PDF)
 * using the exact same corporate format as the individual onboarding & statutory PDFs.
 */
export function exportCompletePersonalFilePdf(
  employee: Employee,
  company: CompanyProfile,
  client: ClientSite | undefined
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const siteState = client?.state || company.state || 'Haryana';
  const empMonthly =
    (employee.basicRate +
      employee.daRate +
      employee.hraRate +
      employee.conveyanceRate +
      employee.otherAllowanceRate) *
    (employee.rateType === 'Daily' ? 26 : 1);

  const verifiedCount = DOC_KEYS.filter((k) => employee.documents?.[k]?.status === 'verified').length;
  const pendingCount = DOC_KEYS.filter((k) => employee.documents?.[k]?.status === 'pending').length;

  // ═══════════════════════════════════════════════════════════════════════════
  // PAGE 1 — COVER PAGE & PERSONAL FILE INDEX
  // ═══════════════════════════════════════════════════════════════════════════
  doc.setFillColor(BLUE_900[0], BLUE_900[1], BLUE_900[2]);
  doc.rect(0, 0, PAGE_W, 38, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(company.name.toUpperCase(), 14, 15);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(
    `${company.address}, ${company.city}, ${company.state} - ${company.pincode}`,
    14,
    22
  );
  doc.setFontSize(7.8);
  doc.text(
    `GSTIN: ${company.gstin}  |  PF: ${company.pfCode}  |  ESIC: ${company.esicCode}  |  CLRA Lic: ${company.clraLicenseNo}`,
    14,
    28.5
  );

  // Title Block
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(SLATE_300[0], SLATE_300[1], SLATE_300[2]);
  doc.setLineWidth(0.4);
  doc.roundedRect(14, 46, PAGE_W - 28, 48, 2, 2, 'FD');

  doc.setTextColor(BLUE_900[0], BLUE_900[1], BLUE_900[2]);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('EMPLOYEE PERSONAL FILE / STATUTORY DOSSIER', 20, 56);

  doc.setTextColor(SLATE_900[0], SLATE_900[1], SLATE_900[2]);
  doc.setFontSize(19);
  doc.text(employee.name || 'Employee Name', 20, 66);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(SLATE_700[0], SLATE_700[1], SLATE_700[2]);
  doc.text(`${employee.designation}  |  ${employee.department}  |  ${employee.skillCategory}`, 20, 73.5);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(BLUE_900[0], BLUE_900[1], BLUE_900[2]);
  doc.text(`Emp Code: ${employee.empCode}   |   Status: ${employee.status.toUpperCase()}`, 20, 81);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(SLATE_500[0], SLATE_500[1], SLATE_500[2]);
  doc.text(`Site: ${client?.principalEmployer || 'Manpower Deployment'} (${siteState})`, 20, 87.5);

  // Passport Photo Box
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(148, 163, 184);
  doc.setLineDashPattern([1.2, 1.2], 0);
  doc.rect(PAGE_W - 46, 52, 26, 33, 'FD');
  doc.setLineDashPattern([], 0);
  doc.setFontSize(7.2);
  doc.setTextColor(SLATE_500[0], SLATE_500[1], SLATE_500[2]);
  doc.text('Paste Passport', PAGE_W - 33, 67, { align: 'center' });
  doc.text('Size Photo', PAGE_W - 33, 71.5, { align: 'center' });

  // Quick KPI Summary Row
  const summaryBoxes = [
    { label: 'DATE OF JOINING', value: formatDateIN(employee.doj) },
    { label: 'MONTHLY GROSS EQ.', value: rs(empMonthly) },
    { label: 'KYC VERIFIED', value: `${verifiedCount} / ${DOC_KEYS.length}` },
    { label: 'KYC PENDING', value: `${pendingCount}` },
  ];
  summaryBoxes.forEach((b, idx) => {
    const bx = 14 + idx * 46.5;
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(SLATE_300[0], SLATE_300[1], SLATE_300[2]);
    doc.roundedRect(bx, 100, 42.5, 18, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(SLATE_500[0], SLATE_500[1], SLATE_500[2]);
    doc.text(b.label, bx + 21.25, 106.5, { align: 'center' });
    doc.setFontSize(10.5);
    doc.setTextColor(BLUE_900[0], BLUE_900[1], BLUE_900[2]);
    doc.text(b.value, bx + 21.25, 113.5, { align: 'center' });
  });

  // File Contents Index
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(SLATE_900[0], SLATE_900[1], SLATE_900[2]);
  doc.text('FILE CONTENTS INDEX', 14, 130);

  autoTable(doc, {
    startY: 133,
    margin: { left: 14, right: 14 },
    theme: 'grid',
    headStyles: { fillColor: BLUE_900, textColor: 255, fontSize: 8.2 },
    bodyStyles: { fontSize: 8.2, textColor: SLATE_900, cellPadding: 2.6 },
    columnStyles: {
      0: { cellWidth: 16, halign: 'center' },
      2: { cellWidth: 46 },
      3: { cellWidth: 20, halign: 'center', fontStyle: 'bold' },
    },
    head: [['S.No.', 'Document / Statutory Form', 'Category', 'Page']],
    body: [
      ['01', 'Cover Page & Personal File Index', 'Summary', 'Page 1'],
      ['02', 'Employee Bio-Data, KYC Checklist & Employment History', 'Master Record', 'Page 2'],
      ['03', 'Offer & Joining Letter', 'Onboarding', 'Page 3'],
      ['04', 'Appointment Letter', 'Onboarding', 'Page 4'],
      ['05', 'EPF Composite Declaration Form 11', 'EPFO Compliance', 'Page 5'],
      ['06', 'EPF Form 2 - Nomination & Declaration Form', 'EPFO Compliance', 'Page 6'],
      ['07', 'ESIC Declaration Form 1', 'ESIC Compliance', 'Page 7'],
      ['08', 'Form F - Payment of Gratuity Nomination', 'Gratuity Act', 'Page 8'],
      ['09', 'Form XIV - Employment Card (CLRA Rule 76)', 'CLRA Statutory', 'Page 9'],
      ['10', 'Form XV - Service Certificate (CLRA Rule 77)', 'CLRA Statutory', 'Page 10'],
      ['11', 'Employee Identity Card & Gate Pass (Cut-Out Print)', 'Site Access', 'Page 11'],
    ],
  });

  // Note Box
  const coverEndY = getLastY(doc, 225) + 10;
  doc.setFillColor(239, 246, 255);
  doc.setDrawColor(191, 219, 254);
  doc.roundedRect(14, coverEndY, PAGE_W - 28, 17, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(BLUE_900[0], BLUE_900[1], BLUE_900[2]);
  doc.text('Audit & Record Retention Note:', 19, coverEndY + 6.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(SLATE_700[0], SLATE_700[1], SLATE_700[2]);
  doc.text(
    'Please attach self-attested copies of Aadhaar, PAN, Bank Passbook, Qualification, Police Verification & Medical Fitness behind Page 2.',
    19,
    coverEndY + 12
  );

  drawSignatures(doc, employee, company, 268);

  // ═══════════════════════════════════════════════════════════════════════════
  // PAGE 2 — BIO-DATA, 8 KYC CHECKLIST & EMPLOYMENT HISTORY
  // ═══════════════════════════════════════════════════════════════════════════
  doc.addPage('a4', 'portrait');
  drawHeader(
    doc,
    'EMPLOYEE BIO-DATA, KYC CHECKLIST & HISTORY',
    `Employee: ${employee.name} (${employee.empCode}) | Principal Employer: ${client?.principalEmployer || 'Manpower Deployment'}`,
    company
  );

  autoTable(doc, {
    startY: 35,
    margin: { left: 12, right: 12 },
    theme: 'grid',
    headStyles: { fillColor: BLUE_900, textColor: 255, fontSize: 7.8 },
    bodyStyles: { fontSize: 7.5, textColor: SLATE_900, cellPadding: 2 },
    columnStyles: {
      0: { cellWidth: 38, fontStyle: 'bold', fillColor: [248, 250, 252] },
      2: { cellWidth: 38, fontStyle: 'bold', fillColor: [248, 250, 252] },
    },
    head: [['Personal Field', 'Details', 'Employment / Bank', 'Details']],
    body: [
      ['Full Name', employee.name, 'Employee Code', employee.empCode],
      ['Father / Husband', employee.fatherOrHusbandName || '-', 'Department', employee.department],
      ['Gender / DOB', `${employee.gender} / ${formatDateIN(employee.dob)}`, 'Designation', employee.designation],
      ['Mobile Number', employee.mobile || '-', 'Skill / Rate Type', `${employee.skillCategory} (${employee.rateType})`],
      ['Email', employee.email || '-', 'Date of Joining', formatDateIN(employee.doj)],
      ['Emergency Contact', employee.emergencyContact || employee.mobile || '-', 'Status / Exit Date', `${employee.status}${employee.doe ? ' | ' + formatDateIN(employee.doe) : ''}`],
      ['Aadhaar (Masked)', maskAadhaar(employee.aadhaar), 'Latest Rejoin Date', employee.rejoinDate ? formatDateIN(employee.rejoinDate) : '-'],
      ['PAN Number', employee.pan || '-', 'Bank Name', employee.bankName || '-'],
      ['UAN (EPFO)', employee.uan || '-', 'Account Number', employee.bankAccount || '-'],
      ['ESIC IP Number', employee.esicIp || '-', 'IFSC Code', employee.ifsc || '-'],
      ['Nominee', `${employee.nomineeName || '-'} (${employee.nomineeRelation || '-'})`, 'Monthly Gross Eq.', rs(empMonthly)],
      ['Present Address', employee.presentAddress || '-', 'Added By', employee.addedBySupervisorName ? `Supervisor: ${employee.addedBySupervisorName}` : 'Client HR / Office'],
    ],
  });

  let y2 = getLastY(doc, 118) + 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(SLATE_900[0], SLATE_900[1], SLATE_900[2]);
  doc.text('FIXED WAGE STRUCTURE & STATUTORY CONFIGURATION', 12, y2);

  autoTable(doc, {
    startY: y2 + 2.5,
    margin: { left: 12, right: 12 },
    theme: 'grid',
    headStyles: { fillColor: SLATE_100, textColor: SLATE_900, fontSize: 7.4 },
    bodyStyles: { fontSize: 7.4, textColor: SLATE_900, halign: 'right', cellPadding: 2 },
    head: [['Basic', 'DA', 'HRA', 'Conveyance', 'Other Allow.', 'Monthly Eq. Gross', 'PF Mode', 'ESIC Mode', 'LWF']],
    body: [[
      rs(employee.basicRate),
      rs(employee.daRate),
      rs(employee.hraRate),
      rs(employee.conveyanceRate),
      rs(employee.otherAllowanceRate),
      rs(empMonthly),
      employee.statutory.pfMode.toUpperCase(),
      employee.statutory.esicMode.toUpperCase(),
      employee.statutory.lwfEnabled ? 'YES' : 'NO',
    ]],
  });

  y2 = getLastY(doc, 148) + 7;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.text('KYC & JOINING DOCUMENT CHECKLIST (8 ITEMS)', 12, y2);

  autoTable(doc, {
    startY: y2 + 2.5,
    margin: { left: 12, right: 12 },
    theme: 'grid',
    headStyles: { fillColor: BLUE_900, textColor: 255, fontSize: 7.6 },
    bodyStyles: { fontSize: 7.5, textColor: SLATE_900, cellPadding: 1.9 },
    columnStyles: {
      0: { cellWidth: 14, halign: 'center' },
      2: { cellWidth: 28, halign: 'center', fontStyle: 'bold' },
      3: { cellWidth: 46 },
      4: { cellWidth: 28, halign: 'center' },
    },
    head: [['S.No.', 'Document Name', 'Status', 'Reference No.', 'Updated Date']],
    body: DOC_KEYS.map((key, idx) => {
      const rec = employee.documents?.[key];
      const st = rec?.status === 'verified' ? 'VERIFIED' : rec?.status === 'na' ? 'N/A' : 'PENDING';
      return [
        String(idx + 1),
        getDocumentChecklistLabel(key),
        st,
        rec?.refNo || '-',
        rec?.updatedAt ? formatDateIN(rec.updatedAt) : '-',
      ];
    }),
  });

  y2 = getLastY(doc, 210) + 7;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.text('EMPLOYMENT HISTORY (JOIN / UNREJOIN / REJOIN TIMELINE)', 12, y2);

  const history = employee.employmentHistory && employee.employmentHistory.length > 0
    ? employee.employmentHistory
    : [{
        action: 'joined' as const,
        date: employee.doj,
        remarks: employee.addedBySupervisorName ? `Added by Supervisor (${employee.addedBySupervisorName})` : 'Initial Onboarding',
        byName: employee.addedBySupervisorName || 'Client HR',
        byRole: employee.addedBySupervisorName ? 'supervisor' : 'client',
        timestamp: employee.doj,
      }];

  autoTable(doc, {
    startY: y2 + 2.5,
    margin: { left: 12, right: 12 },
    theme: 'grid',
    headStyles: { fillColor: SLATE_100, textColor: SLATE_900, fontSize: 7.4 },
    bodyStyles: { fontSize: 7.3, textColor: SLATE_900, cellPadding: 1.8 },
    head: [['Event', 'Date', 'Updated By', 'Remarks']],
    body: history.map((ev) => [
      ev.action.toUpperCase(),
      formatDateIN(ev.date),
      `${ev.byName || '-'} (${ev.byRole || '-'})`,
      ev.remarks || '-',
    ]),
  });

  drawSignatures(doc, employee, company, 268);

  // Shared key-value summary table matching OnboardingView exact format
  const baseKv: [string, string][] = [
    ['Employee Name / Code', `${employee.name} (${employee.empCode})`],
    ['Father / Husband Name', employee.fatherOrHusbandName || '-'],
    ['Department / Designation', `${employee.department} / ${employee.designation}`],
    ['Skill Category / Rate Type', `${employee.skillCategory} (${employee.rateType})`],
    ['Date of Joining', formatDateIN(employee.doj)],
    ['Client Site / Principal Employer', client?.principalEmployer || '-'],
    ['Monthly Equivalent Gross', rs(empMonthly)],
    ['PF / ESIC / LWF Config', `PF: ${employee.statutory.pfMode} | ESIC: ${employee.statutory.esicMode} | LWF: ${employee.statutory.lwfEnabled ? 'Yes' : 'No'}`],
    ['Nominee', `${employee.nomineeName || '-'} (${employee.nomineeRelation || '-'})`],
    ['Bank Account / IFSC', `${employee.bankName || '-'} | ${employee.bankAccount || '-'} | ${employee.ifsc || '-'}`],
  ];

  // PAGE 3 — OFFER & JOINING LETTER
  drawFormPage(
    doc,
    'Offer & Joining Letter',
    employee,
    company,
    client,
    baseKv,
    [
      `Dear ${employee.name}, we are pleased to offer you contractual deployment as ${employee.designation} (${employee.skillCategory}) with ${company.name}, to be deputed at ${client?.principalEmployer || 'our client establishment'} effective from ${formatDateIN(employee.doj)}.`,
      `Your gross monthly equivalent remuneration will be ${rs(empMonthly)} (Basic ${rs(employee.basicRate)}, DA ${rs(employee.daRate)}, HRA ${rs(employee.hraRate)}, Conveyance ${rs(employee.conveyanceRate)}, Other ${rs(employee.otherAllowanceRate)}). Statutory deductions for EPF, ESIC, and applicable state LWF apply as per your enrolled compliance profile.`,
      `Please bring original Aadhaar, PAN, bank passbook, passport photographs, and qualification documents on the date of joining for verification.`,
    ]
  );

  // PAGE 4 — APPOINTMENT LETTER
  drawFormPage(
    doc,
    'Appointment Letter',
    employee,
    company,
    client,
    baseKv,
    [
      `This confirms your appointment on the rolls of ${company.name} (CLRA License: ${company.clraLicenseNo}) effective ${formatDateIN(employee.doj)} as ${employee.designation} in the ${employee.department} department.`,
      `Your employment is co-terminus with the work order issued by the Principal Employer (${client?.workOrderNo || 'as applicable'}). Wages shall be disbursed electronically to your bank account on or before the 7th of every succeeding month as per the Payment of Wages Act.`,
      `You are required to adhere strictly to factory safety guidelines, daily attendance muster (Form XVI), and code of conduct at the deployed premises.`,
    ]
  );

  // PAGE 5 — EPF FORM 11
  drawFormPage(
    doc,
    'EPF Composite Declaration Form 11',
    employee,
    company,
    client,
    [
      ...baseKv,
      ['Date of Birth / Gender', `${formatDateIN(employee.dob)} / ${employee.gender}`],
      ['Previous Member of EPF/EPS', employee.uan ? 'Yes (Existing UAN Linked)' : 'No (New Member)'],
    ],
    [
      `I, ${employee.name}, S/o / D/o / W/o ${employee.fatherOrHusbandName || '-'}, hereby declare that the particulars furnished above (including UAN ${employee.uan || 'to be allotted'}, Aadhaar ${maskAadhaar(employee.aadhaar)}, and Bank details) are true and correct to the best of my knowledge.`,
      `I understand my EPF contribution is configured as "${employee.statutory.pfMode.toUpperCase()}" (${employee.statutory.pfEmployeeRate}% of eligible Basic+DA wages) under EPFO Establishment Code ${company.pfCode}.`,
    ]
  );

  // PAGE 6 — EPF FORM 2
  drawFormPage(
    doc,
    'EPF Form 2 - Nomination & Declaration Form',
    employee,
    company,
    client,
    [
      ...baseKv,
      ['EPF Nominee Share', '100%'],
      ['Present Address', employee.presentAddress || '-'],
      ['Permanent Address', employee.permanentAddress || employee.presentAddress || '-'],
    ],
    [
      `I hereby nominate ${employee.nomineeName || '-'} (${employee.nomineeRelation || '-'}) to receive the entire amount (100%) standing to my credit in the Employees' Provident Fund (EPF) in the event of my death, and declare my family particulars for Employees' Pension Scheme (EPS-95).`,
    ]
  );

  // PAGE 7 — ESIC FORM 1
  drawFormPage(
    doc,
    'ESIC Declaration Form 1',
    employee,
    company,
    client,
    [
      ...baseKv,
      ['ESIC Employer Code', company.esicCode],
      ['Dispensary / Branch Office', `ESIC Dispensary, ${client?.city || company.city}, ${siteState}`],
    ],
    [
      `Declaration under Regulation 11 & 12 of the ESI (General) Regulations, 1950. Insured Person ${employee.name} (IP No: ${employee.esicIp || 'Pending Allotment'}) is enrolled under ${employee.statutory.esicMode.toUpperCase()} ESIC applicability (0.75% Employee / 3.25% Employer).`,
      `Family member for medical benefits: ${employee.nomineeName || '-'} (${employee.nomineeRelation || '-'}).`,
    ]
  );

  // PAGE 8 — FORM F (GRATUITY)
  drawFormPage(
    doc,
    'Form F - Payment of Gratuity Nomination',
    employee,
    company,
    client,
    baseKv,
    [
      `Sub-rule (1) of Rule 6 under the Payment of Gratuity (Central / ${siteState}) Rules. I, ${employee.name}, hereby nominate ${employee.nomineeName || '-'} (${employee.nomineeRelation || '-'}) to receive 100% of any gratuity payable after completion of continuous service as provided under the Act.`,
    ]
  );

  // PAGE 9 — FORM XIV (CLRA EMPLOYMENT CARD)
  drawFormPage(
    doc,
    'Form XIV - Employment Card (CLRA Rule 76)',
    employee,
    company,
    client,
    [
      ['Name & Address of Contractor', `${company.name}, ${company.address}, ${company.city}`],
      ['Nature & Location of Work', `${employee.designation} at ${client?.name || 'Client Site'}`],
      ...baseKv,
    ],
    [
      `Issued to the workman within 3 days of employment under Rule 76 of the Contract Labour (Regulation & Abolition) Central / ${siteState} Rules. Contractor License No: ${company.clraLicenseNo}.`,
    ]
  );

  // PAGE 10 — FORM XV (SERVICE CERTIFICATE)
  drawFormPage(
    doc,
    'Form XV - Service Certificate (CLRA Rule 77)',
    employee,
    company,
    client,
    [
      ...baseKv,
      ['Date of Exit', employee.doe ? formatDateIN(employee.doe) : 'Currently Employed'],
      ['Tenure Status', employee.status],
    ],
    [
      `Certified that ${employee.name} (${employee.empCode}) has worked under our contract manpower deployment at ${client?.principalEmployer || 'client premises'} from ${formatDateIN(employee.doj)} ${employee.doe ? 'to ' + formatDateIN(employee.doe) : 'till date'} as ${employee.designation}. Wages and statutory dues have been paid as recorded in Form XVII.`,
    ]
  );

  // ═══════════════════════════════════════════════════════════════════════════
  // PAGE 11 — PRINTABLE ID CARD & GATE PASS
  // ═══════════════════════════════════════════════════════════════════════════
  doc.addPage('a4', 'portrait');
  drawHeader(
    doc,
    'EMPLOYEE IDENTITY CARD & GATE PASS',
    `Employee: ${employee.name} (${employee.empCode}) | Cut along dashed border & laminate for site entry`,
    company
  );

  // Dashed cut outline
  doc.setDrawColor(148, 163, 184);
  doc.setLineDashPattern([2, 2], 0);
  doc.setLineWidth(0.4);
  doc.rect(52, 50, 106, 152);
  doc.setLineDashPattern([], 0);

  // Inner Card
  doc.setDrawColor(SLATE_900[0], SLATE_900[1], SLATE_900[2]);
  doc.setLineWidth(0.7);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(57, 55, 96, 142, 2.5, 2.5, 'FD');

  // Card Top Blue Banner
  doc.setFillColor(BLUE_900[0], BLUE_900[1], BLUE_900[2]);
  doc.roundedRect(57, 55, 96, 22, 2.5, 2.5, 'F');
  doc.rect(57, 70, 96, 7, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(company.name, 105, 65, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text('Employee Identity Card & Gate Pass', 105, 71.5, { align: 'center' });

  // Photo Box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(148, 163, 184);
  doc.setLineDashPattern([1, 1], 0);
  doc.rect(90, 84, 30, 36, 'FD');
  doc.setLineDashPattern([], 0);
  doc.setFontSize(7.2);
  doc.setTextColor(SLATE_500[0], SLATE_500[1], SLATE_500[2]);
  doc.text('Paste Photo', 105, 103, { align: 'center' });

  // Name & Role
  doc.setTextColor(SLATE_900[0], SLATE_900[1], SLATE_900[2]);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.text(employee.name, 105, 130, { align: 'center' });
  doc.setTextColor(BLUE_900[0], BLUE_900[1], BLUE_900[2]);
  doc.setFontSize(9.5);
  doc.text(employee.designation, 105, 136, { align: 'center' });

  // Card Key-Values
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.line(64, 141, 146, 141);

  const idFields: [string, string][] = [
    ['Emp Code', employee.empCode],
    ['Department', employee.department],
    ['Site', client?.name || 'All Sites'],
    ['UAN', employee.uan || '-'],
    ['ESIC IP', employee.esicIp || '-'],
    ['DOJ', formatDateIN(employee.doj)],
    ['Emergency', employee.emergencyContact || employee.mobile || '-'],
  ];
  let iy = 148.5;
  idFields.forEach(([label, val]) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(SLATE_500[0], SLATE_500[1], SLATE_500[2]);
    doc.text(`${label}:`, 66, iy);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(SLATE_900[0], SLATE_900[1], SLATE_900[2]);
    doc.text(val, 98, iy);
    iy += 6.2;
  });

  // Authorization note below card
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(SLATE_700[0], SLATE_700[1], SLATE_700[2]);
  const idNote = doc.splitTextToSize(
    `This identity card authorizes ${employee.name} (${employee.empCode}) to enter ${client?.name || 'the assigned client premises'} solely for official duty as ${employee.designation}. Valid only while employed with ${company.name}. Emergency Contact: ${employee.emergencyContact || employee.mobile || '-'}.`,
    182
  );
  doc.text(idNote, 14, 218);

  drawSignatures(doc, employee, company, 268);

  // Stamp consistent page footers across all 11 pages
  addPageFooters(doc, employee, company);

  const safeName = (employee.name || 'Employee').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '');
  doc.save(`Personal_File_${employee.empCode}_${safeName}.pdf`);
}
