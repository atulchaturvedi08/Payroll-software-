import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileDown,
  FileSpreadsheet,
  Printer,
} from 'lucide-react';
import { usePayroll } from '../../context/PayrollContext';
import { formatINR, getMonthLabel } from '../../utils/formatters';
import {
  exportDeptSummaryExcel,
  exportRateSummaryExcel,
} from '../../utils/excelExport';
import {
  exportDeptSummaryPdf,
  exportRateSummaryPdf,
} from '../../utils/pdfExport';
import { PageHeader } from '../ui/PageHeader';

interface SummaryViewProps {
  mode: 'dept' | 'rate';
}

export const SummaryView: React.FC<SummaryViewProps> = ({ mode }) => {
  const { state, departmentSummary, rateSummary, totals, notify } = usePayroll();
  const monthLabel = getMonthLabel(state.selectedMonth);

  if (mode === 'dept') {
    return (
      <div>
        <PageHeader
          title="Department-Wise Summary"
          meta={`${monthLabel} · ${departmentSummary.length} departments · ${totals.headcount} employees · Total CTC ${formatINR(totals.totalCtc)}`}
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
                  exportDeptSummaryPdf(departmentSummary, state.company, state.selectedMonth);
                  notify('Downloaded Department Summary PDF.');
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <FileDown className="h-4 w-4 text-slate-500" /> PDF
              </button>
              <button
                onClick={() => {
                  exportDeptSummaryExcel(departmentSummary, state.company, state.selectedMonth);
                  notify('Downloaded Department Summary Excel.');
                }}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <FileSpreadsheet className="h-4 w-4" /> Excel
              </button>
            </>
          }
        />

        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white print-reset">
          <div className="overflow-x-auto ledger-scroll">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-3 py-3 text-center">Staff</th>
                  <th className="px-3 py-3 text-center">Paid Days</th>
                  <th className="px-3 py-3 text-center">OT Hrs</th>
                  <th className="px-3 py-3 text-right">Basic + DA</th>
                  <th className="px-3 py-3 text-right">Gross Wages</th>
                  <th className="px-3 py-3 text-right">PF (EE+ER)</th>
                  <th className="px-3 py-3 text-right">ESIC (EE+ER)</th>
                  <th className="px-3 py-3 text-right">LWF (EE+ER)</th>
                  <th className="px-3 py-3 text-right">Other Ded.</th>
                  <th className="px-3 py-3 text-right bg-blue-50/70 text-blue-950">Net Payable</th>
                  <th className="px-3 py-3 text-right">Bonus</th>
                  <th className="px-4 py-3 text-right">Total CTC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {departmentSummary.map((d) => (
                  <tr key={d.department} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-sans font-semibold text-slate-900">{d.department}</td>
                    <td className="px-3 py-3 text-center">{d.headcount}</td>
                    <td className="px-3 py-3 text-center">{d.paidDays}</td>
                    <td className="px-3 py-3 text-center">{d.otHours}</td>
                    <td className="px-3 py-3 text-right">{formatINR(d.earnedBasicDa)}</td>
                    <td className="px-3 py-3 text-right font-semibold">{formatINR(d.grossWages)}</td>
                    <td className="px-3 py-3 text-right">{formatINR(d.pfEmployee + d.pfEmployerTotal)}</td>
                    <td className="px-3 py-3 text-right">{formatINR(d.esicEmployee + d.esicEmployer)}</td>
                    <td className="px-3 py-3 text-right">{formatINR(d.lwfEmployee + d.lwfEmployer)}</td>
                    <td className="px-3 py-3 text-right">{formatINR(d.otherDeductions)}</td>
                    <td className="px-3 py-3 text-right font-bold bg-blue-50/40 text-blue-950">{formatINR(d.netPayable)}</td>
                    <td className="px-3 py-3 text-right">{formatINR(d.bonusAmount)}</td>
                    <td className="px-4 py-3 text-right font-bold text-slate-900">{formatINR(d.totalCtc)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t-2 border-slate-300 bg-slate-50 font-mono font-bold tabular-nums">
                <tr>
                  <td className="px-4 py-3 font-sans">TOTAL</td>
                  <td className="px-3 py-3 text-center">{totals.headcount}</td>
                  <td className="px-3 py-3 text-center">{totals.paidDays}</td>
                  <td className="px-3 py-3 text-center">{totals.otHours}</td>
                  <td className="px-3 py-3 text-right">{formatINR(totals.earnedBasic + totals.earnedDa)}</td>
                  <td className="px-3 py-3 text-right">{formatINR(totals.grossWages)}</td>
                  <td className="px-3 py-3 text-right">{formatINR(totals.pfTotalChallan)}</td>
                  <td className="px-3 py-3 text-right">{formatINR(totals.esicTotal)}</td>
                  <td className="px-3 py-3 text-right">{formatINR(totals.lwfTotal)}</td>
                  <td className="px-3 py-3 text-right">
                    {formatINR(totals.advance + totals.fine + totals.damageLoss + totals.tds + totals.otherDeduction)}
                  </td>
                  <td className="px-3 py-3 text-right text-blue-950 bg-blue-100/60">{formatINR(totals.netPayable)}</td>
                  <td className="px-3 py-3 text-right">{formatINR(totals.bonusAmount)}</td>
                  <td className="px-4 py-3 text-right">{formatINR(totals.totalCtc)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Rate-Wise & Skill Summary"
        meta={`${monthLabel} · ${rateSummary.length} wage slabs · Checked against Haryana Minimum Wage schedule`}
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
                exportRateSummaryPdf(rateSummary, state.company, state.selectedMonth);
                notify('Downloaded Rate-Wise Summary PDF.');
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <FileDown className="h-4 w-4 text-slate-500" /> PDF
            </button>
            <button
              onClick={() => {
                exportRateSummaryExcel(rateSummary, state.company, state.selectedMonth);
                notify('Downloaded Rate-Wise Summary Excel.');
              }}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <FileSpreadsheet className="h-4 w-4" /> Excel
            </button>
          </>
        }
      />

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white print-reset">
        <div className="overflow-x-auto ledger-scroll">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">Skill Category</th>
                <th className="px-3 py-3">Rate Type</th>
                <th className="px-3 py-3 text-right">Monthly Equiv.</th>
                <th className="px-3 py-3 text-right">Daily Rate</th>
                <th className="px-3 py-3 text-right">HR Min Wage</th>
                <th className="px-3 py-3">Compliance</th>
                <th className="px-3 py-3 text-center">Staff</th>
                <th className="px-3 py-3 text-center">Paid Days</th>
                <th className="px-3 py-3 text-right">Gross Wages</th>
                <th className="px-3 py-3 text-right">PF Total</th>
                <th className="px-3 py-3 text-right">ESIC Total</th>
                <th className="px-3 py-3 text-right">Net Payable</th>
                <th className="px-4 py-3 text-right">Total CTC</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
              {rateSummary.map((rt) => (
                <tr key={rt.key} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-sans font-semibold text-slate-900">{rt.skillCategory}</td>
                  <td className="px-3 py-3 font-sans text-slate-600">{rt.rateType}</td>
                  <td className="px-3 py-3 text-right font-semibold">{formatINR(rt.fixedGross)}</td>
                  <td className="px-3 py-3 text-right text-slate-600">{formatINR(rt.dailyRate)}</td>
                  <td className="px-3 py-3 text-right text-slate-500">{formatINR(rt.minWageBenchmark)}</td>
                  <td className="px-3 py-3 font-sans whitespace-nowrap">
                    {rt.compliant ? (
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Compliant
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-medium text-red-700">
                        <AlertTriangle className="h-3.5 w-3.5" /> Below Min
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-center">{rt.headcount}</td>
                  <td className="px-3 py-3 text-center">{rt.paidDays}</td>
                  <td className="px-3 py-3 text-right">{formatINR(rt.grossWages)}</td>
                  <td className="px-3 py-3 text-right">{formatINR(rt.pfTotal)}</td>
                  <td className="px-3 py-3 text-right">{formatINR(rt.esicTotal)}</td>
                  <td className="px-3 py-3 text-right font-bold text-blue-950">{formatINR(rt.netPayable)}</td>
                  <td className="px-4 py-3 text-right font-bold text-slate-900">{formatINR(rt.totalCtc)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t-2 border-slate-300 bg-slate-50 font-mono font-bold tabular-nums">
              <tr>
                <td colSpan={6} className="px-4 py-3 font-sans">TOTAL ({rateSummary.length} Wage Slabs)</td>
                <td className="px-3 py-3 text-center">{totals.headcount}</td>
                <td className="px-3 py-3 text-center">{totals.paidDays}</td>
                <td className="px-3 py-3 text-right">{formatINR(totals.grossWages)}</td>
                <td className="px-3 py-3 text-right">{formatINR(totals.pfTotalChallan)}</td>
                <td className="px-3 py-3 text-right">{formatINR(totals.esicTotal)}</td>
                <td className="px-3 py-3 text-right text-blue-950">{formatINR(totals.netPayable)}</td>
                <td className="px-4 py-3 text-right">{formatINR(totals.totalCtc)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
};
