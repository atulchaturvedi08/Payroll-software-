import React, { useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  UserPlus,
  Search,
  Pencil,
  FileCheck2,
  FolderDown,
  Trash2,
  RotateCcw,
  UserX,
} from 'lucide-react';
import { usePayroll } from '../../context/PayrollContext';
import type { Employee } from '../../types/payroll';
import { formatDateIN, formatINR } from '../../utils/formatters';
import { exportEmployeesExcel } from '../../utils/excelExport';
import { exportCompletePersonalFilePdf } from '../../utils/personalFilePdf';
import { PageHeader } from '../ui/PageHeader';
import { BulkOnboardingModal } from '../modals/BulkOnboardingModal';
import { EmployeeJoinStatusModal } from '../modals/EmployeeJoinStatusModal';

export const EmployeesView: React.FC = () => {
  const {
    state,
    filteredEmployees,
    departments,
    setRoute,
    setOnboardingFocusId,
    updateEmployeeJoinStatus,
    deleteEmployee,
    notify,
  } = usePayroll();

  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [joinModal, setJoinModal] = useState<{ employee: Employee; mode: 'rejoin' | 'unrejoin' } | null>(null);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return filteredEmployees.filter((e) => {
      if (deptFilter !== 'ALL' && e.department !== deptFilter) return false;
      if (statusFilter !== 'ALL' && e.status !== statusFilter) return false;
      if (!q) return true;
      return (
        e.name.toLowerCase().includes(q) ||
        e.empCode.toLowerCase().includes(q) ||
        e.designation.toLowerCase().includes(q) ||
        e.uan.includes(q) ||
        e.mobile.includes(q)
      );
    });
  }, [filteredEmployees, search, deptFilter, statusFilter]);

  const handleOpenDocs = (empId: string) => {
    setOnboardingFocusId(empId);
    setRoute('onboarding');
  };

  const handleExport = () => {
    exportEmployeesExcel(visible, state.company);
    notify(`Exported ${visible.length} employees to Excel.`);
  };

  return (
    <div>
      <PageHeader
        title="Employee Master"
        meta={`${visible.length} of ${filteredEmployees.length} workers · Statutory rules & KYC document status`}
        actions={
          <>
            <button
              onClick={handleExport}
              className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
            >
              <FileSpreadsheet className="h-4 w-4 text-slate-500" />
              Export Excel
            </button>
            <button
              onClick={() => setShowBulkModal(true)}
              className="inline-flex items-center gap-2 rounded-md border border-blue-900 bg-white px-3.5 py-2 text-xs font-semibold text-blue-900 hover:bg-blue-50 transition-colors"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Bulk Onboard (Excel)
            </button>
            <button
              onClick={() => {
                setOnboardingFocusId('NEW');
                setRoute('onboarding');
              }}
              className="inline-flex items-center gap-2 rounded-md bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 transition-colors"
            >
              <UserPlus className="h-4 w-4" />
              Onboard Employee
            </button>
          </>
        }
      />

      {/* Filter Bar */}
      <div className="mb-4 flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search name, code, UAN, mobile..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-md border border-slate-300 py-1.5 pl-9 pr-3 text-sm focus:border-blue-900 focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-900 focus:outline-none"
          >
            <option value="ALL">All Departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-900 focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="Active">Active</option>
            <option value="On Leave">On Leave</option>
            <option value="Exited">Exited</option>
          </select>
        </div>
      </div>

      {/* Master Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto ledger-scroll">
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3 whitespace-nowrap">Code / Name</th>
                <th className="px-3 py-3 whitespace-nowrap">Dept / Designation</th>
                <th className="px-3 py-3 whitespace-nowrap">Skill / DOJ</th>
                <th className="px-3 py-3 text-right whitespace-nowrap">Fixed Rate</th>
                <th className="px-3 py-3 whitespace-nowrap">PF / ESIC / LWF</th>
                <th className="px-3 py-3 whitespace-nowrap">UAN / ESIC IP</th>
                <th className="px-3 py-3 whitespace-nowrap">Documents</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-sm text-slate-500">
                    No employees match the current search or filter.
                  </td>
                </tr>
              ) : (
                visible.map((emp) => {
                  const totalDocs = Object.keys(emp.documents).length;
                  const verifiedDocs = Object.values(emp.documents).filter(
                    (d) => d.status === 'verified'
                  ).length;
                  const rateMonthly =
                    (emp.basicRate +
                      emp.daRate +
                      emp.hraRate +
                      emp.conveyanceRate +
                      emp.otherAllowanceRate) *
                    (emp.rateType === 'Daily' ? 26 : 1);

                  return (
                    <tr key={emp.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">
                          {emp.name}{' '}
                          {emp.status === 'Exited' && (
                            <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                              Unrejoined
                            </span>
                          )}
                          {emp.status === 'Active' && emp.rejoinDate && (
                            <span className="ml-1 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                              Rejoined
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-xs text-slate-500">
                          {emp.empCode}
                          {(() => {
                            const s = state.clients.find((c) => c.id === emp.clientSiteId);
                            return s?.factoryCode ? ` · ${s.factoryCode}` : '';
                          })()}
                          {emp.mobile ? ` · ${emp.mobile}` : ''}
                        </div>
                        {emp.addedBySupervisorName && (
                          <div className="mt-0.5 text-[10.5px] text-blue-900">
                            Added by Supervisor: {emp.addedBySupervisorName}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-medium text-slate-800">{emp.department}</div>
                        <div className="text-xs text-slate-500">{emp.designation}</div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="text-slate-800">{emp.skillCategory}</div>
                        <div className="font-mono text-xs text-slate-500">
                          DOJ {formatDateIN(emp.doj)}
                        </div>
                        {emp.doe && (
                          <div className="font-mono text-[10.5px] text-amber-700">
                            Exit {formatDateIN(emp.doe)}
                          </div>
                        )}
                        {!emp.doe && emp.rejoinDate && (
                          <div className="font-mono text-[10.5px] text-emerald-700">
                            Rejoin {formatDateIN(emp.rejoinDate)}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <div className="font-mono font-semibold tabular-nums text-slate-900">
                          {formatINR(rateMonthly)}
                        </div>
                        <div className="text-xs text-slate-500">
                          {emp.rateType === 'Daily'
                            ? `Daily ₹${emp.basicRate + emp.daRate + emp.hraRate + emp.conveyanceRate + emp.otherAllowanceRate}`
                            : 'Monthly'}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-600 whitespace-nowrap">
                        <div>
                          PF: <span className="font-medium text-slate-900">{emp.statutory.pfMode}</span>
                        </div>
                        <div>
                          ESIC: <span className="font-medium text-slate-900">{emp.statutory.esicMode}</span> · LWF:{' '}
                          <span className="font-medium text-slate-900">
                            {emp.statutory.lwfEnabled ? 'Yes' : 'No'}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-3 font-mono text-xs text-slate-600">
                        <div>UAN: {emp.uan || '—'}</div>
                        <div>IP: {emp.esicIp || '—'}</div>
                      </td>
                      <td className="px-3 py-3 text-xs whitespace-nowrap">
                        <span
                          className={`font-semibold tabular-nums ${
                            verifiedDocs === totalDocs
                              ? 'text-emerald-700'
                              : 'text-amber-700'
                          }`}
                        >
                          {verifiedDocs}/{totalDocs} Verified
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {confirmDeleteId === emp.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              onClick={() => {
                                deleteEmployee(emp.id);
                                setConfirmDeleteId(null);
                              }}
                              className="rounded bg-red-700 px-2 py-1 text-xs font-semibold text-white hover:bg-red-800"
                            >
                              Delete
                            </button>
                            <button
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded border border-slate-300 px-2 py-1 text-xs text-slate-700 hover:bg-slate-100"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            {emp.status === 'Exited' ? (
                              <button
                                onClick={() => setJoinModal({ employee: emp, mode: 'rejoin' })}
                                title="Rejoin employee"
                                className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                              >
                                <RotateCcw className="h-3 w-3" /> Rejoin
                              </button>
                            ) : (
                              <button
                                onClick={() => setJoinModal({ employee: emp, mode: 'unrejoin' })}
                                title="Unrejoin / Exit employee"
                                className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                              >
                                <UserX className="h-3 w-3" /> Unrejoin
                              </button>
                            )}
                            <button
                              onClick={() => handleOpenDocs(emp.id)}
                              title="Edit profile & statutory rules"
                              className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-900"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => handleOpenDocs(emp.id)}
                              title="Joining documents & ID card"
                              className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-900"
                            >
                              <FileCheck2 className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => {
                                const site = state.clients.find((c) => c.id === emp.clientSiteId);
                                exportCompletePersonalFilePdf(emp, state.company, site);
                                notify(`Downloaded Complete Personal File PDF for ${emp.name}.`);
                              }}
                              title="Download Complete Personal File (11-page PDF)"
                              className="rounded p-1.5 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"
                            >
                              <FolderDown className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => setConfirmDeleteId(emp.id)}
                              title="Remove employee"
                              className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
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
      {showBulkModal && <BulkOnboardingModal onClose={() => setShowBulkModal(false)} />}
      {joinModal && (
        <EmployeeJoinStatusModal
          employee={joinModal.employee}
          mode={joinModal.mode}
          onClose={() => setJoinModal(null)}
          onConfirm={(action, date, remarks) =>
            updateEmployeeJoinStatus(joinModal.employee.id, action, date, remarks)
          }
        />
      )}
    </div>
  );
};
