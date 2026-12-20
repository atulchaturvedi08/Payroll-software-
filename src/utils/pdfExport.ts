import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  BtrExportOptions,
  ChallanMeta,
  ClientSite,
  CompanyProfile,
  ComputedPayrollRow,
  DepartmentSummaryRow,
  Employee,
  InvoiceSettings,
  RateSummaryRow,
  SlipDensity,
} from '../types/payroll';
import {
  aggregatePayrollTotals,
  computeInvoiceTotals,
} from './payrollEngine';
import {
  formatDateIN,
  formatNumberIN,
  getDaysInMonth,
  getMonthLabel,
  maskAadhaar,
  numberToIndianWords,
} from './formatters';

function rs(val: number): string {
  return `Rs. ${formatNumberIN(val)}`;
}

function drawPdfHeader(
  doc: jsPDF,
  title: string,
  subtitle: string,
  company: CompanyProfile
) {
  const w = doc.internal.pageSize.getWidth();
  doc.setFillColor(30, 58, 138);
  doc.rect(0, 0, w, 18, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text(company.name.toUpperCase(), 10, 8);
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `${company.address}, ${company.city}, ${company.state} - ${company.pincode} | GSTIN: ${company.gstin} | PF: ${company.pfCode} | ESIC: ${company.esicCode}`,
    10,
    13.5
  );

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text(title, 10, 25);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(subtitle, 10, 29.5);
}

/**
 * Exports Form XIX Salary Slips strictly laid out at 1, 2, 3, or 4 slips per A4 portrait page.
 */
export function exportSalarySlipsPdf(
  rows: ComputedPayrollRow[],
  company: CompanyProfile,
  client: ClientSite | undefined,
  monthKey: string,
  density: SlipDensity
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = 210;
  const pageH = 297;
  const marginX = 7;
  const marginY = 6;
  const gapY = density === 1 ? 0 : 4;
  const slotW = pageW - marginX * 2;
  const slotH = (pageH - marginY * 2 - gapY * (density - 1)) / density;

  const drawSingleSlip = (row: ComputedPayrollRow, x: number, y: number, w: number, h: number) => {
    const compact = density >= 3;
    const ultra = density === 4;
    const pad = ultra ? 2.2 : compact ? 3 : 5;
    const fontBase = ultra ? 6.0 : compact ? 6.7 : density === 2 ? 7.8 : 8.8;

    doc.setDrawColor(100, 116, 139);
    doc.setLineWidth(0.35);
    doc.rect(x, y, w, h);

    // Header bar
    const headH = ultra ? 10 : compact ? 12.5 : density === 2 ? 15 : 20;
    doc.setFillColor(241, 245, 249);
    doc.rect(x, y, w, headH, 'F');
    doc.line(x, y + headH, x + w, y + headH);

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(ultra ? 7.5 : compact ? 8.8 : density === 2 ? 10 : 12);
    doc.text(company.name, x + pad, y + (ultra ? 4 : 5.2));
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(fontBase - 0.6);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `CLRA: ${company.clraLicenseNo} | PF: ${company.pfCode} | ESIC: ${company.esicCode}`,
      x + pad,
      y + (ultra ? 7.8 : compact ? 9.5 : 11.2)
    );

    doc.setTextColor(30, 58, 138);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(ultra ? 6.5 : compact ? 7.5 : 8.8);
    doc.text(
      `FORM XIX — WAGE SLIP`,
      x + w - pad,
      y + (ultra ? 4 : 5.2),
      { align: 'right' }
    );
    doc.setTextColor(15, 23, 42);
    doc.text(
      getMonthLabel(monthKey),
      x + w - pad,
      y + (ultra ? 7.8 : compact ? 9.5 : 11.2),
      { align: 'right' }
    );

    // Employee metadata band
    const metaY = y + headH;
    const metaRows = ultra ? 2 : 3;
    const metaRowH = ultra ? 4.4 : compact ? 5.2 : density === 2 ? 6.4 : 7.8;
    const metaH = metaRows * metaRowH;

    doc.setFontSize(fontBase);
    doc.setTextColor(15, 23, 42);
    const col1 = x + pad;
    const col2 = x + w * 0.36;
    const col3 = x + w * 0.68;

    doc.setFont('helvetica', 'bold');
    doc.text(`${row.employee.name} (${row.employee.empCode})`, col1, metaY + metaRowH - 1.4);
    doc.setFont('helvetica', 'normal');
    doc.text(`Dept: ${row.employee.department}`, col2, metaY + metaRowH - 1.4);
    doc.text(`Days: ${row.paidDays}/${row.monthDays} | NCP: ${row.ncpDays} | OT: ${row.otHours}h`, col3, metaY + metaRowH - 1.4);

    doc.text(`Desig: ${row.employee.designation}`, col1, metaY + metaRowH * 2 - 1.4);
    doc.text(`UAN: ${row.employee.uan || '—'}`, col2, metaY + metaRowH * 2 - 1.4);
    doc.text(`ESIC: ${row.employee.esicIp || '—'}`, col3, metaY + metaRowH * 2 - 1.4);

    if (!ultra) {
      doc.text(`S/o: ${row.employee.fatherOrHusbandName}`, col1, metaY + metaRowH * 3 - 1.4);
      doc.text(`Bank: ${row.employee.bankAccount} (${row.employee.ifsc})`, col2, metaY + metaRowH * 3 - 1.4);
      doc.text(`Site: ${(client?.name || 'All Sites').slice(0, 26)}`, col3, metaY + metaRowH * 3 - 1.4);
    }

    doc.line(x, metaY + metaH, x + w, metaY + metaH);

    // Earnings & Deductions table
    const tblY = metaY + metaH;
    const tblRowH = ultra ? 4.0 : compact ? 4.8 : density === 2 ? 6.2 : 8.2;
    const earnings: [string, number][] = [
      ['Basic Wages', row.earnedBasic],
      ['Dearness Allow. (DA)', row.earnedDa],
      ['House Rent Allow. (HRA)', row.earnedHra],
      ['Conveyance + Other', row.earnedConveyance + row.earnedOther],
      [`Overtime (${row.otHours}h)`, row.otAmount],
      ['Incentive / Arrear', row.incentive + row.arrear],
    ];
    const deductions: [string, number][] = [
      ['EPF Employee (12%)', row.pfEmployee],
      ['ESIC Employee (0.75%)', row.esicEmployee],
      ['Haryana LWF (EE)', row.lwfEmployee],
      ['Salary Advance', row.advance],
      ['Fine / Damage Loss', row.fine + row.damageLoss],
      ['TDS / Other', row.tds + row.otherDeduction],
    ];

    const halfW = w / 2;
    // Column headers
    doc.setFillColor(248, 250, 252);
    doc.rect(x, tblY, w, tblRowH, 'F');
    doc.line(x, tblY + tblRowH, x + w, tblY + tblRowH);
    doc.line(x + halfW, tblY, x + halfW, tblY + tblRowH * (earnings.length + 2));

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(fontBase - 0.2);
    doc.text('EARNINGS', x + pad, tblY + tblRowH - 1.2);
    doc.text('AMOUNT', x + halfW - pad, tblY + tblRowH - 1.2, { align: 'right' });
    doc.text('DEDUCTIONS', x + halfW + pad, tblY + tblRowH - 1.2);
    doc.text('AMOUNT', x + w - pad, tblY + tblRowH - 1.2, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(fontBase - 0.2);
    earnings.forEach((e, idx) => {
      const ry = tblY + tblRowH * (idx + 1);
      doc.text(e[0], x + pad, ry + tblRowH - 1.2);
      doc.text(formatNumberIN(e[1]), x + halfW - pad, ry + tblRowH - 1.2, { align: 'right' });
      const d = deductions[idx];
      doc.text(d[0], x + halfW + pad, ry + tblRowH - 1.2);
      doc.text(formatNumberIN(d[1]), x + w - pad, ry + tblRowH - 1.2, { align: 'right' });
      doc.setDrawColor(226, 232, 240);
      doc.line(x, ry + tblRowH, x + w, ry + tblRowH);
    });

    // Totals row
    const totY = tblY + tblRowH * (earnings.length + 1);
    doc.setFillColor(241, 245, 249);
    doc.rect(x, totY, w, tblRowH, 'F');
    doc.setDrawColor(100, 116, 139);
    doc.line(x, totY, x + w, totY);
    doc.line(x, totY + tblRowH, x + w, totY + tblRowH);
    doc.setFont('helvetica', 'bold');
    doc.text('Gross Earnings', x + pad, totY + tblRowH - 1.2);
    doc.text(rs(row.grossWages), x + halfW - pad, totY + tblRowH - 1.2, { align: 'right' });
    doc.text('Total Deductions', x + halfW + pad, totY + tblRowH - 1.2);
    doc.text(rs(row.totalDeductions), x + w - pad, totY + tblRowH - 1.2, { align: 'right' });

    // Net pay band
    const netY = totY + tblRowH;
    const netH = ultra ? 6.8 : compact ? 8.2 : density === 2 ? 11 : 15;
    doc.setFillColor(239, 246, 255);
    doc.rect(x, netY, w, netH, 'F');
    doc.line(x, netY + netH, x + w, netY + netH);
    doc.setTextColor(30, 58, 138);
    doc.setFontSize(ultra ? 7.2 : compact ? 8.2 : density === 2 ? 9.5 : 11.5);
    doc.text(`NET PAYABLE: ${rs(row.netPayable)}`, x + pad, netY + (ultra ? 4.4 : compact ? 5.2 : 6.4));
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(fontBase - 0.8);
    doc.setTextColor(51, 65, 85);
    if (!ultra) {
      doc.text(
        numberToIndianWords(row.netPayable),
        x + w - pad,
        netY + (compact ? 5.2 : 6.4),
        { align: 'right', maxWidth: w * 0.56 }
      );
    } else {
      doc.text(
        `Bank: ${row.employee.bankAccount} | ${row.attendance.paymentMode}`,
        x + w - pad,
        netY + 4.4,
        { align: 'right' }
      );
    }

    // Footer signatures
    const footY = y + h - (ultra ? 2.2 : compact ? 3 : 5);
    doc.setFontSize(fontBase - 0.7);
    doc.setTextColor(71, 85, 105);
    doc.text('Employer / Authorized Signatory', x + pad, footY);
    doc.text('Date of Payment: ' + formatDateIN(row.attendance.paymentDate), x + w / 2, footY, {
      align: 'center',
    });
    doc.text('Employee Signature / Thumb', x + w - pad, footY, { align: 'right' });

    if (density === 1) {
      // Extra statutory employer summary for single-slip view
      const infoY = netY + netH + 6;
      doc.setFontSize(8.2);
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.text('Employer Statutory Contributions & Provisions (For Reference)', x + pad, infoY);
      autoTable(doc, {
        startY: infoY + 3,
        margin: { left: x + pad, right: pageW - (x + w - pad) },
        theme: 'grid',
        headStyles: { fillColor: [30, 58, 138], fontSize: 7.5 },
        bodyStyles: { fontSize: 7.5 },
        head: [['EPF A/c 01 (ER)', 'EPS A/c 10', 'Admin+EDLI', 'ESIC ER (3.25%)', 'LWF ER', 'Bonus Prov.', 'Monthly CTC']],
        body: [[
          rs(row.pfEmployerEpf),
          rs(row.pfEmployerEps),
          rs(row.pfAdminCharges + row.pfEdliCharges),
          rs(row.esicEmployer),
          rs(row.lwfEmployer),
          rs(row.bonusAmount),
          rs(row.totalCtc),
        ]],
      });
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(
        'This is a computer-generated Wage Slip issued under Form XIX, Rule 78(1)(b) of Contract Labour (R&A) Rules.',
        x + w / 2,
        y + h - 18,
        { align: 'center' }
      );
    }
  };

  rows.forEach((row, index) => {
    const slot = index % density;
    if (index > 0 && slot === 0) {
      doc.addPage();
    }
    const y = marginY + slot * (slotH + gapY);
    drawSingleSlip(row, marginX, y, slotW, slotH);

    // Draw dashed cut line between stacked slips
    if (slot < density - 1) {
      const cutY = y + slotH + gapY / 2;
      doc.setDrawColor(148, 163, 184);
      doc.setLineDashPattern([2, 2], 0);
      doc.line(marginX, cutY, pageW - marginX, cutY);
      doc.setLineDashPattern([], 0);
    }
  });

  doc.save(`Salary_Slips_${density}perPage_${monthKey}.pdf`);
}

/**
 * Exports Form XVII Wages Sheet strictly paginated at 8 employees per A4 landscape page.
 */
export function exportWagesSheetPdf(
  rows: ComputedPayrollRow[],
  company: CompanyProfile,
  client: ClientSite | undefined,
  monthKey: string
) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const totalPages = Math.max(1, Math.ceil(rows.length / 8));
  const grandTotals = aggregatePayrollTotals(rows);

  for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
    if (pageIdx > 0) doc.addPage();
    const chunk = rows.slice(pageIdx * 8, pageIdx * 8 + 8);
    const pageTotals = aggregatePayrollTotals(chunk);

    drawPdfHeader(
      doc,
      `FORM XVII — REGISTER OF WAGES (8 Employees / Page) — Page ${pageIdx + 1} of ${totalPages}`,
      `Rule 78(1)(a)(i) | Wage Period: ${getMonthLabel(monthKey)} | Principal Employer: ${client?.principalEmployer || 'All Client Sites'} | CLRA Lic: ${company.clraLicenseNo}`,
      company
    );

    const bodyRows = chunk.map((r, idx) => [
      pageIdx * 8 + idx + 1,
      `${r.employee.empCode}\n${r.employee.name}`,
      `${r.employee.designation}\n${r.employee.skillCategory}`,
      `${r.paidDays}/${r.monthDays}`,
      formatNumberIN(r.effectiveDailyRate),
      formatNumberIN(r.earnedBasic),
      formatNumberIN(r.earnedDa),
      formatNumberIN(r.earnedHra + r.earnedConveyance + r.earnedOther),
      `${r.otHours}h\n${formatNumberIN(r.otAmount)}`,
      formatNumberIN(r.grossWages),
      formatNumberIN(r.pfEmployee),
      formatNumberIN(r.esicEmployee),
      formatNumberIN(r.lwfEmployee),
      formatNumberIN(r.advance + r.fine + r.damageLoss + r.tds + r.otherDeduction),
      formatNumberIN(r.totalDeductions),
      formatNumberIN(r.netPayable),
      '',
    ]);

    bodyRows.push([
      '',
      `PAGE ${pageIdx + 1} SUBTOTAL (${chunk.length})`,
      '',
      pageTotals.paidDays,
      '',
      formatNumberIN(pageTotals.earnedBasic),
      formatNumberIN(pageTotals.earnedDa),
      formatNumberIN(pageTotals.earnedHra + pageTotals.earnedConveyance + pageTotals.earnedOther),
      `${pageTotals.otHours}h`,
      formatNumberIN(pageTotals.grossWages),
      formatNumberIN(pageTotals.pfEmployee),
      formatNumberIN(pageTotals.esicEmployee),
      formatNumberIN(pageTotals.lwfEmployee),
      formatNumberIN(pageTotals.advance + pageTotals.fine + pageTotals.damageLoss + pageTotals.tds + pageTotals.otherDeduction),
      formatNumberIN(pageTotals.totalDeductions),
      formatNumberIN(pageTotals.netPayable),
      '',
    ]);

    if (pageIdx === totalPages - 1) {
      bodyRows.push([
        '',
        `GRAND TOTAL (${grandTotals.headcount})`,
        '',
        grandTotals.paidDays,
        '',
        formatNumberIN(grandTotals.earnedBasic),
        formatNumberIN(grandTotals.earnedDa),
        formatNumberIN(grandTotals.earnedHra + grandTotals.earnedConveyance + grandTotals.earnedOther),
        `${grandTotals.otHours}h`,
        formatNumberIN(grandTotals.grossWages),
        formatNumberIN(grandTotals.pfEmployee),
        formatNumberIN(grandTotals.esicEmployee),
        formatNumberIN(grandTotals.lwfEmployee),
        formatNumberIN(grandTotals.advance + grandTotals.fine + grandTotals.damageLoss + grandTotals.tds + grandTotals.otherDeduction),
        formatNumberIN(grandTotals.totalDeductions),
        formatNumberIN(grandTotals.netPayable),
        '',
      ]);
    }

    autoTable(doc, {
      startY: 34,
      margin: { left: 7, right: 7 },
      theme: 'grid',
      headStyles: {
        fillColor: [30, 58, 138],
        fontSize: 6.5,
        halign: 'center',
        valign: 'middle',
      },
      bodyStyles: {
        fontSize: 6.7,
        cellPadding: { top: 3.5, bottom: 3.5, left: 1.5, right: 1.5 },
        valign: 'middle',
      },
      columnStyles: {
        0: { halign: 'center', cellWidth: 7 },
        1: { cellWidth: 34 },
        2: { cellWidth: 26 },
        3: { halign: 'center', cellWidth: 12 },
        4: { halign: 'right', cellWidth: 13 },
        5: { halign: 'right', cellWidth: 14 },
        6: { halign: 'right', cellWidth: 12 },
        7: { halign: 'right', cellWidth: 14 },
        8: { halign: 'right', cellWidth: 13 },
        9: { halign: 'right', cellWidth: 16, fontStyle: 'bold' },
        10: { halign: 'right', cellWidth: 12 },
        11: { halign: 'right', cellWidth: 11 },
        12: { halign: 'right', cellWidth: 10 },
        13: { halign: 'right', cellWidth: 13 },
        14: { halign: 'right', cellWidth: 14 },
        15: { halign: 'right', cellWidth: 16, fontStyle: 'bold' },
        16: { cellWidth: 38 },
      },
      didParseCell: (data) => {
        if (data.section === 'body') {
          const text = Array.isArray(data.row.raw) ? String(data.row.raw[1] ?? '') : '';
          if (text.startsWith('PAGE ')) {
            data.cell.styles.fillColor = [241, 245, 249];
            data.cell.styles.fontStyle = 'bold';
          } else if (text.startsWith('GRAND TOTAL')) {
            data.cell.styles.fillColor = [219, 234, 254];
            data.cell.styles.fontStyle = 'bold';
          }
        }
      },
      head: [[
        'Sr',
        'Code / Name',
        'Designation',
        'Days',
        'Daily Rate',
        'Basic',
        'DA',
        'HRA+Oth',
        'OT',
        'Gross',
        'PF EE',
        'ESIC EE',
        'LWF EE',
        'Oth Ded',
        'Tot Ded',
        'Net Pay',
        'Signature / Thumb Imp.',
      ]],
      body: bodyRows,
    });

    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `Signature of Contractor / Authorized Rep: ${company.signatoryName}`,
      8,
      200
    );
    doc.text('Signature of Principal Employer Rep', 148, 200, { align: 'center' });
    doc.text(`Payment Date: ${formatDateIN(chunk[0]?.attendance.paymentDate)}`, 289, 200, {
      align: 'right',
    });
  }

  doc.save(`Wages_Sheet_Form_XVII_8perPage_${monthKey}.pdf`);
}

export function exportSalarySheetPdf(
  rows: ComputedPayrollRow[],
  company: CompanyProfile,
  clientName: string,
  monthKey: string
) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const t = aggregatePayrollTotals(rows);
  drawPdfHeader(
    doc,
    `SALARY SHEET — ${getMonthLabel(monthKey).toUpperCase()}`,
    `Client: ${clientName} | Total Employees: ${t.headcount}`,
    company
  );

  const body = rows.map((r, i) => [
    i + 1,
    r.employee.empCode,
    r.employee.name,
    r.employee.department,
    `${r.paidDays}/${r.monthDays}`,
    formatNumberIN(r.earnedBasic + r.earnedDa),
    formatNumberIN(r.earnedHra + r.earnedConveyance + r.earnedOther),
    formatNumberIN(r.otAmount + r.incentive + r.arrear),
    formatNumberIN(r.grossWages),
    formatNumberIN(r.pfEmployee),
    formatNumberIN(r.esicEmployee),
    formatNumberIN(r.lwfEmployee),
    formatNumberIN(r.advance + r.fine + r.damageLoss + r.tds),
    formatNumberIN(r.netPayable),
    formatNumberIN(r.totalCtc),
  ]);

  body.push([
    '',
    'TOTAL',
    `${t.headcount} Staff`,
    '',
    t.paidDays,
    formatNumberIN(t.earnedBasic + t.earnedDa),
    formatNumberIN(t.earnedHra + t.earnedConveyance + t.earnedOther),
    formatNumberIN(t.otAmount + t.incentive + t.arrear),
    formatNumberIN(t.grossWages),
    formatNumberIN(t.pfEmployee),
    formatNumberIN(t.esicEmployee),
    formatNumberIN(t.lwfEmployee),
    formatNumberIN(t.advance + t.fine + t.damageLoss + t.tds),
    formatNumberIN(t.netPayable),
    formatNumberIN(t.totalCtc),
  ]);

  autoTable(doc, {
    startY: 34,
    margin: { left: 7, right: 7 },
    theme: 'grid',
    headStyles: { fillColor: [30, 58, 138], fontSize: 6.8 },
    bodyStyles: { fontSize: 6.6 },
    head: [['Sr', 'Code', 'Name', 'Department', 'Days', 'Basic+DA', 'HRA+Oth', 'OT+Inc', 'Gross', 'PF EE', 'ESIC EE', 'LWF EE', 'Adv/Oth', 'Net Pay', 'CTC']],
    body,
  });

  doc.save(`Salary_Sheet_${monthKey}.pdf`);
}

export function exportPfChallanPdf(
  rows: ComputedPayrollRow[],
  company: CompanyProfile,
  monthKey: string,
  meta?: ChallanMeta
) {
  const pfRows = rows.filter((r) => r.epfWages > 0 || r.employee.statutory.pfMode !== 'exempt');
  const t = aggregatePayrollTotals(pfRows);
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  drawPdfHeader(
    doc,
    `EPFO COMBINED CHALLAN & STATEMENT — ${getMonthLabel(monthKey)}`,
    `PF Code: ${company.pfCode} | TRRN: ${meta?.pfTrrn || 'Pending'} | Due Date: ${formatDateIN(meta?.pfDueDate)}`,
    company
  );

  autoTable(doc, {
    startY: 34,
    theme: 'grid',
    headStyles: { fillColor: [30, 58, 138], fontSize: 8 },
    bodyStyles: { fontSize: 8 },
    head: [['Account Head', 'A/c 01 (EPF)', 'A/c 02 (Admin)', 'A/c 10 (EPS)', 'A/c 21 (EDLI)', 'Total']],
    body: [
      ['Employee Share (12%)', rs(t.pfEmployee), '—', '—', '—', rs(t.pfEmployee)],
      ['Employer Share', rs(t.pfEmployerEpf), rs(t.pfAdminCharges), rs(t.pfEmployerEps), rs(t.pfEdliCharges), rs(t.pfEmployerTotal)],
      ['Total Challan Payable', rs(t.pfEmployee + t.pfEmployerEpf), rs(t.pfAdminCharges), rs(t.pfEmployerEps), rs(t.pfEdliCharges), rs(t.pfTotalChallan)],
    ],
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 70;
  autoTable(doc, {
    startY: finalY + 6,
    margin: { left: 8, right: 8 },
    theme: 'grid',
    headStyles: { fillColor: [51, 65, 85], fontSize: 6.7 },
    bodyStyles: { fontSize: 6.5 },
    head: [['Sr', 'UAN', 'Member Name', 'Gross', 'EPF Wages', 'EE (12%)', 'EPS (8.33%)', 'ER Diff', 'NCP', 'Total']],
    body: pfRows.map((r, i) => [
      i + 1,
      r.employee.uan,
      r.employee.name,
      formatNumberIN(r.grossWages),
      formatNumberIN(r.epfWages),
      formatNumberIN(r.pfEmployee),
      formatNumberIN(r.pfEmployerEps),
      formatNumberIN(r.pfEmployerEpf),
      r.ncpDays,
      formatNumberIN(r.pfTotalChallan),
    ]),
  });

  doc.save(`PF_Challan_${monthKey}.pdf`);
}

export function exportEsicChallanPdf(
  rows: ComputedPayrollRow[],
  company: CompanyProfile,
  monthKey: string,
  meta?: ChallanMeta
) {
  const esicRows = rows.filter((r) => r.esicApplicable);
  const t = aggregatePayrollTotals(esicRows);
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  drawPdfHeader(
    doc,
    `ESIC MONTHLY CONTRIBUTION CHALLAN — ${getMonthLabel(monthKey)}`,
    `ESIC Code: ${company.esicCode} | Challan No: ${meta?.esicChallanNo || 'Pending'} | Due Date: ${formatDateIN(meta?.esicDueDate)}`,
    company
  );

  autoTable(doc, {
    startY: 34,
    theme: 'grid',
    headStyles: { fillColor: [30, 58, 138], fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5 },
    head: [['Covered IPs', 'Total Contributory Wages', 'EE Share (0.75%)', 'ER Share (3.25%)', 'Total Payable']],
    body: [[esicRows.length, rs(t.esicWages), rs(t.esicEmployee), rs(t.esicEmployer), rs(t.esicTotal)]],
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 60;
  autoTable(doc, {
    startY: finalY + 6,
    margin: { left: 8, right: 8 },
    theme: 'grid',
    headStyles: { fillColor: [51, 65, 85], fontSize: 7 },
    bodyStyles: { fontSize: 6.8 },
    head: [['Sr', 'IP Number', 'IP Name', 'Days', 'ESIC Wages', 'EE (0.75%)', 'ER (3.25%)', 'Total']],
    body: esicRows.map((r, i) => [
      i + 1,
      r.employee.esicIp,
      r.employee.name,
      r.paidDays,
      formatNumberIN(r.esicWages),
      formatNumberIN(r.esicEmployee),
      formatNumberIN(r.esicEmployer),
      formatNumberIN(r.esicEmployee + r.esicEmployer),
    ]),
  });

  doc.save(`ESIC_Challan_${monthKey}.pdf`);
}

export function exportLwfChallanPdf(
  rows: ComputedPayrollRow[],
  company: CompanyProfile,
  monthKey: string,
  meta?: ChallanMeta
) {
  const lwfRows = rows.filter((r) => r.lwfApplicable);
  const t = aggregatePayrollTotals(lwfRows);
  const cap = company.lwfCapYear === '2026' ? '₹35 EE / ₹70 ER (2026)' : '₹34 EE / ₹68 ER (2025)';
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  drawPdfHeader(
    doc,
    `HARYANA LABOUR WELFARE FUND (HLWB) CHALLAN — ${getMonthLabel(monthKey)}`,
    `Reg No: ${company.lwfRegNo} | Rule: 0.2% EE (${cap}) | Receipt: ${meta?.lwfReceiptNo || 'Pending'}`,
    company
  );

  autoTable(doc, {
    startY: 34,
    theme: 'grid',
    headStyles: { fillColor: [30, 58, 138], fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5 },
    head: [['Eligible Workers', 'Total Gross Wages', 'Employee Share', 'Employer Share (2x)', 'Total LWF Payable']],
    body: [[lwfRows.length, rs(t.grossWages), rs(t.lwfEmployee), rs(t.lwfEmployer), rs(t.lwfTotal)]],
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 60;
  autoTable(doc, {
    startY: finalY + 6,
    margin: { left: 8, right: 8 },
    theme: 'grid',
    headStyles: { fillColor: [51, 65, 85], fontSize: 7.2 },
    bodyStyles: { fontSize: 7 },
    head: [['Sr', 'Code', 'Employee Name', 'Designation', 'Gross Wages', 'EE (0.2%)', 'ER (2x)', 'Total LWF']],
    body: lwfRows.map((r, i) => [
      i + 1,
      r.employee.empCode,
      r.employee.name,
      r.employee.designation,
      formatNumberIN(r.grossWages),
      formatNumberIN(r.lwfEmployee),
      formatNumberIN(r.lwfEmployer),
      formatNumberIN(r.lwfEmployee + r.lwfEmployer),
    ]),
  });

  doc.save(`Haryana_LWF_Challan_${monthKey}.pdf`);
}

export function exportDeptSummaryPdf(
  depts: DepartmentSummaryRow[],
  company: CompanyProfile,
  monthKey: string
) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  drawPdfHeader(
    doc,
    `DEPARTMENT-WISE PAYROLL SUMMARY — ${getMonthLabel(monthKey)}`,
    'Aggregated headcount, earnings, statutory shares, net payable, and CTC',
    company
  );

  autoTable(doc, {
    startY: 34,
    margin: { left: 8, right: 8 },
    theme: 'grid',
    headStyles: { fillColor: [30, 58, 138], fontSize: 7.2 },
    bodyStyles: { fontSize: 7.2 },
    head: [['Department', 'Staff', 'Paid Days', 'OT Hrs', 'Basic+DA', 'Gross', 'PF (EE+ER)', 'ESIC (EE+ER)', 'LWF', 'Other Ded', 'Net Pay', 'Bonus', 'Total CTC']],
    body: depts.map((d) => [
      d.department,
      d.headcount,
      d.paidDays,
      d.otHours,
      formatNumberIN(d.earnedBasicDa),
      formatNumberIN(d.grossWages),
      formatNumberIN(d.pfEmployee + d.pfEmployerTotal),
      formatNumberIN(d.esicEmployee + d.esicEmployer),
      formatNumberIN(d.lwfEmployee + d.lwfEmployer),
      formatNumberIN(d.otherDeductions),
      formatNumberIN(d.netPayable),
      formatNumberIN(d.bonusAmount),
      formatNumberIN(d.totalCtc),
    ]),
  });

  doc.save(`Department_Summary_${monthKey}.pdf`);
}

export function exportRateSummaryPdf(
  rates: RateSummaryRow[],
  company: CompanyProfile,
  monthKey: string
) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  drawPdfHeader(
    doc,
    `RATE-WISE & SKILL CATEGORY SUMMARY — ${getMonthLabel(monthKey)}`,
    'Grouped by Haryana minimum wage skill classification and fixed wage rate',
    company
  );

  autoTable(doc, {
    startY: 34,
    margin: { left: 8, right: 8 },
    theme: 'grid',
    headStyles: { fillColor: [30, 58, 138], fontSize: 7.2 },
    bodyStyles: { fontSize: 7.2 },
    head: [['Skill Category', 'Type', 'Fixed Monthly', 'Daily Rate', 'Min Wage', 'Status', 'Staff', 'Days', 'Gross', 'PF', 'ESIC', 'LWF', 'Net Pay', 'CTC']],
    body: rates.map((rt) => [
      rt.skillCategory,
      rt.rateType,
      formatNumberIN(rt.fixedGross),
      formatNumberIN(rt.dailyRate),
      formatNumberIN(rt.minWageBenchmark),
      rt.compliant ? 'Compliant' : 'Below Min',
      rt.headcount,
      rt.paidDays,
      formatNumberIN(rt.grossWages),
      formatNumberIN(rt.pfTotal),
      formatNumberIN(rt.esicTotal),
      formatNumberIN(rt.lwfTotal),
      formatNumberIN(rt.netPayable),
      formatNumberIN(rt.totalCtc),
    ]),
  });

  doc.save(`Rate_Summary_${monthKey}.pdf`);
}

export function exportInvoicePdf(
  rows: ComputedPayrollRow[],
  company: CompanyProfile,
  client: ClientSite | undefined,
  settings: InvoiceSettings,
  monthKey: string
) {
  const inv = computeInvoiceTotals(rows, settings);
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  drawPdfHeader(
    doc,
    'TAX INVOICE — MANPOWER SUPPLY SERVICES',
    `Invoice No: ${settings.invoiceNo} | Date: ${formatDateIN(settings.invoiceDate)} | Billing Month: ${getMonthLabel(monthKey)}`,
    company
  );

  autoTable(doc, {
    startY: 34,
    margin: { left: 10, right: 10 },
    theme: 'grid',
    headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontSize: 8 },
    bodyStyles: { fontSize: 8 },
    head: [['Bill To (Principal Employer / Client)', 'Invoice & Statutory Details']],
    body: [[
      `${client?.principalEmployer || 'All Client Sites'}\n${client?.address || ''}, ${client?.city || ''}, ${client?.state || ''}\nGSTIN: ${client?.gstin || '—'}\nState Code: ${client?.stateCode || '06'}`,
      `Work Order: ${client?.workOrderNo || '—'}\nContract: ${client?.contractPeriod || '—'}\nSAC Code: ${client?.sacCode || '998513'}\nPlace of Supply: ${settings.placeOfSupply}\nCLRA Lic: ${company.clraLicenseNo}`,
    ]],
  });

  const lineItems: (string | number)[][] = [
    [1, `Gross Wages & Salaries for Deployed Manpower (${getMonthLabel(monthKey)})`, client?.sacCode || '998513', `${inv.headcount} emp / ${inv.paidDays} days`, formatNumberIN(inv.grossWages)],
  ];
  let sr = 2;
  if (settings.includeReimbursablePf) {
    lineItems.push([sr++, 'Employer PF Contribution (EPF + EPS + Admin + EDLI)', client?.sacCode || '998513', 'Actuals', formatNumberIN(inv.reimbPf)]);
  }
  if (settings.includeReimbursableEsic) {
    lineItems.push([sr++, 'Employer ESIC Contribution @ 3.25%', client?.sacCode || '998513', 'Actuals', formatNumberIN(inv.reimbEsic)]);
  }
  if (settings.includeReimbursableLwf) {
    lineItems.push([sr++, `Employer Haryana LWF (${company.lwfCapYear} Rules)`, client?.sacCode || '998513', 'Actuals', formatNumberIN(inv.reimbLwf)]);
  }
  if (settings.includeBonusProvision) {
    lineItems.push([sr++, 'Statutory Bonus Provision (as per Payment of Bonus Act)', client?.sacCode || '998513', '8.33%', formatNumberIN(inv.reimbBonus)]);
  }
  if (settings.includeGratuityProvision) {
    lineItems.push([sr++, 'Gratuity Provision', client?.sacCode || '998513', '4.81%', formatNumberIN(inv.reimbGratuity)]);
  }
  lineItems.push([sr++, `Contractor Service Charges @ ${settings.serviceChargePercent}%`, client?.sacCode || '998513', `${settings.serviceChargePercent}%`, formatNumberIN(inv.serviceChargeAmount)]);

  const afterHeaderY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 68;
  autoTable(doc, {
    startY: afterHeaderY + 5,
    margin: { left: 10, right: 10 },
    theme: 'grid',
    headStyles: { fillColor: [30, 58, 138], fontSize: 8.2 },
    bodyStyles: { fontSize: 8.2 },
    columnStyles: { 0: { halign: 'center', cellWidth: 12 }, 2: { halign: 'center', cellWidth: 22 }, 3: { halign: 'center', cellWidth: 32 }, 4: { halign: 'right', cellWidth: 30 } },
    head: [['Sr', 'Description of Services', 'SAC', 'Qty / Basis', 'Amount (INR)']],
    body: lineItems,
  });

  const afterItemsY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 140;
  const taxRows: (string | number)[][] = [['Taxable Value', rs(inv.taxableValue)]];
  if (settings.gstType === 'CGST_SGST') {
    taxRows.push([`CGST @ ${settings.gstRate / 2}%`, rs(inv.cgst)]);
    taxRows.push([`SGST @ ${settings.gstRate / 2}%`, rs(inv.sgst)]);
  } else {
    taxRows.push([`IGST @ ${settings.gstRate}%`, rs(inv.igst)]);
  }
  taxRows.push(['GRAND TOTAL', rs(inv.grandTotal)]);

  autoTable(doc, {
    startY: afterItemsY + 4,
    margin: { left: 115, right: 10 },
    theme: 'grid',
    bodyStyles: { fontSize: 8.5 },
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
    body: taxRows,
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 185;
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(`Amount in Words: ${numberToIndianWords(inv.grandTotal)}`, 10, finalY + 8, { maxWidth: 190 });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);
  doc.text(`Bank Details: ${company.bankName} | A/C: ${company.bankAccount} | IFSC: ${company.ifsc} | Branch: ${company.bankBranch}`, 10, finalY + 18);
  doc.text(`Terms: ${settings.notes}`, 10, finalY + 24, { maxWidth: 120 });

  doc.setFont('helvetica', 'bold');
  doc.text(`For ${company.name}`, 198, finalY + 26, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.text(`${company.signatoryName} (${company.signatoryDesignation})`, 198, finalY + 42, { align: 'right' });

  doc.save(`Tax_Invoice_${settings.invoiceNo.replace(/\//g, '-')}.pdf`);
}

export function exportComplianceFormPdf(
  title: string,
  subtitle: string,
  headers: string[],
  dataRows: (string | number)[][],
  company: CompanyProfile,
  filename: string,
  orientation: 'portrait' | 'landscape' = 'landscape'
) {
  const doc = new jsPDF({ orientation, unit: 'mm', format: 'a4' });
  drawPdfHeader(doc, title, subtitle, company);
  const wide = headers.length > 20;
  autoTable(doc, {
    startY: 34,
    margin: { left: wide ? 4 : 7, right: wide ? 4 : 7 },
    theme: 'grid',
    headStyles: { fillColor: [30, 58, 138], fontSize: wide ? 4.6 : 6.8, cellPadding: wide ? 0.8 : 1.5 },
    bodyStyles: { fontSize: wide ? 4.5 : 6.6, cellPadding: wide ? 0.8 : 1.4 },
    head: [headers],
    body: dataRows,
  });
  doc.save(`${filename}.pdf`);
}

export function exportOnboardingDocPdf(
  docTitle: string,
  employee: Employee,
  company: CompanyProfile,
  client: ClientSite | undefined,
  bodyParagraphs: string[],
  kvRows: [string, string][]
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  drawPdfHeader(
    doc,
    docTitle.toUpperCase(),
    `Employee: ${employee.name} (${employee.empCode}) | Site: ${client?.principalEmployer || 'Manpower Deployment'}`,
    company
  );

  autoTable(doc, {
    startY: 34,
    margin: { left: 12, right: 12 },
    theme: 'grid',
    headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontSize: 8 },
    bodyStyles: { fontSize: 8 },
    head: [['Field', 'Particulars']],
    body: [
      ...kvRows,
      ['Aadhaar (Masked)', maskAadhaar(employee.aadhaar)],
      ['PAN / UAN / ESIC', `${employee.pan || '—'} / ${employee.uan || '—'} / ${employee.esicIp || '—'}`],
    ],
  });

  let y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 120) + 10;
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(30, 41, 59);
  for (const para of bodyParagraphs) {
    const split = doc.splitTextToSize(para, 186);
    if (y + split.length * 5 > 255) {
      doc.addPage();
      y = 20;
    }
    doc.text(split, 12, y);
    y += split.length * 4.8 + 4;
  }

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.text('Employee Signature / Thumb Impression', 12, 272);
  doc.text(`For ${company.name} — Authorized Signatory`, 198, 272, { align: 'right' });

  doc.save(`${docTitle.replace(/[^a-zA-Z0-9]+/g, '_')}_${employee.empCode}.pdf`);
}

export function exportBtrPdf(
  rows: ComputedPayrollRow[],
  company: CompanyProfile,
  clientName: string,
  monthKey: string,
  opts: BtrExportOptions
) {
  const btrRows = rows.filter((r) => {
    if (opts.skipZeroNet && r.netPayable <= 0) return false;
    if (opts.skipInvalidBank && (!r.employee.bankAccount?.trim() || !r.employee.ifsc?.trim())) {
      return false;
    }
    return true;
  });
  const totalNet = btrRows.reduce((s, r) => s + r.netPayable, 0);
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  drawPdfHeader(
    doc,
    `BANK TRANSFER REPORT (BTR — ${opts.format.toUpperCase()})`,
    `Site: ${clientName} | Month: ${getMonthLabel(monthKey)} | Debit A/C: ${opts.debitAccountNo || company.bankAccount || '—'} | Value Date: ${formatDateIN(opts.paymentDate)}`,
    company
  );

  autoTable(doc, {
    startY: 34,
    margin: { left: 10, right: 10 },
    theme: 'grid',
    headStyles: { fillColor: [30, 58, 138], textColor: 255, fontSize: 7.5 },
    bodyStyles: { fontSize: 7.3 },
    footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 7.8 },
    head: [['Sr', 'Emp Code', 'Beneficiary Name', 'Department', 'Bank Name', 'Account No', 'IFSC', 'Mode', 'Net Payable (Rs.)']],
    body: btrRows.map((r, i) => [
      i + 1,
      r.employee.empCode,
      r.employee.name,
      r.employee.department,
      r.employee.bankName || '—',
      r.employee.bankAccount || 'MISSING',
      r.employee.ifsc?.toUpperCase() || 'MISSING',
      r.attendance.paymentMode || 'NEFT',
      formatNumberIN(r.netPayable),
    ]),
    foot: [['', 'TOTAL', `${btrRows.length} Beneficiaries`, '', '', '', '', '', rs(totalNet)]],
    columnStyles: { 8: { halign: 'right' } },
  });

  const endY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 120) + 10;
  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);
  doc.text(`Amount in Words: ${numberToIndianWords(totalNet)}`, 10, Math.min(190, endY));
  doc.text(`Narration: ${opts.narration || `SALARY ${getMonthLabel(monthKey)}`}`, 10, Math.min(196, endY + 6));
  doc.text(`Authorized Signatory (${company.name})`, 287, Math.min(196, endY + 12), { align: 'right' });

  doc.save(`BTR_${opts.format.toUpperCase()}_${monthKey}.pdf`);
}

export function exportOtSheetPdf(
  rows: ComputedPayrollRow[],
  company: CompanyProfile,
  clientName: string,
  monthKey: string
) {
  const workHours = company.workingHoursPerDay || 8;
  const otRows = rows.filter((r) => r.otHours > 0 || r.otAmount > 0);
  const target = otRows.length > 0 ? otRows : rows;
  const totalHrs = target.reduce((s, r) => s + r.otHours, 0);
  const totalAmt = target.reduce((s, r) => s + r.otAmount, 0);
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  drawPdfHeader(
    doc,
    `OVERTIME (OT) REGISTER — ${getMonthLabel(monthKey).toUpperCase()}`,
    `Site: ${clientName} | Shift Hours/Day: ${workHours} | Total OT: ${totalHrs} hrs`,
    company
  );

  autoTable(doc, {
    startY: 34,
    margin: { left: 10, right: 10 },
    theme: 'grid',
    headStyles: { fillColor: [30, 58, 138], textColor: 255, fontSize: 7.5 },
    bodyStyles: { fontSize: 7.3 },
    footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 7.8 },
    head: [['Sr', 'Code', 'Employee Name', 'Department', 'Designation', 'Fixed Basic+DA', 'Hourly Rate', 'Mult.', 'OT Hrs', 'OT Amt (Rs.)']],
    body: target.map((r, i) => [
      i + 1,
      r.employee.empCode,
      r.employee.name,
      r.employee.department,
      r.employee.designation,
      formatNumberIN(r.fixedBasic + r.fixedDa),
      ((r.fixedBasic + r.fixedDa) / (26 * workHours)).toFixed(2),
      `${r.employee.statutory.overtimeMultiplier || 2}x`,
      r.otHours,
      formatNumberIN(r.otAmount),
    ]),
    foot: [['', 'TOTAL', `${target.length} Employees`, '', '', '', '', '', totalHrs, rs(totalAmt)]],
    columnStyles: { 5: { halign: 'right' }, 6: { halign: 'right' }, 8: { halign: 'right' }, 9: { halign: 'right' } },
  });

  doc.save(`OT_Sheet_${monthKey}.pdf`);
}

export function exportAttendanceSheetPdf(
  rows: ComputedPayrollRow[],
  company: CompanyProfile,
  clientName: string,
  monthKey: string
) {
  const days = getDaysInMonth(monthKey);
  const dayHeaders = Array.from({ length: days }, (_, i) => String(i + 1));
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  drawPdfHeader(
    doc,
    `ATTENDANCE SHEET / MUSTER ROLL — ${getMonthLabel(monthKey).toUpperCase()}`,
    `Site: ${clientName} | P=Present, A=Absent, WO=Week Off, H=Holiday, L=Leave, HD=Half Day`,
    company
  );

  autoTable(doc, {
    startY: 34,
    margin: { left: 6, right: 6 },
    theme: 'grid',
    headStyles: { fillColor: [30, 58, 138], textColor: 255, fontSize: 5.5, cellPadding: 0.8, halign: 'center' },
    bodyStyles: { fontSize: 5.2, cellPadding: 0.8, halign: 'center' },
    head: [['Code', 'Name', ...dayHeaders, 'Paid', 'OT']],
    body: rows.map((r) => [
      r.employee.empCode,
      r.employee.name.slice(0, 18),
      ...Array.from({ length: days }, (_, d) => (r.attendance.dailyMarks?.[d] || 'P').toUpperCase()),
      r.paidDays,
      r.otHours,
    ]),
    columnStyles: { 1: { halign: 'left', cellWidth: 28 } },
  });

  doc.save(`Attendance_Sheet_${monthKey}.pdf`);
}

export function exportBonusSheetPdf(
  rows: ComputedPayrollRow[],
  company: CompanyProfile,
  clientName: string,
  monthKey: string
) {
  const totalBasicDa = rows.reduce((s, r) => s + r.earnedBasic + r.earnedDa, 0);
  const totalBonus = rows.reduce((s, r) => s + r.bonusAmount, 0);
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  drawPdfHeader(
    doc,
    `STATUTORY BONUS SHEET — ${getMonthLabel(monthKey).toUpperCase()}`,
    `Site: ${clientName} | Payment of Bonus Act Provision & Annualized Estimate`,
    company
  );

  autoTable(doc, {
    startY: 34,
    margin: { left: 10, right: 10 },
    theme: 'grid',
    headStyles: { fillColor: [30, 58, 138], textColor: 255, fontSize: 7.5 },
    bodyStyles: { fontSize: 7.3 },
    footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 7.8 },
    head: [['Sr', 'Code', 'Employee Name', 'Department', 'Designation', 'Paid Days', 'Earned Basic+DA', 'Bonus %', 'Monthly Bonus', 'Annual Est. (x12)']],
    body: rows.map((r, i) => [
      i + 1,
      r.employee.empCode,
      r.employee.name,
      r.employee.department,
      r.employee.designation,
      r.paidDays,
      formatNumberIN(r.earnedBasic + r.earnedDa),
      `${r.employee.statutory.bonusPercent ?? 8.33}%`,
      formatNumberIN(r.bonusAmount),
      formatNumberIN(r.bonusAmount * 12),
    ]),
    foot: [['', 'TOTAL', `${rows.length} Employees`, '', '', '', rs(totalBasicDa), '', rs(totalBonus), rs(totalBonus * 12)]],
    columnStyles: { 6: { halign: 'right' }, 8: { halign: 'right' }, 9: { halign: 'right' } },
  });

  doc.save(`Bonus_Sheet_${monthKey}.pdf`);
}

export function exportStateCompliancePackPdf(
  stateName: string,
  stateCode: string,
  authority: string,
  company: CompanyProfile,
  siteName: string,
  monthKey: string,
  forms: { title: string; subtitle: string; headers: string[]; rows: (string | number)[][]; orientation: 'portrait' | 'landscape' }[]
) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

  // Cover Page
  drawPdfHeader(
    doc,
    `${stateName.toUpperCase()} STATUTORY COMPLIANCE PACK — ${getMonthLabel(monthKey).toUpperCase()}`,
    `Authority: ${authority} | Site: ${siteName} | Total Forms: ${forms.length}`,
    company
  );
  autoTable(doc, {
    startY: 36,
    margin: { left: 10, right: 10 },
    theme: 'grid',
    headStyles: { fillColor: [30, 58, 138], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.4 },
    head: [['Sr', 'Compliance Register / Return', 'Applicable Act / Rule', 'Records']],
    body: forms.map((f, i) => [i + 1, f.title, f.subtitle, f.rows.length]),
  });

  // Individual Form Pages
  for (const f of forms) {
    doc.addPage('a4', f.orientation);
    const wide = f.headers.length > 20;
    drawPdfHeader(doc, f.title, `${f.subtitle} | ${siteName} | ${getMonthLabel(monthKey)}`, company);
    autoTable(doc, {
      startY: 34,
      margin: { left: wide ? 4 : 7, right: wide ? 4 : 7 },
      theme: 'grid',
      headStyles: {
        fillColor: [30, 58, 138],
        textColor: 255,
        fontSize: wide ? 4.5 : 6.6,
        cellPadding: wide ? 0.7 : 1.4,
      },
      bodyStyles: {
        fontSize: wide ? 4.4 : 6.3,
        cellPadding: wide ? 0.7 : 1.3,
      },
      head: [f.headers],
      body: f.rows,
    });
  }

  doc.save(`${stateCode}_Compliance_Pack_${monthKey}.pdf`);
}

