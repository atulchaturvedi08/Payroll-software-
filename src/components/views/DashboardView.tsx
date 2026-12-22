import React from 'react';
import {
  FileSpreadsheet,
  FileText,
  UserPlus,
  ReceiptIndianRupee,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Presentation,
} from 'lucide-react';
import { usePayroll } from '../../context/PayrollContext';
import { formatDateIN, formatINR, getMonthLabel } from '../../utils/formatters';
import { exportMasterWorkbookExcel } from '../../utils/excelExport';
import { exportWagesSheetPdf } from '../../utils/pdfExport';
import { exportWorkflowPresentationPdf } from '../../utils/workflowDeckPdf';
import { computeInvoiceTotals } from '../../utils/payrollEngine';
import { PageHeader } from '../ui/PageHeader';

export const DashboardView: React.FC = () => {
  const {
    state,
    payrollRows,
    totals,
    departmentSummary,
    activeClient,
    activeChallanMeta,
    setRoute,
    notify,
  } = usePayroll();

  const invoiceTotals = computeInvoiceTotals(payrollRows, state.invoiceSettings);
  const pendingDocsCount = state.employees.reduce((acc, emp) => {
    const pending = Object.values(emp.documents).filter((d) => d.status === 'pending').length;
    return acc + (pending > 0 ? 1 : 0);
  }, 0);

  const wagePages = Math.max(1, Math.ceil(payrollRows.length / 8));
  const statutoryGrandTotal =
    totals.pfTotalChallan + totals.esicTotal + totals.lwfTotal;

  const handleMasterExcel = () => {
    exportMasterWorkbookExcel(
      payrollRows,
      state.company,
      activeClient,
      state.invoiceSettings,
      state.selectedMonth,
      activeChallanMeta
    );
    notify('Downloaded 7-sheet Master Payroll Excel Pack.');
  };

  const handleWagesPdf = () => {
    exportWagesSheetPdf(
      payrollRows,
      state.company,
      activeClient,
      state.selectedMonth
    );
    notify(`Downloaded Wages Sheet PDF (${wagePages} pages, 8 employees/page).`);
  };

  const handleWorkflowDeck = () => {
    exportWorkflowPresentationPdf({
      preparedBy: state.company.name,
      contactEmail: state.company.email,
      contactPhone: state.company.phone,
    });
    notify('Downloaded 10-slide Client & Supervisor Portal PPT (PDF).');
  };

  return (
    <div>
      <PageHeader
        title="Payroll Overview"
        meta={`${state.company.name} · ${getMonthLabel(state.selectedMonth)} · ${activeClient ? activeClient.name : 'All Client Sites'}`}
        actions={
          <>
            <button
              onClick={handleWorkflowDeck}
              className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Presentation className="h-4 w-4 text-blue-900" />
              Client & Sup. PPT
            </button>
            <button
              onClick={handleWagesPdf}
              className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <ClipboardList className="h-4 w-4 text-slate-500" />
              Wages PDF (8/pg)
            </button>
            <button
              onClick={handleMasterExcel}
              className="inline-flex items-center gap-2 rounded-md bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 transition-colors whitespace-nowrap"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Export Master Excel
            </button>
          </>
        }
      />

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 mb-6">
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Net Wages Payable</div>
          <div className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {formatINR(totals.netPayable)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            Gross {formatINR(totals.grossWages)} · Ded {formatINR(totals.totalDeductions)}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Active Workforce</div>
          <div className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {totals.headcount} <span className="text-sm font-sans font-medium text-slate-500">staff</span>
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {totals.paidDays} man-days · {totals.otHours} OT hrs
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Statutory Challan Total</div>
          <div className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {formatINR(statutoryGrandTotal)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            PF + ESIC + Haryana LWF ({state.company.lwfCapYear})
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Client Invoice Estimate</div>
          <div className="mt-2 font-mono text-2xl font-semibold tracking-tight text-blue-900 tabular-nums">
            {formatINR(invoiceTotals.grandTotal)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            Incl. {state.invoiceSettings.serviceChargePercent}% service &amp; {state.invoiceSettings.gstRate}% GST
          </div>
        </div>
      </div>

      {/* Main 2-column operational layout */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Statutory Challans & Quick Actions */}
        <div className="xl:col-span-7 space-y-6">
          <section className="rounded-lg border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Statutory Compliance Liability
              </h2>
              <button
                onClick={() => setRoute('compliance-forms')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-900 hover:underline whitespace-nowrap"
              >
                All 18 Forms <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-medium text-slate-500">
                  <tr>
                    <th className="px-5 py-2.5">Challan / Return</th>
                    <th className="px-4 py-2.5 text-right">Employee</th>
                    <th className="px-4 py-2.5 text-right">Employer</th>
                    <th className="px-4 py-2.5 text-right">Total</th>
                    <th className="px-5 py-2.5 text-right">Due Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr
                    onClick={() => setRoute('pf-challan')}
                    className="cursor-pointer hover:bg-slate-50 transition-colors"
                  >
                    <td className="px-5 py-3 font-medium text-slate-900">
                      EPFO PF Challan
                      <div className="text-xs font-normal text-slate-500">
                        A/c 01, 02, 10, 21 · {state.company.pfCode}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                      {formatINR(totals.pfEmployee)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                      {formatINR(totals.pfEmployerTotal)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                      {formatINR(totals.pfTotalChallan)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-xs tabular-nums text-slate-600">
                      {formatDateIN(activeChallanMeta.pfDueDate)}
                    </td>
                  </tr>
                  <tr
                    onClick={() => setRoute('esic-challan')}
                    className="cursor-pointer hover:bg-slate-50 transition-colors"
                  >
                    <td className="px-5 py-3 font-medium text-slate-900">
                      ESIC Contribution
                      <div className="text-xs font-normal text-slate-500">
                        0.75% EE / 3.25% ER · {state.company.esicCode}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                      {formatINR(totals.esicEmployee)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                      {formatINR(totals.esicEmployer)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                      {formatINR(totals.esicTotal)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-xs tabular-nums text-slate-600">
                      {formatDateIN(activeChallanMeta.esicDueDate)}
                    </td>
                  </tr>
                  <tr
                    onClick={() => setRoute('lwf-challan')}
                    className="cursor-pointer hover:bg-slate-50 transition-colors"
                  >
                    <td className="px-5 py-3 font-medium text-slate-900">
                      Haryana LWF (HLWB)
                      <div className="text-xs font-normal text-slate-500">
                        0.2% cap ₹{state.company.lwfCapYear === '2026' ? '35' : '34'} EE · 2× ER
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                      {formatINR(totals.lwfEmployee)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                      {formatINR(totals.lwfEmployer)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                      {formatINR(totals.lwfTotal)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-xs tabular-nums text-slate-600">
                      {formatDateIN(activeChallanMeta.lwfDueDate)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* Department Cost Breakdown */}
          <section className="rounded-lg border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Department-Wise Cost Allocation
              </h2>
              <button
                onClick={() => setRoute('dept-summary')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-900 hover:underline whitespace-nowrap"
              >
                Full Report <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {departmentSummary.length === 0 ? (
                <div className="p-6 text-center text-sm text-slate-500">
                  No employees assigned to this client site yet.
                </div>
              ) : (
                departmentSummary.map((d) => {
                  const pct =
                    totals.totalCtc > 0
                      ? Math.round((d.totalCtc / totals.totalCtc) * 100)
                      : 0;
                  return (
                    <div key={d.department} className="px-5 py-3.5">
                      <div className="flex items-center justify-between text-sm">
                        <div className="font-medium text-slate-900">
                          {d.department}{' '}
                          <span className="font-normal text-xs text-slate-500">
                            · {d.headcount} staff · {d.paidDays} days
                          </span>
                        </div>
                        <div className="font-mono font-semibold tabular-nums text-slate-900">
                          {formatINR(d.totalCtc)}{' '}
                          <span className="text-xs font-normal text-slate-500">({pct}%)</span>
                        </div>
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-blue-900 transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>

        {/* Right: Quick Print Studio & Compliance Health */}
        <div className="xl:col-span-5 space-y-6">
          <section className="rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Print &amp; Document Shortcuts
              </h2>
            </div>
            <div className="grid grid-cols-1 divide-y divide-slate-100">
              <button
                onClick={() => setRoute('slips')}
                className="flex items-center justify-between px-5 py-3.5 text-left hover:bg-slate-50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <FileText className="h-4 w-4 text-blue-900 shrink-0" />
                  <div>
                    <div className="text-sm font-medium text-slate-900">
                      Salary Slips (Form XIX)
                    </div>
                    <div className="text-xs text-slate-500">
                      1, 2, 3, or 4 slips per A4 page · PDF &amp; Print
                    </div>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400" />
              </button>

              <button
                onClick={() => setRoute('wages-sheet')}
                className="flex items-center justify-between px-5 py-3.5 text-left hover:bg-slate-50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <ClipboardList className="h-4 w-4 text-blue-900 shrink-0" />
                  <div>
                    <div className="text-sm font-medium text-slate-900">
                      Wages Sheet — 8 per Page (Form XVII)
                    </div>
                    <div className="text-xs text-slate-500">
                      Currently {wagePages} A4 landscape page{wagePages > 1 ? 's' : ''} with subtotals
                    </div>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400" />
              </button>

              <button
                onClick={() => setRoute('onboarding')}
                className="flex items-center justify-between px-5 py-3.5 text-left hover:bg-slate-50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <UserPlus className="h-4 w-4 text-blue-900 shrink-0" />
                  <div>
                    <div className="text-sm font-medium text-slate-900">
                      Onboarding &amp; Joining Forms
                    </div>
                    <div className="text-xs text-slate-500">
                      Offer letter, Form 11, Form 2, ESIC Form 1, Form XIV, ID Card
                    </div>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400" />
              </button>

              <button
                onClick={() => setRoute('invoice')}
                className="flex items-center justify-between px-5 py-3.5 text-left hover:bg-slate-50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <ReceiptIndianRupee className="h-4 w-4 text-blue-900 shrink-0" />
                  <div>
                    <div className="text-sm font-medium text-slate-900">
                      Client GST Tax Invoice
                    </div>
                    <div className="text-xs text-slate-500">
                      Invoice {state.invoiceSettings.invoiceNo} · SAC 998513
                    </div>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400" />
              </button>
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Audit &amp; Readiness Checks
              </h2>
            </div>
            <div className="divide-y divide-slate-100 px-5 py-2 text-sm">
              <div className="flex items-start gap-3 py-3">
                {totals.belowMinWageCount === 0 ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-600 shrink-0" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-4 w-4 text-red-600 shrink-0" />
                )}
                <div>
                  <div className="font-medium text-slate-900">
                    {totals.belowMinWageCount === 0
                      ? 'All workers meet Haryana minimum wages'
                      : `${totals.belowMinWageCount} worker(s) below minimum wage benchmark`}
                  </div>
                  <div className="text-xs text-slate-500">
                    Verified against configured Haryana skill schedule in Settings
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3 py-3">
                {pendingDocsCount === 0 ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-600 shrink-0" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-4 w-4 text-amber-600 shrink-0" />
                )}
                <div>
                  <div className="font-medium text-slate-900">
                    {pendingDocsCount === 0
                      ? 'All joining document checklists verified'
                      : `${pendingDocsCount} employee(s) have pending onboarding docs`}
                  </div>
                  <div className="text-xs text-slate-500">
                    Police verification, medical fitness, or signed Form 11
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3 py-3">
                <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-600 shrink-0" />
                <div>
                  <div className="font-medium text-slate-900">
                    CLRA License valid till {formatDateIN(state.company.clraValidTill)}
                  </div>
                  <div className="text-xs text-slate-500">
                    {state.company.clraLicenseNo}
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
