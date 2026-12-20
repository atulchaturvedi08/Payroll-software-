import React from 'react';
import { FileDown, FileSpreadsheet, Printer } from 'lucide-react';
import { usePayroll } from '../../context/PayrollContext';
import { formatINR, getMonthLabel } from '../../utils/formatters';
import { exportSalarySheetExcel } from '../../utils/excelExport';
import { exportSalarySheetPdf } from '../../utils/pdfExport';
import { PageHeader } from '../ui/PageHeader';

export const SalarySheetView: React.FC = () => {
  const { state, payrollRows, totals, activeClient, notify } = usePayroll();
  const clientName = activeClient?.name || 'All Client Sites';
  const h = state.payrollHeaders;

  return (
    <div>
      <PageHeader
        title="Master Salary Sheet"
        meta={`${getMonthLabel(state.selectedMonth)} · ${totals.headcount} employees · Complete earnings, deductions, statutory & bank ledger`}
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
                exportSalarySheetPdf(payrollRows, state.company, clientName, state.selectedMonth);
                notify('Downloaded Salary Sheet PDF.');
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <FileDown className="h-4 w-4 text-slate-500" /> PDF
            </button>
            <button
              onClick={() => {
                exportSalarySheetExcel(
                  payrollRows,
                  state.company,
                  clientName,
                  state.selectedMonth,
                  state.payrollHeaders
                );
                notify('Downloaded Salary Sheet Excel.');
              }}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <FileSpreadsheet className="h-4 w-4" /> Download Excel
            </button>
          </>
        }
      />

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white print-reset">
        <div className="overflow-x-auto ledger-scroll">
          <table className="w-full text-left text-[11px]">
            <thead className="border-b border-slate-300 bg-slate-50 font-semibold text-slate-700">
              <tr>
                <th className="px-2.5 py-2.5">Sr</th>
                <th className="sticky left-0 z-10 bg-slate-50 border-r border-slate-200 px-2.5 py-2.5 min-w-[160px]">
                  Code / Employee
                </th>
                <th className="px-2 py-2.5">Dept</th>
                <th className="px-2 py-2.5 text-center">Days</th>
                <th className="px-2 py-2.5 text-right">{h.basic}</th>
                <th className="px-2 py-2.5 text-right">{h.da}</th>
                <th className="px-2 py-2.5 text-right">{h.hra}</th>
                <th className="px-2 py-2.5 text-right">{h.conveyance}+Oth</th>
                <th className="px-2 py-2.5 text-right">{h.overtime}</th>
                <th className="px-2 py-2.5 text-right">{h.incentive}/{h.arrear}</th>
                <th className="px-2 py-2.5 text-right bg-slate-100">Gross</th>
                <th className="px-2 py-2.5 text-right">{h.pf}</th>
                <th className="px-2 py-2.5 text-right">{h.esic}</th>
                <th className="px-2 py-2.5 text-right">{h.lwf}</th>
                <th className="px-2 py-2.5 text-right">{h.advance}/{h.fine}</th>
                <th className="px-2 py-2.5 text-right bg-slate-100">Tot Ded</th>
                <th className="px-2.5 py-2.5 text-right bg-blue-50 text-blue-950">Net Pay</th>
                <th className="px-2 py-2.5 text-right">PF ER</th>
                <th className="px-2 py-2.5 text-right">ESIC ER</th>
                <th className="px-2 py-2.5 text-right">LWF ER</th>
                <th className="px-2 py-2.5 text-right">Bonus</th>
                <th className="px-2.5 py-2.5 text-right">Total CTC</th>
                <th className="px-2.5 py-2.5">Bank A/C / IFSC</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
              {payrollRows.map((r, i) => (
                <tr key={r.employee.id} className="hover:bg-slate-50">
                  <td className="px-2.5 py-2 text-slate-500">{i + 1}</td>
                  <td className="sticky left-0 z-10 bg-white border-r border-slate-200 px-2.5 py-2 font-sans">
                    <div className="font-semibold text-slate-900">{r.employee.name}</div>
                    <div className="font-mono text-[10px] text-slate-500">{r.employee.empCode}</div>
                  </td>
                  <td className="px-2 py-2 font-sans text-slate-600 whitespace-nowrap">{r.employee.department}</td>
                  <td className="px-2 py-2 text-center">{r.paidDays}/{r.monthDays}</td>
                  <td className="px-2 py-2 text-right">{formatINR(r.earnedBasic)}</td>
                  <td className="px-2 py-2 text-right">{formatINR(r.earnedDa)}</td>
                  <td className="px-2 py-2 text-right">{formatINR(r.earnedHra)}</td>
                  <td className="px-2 py-2 text-right">{formatINR(r.earnedConveyance + r.earnedOther)}</td>
                  <td className="px-2 py-2 text-right">{formatINR(r.otAmount)}</td>
                  <td className="px-2 py-2 text-right">{formatINR(r.incentive + r.arrear)}</td>
                  <td className="px-2 py-2 text-right font-semibold bg-slate-50">{formatINR(r.grossWages)}</td>
                  <td className="px-2 py-2 text-right">{formatINR(r.pfEmployee)}</td>
                  <td className="px-2 py-2 text-right">{formatINR(r.esicEmployee)}</td>
                  <td className="px-2 py-2 text-right">{formatINR(r.lwfEmployee)}</td>
                  <td className="px-2 py-2 text-right">{formatINR(r.advance + r.fine + r.damageLoss + r.tds)}</td>
                  <td className="px-2 py-2 text-right font-semibold bg-slate-50">{formatINR(r.totalDeductions)}</td>
                  <td className="px-2.5 py-2 text-right font-bold bg-blue-50/60 text-blue-950">{formatINR(r.netPayable)}</td>
                  <td className="px-2 py-2 text-right text-slate-600">{formatINR(r.pfEmployerTotal)}</td>
                  <td className="px-2 py-2 text-right text-slate-600">{formatINR(r.esicEmployer)}</td>
                  <td className="px-2 py-2 text-right text-slate-600">{formatINR(r.lwfEmployer)}</td>
                  <td className="px-2 py-2 text-right text-slate-600">{formatINR(r.bonusAmount)}</td>
                  <td className="px-2.5 py-2 text-right font-semibold text-slate-900">{formatINR(r.totalCtc)}</td>
                  <td className="px-2.5 py-2 text-[10px] text-slate-500 whitespace-nowrap">
                    {r.employee.bankAccount} / {r.employee.ifsc}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t-2 border-slate-300 bg-slate-100 font-mono font-bold tabular-nums text-slate-900">
              <tr>
                <td className="px-2.5 py-2.5" />
                <td className="sticky left-0 z-10 bg-slate-100 border-r border-slate-200 px-2.5 py-2.5 font-sans">
                  TOTAL ({totals.headcount} Staff)
                </td>
                <td />
                <td className="px-2 py-2.5 text-center">{totals.paidDays}</td>
                <td className="px-2 py-2.5 text-right">{formatINR(totals.earnedBasic)}</td>
                <td className="px-2 py-2.5 text-right">{formatINR(totals.earnedDa)}</td>
                <td className="px-2 py-2.5 text-right">{formatINR(totals.earnedHra)}</td>
                <td className="px-2 py-2.5 text-right">{formatINR(totals.earnedConveyance + totals.earnedOther)}</td>
                <td className="px-2 py-2.5 text-right">{formatINR(totals.otAmount)}</td>
                <td className="px-2 py-2.5 text-right">{formatINR(totals.incentive + totals.arrear)}</td>
                <td className="px-2 py-2.5 text-right">{formatINR(totals.grossWages)}</td>
                <td className="px-2 py-2.5 text-right">{formatINR(totals.pfEmployee)}</td>
                <td className="px-2 py-2.5 text-right">{formatINR(totals.esicEmployee)}</td>
                <td className="px-2 py-2.5 text-right">{formatINR(totals.lwfEmployee)}</td>
                <td className="px-2 py-2.5 text-right">{formatINR(totals.advance + totals.fine + totals.damageLoss + totals.tds)}</td>
                <td className="px-2 py-2.5 text-right">{formatINR(totals.totalDeductions)}</td>
                <td className="px-2.5 py-2.5 text-right bg-blue-100 text-blue-950">{formatINR(totals.netPayable)}</td>
                <td className="px-2 py-2.5 text-right">{formatINR(totals.pfEmployerTotal)}</td>
                <td className="px-2 py-2.5 text-right">{formatINR(totals.esicEmployer)}</td>
                <td className="px-2 py-2.5 text-right">{formatINR(totals.lwfEmployer)}</td>
                <td className="px-2 py-2.5 text-right">{formatINR(totals.bonusAmount)}</td>
                <td className="px-2.5 py-2.5 text-right">{formatINR(totals.totalCtc)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
};
