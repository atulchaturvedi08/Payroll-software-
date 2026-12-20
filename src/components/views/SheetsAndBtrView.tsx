import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  CalendarDays,
  Clock,
  FileDown,
  FileSpreadsheet,
  Gift,
  ReceiptIndianRupee,
  Table2,
  Upload,
} from 'lucide-react';
import { usePayroll } from '../../context/PayrollContext';
import type { BtrBankFormat, BtrExportOptions } from '../../types/payroll';
import { computeInvoiceTotals } from '../../utils/payrollEngine';
import { formatINR, getDaysInMonth, getMonthLabel } from '../../utils/formatters';
import {
  exportAttendanceSheetExcel,
  exportBonusSheetExcel,
  exportBtrCsv,
  exportBtrExcel,
  exportInvoiceExcel,
  exportOtSheetExcel,
  exportSalarySheetExcel,
  exportWagesSheetExcel,
  filterBtrRows,
} from '../../utils/excelExport';
import {
  exportAttendanceSheetPdf,
  exportBonusSheetPdf,
  exportBtrPdf,
  exportInvoicePdf,
  exportOtSheetPdf,
  exportSalarySheetPdf,
  exportWagesSheetPdf,
} from '../../utils/pdfExport';
import { PageHeader } from '../ui/PageHeader';
import { AttendanceUploadModal } from '../modals/AttendanceUploadModal';

type SheetTab = 'btr' | 'wages' | 'ot' | 'attendance' | 'bonus' | 'invoice';

const TABS: { id: SheetTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'btr', label: 'BTR (Bank Transfer)', icon: Banknote },
  { id: 'wages', label: 'Wages Sheet', icon: Table2 },
  { id: 'ot', label: 'OT Sheet', icon: Clock },
  { id: 'attendance', label: 'Attendance Sheet', icon: CalendarDays },
  { id: 'bonus', label: 'Bonus Sheet', icon: Gift },
  { id: 'invoice', label: 'Invoice', icon: ReceiptIndianRupee },
];

export const SheetsAndBtrView: React.FC = () => {
  const { state, payrollRows, totals, activeClient, setRoute, notify } = usePayroll();
  const [tab, setTab] = useState<SheetTab>('btr');
  const [showAttendanceUpload, setShowAttendanceUpload] = useState(false);

  const clientName = activeClient?.name || 'Selected Site';
  const monthLabel = getMonthLabel(state.selectedMonth);
  const monthDays = getDaysInMonth(state.selectedMonth);
  const workHours = state.company.workingHoursPerDay || 8;

  // BTR Configuration
  const [btrFormat, setBtrFormat] = useState<BtrBankFormat>('generic');
  const [debitAccountNo, setDebitAccountNo] = useState(state.company.bankAccount || '');
  const [paymentDate, setPaymentDate] = useState(
    `${state.selectedMonth}-${String(Math.min(7, monthDays)).padStart(2, '0')}`
  );
  const [narration, setNarration] = useState(`SALARY ${monthLabel.toUpperCase()}`);
  const [skipZeroNet, setSkipZeroNet] = useState(true);
  const [skipInvalidBank, setSkipInvalidBank] = useState(false);

  const btrOpts: BtrExportOptions = useMemo(
    () => ({
      format: btrFormat,
      debitAccountNo: debitAccountNo.trim() || state.company.bankAccount || '',
      paymentDate,
      narration: narration.trim() || `SALARY ${monthLabel.toUpperCase()}`,
      skipZeroNet,
      skipInvalidBank,
    }),
    [btrFormat, debitAccountNo, state.company.bankAccount, paymentDate, narration, monthLabel, skipZeroNet, skipInvalidBank]
  );

  const btrRows = useMemo(() => filterBtrRows(payrollRows, btrOpts), [payrollRows, btrOpts]);
  const btrTotal = useMemo(() => btrRows.reduce((s, r) => s + r.netPayable, 0), [btrRows]);
  const missingBankCount = useMemo(
    () =>
      payrollRows.filter((r) => !r.employee.bankAccount?.trim() || !r.employee.ifsc?.trim())
        .length,
    [payrollRows]
  );

  const otRows = useMemo(() => {
    const withOt = payrollRows.filter((r) => r.otHours > 0 || r.otAmount > 0);
    return withOt.length > 0 ? withOt : payrollRows;
  }, [payrollRows]);

  const inv = useMemo(
    () => computeInvoiceTotals(payrollRows, state.invoiceSettings),
    [payrollRows, state.invoiceSettings]
  );

  return (
    <div>
      <PageHeader
        title="BTR & All Sheets Download"
        meta={`${clientName} · ${monthLabel} · Create Bank Transfer Report, upload attendance & download any sheet or invoice`}
        actions={
          <button
            type="button"
            onClick={() => setShowAttendanceUpload(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-blue-900 bg-white px-3.5 py-2 text-xs font-semibold text-blue-900 hover:bg-blue-50"
          >
            <Upload className="h-4 w-4" />
            Upload Attendance Sheet
          </button>
        }
      />

      {/* Tabs */}
      <div className="mb-5 flex flex-wrap gap-1 border-b border-slate-200">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                active
                  ? 'border-blue-900 text-blue-900'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: BTR (Bank Transfer Report) */}
      {tab === 'btr' && (
        <div className="space-y-4">
          <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600">Bank Upload Format</span>
                <select
                  value={btrFormat}
                  onChange={(e) => setBtrFormat(e.target.value as BtrBankFormat)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-blue-900 focus:outline-none"
                >
                  <option value="generic">Generic NEFT / RTGS</option>
                  <option value="hdfc">HDFC Corporate Bank</option>
                  <option value="icici">ICICI Corporate Bank</option>
                  <option value="sbi">SBI CMP Bulk Upload</option>
                </select>
              </label>

              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600">Debit Account No</span>
                <input
                  value={debitAccountNo}
                  onChange={(e) => setDebitAccountNo(e.target.value)}
                  placeholder="Company Bank A/C"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-xs focus:border-blue-900 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600">Value / Payment Date</span>
                <input
                  type="date"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-xs focus:border-blue-900 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600">Narration / Remarks</span>
                <input
                  value={narration}
                  onChange={(e) => setNarration(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs focus:border-blue-900 focus:outline-none"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={skipZeroNet}
                    onChange={(e) => setSkipZeroNet(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-900"
                  />
                  Skip ₹0 net pay
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={skipInvalidBank}
                    onChange={(e) => setSkipInvalidBank(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-900"
                  />
                  Skip missing Bank A/C or IFSC
                </label>
                {missingBankCount > 0 && (
                  <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {missingBankCount} missing bank details
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={btrRows.length === 0}
                  onClick={() => {
                    exportBtrCsv(payrollRows, state.company, clientName, state.selectedMonth, btrOpts);
                    notify(`Downloaded BTR (${btrFormat.toUpperCase()}) CSV for bank upload.`);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
                >
                  <FileDown className="h-4 w-4 text-slate-500" />
                  Bank CSV
                </button>
                <button
                  type="button"
                  disabled={btrRows.length === 0}
                  onClick={() => {
                    exportBtrPdf(payrollRows, state.company, clientName, state.selectedMonth, btrOpts);
                    notify(`Downloaded BTR (${btrFormat.toUpperCase()}) PDF.`);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
                >
                  <FileDown className="h-4 w-4 text-slate-500" />
                  PDF
                </button>
                <button
                  type="button"
                  disabled={btrRows.length === 0}
                  onClick={() => {
                    exportBtrExcel(payrollRows, state.company, clientName, state.selectedMonth, btrOpts);
                    notify(`Downloaded BTR (${btrFormat.toUpperCase()}) Excel.`);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  Download BTR Excel
                </button>
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs">
              <span className="font-semibold text-slate-800">
                BTR Preview — {btrRows.length} Beneficiary Records
              </span>
              <span className="font-mono font-bold text-blue-900 tabular-nums">
                Total Transfer: {formatINR(btrTotal)}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5">Sr</th>
                    <th className="px-3 py-2.5">Emp Code</th>
                    <th className="px-3 py-2.5">Beneficiary Name</th>
                    <th className="px-3 py-2.5">Bank Name</th>
                    <th className="px-3 py-2.5">Account Number</th>
                    <th className="px-3 py-2.5">IFSC Code</th>
                    <th className="px-3 py-2.5 text-right">Net Payable</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {btrRows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center font-sans text-slate-500">
                        No eligible payout records for this site/month.
                      </td>
                    </tr>
                  ) : (
                    btrRows.map((r, i) => {
                      const badBank = !r.employee.bankAccount?.trim() || !r.employee.ifsc?.trim();
                      return (
                        <tr key={r.employee.id} className={badBank ? 'bg-amber-50/60' : 'hover:bg-slate-50'}>
                          <td className="px-3 py-2 text-slate-500">{i + 1}</td>
                          <td className="px-3 py-2">{r.employee.empCode}</td>
                          <td className="px-3 py-2 font-sans font-medium text-slate-900">{r.employee.name}</td>
                          <td className="px-3 py-2 font-sans text-slate-600">{r.employee.bankName || '—'}</td>
                          <td className="px-3 py-2">{r.employee.bankAccount || <span className="font-sans text-amber-700 font-semibold">MISSING</span>}</td>
                          <td className="px-3 py-2">{r.employee.ifsc?.toUpperCase() || <span className="font-sans text-amber-700 font-semibold">MISSING</span>}</td>
                          <td className="px-3 py-2 text-right font-bold text-blue-900">{formatINR(r.netPayable)}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: WAGES SHEET */}
      {tab === 'wages' && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Master Salary Sheet</h3>
              <p className="mt-1 text-xs text-slate-500">
                Complete site payroll including all customized & added Earning/Deduction heads, PF/ESIC/LWF, CTC & bank details.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2 rounded-md border border-slate-200 bg-slate-50 p-3 text-center font-mono text-xs tabular-nums">
              <div><div className="font-sans text-[10px] text-slate-500">Staff</div><strong>{totals.headcount}</strong></div>
              <div><div className="font-sans text-[10px] text-slate-500">Gross</div><strong>{formatINR(totals.grossWages)}</strong></div>
              <div><div className="font-sans text-[10px] text-slate-500">Net</div><strong className="text-blue-900">{formatINR(totals.netPayable)}</strong></div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  exportSalarySheetExcel(payrollRows, state.company, clientName, state.selectedMonth, state.payrollHeaders);
                  notify('Downloaded Master Salary Sheet Excel.');
                }}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <FileSpreadsheet className="h-4 w-4" /> Excel
              </button>
              <button
                type="button"
                onClick={() => {
                  exportSalarySheetPdf(payrollRows, state.company, clientName, state.selectedMonth);
                  notify('Downloaded Master Salary Sheet PDF.');
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <FileDown className="h-4 w-4" /> PDF
              </button>
              <button
                type="button"
                onClick={() => setRoute('salary-sheet')}
                className="inline-flex items-center gap-1 rounded-md px-3 py-2 text-xs font-semibold text-blue-900 hover:bg-blue-50"
              >
                Full View <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Form XVII — Wages Sheet (8 / Page)</h3>
              <p className="mt-1 text-xs text-slate-500">
                Statutory Register of Wages formatted strictly at 8 workmen per A4 landscape page with signature/thumb column.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2 rounded-md border border-slate-200 bg-slate-50 p-3 text-center font-mono text-xs tabular-nums">
              <div><div className="font-sans text-[10px] text-slate-500">Pages</div><strong>{Math.ceil(payrollRows.length / 8) || 1}</strong></div>
              <div><div className="font-sans text-[10px] text-slate-500">Paid Days</div><strong>{totals.paidDays}</strong></div>
              <div><div className="font-sans text-[10px] text-slate-500">Total Ded.</div><strong>{formatINR(totals.totalDeductions)}</strong></div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  exportWagesSheetExcel(payrollRows, state.company, clientName, state.selectedMonth);
                  notify('Downloaded Form XVII Wages Sheet Excel.');
                }}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <FileSpreadsheet className="h-4 w-4" /> Excel
              </button>
              <button
                type="button"
                onClick={() => {
                  exportWagesSheetPdf(payrollRows, state.company, activeClient, state.selectedMonth);
                  notify('Downloaded Form XVII Wages Sheet PDF.');
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <FileDown className="h-4 w-4" /> PDF
              </button>
              <button
                type="button"
                onClick={() => setRoute('wages-sheet')}
                className="inline-flex items-center gap-1 rounded-md px-3 py-2 text-xs font-semibold text-blue-900 hover:bg-blue-50"
              >
                Full View <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: OT SHEET */}
      {tab === 'ot' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3">
            <div className="text-xs text-slate-600 tabular-nums">
              OT Employees: <strong className="text-slate-900">{otRows.length}</strong> · Total OT Hours: <strong className="font-mono text-slate-900">{totals.otHours}h</strong> · Total OT Amount: <strong className="font-mono text-blue-900">{formatINR(totals.otAmount)}</strong>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  exportOtSheetPdf(payrollRows, state.company, clientName, state.selectedMonth);
                  notify('Downloaded OT Sheet PDF.');
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <FileDown className="h-4 w-4 text-slate-500" /> PDF
              </button>
              <button
                type="button"
                onClick={() => {
                  exportOtSheetExcel(payrollRows, state.company, clientName, state.selectedMonth);
                  notify('Downloaded OT Sheet Excel.');
                }}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <FileSpreadsheet className="h-4 w-4" /> Download OT Excel
              </button>
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5">Code</th>
                    <th className="px-3 py-2.5">Employee Name</th>
                    <th className="px-3 py-2.5">Department</th>
                    <th className="px-3 py-2.5 text-right">Fixed Basic+DA</th>
                    <th className="px-3 py-2.5 text-right">Hourly Rate</th>
                    <th className="px-3 py-2.5 text-center">Mult.</th>
                    <th className="px-3 py-2.5 text-right">OT Hrs</th>
                    <th className="px-3 py-2.5 text-right">OT Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {otRows.map((r) => (
                    <tr key={r.employee.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2">{r.employee.empCode}</td>
                      <td className="px-3 py-2 font-sans font-medium text-slate-900">{r.employee.name}</td>
                      <td className="px-3 py-2 font-sans text-slate-600">{r.employee.department}</td>
                      <td className="px-3 py-2 text-right">{formatINR(r.fixedBasic + r.fixedDa)}</td>
                      <td className="px-3 py-2 text-right">₹{((r.fixedBasic + r.fixedDa) / (26 * workHours)).toFixed(2)}</td>
                      <td className="px-3 py-2 text-center">{r.employee.statutory.overtimeMultiplier || 2}x</td>
                      <td className="px-3 py-2 text-right">{r.otHours}</td>
                      <td className="px-3 py-2 text-right font-bold text-blue-900">{formatINR(r.otAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ATTENDANCE SHEET */}
      {tab === 'attendance' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3">
            <div className="text-xs text-slate-600">
              Muster Roll ({monthDays} days) · Legend: <strong className="font-mono">P</strong> Present, <strong className="font-mono">A</strong> Absent, <strong className="font-mono">WO</strong> Week Off, <strong className="font-mono">H</strong> Holiday, <strong className="font-mono">L</strong> Leave, <strong className="font-mono">HD</strong> Half Day
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setShowAttendanceUpload(true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-blue-900 bg-white px-3 py-2 text-xs font-semibold text-blue-900 hover:bg-blue-50"
              >
                <Upload className="h-4 w-4" /> Upload Sheet
              </button>
              <button
                type="button"
                onClick={() => {
                  exportAttendanceSheetPdf(payrollRows, state.company, clientName, state.selectedMonth);
                  notify('Downloaded Attendance Sheet PDF.');
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <FileDown className="h-4 w-4 text-slate-500" /> PDF
              </button>
              <button
                type="button"
                onClick={() => {
                  exportAttendanceSheetExcel(payrollRows, state.company, clientName, state.selectedMonth);
                  notify('Downloaded Attendance Sheet Excel.');
                }}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <FileSpreadsheet className="h-4 w-4" /> Download Excel
              </button>
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            <div className="overflow-x-auto ledger-scroll">
              <table className="w-full text-left text-[10px]">
                <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                  <tr>
                    <th className="sticky left-0 z-10 bg-slate-50 border-r border-slate-200 px-2.5 py-2 min-w-[150px]">Employee</th>
                    {Array.from({ length: monthDays }, (_, d) => (
                      <th key={d} className="px-1 py-2 text-center font-mono w-7">{d + 1}</th>
                    ))}
                    <th className="px-2 py-2 text-right">Paid</th>
                    <th className="px-2 py-2 text-right">OT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {payrollRows.map((r) => (
                    <tr key={r.employee.id} className="hover:bg-slate-50">
                      <td className="sticky left-0 z-10 bg-white border-r border-slate-200 px-2.5 py-1.5 font-sans">
                        <div className="font-semibold text-slate-900 truncate max-w-[140px]">{r.employee.name}</div>
                        <div className="font-mono text-[9px] text-slate-500">{r.employee.empCode}</div>
                      </td>
                      {Array.from({ length: monthDays }, (_, d) => {
                        const mark = (r.attendance.dailyMarks?.[d] || 'P').toUpperCase();
                        const color =
                          mark === 'A'
                            ? 'text-red-700 font-bold'
                            : mark === 'WO' || mark === 'H'
                              ? 'text-blue-800'
                              : mark === 'HD'
                                ? 'text-amber-700 font-bold'
                                : 'text-emerald-700';
                        return (
                          <td key={d} className={`px-1 py-1.5 text-center ${color}`}>
                            {mark}
                          </td>
                        );
                      })}
                      <td className="px-2 py-1.5 text-right font-bold text-slate-900">{r.paidDays}</td>
                      <td className="px-2 py-1.5 text-right text-slate-600">{r.otHours}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: BONUS SHEET */}
      {tab === 'bonus' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3">
            <div className="text-xs text-slate-600 tabular-nums">
              Monthly Bonus Provision: <strong className="font-mono text-blue-900">{formatINR(totals.bonusAmount)}</strong> · Annualized Estimate (×12): <strong className="font-mono text-slate-900">{formatINR(totals.bonusAmount * 12)}</strong>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  exportBonusSheetPdf(payrollRows, state.company, clientName, state.selectedMonth);
                  notify('Downloaded Bonus Sheet PDF.');
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <FileDown className="h-4 w-4 text-slate-500" /> PDF
              </button>
              <button
                type="button"
                onClick={() => {
                  exportBonusSheetExcel(payrollRows, state.company, clientName, state.selectedMonth);
                  notify('Downloaded Bonus Sheet Excel.');
                }}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <FileSpreadsheet className="h-4 w-4" /> Download Bonus Excel
              </button>
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5">Code</th>
                    <th className="px-3 py-2.5">Employee Name</th>
                    <th className="px-3 py-2.5">Department</th>
                    <th className="px-3 py-2.5 text-center">Paid Days</th>
                    <th className="px-3 py-2.5 text-right">Earned Basic+DA</th>
                    <th className="px-3 py-2.5 text-center">Rate %</th>
                    <th className="px-3 py-2.5 text-right">Monthly Bonus</th>
                    <th className="px-3 py-2.5 text-right">Annual Est. (×12)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {payrollRows.map((r) => (
                    <tr key={r.employee.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2">{r.employee.empCode}</td>
                      <td className="px-3 py-2 font-sans font-medium text-slate-900">{r.employee.name}</td>
                      <td className="px-3 py-2 font-sans text-slate-600">{r.employee.department}</td>
                      <td className="px-3 py-2 text-center">{r.paidDays}</td>
                      <td className="px-3 py-2 text-right">{formatINR(r.earnedBasic + r.earnedDa)}</td>
                      <td className="px-3 py-2 text-center">{r.employee.statutory.bonusPercent ?? 8.33}%</td>
                      <td className="px-3 py-2 text-right font-bold text-blue-900">{formatINR(r.bonusAmount)}</td>
                      <td className="px-3 py-2 text-right text-slate-700">{formatINR(r.bonusAmount * 12)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: INVOICE QUICK DOWNLOAD */}
      {tab === 'invoice' && (
        <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                GST Tax Invoice — {activeClient?.principalEmployer || clientName}
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Invoice No: <span className="font-mono font-semibold text-slate-700">{state.invoiceSettings.invoiceNo}</span> · {monthLabel} · SAC {activeClient?.sacCode || '998513'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRoute('invoice')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-900 hover:underline"
            >
              Edit Invoice Settings <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 font-mono tabular-nums">
            <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
              <div className="font-sans text-[11px] text-slate-500">Gross Wages</div>
              <div className="mt-1 text-base font-bold text-slate-900">{formatINR(inv.grossWages)}</div>
            </div>
            <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
              <div className="font-sans text-[11px] text-slate-500">Reimbursable Statutory</div>
              <div className="mt-1 text-base font-bold text-slate-900">{formatINR(inv.statutorySubtotal)}</div>
            </div>
            <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
              <div className="font-sans text-[11px] text-slate-500">Service Charge + GST</div>
              <div className="mt-1 text-base font-bold text-slate-900">{formatINR(inv.serviceChargeAmount + inv.totalGst)}</div>
            </div>
            <div className="rounded-md border border-blue-200 bg-blue-50 p-3">
              <div className="font-sans text-[11px] text-blue-900 font-semibold">Grand Total</div>
              <div className="mt-1 text-base font-bold text-blue-950">{formatINR(inv.grandTotal)}</div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                exportInvoicePdf(payrollRows, state.company, activeClient, state.invoiceSettings, state.selectedMonth);
                notify('Downloaded GST Tax Invoice PDF.');
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <FileDown className="h-4 w-4 text-slate-500" />
              Download Invoice PDF
            </button>
            <button
              type="button"
              onClick={() => {
                exportInvoiceExcel(payrollRows, state.company, activeClient, state.invoiceSettings, state.selectedMonth);
                notify('Downloaded GST Tax Invoice Excel.');
              }}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Download Invoice Excel
            </button>
          </div>
        </div>
      )}

      {showAttendanceUpload && (
        <AttendanceUploadModal onClose={() => setShowAttendanceUpload(false)} />
      )}
    </div>
  );
};
