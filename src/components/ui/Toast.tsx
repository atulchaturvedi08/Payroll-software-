import React from 'react';
import { CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';
import { usePayroll } from '../../context/PayrollContext';

export const Toast: React.FC = () => {
  const { toast, clearToast } = usePayroll();
  if (!toast) return null;

  const styles =
    toast.tone === 'error'
      ? 'bg-red-950 text-white border-red-800'
      : toast.tone === 'info'
        ? 'bg-slate-900 text-white border-slate-700'
        : 'bg-blue-950 text-white border-blue-800';

  const Icon =
    toast.tone === 'error'
      ? AlertTriangle
      : toast.tone === 'info'
        ? Info
        : CheckCircle2;

  return (
    <div
      role="status"
      className={`no-print fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-lg border px-4 py-3 text-sm shadow-lg ${styles}`}
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span className="font-medium">{toast.text}</span>
      <button
        onClick={clearToast}
        className="ml-1 rounded p-0.5 text-white/70 hover:text-white transition-colors"
        aria-label="Close notification"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
};
