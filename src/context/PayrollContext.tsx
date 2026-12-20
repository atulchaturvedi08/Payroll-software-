import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  AttendanceRecord,
  ChallanMeta,
  ClientSite,
  CompanyProfile,
  ComputedPayrollRow,
  DepartmentSummaryRow,
  Employee,
  InvoiceSettings,
  NavRoute,
  RateSummaryRow,
  WorkspaceState,
} from '../types/payroll';
import {
  aggregatePayrollTotals,
  computeDepartmentSummary,
  computeEmployeePayroll,
  computeRateSummary,
  createDefaultAttendance,
} from '../utils/payrollEngine';
import {
  clearWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
} from '../utils/storage';

interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'info' | 'error';
}

interface PayrollContextValue {
  state: WorkspaceState;
  route: NavRoute;
  setRoute: (r: NavRoute) => void;
  setSelectedMonth: (monthKey: string) => void;
  setSelectedClientId: (clientId: string) => void;
  activeClient: ClientSite | undefined;
  filteredEmployees: Employee[];
  payrollRows: ComputedPayrollRow[];
  allPayrollRows: ComputedPayrollRow[];
  totals: ReturnType<typeof aggregatePayrollTotals>;
  departmentSummary: DepartmentSummaryRow[];
  rateSummary: RateSummaryRow[];
  departments: string[];
  activeChallanMeta: ChallanMeta;
  addEmployee: (emp: Employee) => void;
  updateEmployee: (emp: Employee) => void;
  deleteEmployee: (empId: string) => void;
  updateAttendance: (employeeId: string, patch: Partial<AttendanceRecord>) => void;
  fillAllFullAttendance: () => void;
  updateCompany: (patch: Partial<CompanyProfile>) => void;
  upsertClient: (client: ClientSite) => void;
  deleteClient: (clientId: string) => void;
  updateChallanMeta: (patch: Partial<ChallanMeta>) => void;
  updateInvoiceSettings: (patch: Partial<InvoiceSettings>) => void;
  replaceState: (next: WorkspaceState) => void;
  resetToSample: () => void;
  toast: ToastMessage | null;
  notify: (text: string, tone?: 'success' | 'info' | 'error') => void;
  clearToast: () => void;
  onboardingFocusId: string | null;
  setOnboardingFocusId: (id: string | null) => void;
}

const PayrollContext = createContext<PayrollContextValue | null>(null);

export const PayrollProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [state, setState] = useState<WorkspaceState>(() => loadWorkspaceState());
  const [route, setRoute] = useState<NavRoute>('dashboard');
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [onboardingFocusId, setOnboardingFocusId] = useState<string | null>(null);

  useEffect(() => {
    saveWorkspaceState(state);
  }, [state]);

  const notify = (text: string, tone: 'success' | 'info' | 'error' = 'success') => {
    setToast({ id: Date.now(), text, tone });
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const activeClient = useMemo(() => {
    if (state.selectedClientId === 'ALL') return undefined;
    return state.clients.find((c) => c.id === state.selectedClientId);
  }, [state.clients, state.selectedClientId]);

  const filteredEmployees = useMemo(() => {
    if (state.selectedClientId === 'ALL') return state.employees;
    return state.employees.filter((e) => e.clientSiteId === state.selectedClientId);
  }, [state.employees, state.selectedClientId]);

  const allPayrollRows = useMemo(() => {
    const monthAtt = state.attendanceByMonth[state.selectedMonth] || {};
    return state.employees.map((emp) =>
      computeEmployeePayroll(emp, monthAtt[emp.id], state.company, state.selectedMonth)
    );
  }, [state.employees, state.attendanceByMonth, state.selectedMonth, state.company]);

  const payrollRows = useMemo(() => {
    if (state.selectedClientId === 'ALL') return allPayrollRows;
    return allPayrollRows.filter((r) => r.employee.clientSiteId === state.selectedClientId);
  }, [allPayrollRows, state.selectedClientId]);

  const totals = useMemo(() => aggregatePayrollTotals(payrollRows), [payrollRows]);
  const departmentSummary = useMemo(() => computeDepartmentSummary(payrollRows), [payrollRows]);
  const rateSummary = useMemo(() => computeRateSummary(payrollRows), [payrollRows]);

  const departments = useMemo(() => {
    const set = new Set<string>();
    state.employees.forEach((e) => set.add(e.department));
    return Array.from(set).sort();
  }, [state.employees]);

  const activeChallanMeta: ChallanMeta = useMemo(() => {
    return (
      state.challanMetaByMonth[state.selectedMonth] || {
        pfTrrn: '',
        pfChallanDate: '',
        pfDueDate: `${state.selectedMonth}-15`,
        esicChallanNo: '',
        esicChallanDate: '',
        esicDueDate: `${state.selectedMonth}-15`,
        lwfReceiptNo: '',
        lwfPaymentDate: '',
        lwfDueDate: `${state.selectedMonth}-28`,
      }
    );
  }, [state.challanMetaByMonth, state.selectedMonth]);

  const setSelectedMonth = (monthKey: string) => {
    setState((prev) => ({ ...prev, selectedMonth: monthKey }));
  };

  const setSelectedClientId = (clientId: string) => {
    setState((prev) => ({ ...prev, selectedClientId: clientId }));
  };

  const addEmployee = (emp: Employee) => {
    setState((prev) => ({
      ...prev,
      employees: [...prev.employees, emp],
    }));
    notify(`Added ${emp.name} (${emp.empCode}) to employee master.`);
  };

  const updateEmployee = (emp: Employee) => {
    setState((prev) => ({
      ...prev,
      employees: prev.employees.map((e) => (e.id === emp.id ? emp : e)),
    }));
    notify(`Updated ${emp.name} (${emp.empCode}).`);
  };

  const deleteEmployee = (empId: string) => {
    setState((prev) => {
      const target = prev.employees.find((e) => e.id === empId);
      if (target) {
        notify(`Removed ${target.name} from master.`, 'info');
      }
      return {
        ...prev,
        employees: prev.employees.filter((e) => e.id !== empId),
      };
    });
  };

  const updateAttendance = (employeeId: string, patch: Partial<AttendanceRecord>) => {
    setState((prev) => {
      const m = prev.selectedMonth;
      const monthMap = prev.attendanceByMonth[m] || {};
      const current = monthMap[employeeId] || createDefaultAttendance(employeeId, m);
      return {
        ...prev,
        attendanceByMonth: {
          ...prev.attendanceByMonth,
          [m]: {
            ...monthMap,
            [employeeId]: { ...current, ...patch },
          },
        },
      };
    });
  };

  const fillAllFullAttendance = () => {
    setState((prev) => {
      const m = prev.selectedMonth;
      const monthMap = { ...(prev.attendanceByMonth[m] || {}) };
      for (const emp of prev.employees) {
        if (prev.selectedClientId !== 'ALL' && emp.clientSiteId !== prev.selectedClientId) {
          continue;
        }
        const def = createDefaultAttendance(emp.id, m);
        monthMap[emp.id] = {
          ...(monthMap[emp.id] || def),
          paidDays: def.monthDays,
          dailyMarks: def.dailyMarks,
        };
      }
      return {
        ...prev,
        attendanceByMonth: { ...prev.attendanceByMonth, [m]: monthMap },
      };
    });
    notify('Marked full attendance for displayed employees.');
  };

  const updateCompany = (patch: Partial<CompanyProfile>) => {
    setState((prev) => ({
      ...prev,
      company: { ...prev.company, ...patch },
    }));
  };

  const upsertClient = (client: ClientSite) => {
    setState((prev) => {
      const exists = prev.clients.some((c) => c.id === client.id);
      return {
        ...prev,
        clients: exists
          ? prev.clients.map((c) => (c.id === client.id ? client : c))
          : [...prev.clients, client],
      };
    });
    notify(`Saved client site: ${client.name}`);
  };

  const deleteClient = (clientId: string) => {
    setState((prev) => ({
      ...prev,
      clients: prev.clients.filter((c) => c.id !== clientId),
      selectedClientId:
        prev.selectedClientId === clientId ? 'ALL' : prev.selectedClientId,
    }));
    notify('Client site removed.', 'info');
  };

  const updateChallanMeta = (patch: Partial<ChallanMeta>) => {
    setState((prev) => {
      const m = prev.selectedMonth;
      const cur = prev.challanMetaByMonth[m] || activeChallanMeta;
      return {
        ...prev,
        challanMetaByMonth: {
          ...prev.challanMetaByMonth,
          [m]: { ...cur, ...patch },
        },
      };
    });
  };

  const updateInvoiceSettings = (patch: Partial<InvoiceSettings>) => {
    setState((prev) => ({
      ...prev,
      invoiceSettings: { ...prev.invoiceSettings, ...patch },
    }));
  };

  const replaceState = (next: WorkspaceState) => {
    setState(next);
    notify('Backup restored successfully.');
  };

  const resetToSample = () => {
    const fresh = clearWorkspaceState();
    setState(fresh);
    notify('Workspace reset to 16 sample Haryana employees.', 'info');
  };

  return (
    <PayrollContext.Provider
      value={{
        state,
        route,
        setRoute,
        setSelectedMonth,
        setSelectedClientId,
        activeClient,
        filteredEmployees,
        payrollRows,
        allPayrollRows,
        totals,
        departmentSummary,
        rateSummary,
        departments,
        activeChallanMeta,
        addEmployee,
        updateEmployee,
        deleteEmployee,
        updateAttendance,
        fillAllFullAttendance,
        updateCompany,
        upsertClient,
        deleteClient,
        updateChallanMeta,
        updateInvoiceSettings,
        replaceState,
        resetToSample,
        toast,
        notify,
        clearToast: () => setToast(null),
        onboardingFocusId,
        setOnboardingFocusId,
      }}
    >
      {children}
    </PayrollContext.Provider>
  );
};

export function usePayroll(): PayrollContextValue {
  const ctx = useContext(PayrollContext);
  if (!ctx) throw new Error('usePayroll must be used inside PayrollProvider');
  return ctx;
}
