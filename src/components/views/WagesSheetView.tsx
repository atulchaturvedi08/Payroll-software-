import React, { useMemo, useState } from 'react';
import { FileDown, FileSpreadsheet, Printer } from 'lucide-react';
import { usePayroll } from '../../context/PayrollContext';
import { ComputedPayrollRow } from '../../types/payroll';
import { aggregatePayrollTotals } from '../../utils/payrollEngine';
import {
  formatDateIN,
  formatINR,
  formatNumberIN,
  getMonthLabel,
} from '../../utils/formatters';
import { exportWagesSheetPdf } from '../../utils/pdfExport';
import { exportWagesSheetExcel } from '../../utils/excelExport';
import { PageHeader } from '../ui/PageHeader';

export const WagesSheetView: React.FC = () => {
  const { state, payrollRows, totals, activeClient, notify } = usePayroll();
  const [selectedPage, setSelectedPage] = useState<'ALL' | number>('ALL');

  const pages: ComputedPayrollRow[][] = useMemo(() => {
    const out: ComputedPayrollRow[][] = [];
    for (let i = 0; i < payrollRows.length; i += 8) {
      out.push(payrollRows.slice(i, i + 8));
    }
    return out;
  }, [payrollRows]);

  const displayedPages =
    selectedPage === 'ALL'
      ? pages.map((chunk, i) => ({ chunk, pageIndex: i }))
      : [{ chunk: pages[selectedPage] || [], pageIndex: selectedPage }];

  return (
    <div>
      <PageHeader
        title="Wages Sheet — 8 Employees per Page (Form XVII)"
        meta={`Rule 78(1)(a)(i) · ${payrollRows.length} employees strictly paginated across ${pages.length} A4 landscape page${pages.length !== 1 ? 's' : ''}`}
        actions={
          <>
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <Printer className="h-4 w-4 text-slate-500" />
              Print A4 Landscape
            </button>
            <button
              onClick={() => {
                exportWagesSheetExcel(
                  payrollRows,
                  state.company,
                  activeClient?.name || 'All Client Sites',
                  state.selectedMonth
                );
                notify('Downloaded Form XVII Wages Sheet (8/page) Excel.');
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-4 w-4 text-slate-500" />
              Excel
            </button>
            <button
              onClick={() => {
                exportWagesSheetPdf(
                  payrollRows,
                  state.company,
                  activeClient,
                  state.selectedMonth
                );
                notify(`Downloaded Wages Sheet PDF (${pages.length} pages, 8/page).`);
              }}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <FileDown className="h-4 w-4" />
              Download PDF (8/pg)
            </button>
          </>
        }
      />

      {/* Page Selector Bar */}
      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setSelectedPage('ALL')}
            className={`rounded px-3 py-1.5 text-xs font-semibold transition-colors ${
              selectedPage === 'ALL'
                ? 'bg-blue-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            All Pages ({pages.length})
          </button>
          {pages.map((chunk, i) => (
            <button
              key={i}
              onClick={() => setSelectedPage(i)}
              className={`rounded px-3 py-1.5 text-xs font-semibold transition-colors tabular-nums ${
                selectedPage === i
                  ? 'bg-blue-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Page {i + 1} ({chunk.length} emp)
            </button>
          ))}
        </div>
        <div className="text-xs text-slate-500">
          Each printed sheet holds exactly 8 rows with page subtotal &amp; signature block
        </div>
      </div>

      {/* Paginated A4 Landscape Sheets */}
      <div className="space-y-6">
        {displayedPages.map(({ chunk, pageIndex }) => {
          const pt = aggregatePayrollTotals(chunk);
          const isLastPage = pageIndex === pages.length - 1;
          return (
            <div key={pageIndex} className="a4-preview-landscape print-page-landscape mx-auto p-4 sm:p-5">
              {/* Official Form XVII Header */}
              <div className="mb-3 flex flex-wrap items-start justify-between gap-3 border-b-2 border-slate-800 pb-2.5">
                <div>
                  <div className="font-display text-sm font-bold text-slate-900">
                    FORM XVII — REGISTER OF WAGES <span className="font-normal text-xs text-slate-600">(Rule 78(1)(a)(i), CLRA Central &amp; Haryana Rules)</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-700">
                    Contractor: <strong>{state.company.name}</strong> · License: <span className="font-mono">{state.company.clraLicenseNo}</span>
                  </div>
                  <div className="text-[11px] text-slate-600">
                    Principal Employer: <strong>{activeClient?.principalEmployer || 'All Client Sites'}</strong> · PF: <span className="font-mono">{state.company.pfCode}</span> · ESIC: <span className="font-mono">{state.company.esicCode}</span>
                  </div>
                </div>
                <div className="text-right text-[11px]">
                  <div className="font-display font-bold text-blue-900">
                    Wage Period: {getMonthLabel(state.selectedMonth)}
                  </div>
                  <div className="font-mono font-semibold text-slate-700 mt-0.5">
                    Page {pageIndex + 1} of {pages.length} (Rows {pageIndex * 8 + 1}–{pageIndex * 8 + chunk.length})
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse border border-slate-400 text-[10.5px]">
                  <thead>
                    <tr className="bg-slate-100 text-slate-800 font-semibold">
                      <th className="border border-slate-400 px-1.5 py-2 text-center w-8">Sr</th>
                      <th className="border border-slate-400 px-2 py-2 text-left min-w-[140px]">Code / Name of Workman</th>
                      <th className="border border-slate-400 px-2 py-2 text-left min-w-[110px]">Designation / Skill</th>
                      <th className="border border-slate-400 px-1.5 py-2 text-center">Days</th>
                      <th className="border border-slate-400 px-1.5 py-2 text-right">Daily Rate</th>
                      <th className="border border-slate-400 px-1.5 py-2 text-right">Basic</th>
                      <th className="border border-slate-400 px-1.5 py-2 text-right">DA</th>
                      <th className="border border-slate-400 px-1.5 py-2 text-right">HRA+Oth</th>
                      <th className="border border-slate-400 px-1.5 py-2 text-right">OT</th>
                      <th className="border border-slate-400 px-2 py-2 text-right bg-slate-200/60">Total Gross</th>
                      <th className="border border-slate-400 px-1.5 py-2 text-right">PF EE</th>
                      <th className="border border-slate-400 px-1.5 py-2 text-right">ESIC EE</th>
                      <th className="border border-slate-400 px-1.5 py-2 text-right">LWF EE</th>
                      <th className="border border-slate-400 px-1.5 py-2 text-right">Oth Ded</th>
                      <th className="border border-slate-400 px-1.5 py-2 text-right">Tot Ded</th>
                      <th className="border border-slate-400 px-2 py-2 text-right bg-blue-50 text-blue-950">Net Paid</th>
                      <th className="border border-slate-400 px-2 py-2 text-center min-w-[140px]">Signature / Thumb Imp.</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono tabular-nums">
                    {chunk.map((r, idx) => (
                      <tr key={r.employee.id} className="h-[58px]">
                        <td className="border border-slate-300 px-1.5 py-2 text-center">{pageIndex * 8 + idx + 1}</td>
                        <td className="border border-slate-300 px-2 py-2 font-sans">
                          <div className="font-semibold text-slate-900">{r.employee.name}</div>
                          <div className="font-mono text-[9.5px] text-slate-500">
                            {r.employee.empCode} · UAN {r.employee.uan || '—'}
                          </div>
                        </td>
                        <td className="border border-slate-300 px-2 py-2 font-sans text-[10px]">
                          <div className="text-slate-800">{r.employee.designation}</div>
                          <div className="text-slate-500">{r.employee.skillCategory}</div>
                        </td>
                        <td className="border border-slate-300 px-1.5 py-2 text-center">{r.paidDays}</td>
                        <td className="border border-slate-300 px-1.5 py-2 text-right">{formatNumberIN(r.effectiveDailyRate)}</td>
                        <td className="border border-slate-300 px-1.5 py-2 text-right">{formatNumberIN(r.earnedBasic)}</td>
                        <td className="border border-slate-300 px-1.5 py-2 text-right">{formatNumberIN(r.earnedDa)}</td>
                        <td className="border border-slate-300 px-1.5 py-2 text-right">{formatNumberIN(r.earnedHra + r.earnedConveyance + r.earnedOther)}</td>
                        <td className="border border-slate-300 px-1.5 py-2 text-right">
                          {r.otHours}h<br />{formatNumberIN(r.otAmount)}
                        </td>
                        <td className="border border-slate-300 px-2 py-2 text-right font-semibold bg-slate-50">
                          {formatNumberIN(r.grossWages)}
                        </td>
                        <td className="border border-slate-300 px-1.5 py-2 text-right">{formatNumberIN(r.pfEmployee)}</td>
                        <td className="border border-slate-300 px-1.5 py-2 text-right">{formatNumberIN(r.esicEmployee)}</td>
                        <td className="border border-slate-300 px-1.5 py-2 text-right">{formatNumberIN(r.lwfEmployee)}</td>
                        <td className="border border-slate-300 px-1.5 py-2 text-right">
                          {formatNumberIN(r.advance + r.fine + r.damageLoss + r.tds + r.otherDeduction)}
                        </td>
                        <td className="border border-slate-300 px-1.5 py-2 text-right">{formatNumberIN(r.totalDeductions)}</td>
                        <td className="border border-slate-300 px-2 py-2 text-right font-bold bg-blue-50/50 text-blue-950">
                          {formatNumberIN(r.netPayable)}
                        </td>
                        <td className="border border-slate-300 px-2 py-2 text-center align-bottom text-[9px] text-slate-400">
                          __________________
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="font-mono font-bold tabular-nums">
                    <tr className="bg-slate-100 text-slate-900">
                      <td className="border border-slate-400 px-1.5 py-2" colSpan={3}>
                        Page {pageIndex + 1} Subtotal ({chunk.length} workers)
                      </td>
                      <td className="border border-slate-400 px-1.5 py-2 text-center">{pt.paidDays}</td>
                      <td className="border border-slate-400 px-1.5 py-2" />
                      <td className="border border-slate-400 px-1.5 py-2 text-right">{formatNumberIN(pt.earnedBasic)}</td>
                      <td className="border border-slate-400 px-1.5 py-2 text-right">{formatNumberIN(pt.earnedDa)}</td>
                      <td className="border border-slate-400 px-1.5 py-2 text-right">{formatNumberIN(pt.earnedHra + pt.earnedConveyance + pt.earnedOther)}</td>
                      <td className="border border-slate-400 px-1.5 py-2 text-right">{pt.otHours}h</td>
                      <td className="border border-slate-400 px-2 py-2 text-right">{formatINR(pt.grossWages)}</td>
                      <td className="border border-slate-400 px-1.5 py-2 text-right">{formatNumberIN(pt.pfEmployee)}</td>
                      <td className="border border-slate-400 px-1.5 py-2 text-right">{formatNumberIN(pt.esicEmployee)}</td>
                      <td className="border border-slate-400 px-1.5 py-2 text-right">{formatNumberIN(pt.lwfEmployee)}</td>
                      <td className="border border-slate-400 px-1.5 py-2 text-right">{formatNumberIN(pt.advance + pt.fine + pt.damageLoss + pt.tds + pt.otherDeduction)}</td>
                      <td className="border border-slate-400 px-1.5 py-2 text-right">{formatNumberIN(pt.totalDeductions)}</td>
                      <td className="border border-slate-400 px-2 py-2 text-right">{formatINR(pt.netPayable)}</td>
                      <td className="border border-slate-400 px-2 py-2" />
                    </tr>
                    {isLastPage && (
                      <tr className="bg-blue-100 text-blue-950">
                        <td className="border border-slate-400 px-1.5 py-2" colSpan={3}>
                          GRAND TOTAL ({totals.headcount} workers)
                        </td>
                        <td className="border border-slate-400 px-1.5 py-2 text-center">{totals.paidDays}</td>
                        <td className="border border-slate-400 px-1.5 py-2" />
                        <td className="border border-slate-400 px-1.5 py-2 text-right">{formatNumberIN(totals.earnedBasic)}</td>
                        <td className="border border-slate-400 px-1.5 py-2 text-right">{formatNumberIN(totals.earnedDa)}</td>
                        <td className="border border-slate-400 px-1.5 py-2 text-right">{formatNumberIN(totals.earnedHra + totals.earnedConveyance + totals.earnedOther)}</td>
                        <td className="border border-slate-400 px-1.5 py-2 text-right">{totals.otHours}h</td>
                        <td className="border border-slate-400 px-2 py-2 text-right">{formatINR(totals.grossWages)}</td>
                        <td className="border border-slate-400 px-1.5 py-2 text-right">{formatNumberIN(totals.pfEmployee)}</td>
                        <td className="border border-slate-400 px-1.5 py-2 text-right">{formatNumberIN(totals.esicEmployee)}</td>
                        <td className="border border-slate-400 px-1.5 py-2 text-right">{formatNumberIN(totals.lwfEmployee)}</td>
                        <td className="border border-slate-400 px-1.5 py-2 text-right">{formatNumberIN(totals.advance + totals.fine + totals.damageLoss + totals.tds + totals.otherDeduction)}</td>
                        <td className="border border-slate-400 px-1.5 py-2 text-right">{formatNumberIN(totals.totalDeductions)}</td>
                        <td className="border border-slate-400 px-2 py-2 text-right">{formatINR(totals.netPayable)}</td>
                        <td className="border border-slate-400 px-2 py-2" />
                      </tr>
                    )}
                  </tfoot>
                </table>
              </div>

              <div className="mt-6 flex items-end justify-between text-[10px] text-slate-600">
                <div>Signature of Contractor / Authorized Rep: <strong>{state.company.signatoryName}</strong></div>
                <div>Signature of Principal Employer Representative</div>
                <div className="font-mono">Date of Payment: {formatDateIN(chunk[0]?.attendance.paymentDate)}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
