import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import { CheckCircle2, Download, FileSpreadsheet, Upload, X } from 'lucide-react';
import { usePayroll } from '../../context/PayrollContext';
import type { DocumentKey, DocumentRecord, Employee, RateType, SkillCategory, StatutoryMode } from '../../types/payroll';

interface BulkOnboardingModalProps {
  onClose: () => void;
}

interface ParsedPreviewRow {
  emp: Employee;
  factoryMatched: string;
  warning?: string;
}

function defaultDocs(): Record<DocumentKey, DocumentRecord> {
  return {
    aadhaar: { status: 'pending' },
    pan: { status: 'pending' },
    bankProof: { status: 'pending' },
    photo: { status: 'pending' },
    qualification: { status: 'pending' },
    policeVerification: { status: 'pending' },
    medicalFitness: { status: 'pending' },
    signedForm11: { status: 'pending' },
  };
}

export const BulkOnboardingModal: React.FC<BulkOnboardingModalProps> = ({ onClose }) => {
  const { state, activeClient, bulkAddEmployees, notify } = usePayroll();
  const h = state.payrollHeaders;
  const [rows, setRows] = useState<ParsedPreviewRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);

  const downloadTemplate = () => {
    const defaultCode = activeClient?.factoryCode || state.clients[0]?.factoryCode || 'FAC-01';
    const headers = [
      'Factory Code',
      'Emp Code',
      'Name',
      'Father/Husband Name',
      'Gender',
      'Mobile',
      'Department',
      'Designation',
      'Skill Category',
      'Rate Type',
      h.basic,
      h.da,
      h.hra,
      h.conveyance,
      h.otherAllowance,
      'DOJ (YYYY-MM-DD)',
      'UAN',
      'ESIC IP',
      'Aadhaar',
      'PAN',
      'Bank Name',
      'Bank Account',
      'IFSC',
      'PF Mode (capped/actual/exempt)',
      'ESIC Mode (capped/actual/exempt)',
      'LWF (Yes/No)',
    ];
    const sampleRow = [
      defaultCode,
      `EMP-${String(state.employees.length + 1).padStart(3, '0')}`,
      'Amit Sharma',
      'Ramesh Sharma',
      'Male',
      '9812345678',
      'Production',
      'Machine Operator',
      'Skilled',
      'Monthly',
      12500,
      2500,
      2000,
      1000,
      500,
      new Date().toISOString().slice(0, 10),
      '101458299901',
      '13245678900099001',
      '123456789012',
      'ABCDE1234F',
      'State Bank of India',
      '389100112233',
      'SBIN0011534',
      'capped',
      'capped',
      'Yes',
    ];
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([headers, sampleRow]);
    ws['!cols'] = headers.map((col) => ({ wch: Math.max(14, col.length + 3) }));
    XLSX.utils.book_append_sheet(wb, ws, 'Bulk Onboarding');
    XLSX.writeFile(wb, `Bulk_Onboarding_Template_${defaultCode}.xlsx`);
    notify('Downloaded Bulk Onboarding Excel template.');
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
          setError('The uploaded file contains no employee rows.');
          setRows([]);
          return;
        }

        const existingCodes = new Set(state.employees.map((e) => e.empCode.toLowerCase()));
        const parsed: ParsedPreviewRow[] = [];

        json.forEach((raw, idx) => {
          const getVal = (...keys: string[]) => {
            for (const k of keys) {
              const foundKey = Object.keys(raw).find(
                (rk) => rk.trim().toLowerCase() === k.trim().toLowerCase()
              );
              if (foundKey !== undefined && String(raw[foundKey]).trim() !== '') {
                return String(raw[foundKey]).trim();
              }
            }
            return '';
          };

          const name = getVal('Name', 'Employee Name');
          if (!name) return;

          const factoryCode = getVal('Factory Code', 'Site Code');
          const matchedSite =
            state.clients.find(
              (c) => (c.factoryCode || '').toUpperCase() === factoryCode.toUpperCase()
            ) ||
            state.clients.find((c) => c.name.toLowerCase() === factoryCode.toLowerCase()) ||
            activeClient ||
            state.clients[0];

          const empCode =
            getVal('Emp Code', 'Employee Code', 'Code') ||
            `BLK-${String(state.employees.length + idx + 1).padStart(3, '0')}`;
          const pfRaw = getVal('PF Mode (capped/actual/exempt)', 'PF Mode').toLowerCase();
          const pfMode: StatutoryMode =
            pfRaw === 'actual' || pfRaw === 'exempt' ? pfRaw : 'capped';
          const esicRaw = getVal('ESIC Mode (capped/actual/exempt)', 'ESIC Mode').toLowerCase();
          const esicMode: StatutoryMode =
            esicRaw === 'actual' || esicRaw === 'exempt' ? esicRaw : 'capped';
          const lwfRaw = getVal('LWF (Yes/No)', 'LWF').toLowerCase();
          const skillRaw = getVal('Skill Category', 'Skill');
          const validSkills: SkillCategory[] = [
            'Unskilled',
            'Semi-Skilled',
            'Skilled',
            'Highly Skilled',
            'Supervisory',
          ];
          const skillCategory = validSkills.includes(skillRaw as SkillCategory)
            ? (skillRaw as SkillCategory)
            : 'Unskilled';
          const rateType: RateType =
            getVal('Rate Type').toLowerCase() === 'daily' ? 'Daily' : 'Monthly';

          const warning = existingCodes.has(empCode.toLowerCase())
            ? 'Duplicate Emp Code'
            : undefined;
          existingCodes.add(empCode.toLowerCase());

          const emp: Employee = {
            id: `emp-${Date.now()}-${idx}`,
            empCode,
            name,
            fatherOrHusbandName: getVal('Father/Husband Name', 'Father Name') || '—',
            gender: (getVal('Gender') === 'Female' ? 'Female' : 'Male'),
            dob: getVal('DOB') || '1995-01-01',
            mobile: getVal('Mobile', 'Phone'),
            email: getVal('Email'),
            presentAddress: '',
            permanentAddress: '',
            aadhaar: getVal('Aadhaar'),
            pan: getVal('PAN').toUpperCase(),
            uan: getVal('UAN'),
            esicIp: getVal('ESIC IP', 'ESIC No'),
            bankName: getVal('Bank Name', 'Bank'),
            bankAccount: getVal('Bank Account', 'Account No'),
            ifsc: getVal('IFSC').toUpperCase(),
            clientSiteId: matchedSite?.id || '',
            department: getVal('Department', 'Dept') || 'Production',
            designation: getVal('Designation') || 'Associate',
            skillCategory,
            rateType,
            basicRate: Number(getVal(h.basic, 'Basic', 'Basic Rate')) || 0,
            daRate: Number(getVal(h.da, 'DA', 'DA Rate')) || 0,
            hraRate: Number(getVal(h.hra, 'HRA', 'HRA Rate')) || 0,
            conveyanceRate: Number(getVal(h.conveyance, 'Conv', 'Conveyance')) || 0,
            otherAllowanceRate: Number(getVal(h.otherAllowance, 'Other', 'Other Allowance')) || 0,
            doj: getVal('DOJ (YYYY-MM-DD)', 'DOJ') || new Date().toISOString().slice(0, 10),
            status: 'Active',
            nomineeName: '',
            nomineeRelation: '',
            emergencyContact: '',
            statutory: {
              pfMode,
              pfEmployeeRate: 12,
              esicMode,
              lwfEnabled: lwfRaw !== 'no',
              bonusPercent: 8.33,
              gratuityEnabled: false,
              overtimeMultiplier: 2,
            },
            documents: defaultDocs(),
          };

          parsed.push({
            emp,
            factoryMatched: matchedSite
              ? `${matchedSite.factoryCode || ''} ${matchedSite.name}`.trim()
              : 'Unassigned',
            warning,
          });
        });

        setRows(parsed);
      } catch {
        setError('Could not read file. Please upload a valid .xlsx or .csv file.');
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const validRows = rows.filter((r) => !r.warning);

  const handleImport = () => {
    if (validRows.length === 0) return;
    bulkAddEmployees(validRows.map((r) => r.emp));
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
              <h2 className="text-base font-bold text-slate-900">Bulk Employee Onboarding</h2>
              <p className="text-xs text-slate-500">
                Upload Excel (.xlsx) or CSV — matches sites automatically by Factory Code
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
              <div className="font-semibold text-slate-900">Step 1: Download pre-formatted template</div>
              <div>Includes Factory Code column and your custom earning header names ({h.basic}, {h.hra}, etc.).</div>
            </div>
            <button
              type="button"
              onClick={downloadTemplate}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
            >
              <Download className="h-3.5 w-3.5" />
              Download Excel Template
            </button>
          </div>

          <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-300 bg-white p-6 text-center hover:border-blue-900">
            <Upload className="h-6 w-6 text-blue-900" />
            <span className="mt-2 text-sm font-semibold text-slate-800">
              {fileName ? `Selected: ${fileName}` : 'Step 2: Click to upload filled Excel (.xlsx) or CSV'}
            </span>
            <span className="mt-0.5 text-xs text-slate-500">
              Duplicates by Emp Code are skipped automatically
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

          {rows.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800">
                  Preview: {validRows.length} ready to import · {rows.length - validRows.length} skipped
                </span>
              </div>
              <div className="max-h-60 overflow-auto rounded-md border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 font-semibold text-slate-600 sticky top-0">
                    <tr>
                      <th className="px-3 py-2">Emp Code</th>
                      <th className="px-3 py-2">Name</th>
                      <th className="px-3 py-2">Matched Site</th>
                      <th className="px-3 py-2">Dept / Desig</th>
                      <th className="px-3 py-2 text-right">{h.basic}</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((r, i) => (
                      <tr key={i} className={r.warning ? 'bg-amber-50/60' : ''}>
                        <td className="px-3 py-2 font-mono">{r.emp.empCode}</td>
                        <td className="px-3 py-2 font-medium text-slate-900">{r.emp.name}</td>
                        <td className="px-3 py-2 text-slate-600 truncate max-w-[160px]">{r.factoryMatched}</td>
                        <td className="px-3 py-2 text-slate-600">{r.emp.department} / {r.emp.designation}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">{r.emp.basicRate}</td>
                        <td className="px-3 py-2">
                          {r.warning ? (
                            <span className="font-semibold text-amber-700">{r.warning}</span>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Ready
                            </span>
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
            disabled={validRows.length === 0}
            onClick={handleImport}
            className="rounded-md bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
          >
            Import {validRows.length} Employee{validRows.length === 1 ? '' : 's'}
          </button>
        </div>
      </div>
    </div>
  );
};
