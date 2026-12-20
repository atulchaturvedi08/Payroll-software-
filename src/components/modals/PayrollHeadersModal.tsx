import React, { useState } from 'react';
import { Plus, RotateCcw, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { usePayroll } from '../../context/PayrollContext';
import type { CustomPayrollColumn, PayrollHeadersConfig } from '../../types/payroll';

interface PayrollHeadersModalProps {
  onClose: () => void;
}

export const PayrollHeadersModal: React.FC<PayrollHeadersModalProps> = ({ onClose }) => {
  const { state, updatePayrollHeaders, resetPayrollHeaders } = usePayroll();
  const [draft, setDraft] = useState<PayrollHeadersConfig>({
    ...state.payrollHeaders,
    customColumns: state.payrollHeaders.customColumns.map((c) => ({ ...c })),
  });
  const [newColLabel, setNewColLabel] = useState('');
  const [newColType, setNewColType] = useState<'earning' | 'deduction'>('earning');

  const handleAddCustomCol = () => {
    const label = newColLabel.trim();
    if (!label) return;
    const col: CustomPayrollColumn = {
      id: `cust_${Date.now()}`,
      label,
      type: newColType,
      enabled: true,
    };
    setDraft((prev) => ({ ...prev, customColumns: [...prev.customColumns, col] }));
    setNewColLabel('');
  };

  const handleSave = () => {
    updatePayrollHeaders(draft);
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
            <SlidersHorizontal className="h-5 w-5 text-blue-900" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Customize Earning & Deduction Headers
              </h2>
              <p className="text-xs text-slate-500">
                Renamed labels & custom columns apply across Payroll Grid, Bulk Excel, Salary Slips & Sheets
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-6">
          {/* Standard Earning Headers */}
          <div>
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-emerald-800">
              Earning Headers
            </h3>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {([
                ['basic', 'Basic'],
                ['da', 'DA'],
                ['hra', 'HRA'],
                ['conveyance', 'Conveyance'],
                ['otherAllowance', 'Other Allowance'],
                ['overtime', 'Overtime'],
                ['incentive', 'Incentive'],
                ['arrear', 'Arrear'],
              ] as [keyof Omit<PayrollHeadersConfig, 'customColumns'>, string][]).map(([key, hint]) => (
                <label key={key} className="block">
                  <span className="mb-1 block text-[11px] font-medium text-slate-500">{hint}</span>
                  <input
                    value={draft[key]}
                    onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-blue-900 focus:outline-none"
                  />
                </label>
              ))}
            </div>
          </div>

          {/* Standard Deduction Headers */}
          <div className="border-t border-slate-200 pt-4">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-red-800">
              Deduction Headers
            </h3>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {([
                ['pf', 'PF (EE)'],
                ['esic', 'ESIC (EE)'],
                ['lwf', 'LWF (EE)'],
                ['advance', 'Advance'],
                ['fine', 'Fine'],
                ['damageLoss', 'Damage / Loss'],
                ['tds', 'TDS'],
                ['otherDeduction', 'Other Ded.'],
              ] as [keyof Omit<PayrollHeadersConfig, 'customColumns'>, string][]).map(([key, hint]) => (
                <label key={key} className="block">
                  <span className="mb-1 block text-[11px] font-medium text-slate-500">{hint}</span>
                  <input
                    value={draft[key]}
                    onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-blue-900 focus:outline-none"
                  />
                </label>
              ))}
            </div>
          </div>

          {/* Extra Custom Columns */}
          <div className="border-t border-slate-200 pt-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Custom Extra Columns (e.g. Night Shift Allowance, Canteen, Uniform)
            </h3>

            <div className="flex flex-wrap items-center gap-2">
              <input
                value={newColLabel}
                onChange={(e) => setNewColLabel(e.target.value)}
                placeholder="Column label (e.g. Attendance Bonus)"
                className="flex-1 min-w-[200px] rounded-md border border-slate-300 px-3 py-1.5 text-xs focus:border-blue-900 focus:outline-none"
              />
              <select
                value={newColType}
                onChange={(e) => setNewColType(e.target.value as 'earning' | 'deduction')}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium"
              >
                <option value="earning">Earning (+)</option>
                <option value="deduction">Deduction (-)</option>
              </select>
              <button
                type="button"
                onClick={handleAddCustomCol}
                className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Column
              </button>
            </div>

            {draft.customColumns.length > 0 && (
              <div className="space-y-2">
                {draft.customColumns.map((col) => (
                  <div
                    key={col.id}
                    className="flex items-center justify-between gap-3 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                  >
                    <label className="flex items-center gap-2.5 flex-1 min-w-0">
                      <input
                        type="checkbox"
                        checked={col.enabled}
                        onChange={() =>
                          setDraft((prev) => ({
                            ...prev,
                            customColumns: prev.customColumns.map((c) =>
                              c.id === col.id ? { ...c, enabled: !c.enabled } : c
                            ),
                          }))
                        }
                        className="h-4 w-4 rounded border-slate-300 text-blue-900"
                      />
                      <input
                        value={col.label}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            customColumns: prev.customColumns.map((c) =>
                              c.id === col.id ? { ...c, label: e.target.value } : c
                            ),
                          }))
                        }
                        className="flex-1 rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium"
                      />
                    </label>
                    <span
                      className={`shrink-0 text-[11px] font-semibold uppercase ${
                        col.type === 'earning' ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {col.type}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          customColumns: prev.customColumns.filter((c) => c.id !== col.id),
                        }))
                      }
                      className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-5 py-3.5">
          <button
            type="button"
            onClick={() => {
              resetPayrollHeaders();
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Defaults
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="rounded-md bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              Save Headers
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
