import React, { useEffect, useState } from 'react';
import { ArrowLeft, LogOut, Menu, ShieldCheck } from 'lucide-react';
import { PayrollProvider, usePayroll } from './context/PayrollContext';
import { Sidebar } from './components/layout/Sidebar';
import { Toast } from './components/ui/Toast';
import { PartyFactoryGate } from './components/ui/PartyFactoryGate';
import { DashboardView } from './components/views/DashboardView';
import { SitesAndPartiesView } from './components/views/SitesAndPartiesView';
import { EmployeesView } from './components/views/EmployeesView';
import { OnboardingView } from './components/views/OnboardingView';
import { PayrollGridView } from './components/views/PayrollGridView';
import { SalarySlipsView } from './components/views/SalarySlipsView';
import { SalarySheetView } from './components/views/SalarySheetView';
import { WagesSheetView } from './components/views/WagesSheetView';
import { SheetsAndBtrView } from './components/views/SheetsAndBtrView';
import { ChallanView } from './components/views/ChallanView';
import { ComplianceFormsView } from './components/views/ComplianceFormsView';
import { SummaryView } from './components/views/SummaryView';
import { InvoiceView } from './components/views/InvoiceView';
import { SettingsView } from './components/views/SettingsView';
import { LandingPortal } from './components/saas/LandingPortal';
import { SuperAdminPortal } from './components/saas/SuperAdminPortal';
import { OpsSupportPortal } from './components/saas/OpsSupportPortal';
import { SupervisorPortal } from './components/saas/SupervisorPortal';
import { ClientAccountPanel } from './components/saas/ClientAccountPanel';
import { generateMonthList, getShortMonthLabel } from './utils/formatters';
import { apiFetch, setAuthToken } from './utils/api';
import { firebaseLogOut } from './lib/firebase';
import type { AuthUser, ClientAccount, PlanDef } from './types/saas';

const ROUTE_LABELS: Record<string, string> = {
  sites: 'Parties & Sites',
  dashboard: 'Dashboard',
  employees: 'Employee Master',
  onboarding: 'Onboarding & Documents',
  payroll: 'Attendance & Payroll',
  slips: 'Salary Slips (1–4 / page)',
  'salary-sheet': 'Salary Sheet',
  'wages-sheet': 'Wages Sheet (8 / page)',
  'btr-sheets': 'BTR & All Sheets',
  'pf-challan': 'PF Challan',
  'esic-challan': 'ESIC Challan',
  'lwf-challan': 'Haryana LWF Challan',
  'compliance-forms': 'Compliance Forms',
  'dept-summary': 'Department Summary',
  'rate-summary': 'Rate-Wise Summary',
  invoice: 'GST Tax Invoice',
  settings: 'Settings & Backup',
};

interface WorkspaceShellProps {
  clientAccount: ClientAccount;
  isSuperAdminView?: boolean;
  onBackToSuperAdmin?: () => void;
  onOpenAccount?: () => void;
  onLogout: () => void;
}

const WorkspaceShell: React.FC<WorkspaceShellProps> = ({
  clientAccount,
  isSuperAdminView = false,
  onBackToSuperAdmin,
  onOpenAccount,
  onLogout,
}) => {
  const {
    state,
    route,
    activeClient,
    activePrincipalParty,
    setSelectedMonth,
    setSelectedPrincipalPartyId,
    setSelectedClientId,
  } = usePayroll();
  const [mobileOpen, setMobileOpen] = useState(false);
  const months = generateMonthList();

  // Routes that do NOT require an active Principal Party -> Factory selection
  const UNGATED_ROUTES = new Set(['sites', 'dashboard', 'settings']);
  const requiresGate = !UNGATED_ROUTES.has(route) && (!activePrincipalParty || !activeClient);

  const factoriesForActiveParty = state.selectedPrincipalPartyId
    ? state.clients.filter((c) => c.principalPartyId === state.selectedPrincipalPartyId)
    : [];

  const renderView = () => {
    if (requiresGate) {
      return <PartyFactoryGate targetLabel={ROUTE_LABELS[route] || 'this module'} />;
    }
    switch (route) {
      case 'sites':
        return <SitesAndPartiesView />;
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
      case 'btr-sheets':
        return <SheetsAndBtrView />;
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
              <span className="hidden sm:inline">{clientAccount.companyName} / </span>
              <span className="font-semibold text-slate-900">{ROUTE_LABELS[route]}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <select
              aria-label="Select Principal Party"
              value={state.selectedPrincipalPartyId}
              onChange={(e) => setSelectedPrincipalPartyId(e.target.value)}
              className="hidden lg:block max-w-[175px] truncate rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-900 focus:outline-none"
            >
              <option value="">1. Select Party...</option>
              {state.principalParties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.code})
                </option>
              ))}
            </select>

            <select
              aria-label="Select Factory or Site"
              disabled={!state.selectedPrincipalPartyId}
              value={state.selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
              className="hidden md:block max-w-[185px] truncate rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs font-medium text-slate-700 focus:border-blue-900 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
            >
              <option value="">
                {!state.selectedPrincipalPartyId ? '2. Select Factory...' : 'Select Factory...'}
              </option>
              {factoriesForActiveParty.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.factoryCode ? `[${c.factoryCode}] ` : ''}{c.name}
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

            {isSuperAdminView && onBackToSuperAdmin ? (
              <button
                type="button"
                onClick={onBackToSuperAdmin}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Back to Admin</span>
              </button>
            ) : (
              onOpenAccount && (
                <button
                  type="button"
                  onClick={onOpenAccount}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  title="Subscription & KYC"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-blue-900" />
                  <span className="hidden sm:inline">KYC & Plan</span>
                </button>
              )
            )}

            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              title="Logout"
              aria-label="Logout"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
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
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [clientAccount, setClientAccount] = useState<ClientAccount | null>(null);
  const [adminInspectClient, setAdminInspectClient] = useState<ClientAccount | null>(null);
  const [plans, setPlans] = useState<PlanDef[]>([]);
  const [showClientAccountPanel, setShowClientAccountPanel] = useState(false);

  useEffect(() => {
    apiFetch<{ plans: PlanDef[] }>('/api/public/plans')
      .then((res) => setPlans(res.plans || []))
      .catch(() => {});
  }, []);

  const handleAuthenticated = (user: AuthUser, client: ClientAccount | null) => {
    setAuthUser(user);
    setClientAccount(client);
    setShowClientAccountPanel(false);
    if (user.role === 'client') {
      apiFetch<{ client: ClientAccount; plans: PlanDef[] }>('/api/client/me')
        .then((res) => {
          setClientAccount(res.client);
          setPlans(res.plans || []);
        })
        .catch(() => {});
    }
  };

  const handleLogout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore logout network errors
    }
    try {
      await firebaseLogOut();
    } catch {
      // ignore if user used OTP rather than Google SSO
    }
    setAuthToken(null);
    setAuthUser(null);
    setClientAccount(null);
    setAdminInspectClient(null);
    setShowClientAccountPanel(false);
  };

  if (!authUser) {
    return <LandingPortal onAuthenticated={handleAuthenticated} />;
  }

  if (authUser.role === 'super_admin') {
    if (adminInspectClient) {
      return (
        <PayrollProvider
          key={`admin-${adminInspectClient.id}`}
          mode="super_admin"
          targetClientId={adminInspectClient.id}
        >
          <WorkspaceShell
            clientAccount={adminInspectClient}
            isSuperAdminView
            onBackToSuperAdmin={() => setAdminInspectClient(null)}
            onLogout={handleLogout}
          />
        </PayrollProvider>
      );
    }
    return (
      <SuperAdminPortal
        user={authUser}
        onOpenClientWorkspace={(client) => setAdminInspectClient(client)}
        onLogout={handleLogout}
      />
    );
  }

  if (authUser.role === 'ops_support') {
    return <OpsSupportPortal user={authUser} onLogout={handleLogout} />;
  }

  if (authUser.role === 'supervisor') {
    return <SupervisorPortal user={authUser} onLogout={handleLogout} />;
  }

  // Client Portal
  if (!clientAccount) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600">
        Loading client account...
      </div>
    );
  }

  const isSubscriptionActive = clientAccount.subscriptionStatus === 'active';

  if (!isSubscriptionActive || showClientAccountPanel) {
    return (
      <ClientAccountPanel
        client={clientAccount}
        plans={plans}
        onClientUpdated={setClientAccount}
        onBackToPayroll={isSubscriptionActive ? () => setShowClientAccountPanel(false) : undefined}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <PayrollProvider
      key={`client-${clientAccount.id}`}
      mode="client"
      targetClientId={clientAccount.id}
    >
      <WorkspaceShell
        clientAccount={clientAccount}
        onOpenAccount={() => setShowClientAccountPanel(true)}
        onLogout={handleLogout}
      />
    </PayrollProvider>
  );
}
