import React, { useState } from 'react';
import { Plus, RotateCcw, SlidersHorizontal, Trash2, Undo2, X } from 'lucide-react';
import { usePayroll } from '../../context/PayrollContext';
import type {
  CustomPayrollColumn,
  PayrollHeadersConfig,
  PayrollStandardHeadKey,
} from '../../types/payroll';

interface PayrollHeadersModalProps {
  onClose: () => void;
}

const EARNING_HEADS: { key: PayrollStandardHeadKey; hint: string }[] = [
  { key: 'basic', hint: 'Basic' },
  { key: 'da', hint: 'DA' },
  { key: 'hra', hint: 'HRA' },
  { key: 'conveyance', hint: 'Conveyance' },
  { key: 'otherAllowance', hint: 'Other Allowance' },
  { key: 'overtime', hint: 'Overtime' },
  { key: 'incentive', hint: 'Incentive' },
  { key: 'arrear', hint: 'Arrear' },
];

const DEDUCTION_HEADS: { key: PayrollStandardHeadKey; hint: string }[] = [
  { key: 'pf', hint: 'PF (EE)' },
  { key: 'esic', hint: 'ESIC (EE)' },
  { key: 'lwf', hint: 'LWF (EE)' },
  { key: 'advance', hint: 'Advance' },
  { key: 'fine', hint: 'Fine' },
  { key: 'damageLoss', hint: 'Damage / Loss' },
  { key: 'tds', hint: 'TDS' },
  { key: 'otherDeduction', hint: 'Other Ded.' },
];

export const PayrollHeadersModal: React.FC<PayrollHeadersModalProps> = ({ onClose }) => {
  const { state, updatePayrollHeaders, resetPayrollHeaders } = usePayroll();
  const [draft, setDraft] = useState<PayrollHeadersConfig>({
    ...state.payrollHeaders,
    customColumns: state.payrollHeaders.customColumns.map((c) => ({ ...c })),
    hiddenHeads: [...(state.payrollHeaders.hiddenHeads || [])],
  });
  const [newEarnLabel, setNewEarnLabel] = useState('');
  const [newDedLabel, setNewDedLabel] = useState('');

  const hiddenSet = new Set<PayrollStandardHeadKey>(draft.hiddenHeads || []);

  const toggleHideHead = (key: PayrollStandardHeadKey) => {
    setDraft((prev) => {
      const current = new Set<PayrollStandardHeadKey>(prev.hiddenHeads || []);
      if (current.has(key)) current.delete(key);
      else current.add(key);
      return { ...prev, hiddenHeads: Array.from(current) };
    });
  };

  const addHead = (type: 'earning' | 'deduction') => {
    const label = (type === 'earning' ? newEarnLabel : newDedLabel).trim();
    if (!label) return;
    const col: CustomPayrollColumn = {
      id: `cust_${type === 'earning' ? 'e' : 'd'}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      label,
      type,
      enabled: true,
    };
    setDraft((prev) => ({ ...prev, customColumns: [...prev.customColumns, col] }));
    if (type === 'earning') setNewEarnLabel('');
    else setNewDedLabel('');
  };

  const customEarnings = draft.customColumns.filter((c) => c.type === 'earning');
  const customDeductions = draft.customColumns.filter((c) => c.type === 'deduction');

  const handleSave = () => {
    updatePayrollHeaders(draft);
    onClose();
  };

  const renderSection = (
    title: string,
    accentClass: string,
    stdHeads: { key: PayrollStandardHeadKey; hint: string }[],
    customHeads: CustomPayrollColumn[],
    type: 'earning' | 'deduction',
    newLabel: string,
    setNewLabel: (v: string) => void,
    placeholder: string
  ) => {
    const activeStd = stdHeads.filter((h) => !hiddenSet.has(h.key));
    const hiddenStd = stdHeads.filter((h) => hiddenSet.has(h.key));

    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className={`text-xs font-bold uppercase tracking-wider ${accentClass}`}>
            {title}
          </h3>
          <span className="text-[11px] text-slate-500">
            {activeStd.length + customHeads.filter((c) => c.enabled).length} active heads
          </span>
        </div>

        {/* Standard Heads (Rename or Delete/Remove) */}
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {activeStd.map(({ key, hint }) => (
            <div
              key={key}
              className="rounded-md border border-slate-200 bg-white p-2 focus-within:border-blue-900"
            >
              <div className="mb-1 flex items-center justify-between gap-1">
                <span className="text-[10px] font-medium text-slate-400">{hint}</span>
                <button
                  type="button"
                  onClick={() => toggleHideHead(key)}
                  title={`Remove ${hint} head`}
                  className="rounded p-0.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
              <input
                value={draft[key]}
                onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
                className="w-full bg-transparent text-xs font-semibold text-slate-900 focus:outline-none"
              />
            </div>
          ))}
        </div>

        {/* Deleted / Removed Standard Heads (Quick Restore) */}
        {hiddenStd.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-dashed border-slate-300 bg-slate-50 px-3 py-2">
            <span className="text-[11px] font-medium text-slate-500 mr-1">Removed:</span>
            {hiddenStd.map(({ key, hint }) => (
              <button
                key={key}
                type="button"
                onClick={() => toggleHideHead(key)}
                className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:border-blue-900 hover:text-blue-900"
              >
                <Undo2 className="h-3 w-3" />
                Restore {hint}
              </button>
            ))}
          </div>
        )}

        {/* Custom Added Heads in this section */}
        {customHeads.length > 0 && (
          <div className="space-y-1.5">
            {customHeads.map((col) => (
              <div
                key={col.id}
                className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs"
              >
                <label className="flex items-center gap-2 flex-1 min-w-0">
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
                    className="h-3.5 w-3.5 rounded border-slate-300 text-blue-900"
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
                <span className="shrink-0 text-[10px] font-semibold uppercase text-slate-500">
                  Custom
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      customColumns: prev.customColumns.filter((c) => c.id !== col.id),
                    }))
                  }
                  title={`Delete ${col.label}`}
                  className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Inline Add New Head */}
        <div className="flex items-center gap-2">
          <input
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addHead(type);
              }
            }}
            placeholder={placeholder}
            className="flex-1 rounded-md border border-slate-300 px-3 py-1.5 text-xs focus:border-blue-900 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => addHead(type)}
            className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap ${
              type === 'earning'
                ? 'bg-emerald-700 hover:bg-emerald-800'
                : 'bg-red-700 hover:bg-red-800'
            }`}
          >
            <Plus className="h-3.5 w-3.5" />
            Add {type === 'earning' ? 'Earning' : 'Deduction'} Head
          </button>
        </div>
      </div>
    );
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
                Modify Salary Heads (Earnings & Deductions)
              </h2>
              <p className="text-xs text-slate-500">
                Add, rename, or remove any Earning or Deduction head. Changes apply across Payroll, Slips, Sheets & Excel.
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-6">
          {renderSection(
            'Earning Heads (+)',
            'text-emerald-800',
            EARNING_HEADS,
            customEarnings,
            'earning',
            newEarnLabel,
            setNewEarnLabel,
            'New earning head (e.g. Attendance Bonus, Night Shift, Special Allow.)'
          )}

          <div className="border-t border-slate-200 pt-5">
            {renderSection(
              'Deduction Heads (-)',
              'text-red-800',
              DEDUCTION_HEADS,
              customDeductions,
              'deduction',
              newDedLabel,
              setNewDedLabel,
              'New deduction head (e.g. Canteen, Uniform, Loan EMI, Transport)'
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
              Save Salary Heads
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
