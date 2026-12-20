import React, { useMemo, useState } from 'react';
import { FileDown, FileSpreadsheet, Printer } from 'lucide-react';
import { usePayroll } from '../../context/PayrollContext';
import { ComputedPayrollRow, SlipDensity } from '../../types/payroll';
import {
  formatDateIN,
  formatINR,
  formatNumberIN,
  getMonthLabel,
  numberToIndianWords,
} from '../../utils/formatters';
import { exportSalarySlipsPdf } from '../../utils/pdfExport';
import { exportSalarySheetExcel } from '../../utils/excelExport';
import { PageHeader } from '../ui/PageHeader';

const DENSITY_OPTIONS: { value: SlipDensity; label: string }[] = [
  { value: 1, label: '1 / Page' },
  { value: 2, label: '2 / Page' },
  { value: 3, label: '3 / Page' },
  { value: 4, label: '4 / Page' },
];

export const SalarySlipsView: React.FC = () => {
  const { state, payrollRows, activeClient, departments, notify } = usePayroll();
  const [density, setDensity] = useState<SlipDensity>(2);
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [empFilter, setEmpFilter] = useState('ALL');

  const filteredRows = useMemo(() => {
    return payrollRows.filter((r) => {
      if (deptFilter !== 'ALL' && r.employee.department !== deptFilter) return false;
      if (empFilter !== 'ALL' && r.employee.id !== empFilter) return false;
      return true;
    });
  }, [payrollRows, deptFilter, empFilter]);

  const pages: ComputedPayrollRow[][] = useMemo(() => {
    const out: ComputedPayrollRow[][] = [];
    for (let i = 0; i < filteredRows.length; i += density) {
      out.push(filteredRows.slice(i, i + density));
    }
    return out;
  }, [filteredRows, density]);

  const handleDownloadPdf = () => {
    exportSalarySlipsPdf(
      filteredRows,
      state.company,
      activeClient,
      state.selectedMonth,
      density
    );
    notify(
      `Downloaded ${filteredRows.length} slips (${density}/page, ${pages.length} A4 page${pages.length > 1 ? 's' : ''}) PDF.`
    );
  };

  const handleExportExcel = () => {
    exportSalarySheetExcel(
      filteredRows,
      state.company,
      activeClient?.name || 'All Client Sites',
      state.selectedMonth,
      state.payrollHeaders
    );
    notify('Downloaded Salary Slip summary Excel.');
  };

  return (
    <div>
      <PageHeader
        title="Salary Slips — Form XIX"
        meta={`${filteredRows.length} employees · ${density} slip${density > 1 ? 's' : ''} per A4 page (${pages.length} page${pages.length !== 1 ? 's' : ''}) · Rule 78(1)(b)`}
        actions={
          <>
            <button
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-4 w-4 text-slate-500" />
              Excel
            </button>
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <Printer className="h-4 w-4 text-slate-500" />
              Print A4
            </button>
            <button
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <FileDown className="h-4 w-4" />
              Download PDF ({density}/pg)
            </button>
          </>
        }
      />

      {/* Layout & Filter Controls */}
      <div className="no-print mb-6 flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-600 mr-1">Slips per A4 Page:</span>
          <div className="inline-flex rounded-md border border-slate-300 bg-slate-50 p-0.5">
            {DENSITY_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => setDensity(opt.value)}
                className={`rounded px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  density === opt.value
                    ? 'bg-blue-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={deptFilter}
            onChange={(e) => {
              setDeptFilter(e.target.value);
              setEmpFilter('ALL');
            }}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value="ALL">All Departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            value={empFilter}
            onChange={(e) => setEmpFilter(e.target.value)}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value="ALL">All Employees ({payrollRows.length})</option>
            {payrollRows
              .filter((r) => deptFilter === 'ALL' || r.employee.department === deptFilter)
              .map((r) => (
                <option key={r.employee.id} value={r.employee.id}>
                  {r.employee.empCode} — {r.employee.name}
                </option>
              ))}
          </select>
        </div>
      </div>

      {/* Rendered A4 Pages */}
      <div className="space-y-6">
        {pages.map((chunk, pageIdx) => (
          <div key={pageIdx}>
            <div className="no-print mb-1.5 flex items-center justify-between text-xs font-medium text-slate-500">
              <span>A4 Portrait Sheet — Page {pageIdx + 1} of {pages.length}</span>
              <span>{chunk.length} slip{chunk.length > 1 ? 's' : ''} on this page</span>
            </div>

            <div className="a4-preview-portrait print-page-portrait mx-auto p-3 sm:p-4">
              <div
                className={`flex flex-col ${
                  density === 1
                    ? 'gap-0'
                    : density === 2
                      ? 'gap-4'
                      : density === 3
                        ? 'gap-3'
                        : 'gap-2'
                }`}
              >
                {chunk.map((row, idx) => {
                  const isUltra = density === 4;
                  const isCompact = density >= 3;
                  return (
                    <React.Fragment key={row.employee.id}>
                      <div
                        className={`avoid-break border border-slate-500 bg-white ${
                          isUltra ? 'text-[10px]' : isCompact ? 'text-[11px]' : 'text-xs'
                        }`}
                      >
                        {/* Slip Header */}
                        <div
                          className={`flex items-start justify-between border-b border-slate-400 bg-slate-50 ${
                            isUltra ? 'px-2.5 py-1.5' : isCompact ? 'px-3 py-2' : 'px-4 py-3'
                          }`}
                        >
                          <div className="min-w-0">
                            <div
                              className={`font-display font-bold text-slate-900 truncate ${
                                isUltra ? 'text-xs' : isCompact ? 'text-sm' : 'text-base'
                              }`}
                            >
                              {state.company.name}
                            </div>
                            <div className="text-[10px] text-slate-600 truncate">
                              CLRA: {state.company.clraLicenseNo} · PF: {state.company.pfCode} · ESIC: {state.company.esicCode}
                            </div>
                          </div>
                          <div className="text-right shrink-0 pl-2">
                            <div className="font-display font-bold text-blue-900">
                              FORM XIX — WAGE SLIP
                            </div>
                            <div className="font-mono text-[10px] font-medium text-slate-700">
                              {getMonthLabel(state.selectedMonth)}
                            </div>
                          </div>
                        </div>

                        {/* Metadata Grid */}
                        <div
                          className={`grid grid-cols-3 gap-x-3 gap-y-0.5 border-b border-slate-300 ${
                            isUltra ? 'px-2.5 py-1' : 'px-3 py-1.5'
                          }`}
                        >
                          <div className="truncate">
                            <span className="text-slate-500">Name:</span>{' '}
                            <strong className="text-slate-900">{row.employee.name}</strong> ({row.employee.empCode})
                          </div>
                          <div className="truncate">
                            <span className="text-slate-500">Dept:</span> {row.employee.department}
                          </div>
                          <div className="text-right font-mono tabular-nums">
                            Days: <strong>{row.paidDays}</strong>/{row.monthDays} · OT: {row.otHours}h
                          </div>

                          <div className="truncate">
                            <span className="text-slate-500">Desig:</span> {row.employee.designation}
                          </div>
                          <div className="font-mono truncate">
                            <span className="font-sans text-slate-500">UAN:</span> {row.employee.uan || '—'}
                          </div>
                          <div className="text-right font-mono truncate">
                            <span className="font-sans text-slate-500">ESIC:</span> {row.employee.esicIp || '—'}
                          </div>

                          {!isUltra && (
                            <>
                              <div className="truncate">
                                <span className="text-slate-500">S/o:</span> {row.employee.fatherOrHusbandName}
                              </div>
                              <div className="font-mono truncate">
                                <span className="font-sans text-slate-500">A/C:</span> {row.employee.bankAccount}
                              </div>
                              <div className="text-right font-mono truncate">
                                <span className="font-sans text-slate-500">IFSC:</span> {row.employee.ifsc}
                              </div>
                            </>
                          )}
                        </div>

                        {/* Earnings & Deductions Table */}
                        <table className="w-full border-collapse">
                          <thead>
                            <tr className="border-b border-slate-300 bg-slate-50/70 text-[10px] font-semibold text-slate-700">
                              <th className="w-[33%] px-2.5 py-1 text-left">Earnings</th>
                              <th className="w-[17%] border-r border-slate-300 px-2.5 py-1 text-right">Amount</th>
                              <th className="w-[33%] px-2.5 py-1 text-left">Deductions</th>
                              <th className="w-[17%] px-2.5 py-1 text-right">Amount</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                            {(() => {
                              const h = state.payrollHeaders;
                              const hidden = new Set(h.hiddenHeads || []);
                              const earnLines: [string, number][] = [
                                ...(!hidden.has('basic') ? [[h.basic, row.earnedBasic] as [string, number]] : []),
                                ...(!hidden.has('da') ? [[h.da, row.earnedDa] as [string, number]] : []),
                                ...(!hidden.has('hra') ? [[h.hra, row.earnedHra] as [string, number]] : []),
                                ...(!hidden.has('conveyance') || !hidden.has('otherAllowance')
                                  ? [[
                                      [!hidden.has('conveyance') ? h.conveyance : '', !hidden.has('otherAllowance') ? h.otherAllowance : ''].filter(Boolean).join(' + '),
                                      row.earnedConveyance + row.earnedOther,
                                    ] as [string, number]]
                                  : []),
                                ...(!hidden.has('overtime') ? [[`${h.overtime} (${row.otHours}h)`, row.otAmount] as [string, number]] : []),
                                ...(!hidden.has('incentive') || !hidden.has('arrear')
                                  ? [[
                                      [!hidden.has('incentive') ? h.incentive : '', !hidden.has('arrear') ? h.arrear : ''].filter(Boolean).join(' / '),
                                      row.incentive + row.arrear,
                                    ] as [string, number]]
                                  : []),
                                ...row.customEarnings.map((ce): [string, number] => [ce.label, ce.amount]),
                              ];
                              const dedLines: [string, number][] = [
                                ...(!hidden.has('pf') ? [[h.pf, row.pfEmployee] as [string, number]] : []),
                                ...(!hidden.has('esic') ? [[h.esic, row.esicEmployee] as [string, number]] : []),
                                ...(!hidden.has('lwf') ? [[h.lwf, row.lwfEmployee] as [string, number]] : []),
                                ...(!hidden.has('advance') ? [[h.advance, row.advance] as [string, number]] : []),
                                ...(!hidden.has('fine') || !hidden.has('damageLoss')
                                  ? [[
                                      [!hidden.has('fine') ? h.fine : '', !hidden.has('damageLoss') ? h.damageLoss : ''].filter(Boolean).join(' / '),
                                      row.fine + row.damageLoss,
                                    ] as [string, number]]
                                  : []),
                                ...(!hidden.has('tds') || !hidden.has('otherDeduction')
                                  ? [[
                                      [!hidden.has('tds') ? h.tds : '', !hidden.has('otherDeduction') ? h.otherDeduction : ''].filter(Boolean).join(' / '),
                                      row.tds + row.otherDeduction,
                                    ] as [string, number]]
                                  : []),
                                ...row.customDeductions.map((cd): [string, number] => [cd.label, cd.amount]),
                              ];
                              const maxLen = Math.max(earnLines.length, dedLines.length);
                              return Array.from({ length: maxLen }, (_, idxLine) => {
                                const e = earnLines[idxLine];
                                const d = dedLines[idxLine];
                                return (
                                  <tr key={idxLine}>
                                    <td className={`font-sans text-slate-700 ${isUltra ? 'px-2 py-0.5' : 'px-2.5 py-1'}`}>{e ? e[0] : ''}</td>
                                    <td className={`border-r border-slate-300 text-right ${isUltra ? 'px-2 py-0.5' : 'px-2.5 py-1'}`}>{e ? formatNumberIN(e[1]) : ''}</td>
                                    <td className={`font-sans text-slate-700 ${isUltra ? 'px-2 py-0.5' : 'px-2.5 py-1'}`}>{d ? d[0] : ''}</td>
                                    <td className={`text-right ${isUltra ? 'px-2 py-0.5' : 'px-2.5 py-1'}`}>{d ? formatNumberIN(d[1]) : ''}</td>
                                  </tr>
                                );
                              });
                            })()}
                          </tbody>
                          <tfoot>
                            <tr className="border-t border-slate-400 bg-slate-100 font-semibold">
                              <td className="px-2.5 py-1">Gross Earnings</td>
                              <td className="border-r border-slate-300 px-2.5 py-1 text-right font-mono tabular-nums">
                                {formatINR(row.grossWages)}
                              </td>
                              <td className="px-2.5 py-1">Total Deductions</td>
                              <td className="px-2.5 py-1 text-right font-mono tabular-nums">
                                {formatINR(row.totalDeductions)}
                              </td>
                            </tr>
                          </tfoot>
                        </table>

                        {/* Net Pay Band */}
                        <div
                          className={`flex items-center justify-between gap-2 border-t border-slate-400 bg-blue-50/70 ${
                            isUltra ? 'px-2.5 py-1' : 'px-3 py-1.5'
                          }`}
                        >
                          <div className="font-mono font-bold text-blue-950 tabular-nums">
                            NET PAYABLE: {formatINR(row.netPayable)}
                          </div>
                          <div className="text-[10px] text-slate-600 text-right truncate">
                            {isUltra
                              ? `${row.attendance.paymentMode} · A/C ${row.employee.bankAccount}`
                              : numberToIndianWords(row.netPayable)}
                          </div>
                        </div>

                        {/* Single-slip expanded employer summary */}
                        {density === 1 && (
                          <div className="border-t border-slate-300 px-4 py-3 bg-white">
                            <div className="mb-1.5 text-[11px] font-semibold text-slate-700">
                              Employer Statutory Contributions &amp; Monthly CTC Reference
                            </div>
                            <div className="grid grid-cols-6 gap-2 text-center font-mono text-[11px] tabular-nums">
                              <div className="rounded border border-slate-200 p-2">
                                <div className="font-sans text-[10px] text-slate-500">EPF A/c 01</div>
                                <div className="font-semibold">{formatINR(row.pfEmployerEpf)}</div>
                              </div>
                              <div className="rounded border border-slate-200 p-2">
                                <div className="font-sans text-[10px] text-slate-500">EPS A/c 10</div>
                                <div className="font-semibold">{formatINR(row.pfEmployerEps)}</div>
                              </div>
                              <div className="rounded border border-slate-200 p-2">
                                <div className="font-sans text-[10px] text-slate-500">Admin+EDLI</div>
                                <div className="font-semibold">{formatINR(row.pfAdminCharges + row.pfEdliCharges)}</div>
                              </div>
                              <div className="rounded border border-slate-200 p-2">
                                <div className="font-sans text-[10px] text-slate-500">ESIC (3.25%)</div>
                                <div className="font-semibold">{formatINR(row.esicEmployer)}</div>
                              </div>
                              <div className="rounded border border-slate-200 p-2">
                                <div className="font-sans text-[10px] text-slate-500">LWF ER</div>
                                <div className="font-semibold">{formatINR(row.lwfEmployer)}</div>
                              </div>
                              <div className="rounded border border-blue-200 bg-blue-50/50 p-2">
                                <div className="font-sans text-[10px] text-blue-900">Total CTC</div>
                                <div className="font-bold text-blue-900">{formatINR(row.totalCtc)}</div>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Signature Footer */}
                        <div
                          className={`flex items-end justify-between border-t border-slate-300 text-[9px] text-slate-600 ${
                            isUltra ? 'px-2.5 pt-2.5 pb-1' : density === 1 ? 'px-4 pt-12 pb-3' : 'px-3 pt-5 pb-1.5'
                          }`}
                        >
                          <span>Employer / Authorized Signatory</span>
                          <span className="font-mono">
                            Paid: {formatDateIN(row.attendance.paymentDate)}
                          </span>
                          <span>Employee Signature / Thumb</span>
                        </div>
                      </div>

                      {idx < chunk.length - 1 && (
                        <div className="border-b border-dashed border-slate-300" />
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
