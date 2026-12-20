import React from 'react';
import {
  LayoutDashboard,
  Users,
  UserPlus,
  Banknote,
  CalendarClock,
  FileText,
  Table2,
  ClipboardList,
  ShieldCheck,
  HeartPulse,
  Landmark,
  BookOpenCheck,
  Building2,
  Layers,
  ReceiptIndianRupee,
  Settings,
  X,
} from 'lucide-react';
import { NavRoute } from '../../types/payroll';
import { usePayroll } from '../../context/PayrollContext';

interface NavGroup {
  label: string;
  items: { id: NavRoute; label: string; icon: React.ComponentType<{ className?: string }> }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Core Operations',
    items: [
      { id: 'sites', label: 'Parties & Sites', icon: Building2 },
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'employees', label: 'Employee Master', icon: Users },
      { id: 'onboarding', label: 'Onboarding & Docs', icon: UserPlus },
    ],
  },
  {
    label: 'Payroll & Print',
    items: [
      { id: 'payroll', label: 'Attendance & Payroll', icon: CalendarClock },
      { id: 'slips', label: 'Salary Slips (1–4/pg)', icon: FileText },
      { id: 'salary-sheet', label: 'Salary Sheet', icon: Table2 },
      { id: 'wages-sheet', label: 'Wages Sheet (8/pg)', icon: ClipboardList },
      { id: 'btr-sheets', label: 'BTR & All Sheets', icon: Banknote },
    ],
  },
  {
    label: 'Statutory Compliance',
    items: [
      { id: 'pf-challan', label: 'PF Challan (EPFO)', icon: ShieldCheck },
      { id: 'esic-challan', label: 'ESIC Challan', icon: HeartPulse },
      { id: 'lwf-challan', label: 'Haryana LWF Challan', icon: Landmark },
      { id: 'compliance-forms', label: 'Compliance Forms', icon: BookOpenCheck },
    ],
  },
  {
    label: 'Summaries & Billing',
    items: [
      { id: 'dept-summary', label: 'Department Summary', icon: Building2 },
      { id: 'rate-summary', label: 'Rate-Wise Summary', icon: Layers },
      { id: 'invoice', label: 'GST Tax Invoice', icon: ReceiptIndianRupee },
      { id: 'settings', label: 'Settings & Backup', icon: Settings },
    ],
  },
];

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ mobileOpen, onCloseMobile }) => {
  const { route, setRoute, state } = usePayroll();

  const handleSelect = (id: NavRoute) => {
    setRoute(id);
    onCloseMobile();
  };

  const content = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5 shrink-0">
        <button
          onClick={() => handleSelect('dashboard')}
          className="font-display text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap"
        >
          PaySetu <span className="text-blue-900">Compliance</span>
        </button>
        <button
          onClick={onCloseMobile}
          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="mb-1.5 px-3 text-[11px] font-semibold tracking-wider text-slate-400">
              {group.label}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = route === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleSelect(item.id)}
                    className={`flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-[13px] font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-blue-900 text-white'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? 'text-blue-100' : 'text-slate-400'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-slate-200 px-4 py-3 text-xs text-slate-500 shrink-0">
        <div className="font-medium text-slate-800 truncate">{state.company.city}, {state.company.state}</div>
        <div className="mt-0.5 tabular-nums truncate">
          HLWB {state.company.lwfCapYear} · {state.employees.length} Staff
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="no-print hidden lg:fixed lg:inset-y-0 lg:left-0 lg:block lg:w-[248px]">
        {content}
      </aside>
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[264px] max-w-[82vw] h-full shadow-xl">
            {content}
          </aside>
        </div>
      )}
    </>
  );
};
