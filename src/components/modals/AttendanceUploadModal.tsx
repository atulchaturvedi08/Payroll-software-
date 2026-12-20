import React, { useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { CheckCircle2, Download, FileSpreadsheet, Upload, X } from 'lucide-react';
import { usePayroll } from '../../context/PayrollContext';
import type { AttendanceRecord } from '../../types/payroll';
import { getDaysInMonth, getMonthLabel } from '../../utils/formatters';

interface AttendanceUploadModalProps {
  onClose: () => void;
}

interface ParsedAttendanceRow {
  empCode: string;
  empName: string;
  employeeId?: string;
  oldPaidDays: number;
  newPaidDays: number;
  otHours: number;
  weeklyOffs: number;
  holidays: number;
  dailyMarks?: string[];
  mode: 'muster' | 'summary';
  matched: boolean;
}

function normalizeMark(raw: unknown): string {
  const s = String(raw ?? '').trim().toUpperCase();
  if (!s) return 'P';
  if (s === 'WO' || s === 'W' || s === 'OFF') return 'WO';
  if (s === 'H' || s === 'PH' || s === 'HOL' || s === 'NH') return 'H';
  if (s === 'L' || s === 'EL' || s === 'CL' || s === 'SL' || s === 'PL') return 'L';
  if (s === 'HD' || s === 'HALF' || s === '0.5') return 'HD';
  if (s === 'A' || s === 'AB' || s === 'ABS' || s === '0') return 'A';
  return 'P';
}

function calcFromMarks(marks: string[]): { paidDays: number; weeklyOffs: number; holidays: number } {
  let paidDays = 0;
  let weeklyOffs = 0;
  let holidays = 0;
  for (const m of marks) {
    if (m === 'WO') {
      weeklyOffs += 1;
      paidDays += 1;
    } else if (m === 'H') {
      holidays += 1;
      paidDays += 1;
    } else if (m === 'HD') {
      paidDays += 0.5;
    } else if (m === 'A') {
      // 0
    } else {
      paidDays += 1;
    }
  }
  return { paidDays, weeklyOffs, holidays };
}

export const AttendanceUploadModal: React.FC<AttendanceUploadModalProps> = ({ onClose }) => {
  const { state, payrollRows, activeClient, bulkUpdateAttendance, notify } = usePayroll();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [parsed, setParsed] = useState<ParsedAttendanceRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>('');

  const monthDays = getDaysInMonth(state.selectedMonth);
  const monthLabel = getMonthLabel(state.selectedMonth);

  const handleDownloadTemplate = () => {
    const dayCols = Array.from({ length: monthDays }, (_, i) => String(i + 1));
    const header = ['Emp Code', 'Employee Name', 'Department', 'OT Hours', 'Paid Days', ...dayCols];
    const rows = payrollRows.map((r) => [
      r.employee.empCode,
      r.employee.name,
      r.employee.department,
      r.otHours,
      r.paidDays,
      ...Array.from({ length: monthDays }, (_, d) => (r.attendance.dailyMarks?.[d] || 'P').toUpperCase()),
    ]);
    const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
    ws['!cols'] = [{ wch: 12 }, { wch: 24 }, { wch: 14 }, { wch: 10 }, { wch: 10 }, ...dayCols.map(() => ({ wch: 5 }))];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Attendance');
    XLSX.writeFile(wb, `Attendance_Template_${activeClient?.factoryCode || 'Site'}_${state.selectedMonth}.xlsx`);
    notify('Downloaded Attendance Sheet template (.xlsx).');
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setFileName(file.name);
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
      if (rows.length === 0) {
        setError('Uploaded file has no rows.');
        return;
      }

      const keys = Object.keys(rows[0]);
      const empByCode = new Map(payrollRows.map((r) => [r.employee.empCode.trim().toUpperCase(), r]));

      // Detect daily muster columns ("1".."31" or "D1".."D31")
      const dayKeyMap: { day: number; key: string }[] = [];
      for (const k of keys) {
        const clean = k.trim().toUpperCase().replace(/^DAY\s*/i, '').replace(/^D/i, '');
        if (/^\d{1,2}$/.test(clean)) {
          const d = Number(clean);
          if (d >= 1 && d <= monthDays) dayKeyMap.push({ day: d, key: k });
        }
      }
      dayKeyMap.sort((a, b) => a.day - b.day);
      const isMuster = dayKeyMap.length >= 15;

      const findVal = (obj: Record<string, unknown>, candidates: string[]) => {
        for (const c of candidates) {
          const hit = keys.find((k) => k.trim().toLowerCase() === c.toLowerCase());
          if (hit) return obj[hit];
        }
        return '';
      };

      const out: ParsedAttendanceRow[] = [];
      for (const row of rows) {
        const empCode = String(findVal(row, ['Emp Code', 'Employee Code', 'EmpCode', 'Code'])).trim().toUpperCase();
        if (!empCode) continue;
        const match = empByCode.get(empCode);
        const otRaw = findVal(row, ['OT Hours', 'OT Hrs', 'OT', 'Overtime Hours']);
        const otHours = Math.max(0, Number(otRaw) || 0);

        if (isMuster) {
          const marks = Array.from({ length: monthDays }, (_, idx) => {
            const entry = dayKeyMap.find((dk) => dk.day === idx + 1);
            return entry ? normalizeMark(row[entry.key]) : 'P';
          });
          const calc = calcFromMarks(marks);
          out.push({
            empCode,
            empName: match?.employee.name || String(findVal(row, ['Employee Name', 'Name']) || 'Unknown'),
            employeeId: match?.employee.id,
            oldPaidDays: match?.paidDays ?? 0,
            newPaidDays: Math.min(monthDays, calc.paidDays),
            otHours,
            weeklyOffs: calc.weeklyOffs,
            holidays: calc.holidays,
            dailyMarks: marks,
            mode: 'muster',
            matched: Boolean(match),
          });
        } else {
          const paidRaw = findVal(row, ['Paid Days', 'Days Worked', 'Present Days', 'Days']);
          const woRaw = findVal(row, ['WO', 'Weekly Offs', 'Weekly Off']);
          const holRaw = findVal(row, ['PH', 'Holiday', 'Holidays', 'H']);
          const newPaid = Math.max(0, Math.min(monthDays, Number(paidRaw) || 0));
          out.push({
            empCode,
            empName: match?.employee.name || String(findVal(row, ['Employee Name', 'Name']) || 'Unknown'),
            employeeId: match?.employee.id,
            oldPaidDays: match?.paidDays ?? 0,
            newPaidDays: newPaid,
            otHours,
            weeklyOffs: Math.max(0, Number(woRaw) || (match?.attendance.weeklyOffs ?? 4)),
            holidays: Math.max(0, Number(holRaw) || 0),
            mode: 'summary',
            matched: Boolean(match),
          });
        }
      }

      if (out.length === 0) {
        setError('Could not find valid "Emp Code" rows. Download the template and try again.');
        return;
      }
      setParsed(out);
    } catch {
      setError('Could not read Excel/CSV file. Please upload a valid .xlsx, .xls, or .csv sheet.');
    }
    e.target.value = '';
  };

  const matchedRows = parsed.filter((r) => r.matched && r.employeeId);

  const handleApply = () => {
    const patches: Record<string, Partial<AttendanceRecord>> = {};
    for (const r of matchedRows) {
      if (!r.employeeId) continue;
      patches[r.employeeId] = {
        paidDays: r.newPaidDays,
        otHours: r.otHours,
        weeklyOffs: r.weeklyOffs,
        holidays: r.holidays,
        ...(r.dailyMarks ? { dailyMarks: r.dailyMarks } : {}),
      };
    }
    bulkUpdateAttendance(patches);
    notify(`Applied attendance sheet for ${matchedRows.length} employee${matchedRows.length === 1 ? '' : 's'}.`);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="h-5 w-5 text-blue-900" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Upload Attendance Sheet — {monthLabel}
              </h2>
              <p className="text-xs text-slate-500">
                Supports Daily Muster Roll (1–{monthDays} days with P/A/WO/H/L/HD) or Summary sheet (Paid Days & OT Hours)
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-slate-50 p-4">
            <div className="text-xs text-slate-600">
              <div className="font-semibold text-slate-900">Step 1: Download Pre-Filled Attendance Template</div>
              <p className="mt-0.5">
                Includes {payrollRows.length} employees from {activeClient?.name || 'selected site'} with daily columns (P, A, WO, H, L, HD).
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
            >
              <Download className="h-4 w-4 text-blue-900" />
              Download Template
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-dashed border-blue-900/40 bg-blue-50/40 p-4">
            <div className="text-xs text-slate-700">
              <div className="font-semibold text-slate-900">Step 2: Upload Filled Excel / CSV Sheet</div>
              <p className="mt-0.5">{fileName ? `Selected: ${fileName}` : 'Accepts .xlsx, .xls, or .csv files'}</p>
            </div>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <Upload className="h-4 w-4" />
              Choose File
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFile}
              className="hidden"
            />
          </div>

          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          {parsed.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800">
                  Preview: {matchedRows.length} matched / {parsed.length} rows ({parsed[0].mode === 'muster' ? 'Daily Muster Roll detected' : 'Summary Sheet detected'})
                </span>
                {parsed.length > matchedRows.length && (
                  <span className="text-amber-700">
                    {parsed.length - matchedRows.length} unmatched Emp Code skipped
                  </span>
                )}
              </div>
              <div className="max-h-64 overflow-auto rounded-md border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-slate-50 font-semibold text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2">Emp Code</th>
                      <th className="px-3 py-2">Employee</th>
                      <th className="px-3 py-2 text-center">Old → New Days</th>
                      <th className="px-3 py-2 text-center">OT Hrs</th>
                      <th className="px-3 py-2 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {parsed.map((row) => (
                      <tr key={row.empCode} className={row.matched ? '' : 'bg-amber-50/50 text-slate-400'}>
                        <td className="px-3 py-1.5 font-mono">{row.empCode}</td>
                        <td className="px-3 py-1.5 font-medium text-slate-900">{row.empName}</td>
                        <td className="px-3 py-1.5 text-center font-mono tabular-nums">
                          {row.oldPaidDays} → <strong className="text-blue-900">{row.newPaidDays}</strong>
                        </td>
                        <td className="px-3 py-1.5 text-center font-mono tabular-nums">{row.otHours}</td>
                        <td className="px-3 py-1.5 text-right">
                          {row.matched ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Ready
                            </span>
                          ) : (
                            <span className="text-amber-700 font-medium">Not in site</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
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
            disabled={matchedRows.length === 0}
            onClick={handleApply}
            className="rounded-md bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
          >
            Apply Attendance ({matchedRows.length})
          </button>
        </div>
      </div>
    </div>
  );
};
