import React, { useEffect, useMemo, useState } from 'react';
import {
  FileDown,
  FileSpreadsheet,
  FolderDown,
  Printer,
  Search,
} from 'lucide-react';
import { usePayroll } from '../../context/PayrollContext';
import { getMonthLabel } from '../../utils/formatters';
import {
  ALL_COMPLIANCE_FORMS,
  COMPLIANCE_STATES,
  ComplianceStateCode,
  buildComplianceFormTable,
  detectStateCode,
} from '../../utils/complianceForms';
import {
  exportComplianceFormExcel,
  exportStateCompliancePackExcel,
} from '../../utils/excelExport';
import {
  exportComplianceFormPdf,
  exportStateCompliancePackPdf,
} from '../../utils/pdfExport';
import { PageHeader } from '../ui/PageHeader';

const STATE_ORDER: ComplianceStateCode[] = ['HR', 'UP', 'RJ', 'CENTRAL'];

export const ComplianceFormsView: React.FC = () => {
  const { state, payrollRows, totals, activeClient, notify } = usePayroll();
  const detectedState = useMemo(
    () => detectStateCode(activeClient?.state),
    [activeClient?.state]
  );

  const [selectedState, setSelectedState] = useState<ComplianceStateCode>(detectedState);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'ALL' | 'CLRA' | 'STATE_RULES'>('ALL');

  // Auto-switch compliance state when user changes factory/site
  useEffect(() => {
    setSelectedState(detectedState);
  }, [detectedState]);

  const stateMeta = COMPLIANCE_STATES[selectedState];
  const monthLabel = getMonthLabel(state.selectedMonth);
  const siteLabel = activeClient?.name || 'All Client Sites';

  const stateCounts = useMemo(() => {
    const counts: Record<ComplianceStateCode, number> = { HR: 0, UP: 0, RJ: 0, CENTRAL: 0 };
    for (const f of ALL_COMPLIANCE_FORMS) counts[f.state]++;
    return counts;
  }, []);

  const formsForState = useMemo(
    () => ALL_COMPLIANCE_FORMS.filter((f) => f.state === selectedState),
    [selectedState]
  );

  const visibleForms = useMemo(() => {
    const q = search.trim().toLowerCase();
    return formsForState.filter((f) => {
      if (catFilter === 'CLRA' && f.category !== 'CLRA') return false;
      if (catFilter === 'STATE_RULES' && f.category === 'CLRA') return false;
      if (q && !`${f.code} ${f.title} ${f.rule}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [formsForState, catFilter, search]);

  const [selectedId, setSelectedId] = useState<string>('HR_XIII');

  useEffect(() => {
    if (!formsForState.some((f) => f.id === selectedId) && formsForState.length > 0) {
      setSelectedId(formsForState[1]?.id || formsForState[0].id);
    }
  }, [formsForState, selectedId]);

  const currentForm =
    formsForState.find((f) => f.id === selectedId) || formsForState[0] || ALL_COMPLIANCE_FORMS[0];

  const formCtx = useMemo(
    () => ({
      payrollRows,
      company: state.company,
      clients: state.clients,
      employees: state.employees,
      activeClient,
      selectedMonth: state.selectedMonth,
      totals: {
        headcount: totals.headcount,
        paidDays: totals.paidDays,
        otHours: totals.otHours,
        grossWages: totals.grossWages,
        netPayable: totals.netPayable,
        pfEmployee: totals.pfEmployee,
        pfTotalChallan: totals.pfTotalChallan,
        esicEmployee: totals.esicEmployee,
        esicTotal: totals.esicTotal,
        lwfEmployee: totals.lwfEmployee,
        lwfEmployer: totals.lwfEmployer,
        lwfTotal: totals.lwfTotal,
        totalDeductions: totals.totalDeductions,
        bonusAmount: totals.bonusAmount,
      },
    }),
    [payrollRows, state.company, state.clients, state.employees, activeClient, state.selectedMonth, totals]
  );

  const built = useMemo(
    () => buildComplianceFormTable(currentForm, formCtx),
    [currentForm, formCtx]
  );

  const handleDownloadPackExcel = () => {
    const packForms = formsForState.map((f) => {
      const table = buildComplianceFormTable(f, formCtx);
      return {
        sheetName: f.sheetName,
        title: `${f.code} — ${f.title}`,
        subtitle: f.rule,
        headers: table.headers,
        rows: table.rows,
      };
    });
    exportStateCompliancePackExcel(
      stateMeta.name,
      stateMeta.code,
      stateMeta.authority,
      state.company,
      siteLabel,
      state.selectedMonth,
      packForms
    );
    notify(`Downloaded ${stateMeta.name} Compliance Pack (${packForms.length} sheets) Excel.`);
  };

  const handleDownloadPackPdf = () => {
    const packForms = formsForState.map((f) => {
      const table = buildComplianceFormTable(f, formCtx);
      return {
        title: `${f.code} — ${f.title}`,
        subtitle: f.rule,
        headers: table.headers,
        rows: table.rows,
        orientation: f.orientation,
      };
    });
    exportStateCompliancePackPdf(
      stateMeta.name,
      stateMeta.code,
      stateMeta.authority,
      state.company,
      siteLabel,
      state.selectedMonth,
      packForms
    );
    notify(`Downloaded ${stateMeta.name} Compliance Pack (${packForms.length} forms) PDF.`);
  };

  return (
    <div>
      <PageHeader
        title="Statutory Compliance Forms"
        meta={`Auto-generated registers for Haryana, Uttar Pradesh, Rajasthan & Central (${ALL_COMPLIANCE_FORMS.length} forms total)`}
        actions={
          <>
            <button
              type="button"
              onClick={handleDownloadPackPdf}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <FolderDown className="h-4 w-4 text-slate-500" /> {stateMeta.shortLabel} Pack PDF
            </button>
            <button
              type="button"
              onClick={handleDownloadPackExcel}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <FileSpreadsheet className="h-4 w-4" /> {stateMeta.shortLabel} Pack Excel
            </button>
          </>
        }
      />

      {/* State Jurisdiction Switcher */}
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-2.5">
        <div className="flex flex-wrap gap-1.5">
          {STATE_ORDER.map((code) => {
            const meta = COMPLIANCE_STATES[code];
            const active = selectedState === code;
            const isDetected = detectedState === code && code !== 'CENTRAL';
            return (
              <button
                key={code}
                type="button"
                onClick={() => {
                  setSelectedState(code);
                  setCatFilter('ALL');
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-blue-900 text-white'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span>{meta.shortLabel}</span>
                <span
                  className={`font-mono text-[10.5px] ${
                    active ? 'text-blue-200' : 'text-slate-500'
                  }`}
                >
                  ({stateCounts[code]})
                </span>
                {isDetected && (
                  <span
                    className={`rounded px-1.5 py-0.5 text-[9.5px] font-medium ${
                      active ? 'bg-blue-800 text-blue-100' : 'bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    Site
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="text-[11px] text-slate-600 pr-1">
          LWF: <strong className={stateMeta.lwfApplicable ? 'text-emerald-700' : 'text-slate-700'}>
            {stateMeta.lwfApplicable ? 'Applicable' : 'N/A'}
          </strong>
          {activeClient?.state ? (
            <span className="ml-2 text-slate-400">· Site State: {activeClient.state}</span>
          ) : null}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Form Picker Sidebar */}
        <div className="no-print lg:col-span-4">
          <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Search ${stateMeta.shortLabel} forms...`}
                className="w-full rounded-md border border-slate-300 bg-white py-1.5 pl-8 pr-2.5 text-xs text-slate-800 focus:border-blue-900 focus:outline-none"
              />
            </div>

            {selectedState !== 'CENTRAL' && (
              <div className="flex rounded-md border border-slate-200 bg-slate-50 p-0.5">
                {[
                  { id: 'ALL', label: `All (${formsForState.length})` },
                  { id: 'CLRA', label: 'CLRA (14)' },
                  { id: 'STATE_RULES', label: 'State Acts' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setCatFilter(t.id as 'ALL' | 'CLRA' | 'STATE_RULES')}
                    className={`flex-1 rounded py-1 text-[11px] font-semibold transition-colors ${
                      catFilter === t.id
                        ? 'bg-blue-900 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            )}

            <div className="max-h-[580px] overflow-y-auto space-y-0.5">
              {visibleForms.map((f) => {
                const active = f.id === currentForm.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setSelectedId(f.id)}
                    className={`flex w-full items-start justify-between rounded-md px-3 py-2 text-left transition-colors ${
                      active
                        ? 'bg-blue-900 text-white'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold">
                        {f.code} · {f.title}
                      </div>
                      <div
                        className={`truncate text-[10.5px] ${
                          active ? 'text-blue-200' : 'text-slate-500'
                        }`}
                      >
                        {f.rule}
                      </div>
                    </div>
                  </button>
                );
              })}
              {visibleForms.length === 0 && (
                <div className="py-6 text-center text-xs text-slate-400">
                  No matching forms found.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Live Auto-Generated Form Render */}
        <div className="lg:col-span-8">
          <div className="rounded-lg border border-slate-200 bg-white p-5 print-reset">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b-2 border-slate-800 pb-3">
              <div>
                <div className="text-[10.5px] font-semibold uppercase tracking-wide text-blue-900">
                  {stateMeta.authority}
                </div>
                <div className="mt-0.5 font-display text-base font-bold text-slate-900">
                  {currentForm.code} — {currentForm.title}
                </div>
                <div className="mt-0.5 text-xs text-slate-600">
                  {currentForm.rule} · {monthLabel} · Principal Employer:{' '}
                  <strong>{activeClient?.principalEmployer || 'All Client Sites'}</strong>
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                  Contractor: {state.company.name} · CLRA Lic: {state.company.clraLicenseNo || '—'} · PF: {state.company.pfCode || '—'}
                </div>
              </div>

              <div className="no-print flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <Printer className="h-3.5 w-3.5 text-slate-500" /> Print
                </button>
                <button
                  type="button"
                  onClick={() => {
                    exportComplianceFormPdf(
                      `${currentForm.code} — ${currentForm.title}`,
                      `${currentForm.rule} | ${monthLabel} | ${activeClient?.principalEmployer || 'All Client Sites'}`,
                      built.headers,
                      built.rows,
                      state.company,
                      `${currentForm.code.replace(/\s+/g, '_')}_${state.selectedMonth}`,
                      currentForm.orientation
                    );
                    notify(`Downloaded ${currentForm.code} PDF.`);
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <FileDown className="h-3.5 w-3.5 text-slate-500" /> PDF
                </button>
                <button
                  type="button"
                  onClick={() => {
                    exportComplianceFormExcel(
                      `${currentForm.code} — ${currentForm.title}`,
                      `${currentForm.rule} | ${state.company.name} | ${monthLabel}`,
                      built.headers,
                      built.rows,
                      `${currentForm.code.replace(/\s+/g, '_')}_${state.selectedMonth}`
                    );
                    notify(`Downloaded ${currentForm.code} Excel.`);
                  }}
                  className="inline-flex items-center gap-1 rounded-md bg-blue-900 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-800"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
                </button>
              </div>
            </div>

            {!stateMeta.lwfApplicable && selectedState !== 'CENTRAL' && (
              <div className="mb-3 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
                <strong>State Note ({stateMeta.name}):</strong> {stateMeta.lwfStatus}
              </div>
            )}

            <div className="overflow-x-auto ledger-scroll">
              <table className="w-full border-collapse border border-slate-300 text-[11px]">
                <thead>
                  <tr className="bg-slate-100 font-semibold text-slate-800">
                    {built.headers.map((h) => (
                      <th
                        key={h}
                        className="border border-slate-300 px-2 py-2 text-left whitespace-nowrap"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {built.rows.map((row, ri) => (
                    <tr key={ri} className="hover:bg-slate-50">
                      {row.map((cell, ci) => (
                        <td
                          key={ci}
                          className="border border-slate-200 px-2 py-1.5 text-slate-800 whitespace-nowrap font-mono tabular-nums first:font-sans"
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 text-[11px] text-slate-600">
              <span>{stateMeta.preservationRule}</span>
              <span>
                Authorized Signatory: <strong>{state.company.signatoryName || '—'}</strong>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
