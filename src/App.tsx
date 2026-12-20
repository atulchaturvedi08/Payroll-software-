import React, { useState } from 'react';
import { Menu } from 'lucide-react';
import { PayrollProvider, usePayroll } from './context/PayrollContext';
import { Sidebar } from './components/layout/Sidebar';
import { Toast } from './components/ui/Toast';
import { DashboardView } from './components/views/DashboardView';
import { EmployeesView } from './components/views/EmployeesView';
import { OnboardingView } from './components/views/OnboardingView';
import { PayrollGridView } from './components/views/PayrollGridView';
import { SalarySlipsView } from './components/views/SalarySlipsView';
import { SalarySheetView } from './components/views/SalarySheetView';
import { WagesSheetView } from './components/views/WagesSheetView';
import { ChallanView } from './components/views/ChallanView';
import { ComplianceFormsView } from './components/views/ComplianceFormsView';
import { SummaryView } from './components/views/SummaryView';
import { InvoiceView } from './components/views/InvoiceView';
import { SettingsView } from './components/views/SettingsView';
import { generateMonthList, getShortMonthLabel } from './utils/formatters';

const ROUTE_LABELS: Record<string, string> = {
  dashboard: 'Dashboard',
  employees: 'Employee Master',
  onboarding: 'Onboarding & Documents',
  payroll: 'Attendance & Payroll',
  slips: 'Salary Slips (1–4 / page)',
  'salary-sheet': 'Salary Sheet',
  'wages-sheet': 'Wages Sheet (8 / page)',
  'pf-challan': 'PF Challan',
  'esic-challan': 'ESIC Challan',
  'lwf-challan': 'Haryana LWF Challan',
  'compliance-forms': 'Compliance Forms',
  'dept-summary': 'Department Summary',
  'rate-summary': 'Rate-Wise Summary',
  invoice: 'GST Tax Invoice',
  settings: 'Settings & Backup',
};

const WorkspaceShell: React.FC = () => {
  const {
    state,
    route,
    setSelectedMonth,
    setSelectedClientId,
  } = usePayroll();
  const [mobileOpen, setMobileOpen] = useState(false);
  const months = generateMonthList();

  const renderView = () => {
    switch (route) {
      case 'dashboard':
        return <DashboardView />;
      case 'employees':
        return <EmployeesView />;
      case 'onboarding':
        return <OnboardingView />;
      case 'payroll':
        return <PayrollGridView />;
      case 'slips':
        return <SalarySlipsView />;
      case 'salary-sheet':
        return <SalarySheetView />;
      case 'wages-sheet':
        return <WagesSheetView />;
      case 'pf-challan':
        return <ChallanView kind="pf" />;
      case 'esic-challan':
        return <ChallanView kind="esic" />;
      case 'lwf-challan':
        return <ChallanView kind="lwf" />;
      case 'compliance-forms':
        return <ComplianceFormsView />;
      case 'dept-summary':
        return <SummaryView mode="dept" />;
      case 'rate-summary':
        return <SummaryView mode="rate" />;
      case 'invoice':
        return <InvoiceView />;
      case 'settings':
        return <SettingsView />;
      default:
        return <DashboardView />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Sidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />

      <div className="lg:pl-[248px] print-reset">
        {/* Top Bar */}
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="truncate text-sm font-medium text-slate-500">
              <span className="hidden sm:inline">Workspace / </span>
              <span className="font-semibold text-slate-900">{ROUTE_LABELS[route]}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <select
              aria-label="Select Client Site"
              value={state.selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
              className="hidden sm:block max-w-[200px] truncate rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-900 focus:outline-none"
            >
              <option value="ALL">All Client Sites ({state.clients.length})</option>
              {state.clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Select Payroll Month"
              value={state.selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-800 focus:border-blue-900 focus:outline-none"
            >
              {months.map((m) => (
                <option key={m} value={m}>
                  {getShortMonthLabel(m)}
                </option>
              ))}
            </select>
          </div>
        </header>

        <main className="mx-auto max-w-[1380px] p-4 sm:p-6 print-reset">
          {renderView()}
        </main>
      </div>

      <Toast />
    </div>
  );
};

export default function App() {
  return (
    <PayrollProvider>
      <WorkspaceShell />
    </PayrollProvider>
  );
}
