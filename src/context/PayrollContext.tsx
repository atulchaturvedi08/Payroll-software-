import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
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
  PayrollHeadersConfig,
  PrincipalParty,
  RateSummaryRow,
  WorkspaceState,
} from '../types/payroll';
import { createSeedState, DEFAULT_PAYROLL_HEADERS } from '../data/seedData';
import {
  aggregatePayrollTotals,
  computeDepartmentSummary,
  computeEmployeePayroll,
  computeRateSummary,
  createDefaultAttendance,
} from '../utils/payrollEngine';
import {
  normalizeWorkspaceState,
  purgeLegacySharedWorkspaceCache,
} from '../utils/storage';
import { apiFetch } from '../utils/api';

interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'info' | 'error';
}

interface WorkspaceApiResponse {
  workspace: Partial<WorkspaceState>;
  initialized: boolean;
  isSampleEligible: boolean;
  updatedAt: string | null;
  clientCompanyName: string;
}

interface PayrollContextValue {
  state: WorkspaceState;
  route: NavRoute;
  setRoute: (r: NavRoute) => void;
  setSelectedMonth: (monthKey: string) => void;
  setSelectedPrincipalPartyId: (partyId: string) => void;
  setSelectedClientId: (clientId: string) => void;
  activeClient: ClientSite | undefined;
  activePrincipalParty: PrincipalParty | undefined;
  filteredEmployees: Employee[];
  payrollRows: ComputedPayrollRow[];
  allPayrollRows: ComputedPayrollRow[];
  totals: ReturnType<typeof aggregatePayrollTotals>;
  departmentSummary: DepartmentSummaryRow[];
  rateSummary: RateSummaryRow[];
  departments: string[];
  activeChallanMeta: ChallanMeta;
  isSampleEligible: boolean;
  workspaceMode: 'client' | 'super_admin';
  targetClientId: string;
  addEmployee: (emp: Employee) => void;
  bulkAddEmployees: (emps: Employee[]) => void;
  updateEmployee: (emp: Employee) => void;
  updateEmployeeJoinStatus: (empId: string, action: 'rejoin' | 'unrejoin', date: string, remarks: string) => void;
  deleteEmployee: (empId: string) => void;
  updateAttendance: (employeeId: string, patch: Partial<AttendanceRecord>) => void;
  bulkUpdateAttendance: (patches: Record<string, Partial<AttendanceRecord>>) => void;
  fillAllFullAttendance: () => void;
  updateCompany: (patch: Partial<CompanyProfile>) => void;
  upsertPrincipalParty: (party: PrincipalParty) => { ok: boolean; error?: string };
  deletePrincipalParty: (partyId: string) => void;
  upsertClient: (client: ClientSite) => void;
  deleteClient: (clientId: string) => void;
  selectSiteAndEnter: (siteId: string) => void;
  updatePayrollHeaders: (headers: PayrollHeadersConfig) => void;
  resetPayrollHeaders: () => void;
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

interface PayrollProviderProps {
  mode: 'client' | 'super_admin';
  targetClientId: string;
  children: React.ReactNode;
}

export const PayrollProvider: React.FC<PayrollProviderProps> = ({
  mode,
  targetClientId,
  children,
}) => {
  const endpoint =
    mode === 'super_admin'
      ? `/api/admin/clients/${encodeURIComponent(targetClientId)}/workspace`
      : '/api/workspace';

  const [state, setState] = useState<WorkspaceState | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSampleEligible, setIsSampleEligible] = useState(false);
  const [route, setRoute] = useState<NavRoute>('sites');
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [onboardingFocusId, setOnboardingFocusId] = useState<string | null>(null);

  const hydratedRef = useRef(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const notify = useCallback((text: string, tone: 'success' | 'info' | 'error' = 'success') => {
    setToast({ id: Date.now(), text, tone });
  }, []);

  const loadFromServer = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    hydratedRef.current = false;
    purgeLegacySharedWorkspaceCache();

    try {
      const res = await apiFetch<WorkspaceApiResponse>(endpoint);
      setIsSampleEligible(Boolean(res.isSampleEligible));

      let nextState: WorkspaceState;
      if (!res.initialized && res.isSampleEligible) {
        // Seed the 16 Haryana sample employees ONLY for the demo client (cli-sbw)
        nextState = createSeedState();
        // Immediately persist initial seed so future loads read straight from DB
        await apiFetch(endpoint, {
          method: 'PUT',
          body: JSON.stringify({ workspace: nextState }),
        }).catch(() => {});
      } else {
        nextState = normalizeWorkspaceState(
          res.workspace || {},
          res.workspace?.company
        );
      }

      setState(nextState);
      hydratedRef.current = true;
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load payroll workspace.');
    } finally {
      setLoading(false);
    }
  }, [endpoint]);

  useEffect(() => {
    loadFromServer();
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [loadFromServer]);

  // Persist every change strictly to this client's isolated Cloud SQL row (debounced)
  useEffect(() => {
    if (!hydratedRef.current || !state) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      apiFetch(endpoint, {
        method: 'PUT',
        body: JSON.stringify({ workspace: state }),
      }).catch((err) => {
        notify(
          err instanceof Error ? err.message : 'Could not save changes to server.',
          'error'
        );
      });
    }, 350);
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [state, endpoint, notify]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const activeClient = useMemo(() => {
    if (!state || !state.selectedClientId || state.selectedClientId === 'ALL') return undefined;
    return state.clients.find((c) => c.id === state.selectedClientId);
  }, [state]);

  const activePrincipalParty = useMemo(() => {
    if (!state) return undefined;
    const pid = state.selectedPrincipalPartyId || activeClient?.principalPartyId;
    if (!pid) return undefined;
    return state.principalParties.find((p) => p.id === pid);
  }, [state, activeClient]);

  const filteredEmployees = useMemo(() => {
    if (!state) return [];
    if (!state.selectedClientId || state.selectedClientId === 'ALL') return state.employees;
    return state.employees.filter((e) => e.clientSiteId === state.selectedClientId);
  }, [state]);

  const allPayrollRows = useMemo(() => {
    if (!state) return [];
    const monthAtt = state.attendanceByMonth[state.selectedMonth] || {};
    return state.employees.map((emp) =>
      computeEmployeePayroll(
        emp,
        monthAtt[emp.id],
        state.company,
        state.selectedMonth,
        state.payrollHeaders
      )
    );
  }, [state]);

  const payrollRows = useMemo(() => {
    if (!state) return [];
    if (!state.selectedClientId || state.selectedClientId === 'ALL') return allPayrollRows;
    return allPayrollRows.filter((r) => r.employee.clientSiteId === state.selectedClientId);
  }, [allPayrollRows, state]);

  const totals = useMemo(() => aggregatePayrollTotals(payrollRows), [payrollRows]);
  const departmentSummary = useMemo(() => computeDepartmentSummary(payrollRows), [payrollRows]);
  const rateSummary = useMemo(() => computeRateSummary(payrollRows), [payrollRows]);

  const departments = useMemo(() => {
    if (!state) return [];
    const set = new Set<string>();
    state.employees.forEach((e) => set.add(e.department));
    return Array.from(set).sort();
  }, [state]);

  const activeChallanMeta: ChallanMeta = useMemo(() => {
    const m = state?.selectedMonth || '2026-11';
    return (
      state?.challanMetaByMonth[m] || {
        pfTrrn: '',
        pfChallanDate: '',
        pfDueDate: `${m}-15`,
        esicChallanNo: '',
        esicChallanDate: '',
        esicDueDate: `${m}-15`,
        lwfReceiptNo: '',
        lwfPaymentDate: '',
        lwfDueDate: `${m}-28`,
      }
    );
  }, [state]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600">
        Loading isolated payroll workspace...
      </div>
    );
  }

  if (loadError || !state) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md rounded-lg border border-red-200 bg-white p-6 text-center shadow-sm">
          <h2 className="text-base font-bold text-slate-900">Could not open workspace</h2>
          <p className="mt-2 text-xs text-red-700">{loadError || 'Workspace unavailable.'}</p>
          <button
            type="button"
            onClick={loadFromServer}
            className="mt-4 rounded-md bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  const updateState = (updater: (prev: WorkspaceState) => WorkspaceState) => {
    setState((prev) => (prev ? updater(prev) : prev));
  };

  const setSelectedMonth = (monthKey: string) => {
    updateState((prev) => ({ ...prev, selectedMonth: monthKey }));
  };

  const setSelectedPrincipalPartyId = (partyId: string) => {
    updateState((prev) => {
      const currentSite = prev.clients.find((c) => c.id === prev.selectedClientId);
      const keepSite = currentSite && currentSite.principalPartyId === partyId;
      return {
        ...prev,
        selectedPrincipalPartyId: partyId,
        selectedClientId: keepSite ? prev.selectedClientId : '',
      };
    });
  };

  const setSelectedClientId = (clientId: string) => {
    updateState((prev) => {
      const site = prev.clients.find((c) => c.id === clientId);
      return {
        ...prev,
        selectedClientId: clientId,
        selectedPrincipalPartyId: site?.principalPartyId || prev.selectedPrincipalPartyId,
      };
    });
  };

  const addEmployee = (emp: Employee) => {
    updateState((prev) => ({
      ...prev,
      employees: [...prev.employees, emp],
    }));
    notify(`Added ${emp.name} (${emp.empCode}) to employee master.`);
  };

  const bulkAddEmployees = (emps: Employee[]) => {
    if (emps.length === 0) return;
    updateState((prev) => ({
      ...prev,
      employees: [...prev.employees, ...emps],
    }));
    notify(`Bulk onboarded ${emps.length} employee${emps.length === 1 ? '' : 's'}.`);
  };

  const updateEmployee = (emp: Employee) => {
    updateState((prev) => ({
      ...prev,
      employees: prev.employees.map((e) => (e.id === emp.id ? emp : e)),
    }));
    notify(`Updated ${emp.name} (${emp.empCode}).`);
  };

  const updateEmployeeJoinStatus = (
    empId: string,
    action: 'rejoin' | 'unrejoin',
    date: string,
    remarks: string
  ) => {
    const nowIso = new Date().toISOString();
    updateState((prev) => ({
      ...prev,
      employees: prev.employees.map((e) => {
        if (e.id !== empId) return e;
        const prevHist = e.employmentHistory || [];
        if (action === 'unrejoin') {
          return {
            ...e,
            status: 'Exited',
            doe: date,
            employmentHistory: [
              ...prevHist,
              {
                action: 'exited',
                date,
                remarks: remarks || 'Marked Unrejoin / Exit',
                byName: prev.company.signatoryName || 'Client Admin',
                byRole: mode,
                timestamp: nowIso,
              },
            ],
          };
        }
        return {
          ...e,
          status: 'Active',
          rejoinDate: date,
          doe: undefined,
          employmentHistory: [
            ...prevHist,
            {
              action: 'rejoined',
              date,
              remarks: remarks || 'Rejoined employee',
              byName: prev.company.signatoryName || 'Client Admin',
              byRole: mode,
              timestamp: nowIso,
            },
          ],
        };
      }),
    }));
    notify(
      action === 'rejoin'
        ? `Employee marked as Rejoined on ${date}.`
        : `Employee marked as Unrejoin / Exited on ${date}.`,
      action === 'rejoin' ? 'success' : 'info'
    );
  };

  const deleteEmployee = (empId: string) => {
    updateState((prev) => {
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
    updateState((prev) => {
      const m = prev.selectedMonth;
      const monthMap = prev.attendanceByMonth[m] || {};
      const current = monthMap[employeeId] || createDefaultAttendance(employeeId, m);
      return {
        ...prev,
        attendanceByMonth: {
          ...prev.attendanceByMonth,
          [m]: {
            ...monthMap,
            [employeeId]: {
              ...current,
              ...patch,
              customValues: patch.customValues
                ? { ...(current.customValues || {}), ...patch.customValues }
                : current.customValues,
            },
          },
        },
      };
    });
  };

  const bulkUpdateAttendance = (patches: Record<string, Partial<AttendanceRecord>>) => {
    const ids = Object.keys(patches);
    if (ids.length === 0) return;
    updateState((prev) => {
      const m = prev.selectedMonth;
      const monthMap = { ...(prev.attendanceByMonth[m] || {}) };
      for (const employeeId of ids) {
        const patch = patches[employeeId];
        const current = monthMap[employeeId] || createDefaultAttendance(employeeId, m);
        monthMap[employeeId] = {
          ...current,
          ...patch,
          customValues: patch.customValues
            ? { ...(current.customValues || {}), ...patch.customValues }
            : current.customValues,
        };
      }
      return {
        ...prev,
        attendanceByMonth: {
          ...prev.attendanceByMonth,
          [m]: monthMap,
        },
      };
    });
    notify(`Bulk processed salary inputs for ${ids.length} employee${ids.length === 1 ? '' : 's'}.`);
  };

  const fillAllFullAttendance = () => {
    updateState((prev) => {
      const m = prev.selectedMonth;
      const monthMap = { ...(prev.attendanceByMonth[m] || {}) };
      for (const emp of prev.employees) {
        if (prev.selectedClientId && prev.selectedClientId !== 'ALL' && emp.clientSiteId !== prev.selectedClientId) {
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
    updateState((prev) => ({
      ...prev,
      company: { ...prev.company, ...patch },
    }));
  };

  const upsertPrincipalParty = (party: PrincipalParty): { ok: boolean; error?: string } => {
    const normalizedPan = (party.pan || '').trim().toUpperCase();
    if (!normalizedPan || !/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(normalizedPan)) {
      const err = 'Enter a valid 10-character PAN number (e.g. ABCDE1234F).';
      notify(err, 'error');
      return { ok: false, error: err };
    }

    const duplicate = state.principalParties.find(
      (p) => p.id !== party.id && (p.pan || '').trim().toUpperCase() === normalizedPan
    );
    if (duplicate) {
      const err = `PAN ${normalizedPan} is already registered to "${duplicate.name}". Multiple Principal Parties with the same PAN are not allowed.`;
      notify(err, 'error');
      return { ok: false, error: err };
    }

    const cleanParty: PrincipalParty = {
      ...party,
      name: party.name.trim(),
      pan: normalizedPan,
      gstin: (party.gstin || '').trim().toUpperCase(),
      code:
        (party.code || '').trim().toUpperCase() ||
        party.name.trim().replace(/[^A-Za-z0-9]/g, '').slice(0, 4).toUpperCase(),
    };

    updateState((prev) => {
      const exists = prev.principalParties.some((p) => p.id === cleanParty.id);
      const nextParties = exists
        ? prev.principalParties.map((p) => (p.id === cleanParty.id ? cleanParty : p))
        : [...prev.principalParties, cleanParty];
      const nextClients = prev.clients.map((c) =>
        c.principalPartyId === cleanParty.id ? { ...c, principalEmployer: cleanParty.name } : c
      );
      return { ...prev, principalParties: nextParties, clients: nextClients };
    });
    notify(`Saved Principal Party: ${cleanParty.name} (PAN: ${normalizedPan})`);
    return { ok: true };
  };

  const deletePrincipalParty = (partyId: string) => {
    updateState((prev) => {
      const removedSiteIds = new Set(
        prev.clients.filter((c) => c.principalPartyId === partyId).map((c) => c.id)
      );
      const nextClients = prev.clients.filter((c) => c.principalPartyId !== partyId);
      const nextSelectedClient = removedSiteIds.has(prev.selectedClientId)
        ? ''
        : prev.selectedClientId;
      const nextSelectedParty =
        prev.selectedPrincipalPartyId === partyId ? '' : prev.selectedPrincipalPartyId;
      return {
        ...prev,
        principalParties: prev.principalParties.filter((p) => p.id !== partyId),
        clients: nextClients,
        selectedPrincipalPartyId: nextSelectedParty,
        selectedClientId: nextSelectedClient,
      };
    });
    notify('Principal Party removed.', 'info');
  };

  const upsertClient = (client: ClientSite) => {
    updateState((prev) => {
      const exists = prev.clients.some((c) => c.id === client.id);
      return {
        ...prev,
        clients: exists
          ? prev.clients.map((c) => (c.id === client.id ? client : c))
          : [...prev.clients, client],
      };
    });
    notify(`Saved site/factory: ${client.name}${client.factoryCode ? ` [${client.factoryCode}]` : ''}`);
  };

  const deleteClient = (clientId: string) => {
    updateState((prev) => ({
      ...prev,
      clients: prev.clients.filter((c) => c.id !== clientId),
      selectedClientId:
        prev.selectedClientId === clientId ? '' : prev.selectedClientId,
    }));
    notify('Site / factory removed.', 'info');
  };

  const selectSiteAndEnter = (siteId: string) => {
    const found = state.clients.find((c) => c.id === siteId);
    updateState((prev) => ({
      ...prev,
      selectedPrincipalPartyId: found?.principalPartyId || '',
      selectedClientId: found ? found.id : '',
    }));
    setRoute('employees');
    if (found) {
      notify(`Selected ${found.name}${found.factoryCode ? ` [${found.factoryCode}]` : ''}`);
    }
  };

  const updatePayrollHeaders = (headers: PayrollHeadersConfig) => {
    updateState((prev) => ({ ...prev, payrollHeaders: headers }));
    notify('Payroll Earning & Deduction headers updated.');
  };

  const resetPayrollHeaders = () => {
    updateState((prev) => ({
      ...prev,
      payrollHeaders: { ...DEFAULT_PAYROLL_HEADERS, customColumns: [], hiddenHeads: [] },
    }));
    notify('Payroll headers reset to default.', 'info');
  };

  const updateChallanMeta = (patch: Partial<ChallanMeta>) => {
    updateState((prev) => {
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
    updateState((prev) => ({
      ...prev,
      invoiceSettings: { ...prev.invoiceSettings, ...patch },
    }));
  };

  const replaceState = (next: WorkspaceState) => {
    setState(normalizeWorkspaceState(next, state.company));
    notify('Backup restored to your isolated workspace.');
  };

  const resetToSample = () => {
    if (isSampleEligible) {
      setState(createSeedState());
      notify('Workspace reset to 16 sample Haryana employees.', 'info');
    } else {
      setState((prev) =>
        prev
          ? {
              ...prev,
              selectedPrincipalPartyId: '',
              selectedClientId: '',
              principalParties: [],
              clients: [],
              employees: [],
              attendanceByMonth: {},
              challanMetaByMonth: {},
            }
          : prev
      );
      notify('Workspace cleared. Only your company profile was kept.', 'info');
    }
  };

  return (
    <PayrollContext.Provider
      value={{
        state,
        route,
        setRoute,
        setSelectedMonth,
        setSelectedPrincipalPartyId,
        setSelectedClientId,
        activeClient,
        activePrincipalParty,
        filteredEmployees,
        payrollRows,
        allPayrollRows,
        totals,
        departmentSummary,
        rateSummary,
        departments,
        activeChallanMeta,
        isSampleEligible,
        workspaceMode: mode,
        targetClientId,
        addEmployee,
        bulkAddEmployees,
        updateEmployee,
        updateEmployeeJoinStatus,
        deleteEmployee,
        updateAttendance,
        bulkUpdateAttendance,
        fillAllFullAttendance,
        updateCompany,
        upsertPrincipalParty,
        deletePrincipalParty,
        upsertClient,
        deleteClient,
        selectSiteAndEnter,
        updatePayrollHeaders,
        resetPayrollHeaders,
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
