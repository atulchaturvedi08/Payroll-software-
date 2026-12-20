import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import { CheckCircle2, Download, FileSpreadsheet, Upload, X } from 'lucide-react';
import { usePayroll } from '../../context/PayrollContext';
import type { AttendanceRecord } from '../../types/payroll';
import { getDaysInMonth, getMonthLabel } from '../../utils/formatters';

interface BulkSalaryProcessModalProps {
  onClose: () => void;
}

interface ParsedSalaryPatch {
  employeeId: string;
  empCode: string;
  name: string;
  oldPaidDays: number;
  newPaidDays: number;
  newOtHours: number;
  patch: Partial<AttendanceRecord>;
}

export const BulkSalaryProcessModal: React.FC<BulkSalaryProcessModalProps> = ({ onClose }) => {
  const { state, payrollRows, activeClient, bulkUpdateAttendance, notify } = usePayroll();
  const h = state.payrollHeaders;
  const customCols = h.customColumns.filter((c) => c.enabled);
  const monthDays = getDaysInMonth(state.selectedMonth);

  const [parsed, setParsed] = useState<ParsedSalaryPatch[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);

  const downloadTemplate = () => {
    const headers = [
      'Factory Code',
      'Emp Code',
      'Employee Name',
      'Paid Days',
      'OT Hours',
      h.incentive,
      h.arrear,
      h.advance,
      h.fine,
      h.damageLoss,
      h.tds,
      h.otherDeduction,
      ...customCols.map((c) => c.label),
    ];

    const dataRows = payrollRows.map((r) => {
      const site = state.clients.find((c) => c.id === r.employee.clientSiteId);
      const customVals = r.attendance.customValues || {};
      return [
        site?.factoryCode || '',
        r.employee.empCode,
        r.employee.name,
        r.attendance.paidDays,
        r.attendance.otHours,
        r.attendance.incentive,
        r.attendance.arrear,
        r.attendance.advance,
        r.attendance.fine,
        r.attendance.damageLoss,
        r.attendance.tds,
        r.attendance.otherDeduction,
        ...customCols.map((c) => Number(customVals[c.id]) || 0),
      ];
    });

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([headers, ...dataRows]);
    ws['!cols'] = headers.map((col) => ({ wch: Math.max(13, col.length + 3) }));
    XLSX.utils.book_append_sheet(wb, ws, 'Bulk Salary');
    const tag = activeClient?.factoryCode || 'ALL';
    XLSX.writeFile(wb, `Bulk_Salary_Process_${tag}_${state.selectedMonth}.xlsx`);
    notify('Downloaded pre-filled Bulk Salary Process template.');
  };

  const parseFile = (file: File | null) => {
    if (!file) return;
    setError(null);
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const wb = XLSX.read(reader.result, { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });
        if (json.length === 0) {
          setError('No rows found in uploaded file.');
          setParsed([]);
          return;
        }

        const empByCode = new Map(
          state.employees.map((e) => [e.empCode.trim().toLowerCase(), e])
        );
        const attMap = state.attendanceByMonth[state.selectedMonth] || {};
        const out: ParsedSalaryPatch[] = [];

        json.forEach((raw) => {
          const getNum = (...keys: string[]) => {
            for (const k of keys) {
              const fk = Object.keys(raw).find(
                (rk) => rk.trim().toLowerCase() === k.trim().toLowerCase()
              );
              if (fk !== undefined && String(raw[fk]).trim() !== '') {
                const n = Number(raw[fk]);
                if (Number.isFinite(n)) return Math.max(0, n);
              }
            }
            return undefined;
          };
          const getStr = (...keys: string[]) => {
            for (const k of keys) {
              const fk = Object.keys(raw).find(
                (rk) => rk.trim().toLowerCase() === k.trim().toLowerCase()
              );
              if (fk !== undefined) return String(raw[fk]).trim();
            }
            return '';
          };

          const code = getStr('Emp Code', 'Employee Code', 'Code').toLowerCase();
          const emp = empByCode.get(code);
          if (!emp) return;

          const current = attMap[emp.id];
          const paidDaysVal = getNum('Paid Days', 'Days');
          const paidDays = Math.min(
            monthDays,
            paidDaysVal !== undefined ? paidDaysVal : current?.paidDays ?? monthDays
          );
          const otHours = getNum('OT Hours', 'OT Hrs', 'OT') ?? current?.otHours ?? 0;

          const customValues: Record<string, number> = {};
          customCols.forEach((c) => {
            const val = getNum(c.label);
            if (val !== undefined) customValues[c.id] = val;
          });

          const patch: Partial<AttendanceRecord> = {
            paidDays,
            otHours,
            incentive: getNum(h.incentive, 'Incentive') ?? current?.incentive ?? 0,
            arrear: getNum(h.arrear, 'Arrear') ?? current?.arrear ?? 0,
            advance: getNum(h.advance, 'Advance') ?? current?.advance ?? 0,
            fine: getNum(h.fine, 'Fine') ?? current?.fine ?? 0,
            damageLoss: getNum(h.damageLoss, 'Damage / Loss', 'Damage') ?? current?.damageLoss ?? 0,
            tds: getNum(h.tds, 'TDS') ?? current?.tds ?? 0,
            otherDeduction:
              getNum(h.otherDeduction, 'Other Ded.', 'Other Deduction') ??
              current?.otherDeduction ??
              0,
            ...(Object.keys(customValues).length > 0 ? { customValues } : {}),
          };

          out.push({
            employeeId: emp.id,
            empCode: emp.empCode,
            name: emp.name,
            oldPaidDays: current?.paidDays ?? monthDays,
            newPaidDays: paidDays,
            newOtHours: otHours,
            patch,
          });
        });

        if (out.length === 0) {
          setError('No matching Emp Codes found. Use the downloaded template so Emp Codes match.');
        }
        setParsed(out);
      } catch {
        setError('Could not read file. Upload a valid .xlsx or .csv file.');
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleApply = () => {
    if (parsed.length === 0) return;
    const patches: Record<string, Partial<AttendanceRecord>> = {};
    parsed.forEach((p) => {
      patches[p.employeeId] = p.patch;
    });
    bulkUpdateAttendance(patches);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="h-5 w-5 text-blue-900" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Bulk Salary Process — {getMonthLabel(state.selectedMonth)}
              </h2>
              <p className="text-xs text-slate-500">
                {activeClient
                  ? `${activeClient.name} [${activeClient.factoryCode || '—'}]`
                  : 'All Sites'}{' '}
                · Process days, OT & all Earning/Deduction heads in bulk
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div className="text-xs text-slate-600">
              <div className="font-semibold text-slate-900">Step 1: Export pre-filled employee sheet</div>
              <div>Includes all {payrollRows.length} active employees, custom headers & custom earning/deduction columns.</div>
            </div>
            <button
              type="button"
              onClick={downloadTemplate}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
            >
              <Download className="h-3.5 w-3.5" />
              Download Pre-filled Sheet
            </button>
          </div>

          <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-300 bg-white p-6 text-center hover:border-blue-900">
            <Upload className="h-6 w-6 text-blue-900" />
            <span className="mt-2 text-sm font-semibold text-slate-800">
              {fileName ? `Selected: ${fileName}` : 'Step 2: Upload updated Excel (.xlsx) or CSV'}
            </span>
            <span className="mt-0.5 text-xs text-slate-500">
              Instant live recalculation of PF, ESIC, Haryana LWF, Net Pay & Slips after apply
            </span>
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              className="sr-only"
              onChange={(e) => parseFile(e.target.files?.[0] || null)}
            />
          </label>

          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          {parsed.length > 0 && (
            <div className="max-h-60 overflow-auto rounded-md border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 font-semibold text-slate-600 sticky top-0">
                  <tr>
                    <th className="px-3 py-2">Emp Code</th>
                    <th className="px-3 py-2">Name</th>
                    <th className="px-3 py-2 text-center">Paid Days (Old → New)</th>
                    <th className="px-3 py-2 text-center">OT Hrs</th>
                    <th className="px-3 py-2 text-right">{h.incentive}</th>
                    <th className="px-3 py-2 text-right">{h.advance}</th>
                    <th className="px-3 py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {parsed.map((p) => (
                    <tr key={p.employeeId}>
                      <td className="px-3 py-2 font-mono">{p.empCode}</td>
                      <td className="px-3 py-2 font-medium text-slate-900">{p.name}</td>
                      <td className="px-3 py-2 text-center font-mono tabular-nums">
                        {p.oldPaidDays} → <strong className="text-blue-900">{p.newPaidDays}</strong>
                      </td>
                      <td className="px-3 py-2 text-center font-mono tabular-nums">{p.newOtHours}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">{p.patch.incentive}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">{p.patch.advance}</td>
                      <td className="px-3 py-2 text-emerald-700 font-semibold">
                        <span className="inline-flex items-center gap-1">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Ready
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={parsed.length === 0}
            onClick={handleApply}
            className="rounded-md bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
          >
            Apply Salary for {parsed.length} Employee{parsed.length === 1 ? '' : 's'}
          </button>
        </div>
      </div>
    </div>
  );
};
