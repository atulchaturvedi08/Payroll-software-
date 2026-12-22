import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Factory,
  LogOut,
  Presentation,
  RefreshCw,
  RotateCcw,
  Search,
  UserCheck,
  UserPlus,
  UserX,
  X,
} from 'lucide-react';
import type { Employee, RateType, SkillCategory } from '../../types/payroll';
import type { AuthUser } from '../../types/saas';
import { apiFetch } from '../../utils/api';
import { formatDateIN, formatINR } from '../../utils/formatters';
import { exportWorkflowPresentationPdf } from '../../utils/workflowDeckPdf';
import { EmployeeJoinStatusModal } from '../modals/EmployeeJoinStatusModal';

interface SupervisorFactoryPayload {
  supervisor: { id: string; name: string; email: string; mobile: string };
  clientCompanyName: string;
  party: { id: string; name: string; code: string; pan: string } | null;
  factory: { id: string; name: string; factoryCode?: string; city?: string; state?: string };
  employees: Employee[];
}

interface SupervisorPortalProps {
  user: AuthUser;
  onLogout: () => void;
}

const SKILLS: SkillCategory[] = ['Unskilled', 'Semi-Skilled', 'Skilled', 'Highly Skilled', 'Supervisory'];

export const SupervisorPortal: React.FC<SupervisorPortalProps> = ({ user, onLogout }) => {
  const [data, setData] = useState<SupervisorFactoryPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Active' | 'Exited'>('ALL');
  const [showAddForm, setShowAddForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [joinModal, setJoinModal] = useState<{ employee: Employee; mode: 'rejoin' | 'unrejoin' } | null>(null);

  const [form, setForm] = useState({
    empCode: '',
    name: '',
    fatherOrHusbandName: '',
    gender: 'Male' as 'Male' | 'Female' | 'Other',
    dob: '1996-01-01',
    mobile: '',
    doj: new Date().toISOString().slice(0, 10),
    department: 'Production',
    designation: 'Helper',
    skillCategory: 'Unskilled' as SkillCategory,
    rateType: 'Monthly' as RateType,
    basicRate: 12000,
    daRate: 0,
    hraRate: 0,
    conveyanceRate: 0,
    otherAllowanceRate: 0,
    aadhaar: '',
    pan: '',
    uan: '',
    esicIp: '',
    bankName: '',
    bankAccount: '',
    ifsc: '',
  });

  const flash = (text: string, tone: 'success' | 'error' = 'success') => {
    setToast({ text, tone });
    setTimeout(() => setToast(null), 3500);
  };

  const loadFactory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<SupervisorFactoryPayload>('/api/supervisor/factory');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load assigned factory.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFactory();
  }, [loadFactory]);

  const employees = data?.employees || [];
  const activeCount = employees.filter((e) => e.status === 'Active').length;
  const exitedCount = employees.filter((e) => e.status === 'Exited').length;
  const rejoinedCount = employees.filter((e) => e.status === 'Active' && Boolean(e.rejoinDate)).length;

  const visibleEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((e) => {
      if (statusFilter !== 'ALL' && e.status !== statusFilter) return false;
      if (!q) return true;
      return (
        e.name.toLowerCase().includes(q) ||
        e.empCode.toLowerCase().includes(q) ||
        (e.mobile || '').includes(q) ||
        (e.department || '').toLowerCase().includes(q) ||
        (e.designation || '').toLowerCase().includes(q)
      );
    });
  }, [employees, search, statusFilter]);

  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      flash('Employee name is required.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch<{ employee: Employee }>('/api/supervisor/employees', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setData((prev) =>
        prev ? { ...prev, employees: [res.employee, ...prev.employees] } : prev
      );
      setShowAddForm(false);
      setForm({
        ...form,
        empCode: '',
        name: '',
        fatherOrHusbandName: '',
        mobile: '',
        aadhaar: '',
        pan: '',
        uan: '',
        esicIp: '',
        bankAccount: '',
      });
      flash(`Added ${res.employee.name} (${res.employee.empCode}) to ${data?.factory.name || 'factory'}.`);
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Failed to add employee.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoinStatus = async (action: 'rejoin' | 'unrejoin', date: string, remarks: string) => {
    if (!joinModal) return;
    try {
      const res = await apiFetch<{ employee: Employee }>(
        `/api/supervisor/employees/${encodeURIComponent(joinModal.employee.id)}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({ action, date, remarks }),
        }
      );
      setData((prev) =>
        prev
          ? {
              ...prev,
              employees: prev.employees.map((emp) =>
                emp.id === res.employee.id ? res.employee : emp
              ),
            }
          : prev
      );
      flash(
        action === 'rejoin'
          ? `${res.employee.name} marked as Rejoined.`
          : `${res.employee.name} marked as Unrejoined / Exited.`
      );
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Failed to update employee status.', 'error');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-900 text-white">
              <UserCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-slate-900">
                Supervisor Portal — {user.name}
              </div>
              <div className="truncate text-[11px] text-slate-500">
                {data?.clientCompanyName || 'Assigned Factory Workspace'} · {user.email}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => exportWorkflowPresentationPdf({ preparedBy: data?.clientCompanyName })}
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              title="Download Client & Supervisor Portal Guide (PPT PDF)"
            >
              <Presentation className="h-3.5 w-3.5 text-blue-900" />
              <span className="hidden sm:inline">Guide (PPT)</span>
            </button>
            <button
              type="button"
              onClick={loadFactory}
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              title="Refresh factory employees"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
        {toast && (
          <div
            className={`rounded-md border px-4 py-2.5 text-xs font-semibold ${
              toast.tone === 'error'
                ? 'border-red-200 bg-red-50 text-red-700'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800'
            }`}
          >
            {toast.text}
          </div>
        )}

        {loading ? (
          <div className="rounded-lg border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
            Loading your assigned factory...
          </div>
        ) : error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700">
            {error}
          </div>
        ) : data ? (
          <>
            {/* Locked Hierarchy Banner */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-blue-200 bg-white p-4">
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-slate-400" />
                  <div>
                    <div className="text-[10.5px] font-medium text-slate-500">Principal Party</div>
                    <div className="font-bold text-slate-900">
                      {data.party?.name || '—'} {data.party?.code ? `(${data.party.code})` : ''}
                    </div>
                  </div>
                </div>
                <span className="text-slate-300">→</span>
                <div className="flex items-center gap-2">
                  <Factory className="h-4 w-4 text-blue-900" />
                  <div>
                    <div className="text-[10.5px] font-medium text-slate-500">Assigned Factory</div>
                    <div className="font-bold text-blue-900">
                      {data.factory.factoryCode ? `[${data.factory.factoryCode}] ` : ''}
                      {data.factory.name}
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowAddForm(true)}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <UserPlus className="h-4 w-4" />
                Add Employee (One by One)
              </button>
            </div>

            {/* KPIs */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-slate-200 bg-white p-3.5">
                <div className="text-[11px] font-medium text-slate-500">Total Workers</div>
                <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
                  {employees.length}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-3.5">
                <div className="text-[11px] font-medium text-slate-500">Active</div>
                <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-700">
                  {activeCount}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-3.5">
                <div className="text-[11px] font-medium text-slate-500">Unrejoined / Exited</div>
                <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-700">
                  {exitedCount}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-3.5">
                <div className="text-[11px] font-medium text-slate-500">Rejoined</div>
                <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-blue-900">
                  {rejoinedCount}
                </div>
              </div>
            </div>

            {/* Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3">
              <div className="relative flex-1 min-w-[220px] max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, code, mobile, department..."
                  className="w-full rounded-md border border-slate-300 py-1.5 pl-9 pr-3 text-xs focus:border-blue-900 focus:outline-none"
                />
              </div>
              <div className="flex gap-1 rounded-md border border-slate-200 bg-slate-50 p-0.5">
                {(['ALL', 'Active', 'Exited'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`rounded px-3 py-1 text-xs font-semibold ${
                      statusFilter === st
                        ? 'bg-blue-900 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {st === 'Exited' ? 'Unrejoined' : st}
                  </button>
                ))}
              </div>
            </div>

            {/* Employees Table */}
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Code / Name</th>
                      <th className="px-3 py-3">Dept / Designation</th>
                      <th className="px-3 py-3">Skill / Dates</th>
                      <th className="px-3 py-3 text-right">Fixed Rate</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Rejoin / Unrejoin</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibleEmployees.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                          No employees in this factory yet. Click "Add Employee (One by One)" to onboard workers.
                        </td>
                      </tr>
                    ) : (
                      visibleEmployees.map((emp) => {
                        const rateMonthly =
                          (emp.basicRate +
                            emp.daRate +
                            emp.hraRate +
                            emp.conveyanceRate +
                            emp.otherAllowanceRate) *
                          (emp.rateType === 'Daily' ? 26 : 1);
                        return (
                          <tr key={emp.id} className="hover:bg-slate-50">
                            <td className="px-4 py-3">
                              <div className="font-semibold text-slate-900">{emp.name}</div>
                              <div className="font-mono text-[11px] text-slate-500">
                                {emp.empCode} {emp.mobile ? `· ${emp.mobile}` : ''}
                              </div>
                            </td>
                            <td className="px-3 py-3">
                              <div className="font-medium text-slate-800">{emp.department}</div>
                              <div className="text-[11px] text-slate-500">{emp.designation}</div>
                            </td>
                            <td className="px-3 py-3 font-mono text-[11px] text-slate-600">
                              <div className="font-sans text-slate-800">{emp.skillCategory}</div>
                              <div>DOJ: {formatDateIN(emp.doj)}</div>
                              {emp.doe && <div className="text-amber-700">Exit: {formatDateIN(emp.doe)}</div>}
                              {!emp.doe && emp.rejoinDate && (
                                <div className="text-emerald-700">Rejoin: {formatDateIN(emp.rejoinDate)}</div>
                              )}
                            </td>
                            <td className="px-3 py-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                              {formatINR(rateMonthly)}
                            </td>
                            <td className="px-3 py-3">
                              <span
                                className={`rounded px-2 py-0.5 text-[10.5px] font-semibold ${
                                  emp.status === 'Exited'
                                    ? 'bg-amber-100 text-amber-800'
                                    : emp.rejoinDate
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : 'bg-slate-100 text-slate-700'
                                }`}
                              >
                                {emp.status === 'Exited'
                                  ? 'Unrejoined'
                                  : emp.rejoinDate
                                    ? 'Rejoined'
                                    : emp.status}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap">
                              {emp.status === 'Exited' ? (
                                <button
                                  type="button"
                                  onClick={() => setJoinModal({ employee: emp, mode: 'rejoin' })}
                                  className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                                >
                                  <RotateCcw className="h-3 w-3" /> Rejoin
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setJoinModal({ employee: emp, mode: 'unrejoin' })}
                                  className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                                >
                                  <UserX className="h-3 w-3" /> Unrejoin
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : null}
      </main>

      {/* Add Employee One-by-One Modal */}
      {showAddForm && data && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="sticky top-0 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-3.5">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Add Employee to {data.factory.name}</h3>
                <p className="text-[11px] text-slate-500">
                  Saved instantly to {data.clientCompanyName} · Visible in Client Portal
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAddEmployee} className="grid gap-3 p-5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-700">Employee Code (optional)</label>
                <input
                  value={form.empCode}
                  onChange={(e) => setForm({ ...form, empCode: e.target.value.toUpperCase() })}
                  placeholder="Auto-generated if blank"
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-xs uppercase focus:border-blue-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-700">Full Name *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Worker full name"
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs focus:border-blue-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-700">Father / Husband Name</label>
                <input
                  value={form.fatherOrHusbandName}
                  onChange={(e) => setForm({ ...form, fatherOrHusbandName: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs focus:border-blue-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-700">Mobile Number</label>
                <input
                  value={form.mobile}
                  onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                  placeholder="10-digit mobile"
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-xs focus:border-blue-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-700">Gender</label>
                <select
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value as 'Male' | 'Female' | 'Other' })}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-blue-900 focus:outline-none"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-700">Date of Joining</label>
                <input
                  type="date"
                  value={form.doj}
                  onChange={(e) => setForm({ ...form, doj: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-xs focus:border-blue-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-700">Department</label>
                <input
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs focus:border-blue-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-700">Designation</label>
                <input
                  value={form.designation}
                  onChange={(e) => setForm({ ...form, designation: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs focus:border-blue-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-700">Skill Category</label>
                <select
                  value={form.skillCategory}
                  onChange={(e) => setForm({ ...form, skillCategory: e.target.value as SkillCategory })}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-blue-900 focus:outline-none"
                >
                  {SKILLS.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-700">Rate Type</label>
                <select
                  value={form.rateType}
                  onChange={(e) => setForm({ ...form, rateType: e.target.value as RateType })}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-blue-900 focus:outline-none"
                >
                  <option value="Monthly">Monthly</option>
                  <option value="Daily">Daily</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-700">Basic Rate (INR)</label>
                <input
                  type="number"
                  min={0}
                  value={form.basicRate}
                  onChange={(e) => setForm({ ...form, basicRate: Number(e.target.value) || 0 })}
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-xs focus:border-blue-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-700">DA / HRA (INR)</label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={0}
                    placeholder="DA"
                    value={form.daRate}
                    onChange={(e) => setForm({ ...form, daRate: Number(e.target.value) || 0 })}
                    className="w-full rounded-md border border-slate-300 px-2 py-1.5 font-mono text-xs focus:border-blue-900 focus:outline-none"
                  />
                  <input
                    type="number"
                    min={0}
                    placeholder="HRA"
                    value={form.hraRate}
                    onChange={(e) => setForm({ ...form, hraRate: Number(e.target.value) || 0 })}
                    className="w-full rounded-md border border-slate-300 px-2 py-1.5 font-mono text-xs focus:border-blue-900 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-700">Aadhaar No.</label>
                <input
                  value={form.aadhaar}
                  onChange={(e) => setForm({ ...form, aadhaar: e.target.value.replace(/\D/g, '').slice(0, 12) })}
                  placeholder="12-digit Aadhaar"
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-xs focus:border-blue-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-700">PAN No.</label>
                <input
                  value={form.pan}
                  onChange={(e) => setForm({ ...form, pan: e.target.value.toUpperCase().slice(0, 10) })}
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-xs uppercase focus:border-blue-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-700">UAN (PF)</label>
                <input
                  value={form.uan}
                  onChange={(e) => setForm({ ...form, uan: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-xs focus:border-blue-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-700">ESIC IP</label>
                <input
                  value={form.esicIp}
                  onChange={(e) => setForm({ ...form, esicIp: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-xs focus:border-blue-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-700">Bank A/C No.</label>
                <input
                  value={form.bankAccount}
                  onChange={(e) => setForm({ ...form, bankAccount: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-xs focus:border-blue-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-700">IFSC Code</label>
                <input
                  value={form.ifsc}
                  onChange={(e) => setForm({ ...form, ifsc: e.target.value.toUpperCase() })}
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-xs uppercase focus:border-blue-900 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-3 sm:col-span-2">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-md bg-blue-900 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : 'Add Employee'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {joinModal && (
        <EmployeeJoinStatusModal
          employee={joinModal.employee}
          mode={joinModal.mode}
          onClose={() => setJoinModal(null)}
          onConfirm={handleJoinStatus}
        />
      )}
    </div>
  );
};
