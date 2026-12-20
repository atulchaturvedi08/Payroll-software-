import React, { useMemo, useState } from 'react';
import { FileDown, FileSpreadsheet, Printer } from 'lucide-react';
import { usePayroll } from '../../context/PayrollContext';
import {
  formatDateIN,
  formatNumberIN,
  getDaysInMonth,
  getMonthLabel,
  maskAadhaar,
} from '../../utils/formatters';
import { exportComplianceFormExcel } from '../../utils/excelExport';
import { exportComplianceFormPdf } from '../../utils/pdfExport';
import { PageHeader } from '../ui/PageHeader';

type Jurisdiction = 'ALL' | 'CLRA' | 'EASE2017';

interface FormDef {
  id: string;
  code: string;
  title: string;
  rule: string;
  jurisdiction: 'CLRA' | 'EASE2017';
  orientation: 'portrait' | 'landscape';
}

const COMPLIANCE_FORMS: FormDef[] = [
  { id: 'XII', code: 'Form XII', title: 'Register of Contractors', rule: 'CLRA Rule 74 (Haryana & Central)', jurisdiction: 'CLRA', orientation: 'landscape' },
  { id: 'XIII', code: 'Form XIII', title: 'Register of Workmen Employed by Contractor', rule: 'CLRA Rule 75 (Haryana & Central)', jurisdiction: 'CLRA', orientation: 'landscape' },
  { id: 'XIV', code: 'Form XIV', title: 'Employment Card Register', rule: 'CLRA Rule 76 (Haryana & Central)', jurisdiction: 'CLRA', orientation: 'landscape' },
  { id: 'XV', code: 'Form XV', title: 'Service Certificate Register', rule: 'CLRA Rule 77 (Haryana & Central)', jurisdiction: 'CLRA', orientation: 'landscape' },
  { id: 'XVI', code: 'Form XVI', title: 'Muster Roll (Daily Attendance)', rule: 'CLRA Rule 78(1)(a)(i)', jurisdiction: 'CLRA', orientation: 'landscape' },
  { id: 'XVII', code: 'Form XVII', title: 'Register of Wages', rule: 'CLRA Rule 78(1)(a)(i)', jurisdiction: 'CLRA', orientation: 'landscape' },
  { id: 'XVIII', code: 'Form XVIII', title: 'Register of Wages-cum-Muster Roll', rule: 'CLRA Rule 78(1)(a)(i)', jurisdiction: 'CLRA', orientation: 'landscape' },
  { id: 'XIX', code: 'Form XIX', title: 'Wage Slip Register', rule: 'CLRA Rule 78(1)(b)', jurisdiction: 'CLRA', orientation: 'landscape' },
  { id: 'XX', code: 'Form XX', title: 'Register of Deductions for Damage or Loss', rule: 'CLRA Rule 78(1)(a)(ii)', jurisdiction: 'CLRA', orientation: 'landscape' },
  { id: 'XXI', code: 'Form XXI', title: 'Register of Fines', rule: 'CLRA Rule 78(1)(a)(ii)', jurisdiction: 'CLRA', orientation: 'landscape' },
  { id: 'XXII', code: 'Form XXII', title: 'Register of Advances', rule: 'CLRA Rule 78(1)(a)(ii)', jurisdiction: 'CLRA', orientation: 'landscape' },
  { id: 'XXIII', code: 'Form XXIII', title: 'Register of Overtime', rule: 'CLRA Rule 78(1)(a)(iii)', jurisdiction: 'CLRA', orientation: 'landscape' },
  { id: 'XXIV', code: 'Form XXIV', title: 'Half-Yearly Return of Contractor', rule: 'CLRA Rule 82(1)', jurisdiction: 'CLRA', orientation: 'portrait' },
  { id: 'XXV', code: 'Form XXV', title: 'Annual Return of Principal Employer', rule: 'CLRA Rule 82(2)', jurisdiction: 'CLRA', orientation: 'portrait' },
  { id: 'EASE_A', code: 'Central Form A', title: 'Employee Register', rule: 'Ease of Compliance Rules, 2017', jurisdiction: 'EASE2017', orientation: 'landscape' },
  { id: 'EASE_B', code: 'Central Form B', title: 'Wage Register', rule: 'Ease of Compliance Rules, 2017', jurisdiction: 'EASE2017', orientation: 'landscape' },
  { id: 'EASE_C', code: 'Central Form C', title: 'Register of Loan / Recoveries', rule: 'Ease of Compliance Rules, 2017', jurisdiction: 'EASE2017', orientation: 'landscape' },
  { id: 'EASE_D', code: 'Central Form D', title: 'Attendance Register', rule: 'Ease of Compliance Rules, 2017', jurisdiction: 'EASE2017', orientation: 'landscape' },
];

export const ComplianceFormsView: React.FC = () => {
  const { state, payrollRows, totals, activeClient, notify } = usePayroll();
  const [filter, setFilter] = useState<Jurisdiction>('ALL');
  const [selectedId, setSelectedId] = useState<string>('XIII');

  const visibleForms = useMemo(() => {
    if (filter === 'ALL') return COMPLIANCE_FORMS;
    return COMPLIANCE_FORMS.filter((f) => f.jurisdiction === filter);
  }, [filter]);

  const currentForm =
    COMPLIANCE_FORMS.find((f) => f.id === selectedId) || COMPLIANCE_FORMS[0];
  const monthLabel = getMonthLabel(state.selectedMonth);
  const monthDays = getDaysInMonth(state.selectedMonth);

  const built = useMemo((): { headers: string[]; rows: (string | number)[][] } => {
    switch (currentForm.id) {
      case 'XII':
        return {
          headers: ['Sr', 'Contractor Name', 'Address', 'License No', 'Nature of Work', 'Principal Employer', 'Contract Period', 'Max Workmen'],
          rows: state.clients.map((c, i) => [
            i + 1,
            state.company.name,
            `${state.company.address}, ${state.company.city}`,
            state.company.clraLicenseNo,
            'Contract Manpower Supply',
            c.principalEmployer,
            c.contractPeriod,
            state.employees.filter((e) => e.clientSiteId === c.id).length,
          ]),
        };

      case 'XIII':
      case 'EASE_A':
        return {
          headers: ['Sr', 'Emp Code', 'Name', 'Father/Husband', 'Gender', 'DOB', 'Designation', 'Skill', 'DOJ', 'UAN', 'ESIC IP', 'Aadhaar', 'PAN', 'Status'],
          rows: payrollRows.map((r, i) => [
            i + 1,
            r.employee.empCode,
            r.employee.name,
            r.employee.fatherOrHusbandName,
            r.employee.gender,
            formatDateIN(r.employee.dob),
            r.employee.designation,
            r.employee.skillCategory,
            formatDateIN(r.employee.doj),
            r.employee.uan || '—',
            r.employee.esicIp || '—',
            maskAadhaar(r.employee.aadhaar),
            r.employee.pan || '—',
            r.employee.status,
          ]),
        };

      case 'XIV':
        return {
          headers: ['Sr', 'Card No', 'Worker Name', 'Designation', 'Site / Location', 'Rate Type', 'Monthly Equiv. Rate', 'Wage Period', 'DOJ'],
          rows: payrollRows.map((r, i) => [
            i + 1,
            r.employee.empCode,
            r.employee.name,
            r.employee.designation,
            state.clients.find((c) => c.id === r.employee.clientSiteId)?.name || '—',
            r.employee.rateType,
            formatNumberIN(r.fixedGross),
            monthLabel,
            formatDateIN(r.employee.doj),
          ]),
        };

      case 'XV':
        return {
          headers: ['Sr', 'Emp Code', 'Name', 'Nature of Work', 'DOJ', 'DOE / Status', 'Last Monthly Gross', 'Conduct / Remarks'],
          rows: payrollRows.map((r, i) => [
            i + 1,
            r.employee.empCode,
            r.employee.name,
            r.employee.designation,
            formatDateIN(r.employee.doj),
            r.employee.doe ? formatDateIN(r.employee.doe) : r.employee.status,
            formatNumberIN(r.fixedGross),
            'Satisfactory',
          ]),
        };

      case 'XVI':
      case 'EASE_D': {
        const dayHeaders = Array.from({ length: Math.min(monthDays, 15) }, (_, idx) => String(idx + 1));
        return {
          headers: ['Sr', 'Code', 'Name', 'Desig', ...dayHeaders, 'Total Paid', 'NCP', 'OT Hrs'],
          rows: payrollRows.map((r, i) => {
            const marks = r.attendance.dailyMarks || [];
            return [
              i + 1,
              r.employee.empCode,
              r.employee.name,
              r.employee.designation,
              ...dayHeaders.map((_, idx) => marks[idx] || 'P'),
              r.paidDays,
              r.ncpDays,
              r.otHours,
            ];
          }),
        };
      }

      case 'XVII':
      case 'XVIII':
      case 'EASE_B':
        return {
          headers: ['Sr', 'Code', 'Name', 'Days', 'Rate', 'Basic', 'DA', 'HRA+Oth', 'OT Amt', 'Gross', 'PF EE', 'ESIC EE', 'LWF EE', 'Adv/Oth', 'Net Paid', 'Payment Date'],
          rows: payrollRows.map((r, i) => [
            i + 1,
            r.employee.empCode,
            r.employee.name,
            r.paidDays,
            formatNumberIN(r.effectiveDailyRate),
            formatNumberIN(r.earnedBasic),
            formatNumberIN(r.earnedDa),
            formatNumberIN(r.earnedHra + r.earnedConveyance + r.earnedOther),
            formatNumberIN(r.otAmount),
            formatNumberIN(r.grossWages),
            formatNumberIN(r.pfEmployee),
            formatNumberIN(r.esicEmployee),
            formatNumberIN(r.lwfEmployee),
            formatNumberIN(r.advance + r.fine + r.damageLoss + r.tds),
            formatNumberIN(r.netPayable),
            formatDateIN(r.attendance.paymentDate),
          ]),
        };

      case 'XIX':
        return {
          headers: ['Sr', 'Code', 'Name', 'Days Worked', 'Gross Wages', 'Total Deductions', 'Net Payable', 'Payment Mode', 'Slip Issued Date'],
          rows: payrollRows.map((r, i) => [
            i + 1,
            r.employee.empCode,
            r.employee.name,
            r.paidDays,
            formatNumberIN(r.grossWages),
            formatNumberIN(r.totalDeductions),
            formatNumberIN(r.netPayable),
            r.attendance.paymentMode,
            formatDateIN(r.attendance.paymentDate),
          ]),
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
            : [[1, '—', 'NIL — No damage/loss deductions recorded for this period', '—', '—', 0, '—', '—', '—']],
        };
      }

      case 'XXI': {
        const fines = payrollRows.filter((r) => r.fine > 0);
        return {
          headers: ['Sr', 'Code', 'Name', 'Designation', 'Act / Omission for Fine', 'Date of Offence', 'Fine Amount', 'Realised Date'],
          rows: fines.length
            ? fines.map((r, i) => [
                i + 1,
                r.employee.empCode,
                r.employee.name,
                r.employee.designation,
                r.attendance.remarks || 'Safety / Late Entry Rule',
                monthLabel,
                formatNumberIN(r.fine),
                formatDateIN(r.attendance.paymentDate),
              ])
            : [[1, '—', 'NIL — No fines imposed during this wage period', '—', '—', '—', 0, '—']],
        };
      }

      case 'XXII':
      case 'EASE_C': {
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
            : [[1, '—', 'NIL — No advances/loans recovered this month', '—', 0, '—', '—', '—', 0]],
        };
      }

      case 'XXIII': {
        const ot = payrollRows.filter((r) => r.otHours > 0);
        return {
          headers: ['Sr', 'Code', 'Name', 'Designation', 'Normal Rate/Day', 'OT Hours', 'OT Multiplier', 'OT Earnings (INR)', 'Paid On'],
          rows: ot.map((r, i) => [
            i + 1,
            r.employee.empCode,
            r.employee.name,
            r.employee.designation,
            formatNumberIN(r.effectiveDailyRate),
            r.otHours,
            `${r.employee.statutory.overtimeMultiplier}×`,
            formatNumberIN(r.otAmount),
            formatDateIN(r.attendance.paymentDate),
          ]),
        };
      }

      case 'XXIV':
        return {
          headers: ['Particulars (Form XXIV — Half-Yearly Contractor Return)', 'Value'],
          rows: [
            ['Name & Address of Contractor', `${state.company.name}, ${state.company.address}, ${state.company.city}`],
            ['CLRA License Number & Validity', `${state.company.clraLicenseNo} (Valid till ${formatDateIN(state.company.clraValidTill)})`],
            ['Principal Employer', activeClient?.principalEmployer || 'All Client Sites'],
            ['Return Period', monthLabel],
            ['Maximum Contract Labour Employed', totals.headcount],
            ['Total Man-Days Worked', totals.paidDays],
            ['Total Overtime Hours', totals.otHours],
            ['Total Gross Wages Paid', `₹${formatNumberIN(totals.grossWages)}`],
            ['Total EPF Contribution (EE + ER)', `₹${formatNumberIN(totals.pfTotalChallan)}`],
            ['Total ESIC Contribution (EE + ER)', `₹${formatNumberIN(totals.esicTotal)}`],
            ['Total Haryana LWF (EE + ER)', `₹${formatNumberIN(totals.lwfTotal)}`],
            ['Canteen / Rest Room / Drinking Water / First Aid', 'Provided at Site'],
          ],
        };

      case 'XXV':
      default:
        return {
          headers: ['Particulars (Form XXV — Annual Principal Employer Return)', 'Value'],
          rows: [
            ['Principal Employer Name', activeClient?.principalEmployer || state.clients[0]?.principalEmployer || '—'],
            ['Contractor Name', state.company.name],
            ['Work Order / Contract Ref', activeClient?.workOrderNo || 'Multiple Work Orders'],
            ['Contract Period', activeClient?.contractPeriod || 'FY 2026-27'],
            ['Average Daily Strength', totals.headcount],
            ['Monthly Man-Days', totals.paidDays],
            ['Total Wages Disbursed (Sample Month)', `₹${formatNumberIN(totals.grossWages)}`],
            ['Net Wages Paid (Bank Transfer)', `₹${formatNumberIN(totals.netPayable)}`],
            ['Statutory Deductions Complied', `PF: ₹${formatNumberIN(totals.pfEmployee)} · ESIC: ₹${formatNumberIN(totals.esicEmployee)} · LWF: ₹${formatNumberIN(totals.lwfEmployee)}`],
          ],
        };
    }
  }, [currentForm.id, payrollRows, state.clients, state.company, state.employees, monthLabel, monthDays, activeClient, totals]);

  return (
    <div>
      <PageHeader
        title="Statutory Compliance Forms Library"
        meta="18 auto-populated Haryana & Central Government forms (CLRA Forms XII–XXV + Ease of Compliance 2017 Forms A–D)"
        actions={
          <>
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <Printer className="h-4 w-4 text-slate-500" /> Print
            </button>
            <button
              onClick={() => {
                exportComplianceFormPdf(
                  `${currentForm.code} — ${currentForm.title}`,
                  `${currentForm.rule} | ${monthLabel} | ${activeClient?.principalEmployer || 'All Client Sites'}`,
                  built.headers,
                  built.rows,
                  state.company,
                  `${currentForm.code.replace(/\s+/g, '_')}_${state.selectedMonth}`,
                  currentForm.orientation
                );
                notify(`Downloaded ${currentForm.code} PDF.`);
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <FileDown className="h-4 w-4 text-slate-500" /> PDF
            </button>
            <button
              onClick={() => {
                exportComplianceFormExcel(
                  `${currentForm.code} — ${currentForm.title}`,
                  `${currentForm.rule} | ${state.company.name} | ${monthLabel}`,
                  built.headers,
                  built.rows,
                  `${currentForm.code.replace(/\s+/g, '_')}_${state.selectedMonth}`
                );
                notify(`Downloaded ${currentForm.code} Excel.`);
              }}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <FileSpreadsheet className="h-4 w-4" /> Excel
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Form Picker Sidebar */}
        <div className="no-print lg:col-span-4">
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <div className="mb-3 flex rounded-md border border-slate-200 bg-slate-50 p-0.5">
              {[
                { id: 'ALL', label: 'All (18)' },
                { id: 'CLRA', label: 'CLRA HR/Cen' },
                { id: 'EASE2017', label: 'Ease 2017' },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setFilter(t.id as Jurisdiction)}
                  className={`flex-1 rounded py-1.5 text-[11px] font-semibold transition-colors ${
                    filter === t.id
                      ? 'bg-blue-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="max-h-[600px] overflow-y-auto space-y-0.5">
              {visibleForms.map((f) => {
                const active = f.id === selectedId;
                return (
                  <button
                    key={f.id}
                    onClick={() => setSelectedId(f.id)}
                    className={`flex w-full items-start justify-between rounded-md px-3 py-2 text-left transition-colors ${
                      active
                        ? 'bg-blue-900 text-white'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-semibold">
                        {f.code} · {f.title}
                      </div>
                      <div
                        className={`text-[10.5px] ${
                          active ? 'text-blue-200' : 'text-slate-500'
                        }`}
                      >
                        {f.rule}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Live Form Render */}
        <div className="lg:col-span-8">
          <div className="rounded-lg border border-slate-200 bg-white p-5 print-reset">
            <div className="mb-4 border-b-2 border-slate-800 pb-3">
              <div className="font-display text-base font-bold text-slate-900">
                {currentForm.code} — {currentForm.title}
              </div>
              <div className="mt-0.5 text-xs text-slate-600">
                {currentForm.rule} · {monthLabel} · Principal Employer:{' '}
                <strong>{activeClient?.principalEmployer || 'All Client Sites'}</strong>
              </div>
              <div className="font-mono text-[11px] text-slate-500 mt-0.5">
                Contractor: {state.company.name} · CLRA Lic: {state.company.clraLicenseNo} · PF: {state.company.pfCode}
              </div>
            </div>

            <div className="overflow-x-auto ledger-scroll">
              <table className="w-full border-collapse border border-slate-300 text-[11px]">
                <thead>
                  <tr className="bg-slate-100 font-semibold text-slate-800">
                    {built.headers.map((h) => (
                      <th
                        key={h}
                        className="border border-slate-300 px-2 py-2 text-left whitespace-nowrap"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {built.rows.map((row, ri) => (
                    <tr key={ri} className="hover:bg-slate-50">
                      {row.map((cell, ci) => (
                        <td
                          key={ci}
                          className="border border-slate-200 px-2 py-1.5 text-slate-800 whitespace-nowrap font-mono tabular-nums first:font-sans"
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-6 flex items-center justify-between text-[11px] text-slate-600">
              <span>Preserved under CLRA Rules (minimum 3 years)</span>
              <span>Authorized Signatory: <strong>{state.company.signatoryName}</strong></span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
