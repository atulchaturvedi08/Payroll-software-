import React, { useMemo, useState } from 'react';
import {
  Banknote,
  CalendarDays,
  CheckCheck,
  FileSpreadsheet,
  FileText,
  Search,
  SlidersHorizontal,
  Upload,
} from 'lucide-react';
import { usePayroll } from '../../context/PayrollContext';
import { formatINR, getDaysInMonth, getMonthLabel } from '../../utils/formatters';
import { exportSalarySheetExcel } from '../../utils/excelExport';
import { PageHeader } from '../ui/PageHeader';
import { BulkSalaryProcessModal } from '../modals/BulkSalaryProcessModal';
import { PayrollHeadersModal } from '../modals/PayrollHeadersModal';
import { AttendanceUploadModal } from '../modals/AttendanceUploadModal';

export const PayrollGridView: React.FC = () => {
  const {
    state,
    payrollRows,
    totals,
    activeClient,
    updateAttendance,
    fillAllFullAttendance,
    setRoute,
    notify,
  } = usePayroll();

  const [search, setSearch] = useState('');
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [showHeadersModal, setShowHeadersModal] = useState(false);
  const [showAttendanceModal, setShowAttendanceModal] = useState(false);
  const monthDays = getDaysInMonth(state.selectedMonth);
  const h = state.payrollHeaders;
  const hidden = useMemo(() => new Set(h.hiddenHeads || []), [h.hiddenHeads]);
  const showHead = (k: Parameters<typeof hidden.has>[0]) => !hidden.has(k);
  const customCols = useMemo(
    () => h.customColumns.filter((c) => c.enabled),
    [h.customColumns]
  );

  const visibleRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return payrollRows;
    return payrollRows.filter(
      (r) =>
        r.employee.name.toLowerCase().includes(q) ||
        r.employee.empCode.toLowerCase().includes(q) ||
        r.employee.department.toLowerCase().includes(q)
    );
  }, [payrollRows, search]);

  return (
    <div>
      <PageHeader
        title="Attendance & Monthly Payroll"
        meta={`${getMonthLabel(state.selectedMonth)} (${monthDays} days) · Edit days, OT & deductions for instant live recalculation`}
        actions={
          <>
            <button
              onClick={() => setShowHeadersModal(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <SlidersHorizontal className="h-4 w-4 text-slate-500" />
              Salary Heads
            </button>
            <button
              onClick={() => setShowAttendanceModal(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <CalendarDays className="h-4 w-4 text-slate-500" />
              Upload Attendance
            </button>
            <button
              onClick={() => setShowBulkModal(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-blue-900 bg-white px-3 py-2 text-xs font-semibold text-blue-900 hover:bg-blue-50"
            >
              <Upload className="h-4 w-4" />
              Bulk Process
            </button>
            <button
              onClick={() => setRoute('btr-sheets')}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <Banknote className="h-4 w-4 text-slate-500" />
              BTR & Sheets
            </button>
            <button
              onClick={fillAllFullAttendance}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <CheckCheck className="h-4 w-4 text-slate-500" />
              Mark Full ({monthDays}d)
            </button>
            <button
              onClick={() => setRoute('slips')}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <FileText className="h-4 w-4 text-slate-500" />
              Slips
            </button>
            <button
              onClick={() => {
                exportSalarySheetExcel(
                  payrollRows,
                  state.company,
                  activeClient?.name || 'All Client Sites',
                  state.selectedMonth,
                  state.payrollHeaders
                );
                notify('Downloaded updated Salary Sheet Excel.');
              }}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Export Excel
            </button>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            placeholder="Filter employees..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-md border border-slate-300 py-1.5 pl-9 pr-3 text-sm focus:border-blue-900 focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 tabular-nums">
          <span>Gross: <strong className="font-mono text-slate-900">{formatINR(totals.grossWages)}</strong></span>
          <span>PF EE: <strong className="font-mono text-slate-900">{formatINR(totals.pfEmployee)}</strong></span>
          <span>ESIC EE: <strong className="font-mono text-slate-900">{formatINR(totals.esicEmployee)}</strong></span>
          <span>LWF EE: <strong className="font-mono text-slate-900">{formatINR(totals.lwfEmployee)}</strong></span>
          <span>Net Payable: <strong className="font-mono text-blue-900">{formatINR(totals.netPayable)}</strong></span>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto ledger-scroll">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
              <tr>
                <th className="sticky left-0 z-10 bg-slate-50 px-3 py-3 min-w-[180px] border-r border-slate-200">
                  Employee
                </th>
                <th className="px-2 py-3 text-center whitespace-nowrap">Paid Days</th>
                {showHead('overtime') && <th className="px-2 py-3 text-center whitespace-nowrap">OT Hrs</th>}
                {showHead('incentive') && <th className="px-2 py-3 text-center whitespace-nowrap">{h.incentive}</th>}
                {showHead('advance') && <th className="px-2 py-3 text-center whitespace-nowrap">{h.advance}</th>}
                {showHead('fine') && <th className="px-2 py-3 text-center whitespace-nowrap">{h.fine}</th>}
                {showHead('damageLoss') && <th className="px-2 py-3 text-center whitespace-nowrap">{h.damageLoss}</th>}
                {customCols.map((col) => (
                  <th
                    key={col.id}
                    className={`px-2 py-3 text-center whitespace-nowrap ${
                      col.type === 'earning' ? 'text-emerald-800' : 'text-red-800'
                    }`}
                  >
                    {col.label} ({col.type === 'earning' ? '+' : '-'})
                  </th>
                ))}
                <th className="px-2 py-3 text-right whitespace-nowrap">Gross Wages</th>
                {showHead('pf') && <th className="px-2 py-3 text-right whitespace-nowrap">{h.pf}</th>}
                {showHead('esic') && <th className="px-2 py-3 text-right whitespace-nowrap">{h.esic}</th>}
                {showHead('lwf') && <th className="px-2 py-3 text-right whitespace-nowrap">{h.lwf}</th>}
                <th className="px-2 py-3 text-right whitespace-nowrap">Total Ded.</th>
                <th className="px-3 py-3 text-right whitespace-nowrap">Net Payable</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleRows.map((r) => (
                <tr key={r.employee.id} className="hover:bg-slate-50/70">
                  <td className="sticky left-0 z-10 bg-white px-3 py-2 border-r border-slate-200">
                    <div className="font-semibold text-slate-900">{r.employee.name}</div>
                    <div className="font-mono text-[11px] text-slate-500">
                      {r.employee.empCode} · {r.employee.rateType === 'Daily' ? 'Daily' : 'Monthly'}
                    </div>
                  </td>
                  <td className="px-2 py-2 text-center">
                    <input
                      type="number"
                      min={0}
                      max={monthDays}
                      step="0.5"
                      value={r.attendance.paidDays}
                      onChange={(e) =>
                        updateAttendance(r.employee.id, {
                          paidDays: Math.max(0, Math.min(monthDays, Number(e.target.value) || 0)),
                        })
                      }
                      className="w-16 rounded border border-slate-300 px-1.5 py-1 text-center font-mono tabular-nums focus:border-blue-900 focus:outline-none"
                    />
                  </td>
                  {showHead('overtime') && (
                    <td className="px-2 py-2 text-center">
                      <input
                        type="number"
                        min={0}
                        step="1"
                        value={r.attendance.otHours}
                        onChange={(e) =>
                          updateAttendance(r.employee.id, {
                            otHours: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-14 rounded border border-slate-300 px-1.5 py-1 text-center font-mono tabular-nums focus:border-blue-900 focus:outline-none"
                      />
                    </td>
                  )}
                  {showHead('incentive') && (
                    <td className="px-2 py-2 text-center">
                      <input
                        type="number"
                        min={0}
                        value={r.attendance.incentive}
                        onChange={(e) =>
                          updateAttendance(r.employee.id, {
                            incentive: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-18 rounded border border-slate-300 px-1.5 py-1 text-right font-mono tabular-nums focus:border-blue-900 focus:outline-none"
                      />
                    </td>
                  )}
                  {showHead('advance') && (
                    <td className="px-2 py-2 text-center">
                      <input
                        type="number"
                        min={0}
                        value={r.attendance.advance}
                        onChange={(e) =>
                          updateAttendance(r.employee.id, {
                            advance: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-18 rounded border border-slate-300 px-1.5 py-1 text-right font-mono tabular-nums focus:border-blue-900 focus:outline-none"
                      />
                    </td>
                  )}
                  {showHead('fine') && (
                    <td className="px-2 py-2 text-center">
                      <input
                        type="number"
                        min={0}
                        value={r.attendance.fine}
                        onChange={(e) =>
                          updateAttendance(r.employee.id, {
                            fine: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-16 rounded border border-slate-300 px-1.5 py-1 text-right font-mono tabular-nums focus:border-blue-900 focus:outline-none"
                      />
                    </td>
                  )}
                  {showHead('damageLoss') && (
                    <td className="px-2 py-2 text-center">
                      <input
                        type="number"
                        min={0}
                        value={r.attendance.damageLoss}
                        onChange={(e) =>
                          updateAttendance(r.employee.id, {
                            damageLoss: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-16 rounded border border-slate-300 px-1.5 py-1 text-right font-mono tabular-nums focus:border-blue-900 focus:outline-none"
                      />
                    </td>
                  )}
                  {customCols.map((col) => (
                    <td key={col.id} className="px-2 py-2 text-center">
                      <input
                        type="number"
                        min={0}
                        value={r.attendance.customValues?.[col.id] ?? 0}
                        onChange={(e) =>
                          updateAttendance(r.employee.id, {
                            customValues: {
                              [col.id]: Math.max(0, Number(e.target.value) || 0),
                            },
                          })
                        }
                        className="w-16 rounded border border-slate-300 px-1.5 py-1 text-right font-mono tabular-nums focus:border-blue-900 focus:outline-none"
                      />
                    </td>
                  ))}
                  <td className="px-2 py-2 text-right font-mono font-semibold tabular-nums text-slate-900">
                    {formatINR(r.grossWages)}
                  </td>
                  {showHead('pf') && (
                    <td className="px-2 py-2 text-right font-mono tabular-nums text-slate-600">
                      {formatINR(r.pfEmployee)}
                    </td>
                  )}
                  {showHead('esic') && (
                    <td className="px-2 py-2 text-right font-mono tabular-nums text-slate-600">
                      {formatINR(r.esicEmployee)}
                    </td>
                  )}
                  {showHead('lwf') && (
                    <td className="px-2 py-2 text-right font-mono tabular-nums text-slate-600">
                      {formatINR(r.lwfEmployee)}
                    </td>
                  )}
                  <td className="px-2 py-2 text-right font-mono tabular-nums text-slate-700">
                    {formatINR(r.totalDeductions)}
                  </td>
                  <td className="px-3 py-2 text-right font-mono font-bold tabular-nums text-blue-900">
                    {formatINR(r.netPayable)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t-2 border-slate-300 bg-slate-50 font-semibold text-slate-900">
              <tr>
                <td className="sticky left-0 z-10 bg-slate-50 px-3 py-2.5 border-r border-slate-200">
                  Total ({visibleRows.length} staff)
                </td>
                <td className="px-2 py-2.5 text-center font-mono tabular-nums">
                  {visibleRows.reduce((s, r) => s + r.paidDays, 0)}
                </td>
                {showHead('overtime') && (
                  <td className="px-2 py-2.5 text-center font-mono tabular-nums">
                    {visibleRows.reduce((s, r) => s + r.otHours, 0)}
                  </td>
                )}
                {showHead('incentive') && (
                  <td className="px-2 py-2.5 text-right font-mono tabular-nums">
                    {formatINR(visibleRows.reduce((s, r) => s + r.incentive, 0))}
                  </td>
                )}
                {showHead('advance') && (
                  <td className="px-2 py-2.5 text-right font-mono tabular-nums">
                    {formatINR(visibleRows.reduce((s, r) => s + r.advance, 0))}
                  </td>
                )}
                {showHead('fine') && (
                  <td className="px-2 py-2.5 text-right font-mono tabular-nums">
                    {formatINR(visibleRows.reduce((s, r) => s + r.fine, 0))}
                  </td>
                )}
                {showHead('damageLoss') && (
                  <td className="px-2 py-2.5 text-right font-mono tabular-nums">
                    {formatINR(visibleRows.reduce((s, r) => s + r.damageLoss, 0))}
                  </td>
                )}
                {customCols.map((col) => (
                  <td key={col.id} className="px-2 py-2.5 text-right font-mono tabular-nums">
                    {formatINR(
                      visibleRows.reduce(
                        (s, r) => s + (Number(r.attendance.customValues?.[col.id]) || 0),
                        0
                      )
                    )}
                  </td>
                ))}
                <td className="px-2 py-2.5 text-right font-mono tabular-nums">
                  {formatINR(visibleRows.reduce((s, r) => s + r.grossWages, 0))}
                </td>
                {showHead('pf') && (
                  <td className="px-2 py-2.5 text-right font-mono tabular-nums">
                    {formatINR(visibleRows.reduce((s, r) => s + r.pfEmployee, 0))}
                  </td>
                )}
                {showHead('esic') && (
                  <td className="px-2 py-2.5 text-right font-mono tabular-nums">
                    {formatINR(visibleRows.reduce((s, r) => s + r.esicEmployee, 0))}
                  </td>
                )}
                {showHead('lwf') && (
                  <td className="px-2 py-2.5 text-right font-mono tabular-nums">
                    {formatINR(visibleRows.reduce((s, r) => s + r.lwfEmployee, 0))}
                  </td>
                )}
                <td className="px-2 py-2.5 text-right font-mono tabular-nums">
                  {formatINR(visibleRows.reduce((s, r) => s + r.totalDeductions, 0))}
                </td>
                <td className="px-3 py-2.5 text-right font-mono text-blue-900 tabular-nums">
                  {formatINR(visibleRows.reduce((s, r) => s + r.netPayable, 0))}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {showBulkModal && <BulkSalaryProcessModal onClose={() => setShowBulkModal(false)} />}
      {showHeadersModal && <PayrollHeadersModal onClose={() => setShowHeadersModal(false)} />}
      {showAttendanceModal && <AttendanceUploadModal onClose={() => setShowAttendanceModal(false)} />}
    </div>
  );
};
