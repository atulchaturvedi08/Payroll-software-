import React from 'react';
import { FileCode2, FileDown, FileSpreadsheet, Printer } from 'lucide-react';
import { usePayroll } from '../../context/PayrollContext';
import { aggregatePayrollTotals } from '../../utils/payrollEngine';
import { formatDateIN, formatINR, getMonthLabel } from '../../utils/formatters';
import {
  exportEpfoEcrTxt,
  exportEsicChallanExcel,
  exportEsicCsv,
  exportLwfChallanExcel,
  exportPfChallanExcel,
} from '../../utils/excelExport';
import {
  exportEsicChallanPdf,
  exportLwfChallanPdf,
  exportPfChallanPdf,
} from '../../utils/pdfExport';
import { PageHeader } from '../ui/PageHeader';

interface ChallanViewProps {
  kind: 'pf' | 'esic' | 'lwf';
}

export const ChallanView: React.FC<ChallanViewProps> = ({ kind }) => {
  const {
    state,
    payrollRows,
    activeChallanMeta,
    updateChallanMeta,
    updateCompany,
    notify,
  } = usePayroll();

  const monthLabel = getMonthLabel(state.selectedMonth);

  if (kind === 'pf') {
    const pfRows = payrollRows.filter(
      (r) => r.epfWages > 0 || r.employee.statutory.pfMode !== 'exempt'
    );
    const t = aggregatePayrollTotals(pfRows);

    return (
      <div>
        <PageHeader
          title="PF Challan — EPFO Combined Statement"
          meta={`${monthLabel} · Code ${state.company.pfCode} · ${pfRows.length} covered members`}
          actions={
            <>
              <button
                onClick={() => {
                  exportEpfoEcrTxt(pfRows, state.selectedMonth);
                  notify('Downloaded EPFO ECR 2.0 (#~#) .txt file.');
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <FileCode2 className="h-4 w-4 text-slate-500" /> ECR (.txt)
              </button>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <Printer className="h-4 w-4 text-slate-500" /> Print
              </button>
              <button
                onClick={() => {
                  exportPfChallanPdf(pfRows, state.company, state.selectedMonth, activeChallanMeta);
                  notify('Downloaded PF Challan PDF.');
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <FileDown className="h-4 w-4 text-slate-500" /> PDF
              </button>
              <button
                onClick={() => {
                  exportPfChallanExcel(pfRows, state.company, state.selectedMonth, activeChallanMeta);
                  notify('Downloaded PF Challan Excel.');
                }}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <FileSpreadsheet className="h-4 w-4" /> Excel
              </button>
            </>
          }
        />

        {/* Reference Inputs */}
        <div className="no-print mb-5 grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-3">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600">TRRN Number</span>
            <input
              value={activeChallanMeta.pfTrrn}
              onChange={(e) => updateChallanMeta({ pfTrrn: e.target.value })}
              placeholder="e.g. TRRN-261144829104"
              className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-sm focus:border-blue-900 focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600">Payment Date</span>
            <input
              type="date"
              value={activeChallanMeta.pfChallanDate}
              onChange={(e) => updateChallanMeta({ pfChallanDate: e.target.value })}
              className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-sm focus:border-blue-900 focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600">Due Date</span>
            <input
              type="date"
              value={activeChallanMeta.pfDueDate}
              onChange={(e) => updateChallanMeta({ pfDueDate: e.target.value })}
              className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-sm focus:border-blue-900 focus:outline-none"
            />
          </label>
        </div>

        {/* Account Head Breakdown */}
        <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: 'A/c 01 (EE 12%)', val: t.pfEmployee },
            { label: 'A/c 01 (ER EPF)', val: t.pfEmployerEpf },
            { label: 'A/c 10 (EPS 8.33%)', val: t.pfEmployerEps },
            { label: 'A/c 02 (Admin 0.5%)', val: t.pfAdminCharges },
            { label: 'A/c 21 (EDLI 0.5%)', val: t.pfEdliCharges },
            { label: 'Total PF Challan', val: t.pfTotalChallan, accent: true },
          ].map((c) => (
            <div
              key={c.label}
              className={`rounded-lg border p-4 ${
                c.accent
                  ? 'border-blue-900 bg-blue-900 text-white'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div className={`text-xs font-medium ${c.accent ? 'text-blue-100' : 'text-slate-500'}`}>
                {c.label}
              </div>
              <div className="mt-1.5 font-mono text-lg font-bold tabular-nums">
                {formatINR(c.val)}
              </div>
            </div>
          ))}
        </div>

        {/* Member Table */}
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="overflow-x-auto ledger-scroll">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">Sr</th>
                  <th className="px-3 py-2.5">UAN</th>
                  <th className="px-3 py-2.5">Member Name</th>
                  <th className="px-3 py-2.5">Mode</th>
                  <th className="px-3 py-2.5 text-right">Gross</th>
                  <th className="px-3 py-2.5 text-right">EPF Wages</th>
                  <th className="px-3 py-2.5 text-right">EE (12%)</th>
                  <th className="px-3 py-2.5 text-right">EPS (8.33%)</th>
                  <th className="px-3 py-2.5 text-right">ER Diff</th>
                  <th className="px-3 py-2.5 text-right">Admin</th>
                  <th className="px-3 py-2.5 text-right">EDLI</th>
                  <th className="px-3 py-2.5 text-center">NCP</th>
                  <th className="px-3 py-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {pfRows.map((r, i) => (
                  <tr key={r.employee.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2 text-slate-500">{i + 1}</td>
                    <td className="px-3 py-2 text-slate-700">{r.employee.uan || '—'}</td>
                    <td className="px-3 py-2 font-sans font-medium text-slate-900">{r.employee.name}</td>
                    <td className="px-3 py-2 font-sans text-slate-500 capitalize">{r.employee.statutory.pfMode}</td>
                    <td className="px-3 py-2 text-right">{formatINR(r.grossWages)}</td>
                    <td className="px-3 py-2 text-right">{formatINR(r.epfWages)}</td>
                    <td className="px-3 py-2 text-right">{formatINR(r.pfEmployee)}</td>
                    <td className="px-3 py-2 text-right">{formatINR(r.pfEmployerEps)}</td>
                    <td className="px-3 py-2 text-right">{formatINR(r.pfEmployerEpf)}</td>
                    <td className="px-3 py-2 text-right">{formatINR(r.pfAdminCharges)}</td>
                    <td className="px-3 py-2 text-right">{formatINR(r.pfEdliCharges)}</td>
                    <td className="px-3 py-2 text-center">{r.ncpDays}</td>
                    <td className="px-3 py-2 text-right font-semibold text-blue-900">{formatINR(r.pfTotalChallan)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t-2 border-slate-300 bg-slate-50 font-mono font-bold tabular-nums">
                <tr>
                  <td colSpan={4} className="px-3 py-2.5 font-sans">TOTAL ({pfRows.length} Members)</td>
                  <td className="px-3 py-2.5 text-right">{formatINR(t.grossWages)}</td>
                  <td className="px-3 py-2.5 text-right">{formatINR(t.epfWages)}</td>
                  <td className="px-3 py-2.5 text-right">{formatINR(t.pfEmployee)}</td>
                  <td className="px-3 py-2.5 text-right">{formatINR(t.pfEmployerEps)}</td>
                  <td className="px-3 py-2.5 text-right">{formatINR(t.pfEmployerEpf)}</td>
                  <td className="px-3 py-2.5 text-right">{formatINR(t.pfAdminCharges)}</td>
                  <td className="px-3 py-2.5 text-right">{formatINR(t.pfEdliCharges)}</td>
                  <td className="px-3 py-2.5 text-center">{t.ncpDays}</td>
                  <td className="px-3 py-2.5 text-right text-blue-900">{formatINR(t.pfTotalChallan)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (kind === 'esic') {
    const esicRows = payrollRows.filter((r) => r.esicApplicable);
    const t = aggregatePayrollTotals(esicRows);
    return (
      <div>
        <PageHeader
          title="ESIC Monthly Contribution Challan"
          meta={`${monthLabel} · Code ${state.company.esicCode} · ${esicRows.length} covered IPs (0.75% EE / 3.25% ER)`}
          actions={
            <>
              <button
                onClick={() => {
                  exportEsicCsv(esicRows, state.selectedMonth);
                  notify('Downloaded ESIC portal upload CSV.');
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <FileCode2 className="h-4 w-4 text-slate-500" /> Portal CSV
              </button>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <Printer className="h-4 w-4 text-slate-500" /> Print
              </button>
              <button
                onClick={() => {
                  exportEsicChallanPdf(esicRows, state.company, state.selectedMonth, activeChallanMeta);
                  notify('Downloaded ESIC Challan PDF.');
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <FileDown className="h-4 w-4 text-slate-500" /> PDF
              </button>
              <button
                onClick={() => {
                  exportEsicChallanExcel(esicRows, state.company, state.selectedMonth, activeChallanMeta);
                  notify('Downloaded ESIC Challan Excel.');
                }}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <FileSpreadsheet className="h-4 w-4" /> Excel
              </button>
            </>
          }
        />

        <div className="no-print mb-5 grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-3">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600">ESIC Challan No</span>
            <input
              value={activeChallanMeta.esicChallanNo}
              onChange={(e) => updateChallanMeta({ esicChallanNo: e.target.value })}
              className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-sm focus:border-blue-900 focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600">Payment Date</span>
            <input
              type="date"
              value={activeChallanMeta.esicChallanDate}
              onChange={(e) => updateChallanMeta({ esicChallanDate: e.target.value })}
              className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-sm focus:border-blue-900 focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600">Due Date</span>
            <input
              type="date"
              value={activeChallanMeta.esicDueDate}
              onChange={(e) => updateChallanMeta({ esicDueDate: e.target.value })}
              className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-sm focus:border-blue-900 focus:outline-none"
            />
          </label>
        </div>

        <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">Covered IPs</div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums">{esicRows.length}</div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">Employee Share (0.75%)</div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums">{formatINR(t.esicEmployee)}</div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">Employer Share (3.25%)</div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums">{formatINR(t.esicEmployer)}</div>
          </div>
          <div className="rounded-lg border border-blue-900 bg-blue-900 p-4 text-white">
            <div className="text-xs text-blue-100">Total ESIC Challan</div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums">{formatINR(t.esicTotal)}</div>
          </div>
        </div>

        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="overflow-x-auto ledger-scroll">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">Sr</th>
                  <th className="px-3 py-2.5">IP Number (17 Digit)</th>
                  <th className="px-3 py-2.5">IP Name</th>
                  <th className="px-3 py-2.5 text-center">Days</th>
                  <th className="px-3 py-2.5 text-right">Contributory Wages</th>
                  <th className="px-3 py-2.5 text-right">EE (0.75%)</th>
                  <th className="px-3 py-2.5 text-right">ER (3.25%)</th>
                  <th className="px-3 py-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {esicRows.map((r, i) => (
                  <tr key={r.employee.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2 text-slate-500">{i + 1}</td>
                    <td className="px-3 py-2 text-slate-700">{r.employee.esicIp || '—'}</td>
                    <td className="px-3 py-2 font-sans font-medium text-slate-900">{r.employee.name}</td>
                    <td className="px-3 py-2 text-center">{r.paidDays}</td>
                    <td className="px-3 py-2 text-right">{formatINR(r.esicWages)}</td>
                    <td className="px-3 py-2 text-right">{formatINR(r.esicEmployee)}</td>
                    <td className="px-3 py-2 text-right">{formatINR(r.esicEmployer)}</td>
                    <td className="px-3 py-2 text-right font-semibold text-blue-900">{formatINR(r.esicEmployee + r.esicEmployer)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t-2 border-slate-300 bg-slate-50 font-mono font-bold tabular-nums">
                <tr>
                  <td colSpan={3} className="px-3 py-2.5 font-sans">TOTAL ({esicRows.length} IPs)</td>
                  <td className="px-3 py-2.5 text-center">{t.paidDays}</td>
                  <td className="px-3 py-2.5 text-right">{formatINR(t.esicWages)}</td>
                  <td className="px-3 py-2.5 text-right">{formatINR(t.esicEmployee)}</td>
                  <td className="px-3 py-2.5 text-right">{formatINR(t.esicEmployer)}</td>
                  <td className="px-3 py-2.5 text-right text-blue-900">{formatINR(t.esicTotal)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // Haryana LWF Challan
  const lwfRows = payrollRows.filter((r) => r.lwfApplicable);
  const t = aggregatePayrollTotals(lwfRows);
  const capEe = state.company.lwfCapYear === '2026' ? 35 : 34;
  const capEr = state.company.lwfCapYear === '2026' ? 70 : 68;

  return (
    <div>
      <PageHeader
        title="Haryana LWF Challan (HLWB)"
        meta={`${monthLabel} · Reg ${state.company.lwfRegNo} · 0.2% EE (cap ₹${capEe}) & 2× ER (cap ₹${capEr})`}
        actions={
          <>
            <div className="no-print inline-flex rounded-md border border-slate-300 bg-white p-0.5">
              {(['2026', '2025'] as const).map((yr) => (
                <button
                  key={yr}
                  onClick={() => updateCompany({ lwfCapYear: yr })}
                  className={`rounded px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    state.company.lwfCapYear === yr
                      ? 'bg-blue-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {yr} Cap
                </button>
              ))}
            </div>
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <Printer className="h-4 w-4 text-slate-500" /> Print
            </button>
            <button
              onClick={() => {
                exportLwfChallanPdf(lwfRows, state.company, state.selectedMonth, activeChallanMeta);
                notify('Downloaded Haryana LWF Challan PDF.');
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <FileDown className="h-4 w-4 text-slate-500" /> PDF
            </button>
            <button
              onClick={() => {
                exportLwfChallanExcel(lwfRows, state.company, state.selectedMonth, activeChallanMeta);
                notify('Downloaded Haryana LWF Challan Excel.');
              }}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <FileSpreadsheet className="h-4 w-4" /> Excel
            </button>
          </>
        }
      />

      <div className="no-print mb-5 grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-3">
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-slate-600">HLWB Receipt No</span>
          <input
            value={activeChallanMeta.lwfReceiptNo}
            onChange={(e) => updateChallanMeta({ lwfReceiptNo: e.target.value })}
            className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-sm focus:border-blue-900 focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-slate-600">Deposit Date</span>
          <input
            type="date"
            value={activeChallanMeta.lwfPaymentDate}
            onChange={(e) => updateChallanMeta({ lwfPaymentDate: e.target.value })}
            className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-sm focus:border-blue-900 focus:outline-none"
          />
        </label>
        <div className="flex flex-col justify-center">
          <span className="text-xs font-medium text-slate-500">Outer Statutory Deadline</span>
          <span className="font-mono text-sm font-semibold text-slate-900">
            {formatDateIN(activeChallanMeta.lwfDueDate)} (12% p.a. late interest)
          </span>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Eligible Employees</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums">{lwfRows.length}</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Employee Share (cap ₹{capEe})</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums">{formatINR(t.lwfEmployee)}</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Employer Share (cap ₹{capEr})</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums">{formatINR(t.lwfEmployer)}</div>
        </div>
        <div className="rounded-lg border border-blue-900 bg-blue-900 p-4 text-white">
          <div className="text-xs text-blue-100">Total LWF Payable</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums">{formatINR(t.lwfTotal)}</div>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto ledger-scroll">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
              <tr>
                <th className="px-3 py-2.5">Sr</th>
                <th className="px-3 py-2.5">Emp Code</th>
                <th className="px-3 py-2.5">Employee Name</th>
                <th className="px-3 py-2.5">Designation</th>
                <th className="px-3 py-2.5 text-right">Gross Wages</th>
                <th className="px-3 py-2.5 text-right">EE Share (0.2%)</th>
                <th className="px-3 py-2.5 text-right">ER Share (2×)</th>
                <th className="px-3 py-2.5 text-right">Total LWF</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
              {lwfRows.map((r, i) => (
                <tr key={r.employee.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2 text-slate-500">{i + 1}</td>
                  <td className="px-3 py-2 text-slate-600">{r.employee.empCode}</td>
                  <td className="px-3 py-2 font-sans font-medium text-slate-900">{r.employee.name}</td>
                  <td className="px-3 py-2 font-sans text-slate-600">{r.employee.designation}</td>
                  <td className="px-3 py-2 text-right">{formatINR(r.grossWages)}</td>
                  <td className="px-3 py-2 text-right">{formatINR(r.lwfEmployee)}</td>
                  <td className="px-3 py-2 text-right">{formatINR(r.lwfEmployer)}</td>
                  <td className="px-3 py-2 text-right font-semibold text-blue-900">{formatINR(r.lwfEmployee + r.lwfEmployer)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t-2 border-slate-300 bg-slate-50 font-mono font-bold tabular-nums">
              <tr>
                <td colSpan={4} className="px-3 py-2.5 font-sans">TOTAL ({lwfRows.length} Employees)</td>
                <td className="px-3 py-2.5 text-right">{formatINR(t.grossWages)}</td>
                <td className="px-3 py-2.5 text-right">{formatINR(t.lwfEmployee)}</td>
                <td className="px-3 py-2.5 text-right">{formatINR(t.lwfEmployer)}</td>
                <td className="px-3 py-2.5 text-right text-blue-900">{formatINR(t.lwfTotal)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
};
