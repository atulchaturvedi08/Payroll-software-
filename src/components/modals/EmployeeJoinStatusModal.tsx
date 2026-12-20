import React, { useState } from 'react';
import { History, RotateCcw, UserX, X } from 'lucide-react';
import type { Employee } from '../../types/payroll';
import { formatDateIN } from '../../utils/formatters';

interface EmployeeJoinStatusModalProps {
  employee: Employee;
  mode: 'rejoin' | 'unrejoin';
  onClose: () => void;
  onConfirm: (action: 'rejoin' | 'unrejoin', date: string, remarks: string) => Promise<void> | void;
}

export const EmployeeJoinStatusModal: React.FC<EmployeeJoinStatusModalProps> = ({
  employee,
  mode,
  onClose,
  onConfirm,
}) => {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [remarks, setRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isRejoin = mode === 'rejoin';
  const history = [...(employee.employmentHistory || [])].reverse();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!date) return;
    setSubmitting(true);
    try {
      await onConfirm(mode, date, remarks.trim());
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2">
            {isRejoin ? (
              <RotateCcw className="h-4.5 w-4.5 text-emerald-700" />
            ) : (
              <UserX className="h-4.5 w-4.5 text-amber-700" />
            )}
            <h3 className="text-sm font-bold text-slate-900">
              {isRejoin ? 'Rejoin Employee' : 'Unrejoin / Exit Employee'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div className="rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
            <div className="font-bold text-slate-900">{employee.name}</div>
            <div className="mt-0.5 font-mono text-slate-600">
              {employee.empCode} · {employee.designation} · Current: <strong>{employee.status}</strong>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {isRejoin ? 'Rejoin Date *' : 'Exit / Unrejoin Date *'}
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-xs focus:border-blue-900 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Reason / Remarks
            </label>
            <input
              type="text"
              maxLength={200}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder={
                isRejoin
                  ? 'e.g. Returned after leave / Re-hired for new shift'
                  : 'e.g. Resigned / Absconding / Contract completed'
              }
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs focus:border-blue-900 focus:outline-none"
            />
          </div>

          {history.length > 0 && (
            <div className="space-y-1.5 border-t border-slate-200 pt-3">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                <History className="h-3.5 w-3.5" /> Employment History ({history.length})
              </div>
              <div className="max-h-32 space-y-1 overflow-y-auto pr-1">
                {history.map((h, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between rounded bg-slate-50 px-2.5 py-1.5 text-[11px]"
                  >
                    <div className="min-w-0">
                      <span
                        className={`font-semibold uppercase ${
                          h.action === 'rejoined'
                            ? 'text-emerald-700'
                            : h.action === 'exited'
                              ? 'text-amber-700'
                              : 'text-blue-900'
                        }`}
                      >
                        {h.action === 'exited' ? 'Unrejoin' : h.action}
                      </span>
                      {h.remarks ? (
                        <span className="ml-1.5 text-slate-600 truncate">· {h.remarks}</span>
                      ) : null}
                    </div>
                    <span className="ml-2 shrink-0 font-mono text-slate-500">
                      {formatDateIN(h.date)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`rounded-md px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 ${
                isRejoin
                  ? 'bg-emerald-700 hover:bg-emerald-800'
                  : 'bg-amber-700 hover:bg-amber-800'
              }`}
            >
              {submitting
                ? 'Saving...'
                : isRejoin
                  ? 'Confirm Rejoin'
                  : 'Confirm Unrejoin'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
