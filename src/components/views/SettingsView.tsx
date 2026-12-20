import React, { useRef, useState } from 'react';
import {
  Download,
  Upload,
  RotateCcw,
  Plus,
  Trash2,
  Save,
  SlidersHorizontal,
} from 'lucide-react';
import { usePayroll } from '../../context/PayrollContext';
import { ClientSite, SkillCategory } from '../../types/payroll';
import { exportBackupJson, validateBackupJson } from '../../utils/storage';
import { PageHeader } from '../ui/PageHeader';
import { PayrollHeadersModal } from '../modals/PayrollHeadersModal';

const SKILLS: SkillCategory[] = [
  'Unskilled',
  'Semi-Skilled',
  'Skilled',
  'Highly Skilled',
  'Supervisory',
];

export const SettingsView: React.FC = () => {
  const {
    state,
    isSampleEligible,
    updateCompany,
    upsertClient,
    deleteClient,
    replaceState,
    resetToSample,
    notify,
  } = usePayroll();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [newClient, setNewClient] = useState<ClientSite>({
    id: '',
    factoryCode: '',
    name: '',
    principalEmployer: '',
    address: '',
    city: 'Gurugram',
    state: 'Haryana',
    stateCode: '06',
    gstin: '',
    workOrderNo: '',
    contractPeriod: '01-04-2026 to 31-03-2027',
    serviceChargePercent: 7.5,
    sacCode: '998513',
  });
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showHeadersModal, setShowHeadersModal] = useState(false);

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = validateBackupJson(String(reader.result || ''));
        replaceState(parsed);
      } catch (err) {
        notify(
          err instanceof Error ? err.message : 'Could not parse backup file.',
          'error'
        );
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleAddClient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClient.name.trim() || !newClient.principalEmployer.trim()) {
      notify('Enter both site name and principal employer.', 'error');
      return;
    }
    upsertClient({ ...newClient, id: `site-${Date.now()}` });
    setNewClient({
      ...newClient,
      id: '',
      name: '',
      principalEmployer: '',
      address: '',
      gstin: '',
      workOrderNo: '',
    });
  };

  return (
    <div>
      <PageHeader
        title="Settings & Backup"
        meta="Contractor profile · Statutory codes · Haryana minimum wages · JSON backup"
        actions={
          <>
            <button
              onClick={() => setShowHeadersModal(true)}
              className="inline-flex items-center gap-2 rounded-md border border-blue-900 bg-white px-3.5 py-2 text-xs font-semibold text-blue-900 hover:bg-blue-50 transition-colors"
            >
              <SlidersHorizontal className="h-4 w-4" />
              Customize Headers
            </button>
            <button
              onClick={() => {
                exportBackupJson(state);
                notify('Downloaded JSON backup file.');
              }}
              className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
            >
              <Download className="h-4 w-4" />
              Export Backup
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-md bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 transition-colors"
            >
              <Upload className="h-4 w-4" />
              Restore Backup
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="hidden"
            />
          </>
        }
      />

      <div className="space-y-6">
        {/* Company & Statutory Registration */}
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Contractor Company &amp; Statutory Codes
              </h2>
              <p className="text-xs text-slate-500">
                Changes reflect immediately on all salary slips, challans, forms, and invoices.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
              <Save className="h-3.5 w-3.5" /> Auto-saved to your account
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[
              { label: 'Company Legal Name', key: 'name' },
              { label: 'Address', key: 'address' },
              { label: 'City', key: 'city' },
              { label: 'State', key: 'state' },
              { label: 'GSTIN', key: 'gstin' },
              { label: 'PAN', key: 'pan' },
              { label: 'EPFO PF Code', key: 'pfCode' },
              { label: 'ESIC Employer Code', key: 'esicCode' },
              { label: 'Haryana LWF Reg No', key: 'lwfRegNo' },
              { label: 'CLRA License No', key: 'clraLicenseNo' },
              { label: 'CLRA Valid Till (YYYY-MM-DD)', key: 'clraValidTill' },
              { label: 'Bank Name', key: 'bankName' },
              { label: 'Bank Account No', key: 'bankAccount' },
              { label: 'Bank IFSC', key: 'ifsc' },
              { label: 'Authorized Signatory', key: 'signatoryName' },
            ].map((field) => (
              <label key={field.key} className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600">
                  {field.label}
                </span>
                <input
                  type="text"
                  value={String(state.company[field.key as keyof typeof state.company] ?? '')}
                  onChange={(e) =>
                    updateCompany({ [field.key]: e.target.value })
                  }
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-900 focus:outline-none"
                />
              </label>
            ))}
          </div>
        </section>

        {/* Statutory Rules & Haryana Minimum Wages */}
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="font-display text-base font-semibold text-slate-900 mb-4 border-b border-slate-100 pb-3">
            Statutory Calculation Rules &amp; Haryana Minimum Wages
          </h2>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-4 mb-5">
            <div>
              <span className="mb-1 block text-xs font-medium text-slate-600">
                Haryana LWF Cap Year
              </span>
              <div className="flex rounded-md border border-slate-300 p-0.5 bg-slate-50">
                {(['2026', '2025'] as const).map((yr) => (
                  <button
                    key={yr}
                    onClick={() => updateCompany({ lwfCapYear: yr })}
                    className={`flex-1 rounded py-1.5 text-xs font-semibold transition-colors ${
                      state.company.lwfCapYear === yr
                        ? 'bg-blue-900 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {yr} ({yr === '2026' ? '₹35/₹70' : '₹34/₹68'})
                  </button>
                ))}
              </div>
            </div>

            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-600">
                PF Wage Ceiling (₹)
              </span>
              <input
                type="number"
                value={state.company.pfWageCeiling}
                onChange={(e) =>
                  updateCompany({ pfWageCeiling: Number(e.target.value) || 15000 })
                }
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums focus:border-blue-900 focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-600">
                ESIC Wage Ceiling (₹)
              </span>
              <input
                type="number"
                value={state.company.esicWageCeiling}
                onChange={(e) =>
                  updateCompany({ esicWageCeiling: Number(e.target.value) || 21000 })
                }
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums focus:border-blue-900 focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-600">
                Shift Hours / Day
              </span>
              <input
                type="number"
                min={1}
                max={12}
                value={state.company.workingHoursPerDay}
                onChange={(e) =>
                  updateCompany({ workingHoursPerDay: Number(e.target.value) || 8 })
                }
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums focus:border-blue-900 focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {SKILLS.map((skill) => (
              <label key={skill} className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600">
                  {skill} Min / Mo (₹)
                </span>
                <input
                  type="number"
                  value={state.company.minWagesMonthly[skill]}
                  onChange={(e) =>
                    updateCompany({
                      minWagesMonthly: {
                        ...state.company.minWagesMonthly,
                        [skill]: Number(e.target.value) || 0,
                      },
                    })
                  }
                  className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums focus:border-blue-900 focus:outline-none"
                />
              </label>
            ))}
          </div>
        </section>

        {/* Client / Principal Employer Sites */}
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="font-display text-base font-semibold text-slate-900 mb-4 border-b border-slate-100 pb-3">
            Client Sites / Principal Employers
          </h2>
          <div className="overflow-x-auto mb-5">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-medium text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Factory Code</th>
                  <th className="px-4 py-2.5">Site Name</th>
                  <th className="px-4 py-2.5">Principal Employer</th>
                  <th className="px-4 py-2.5">GSTIN</th>
                  <th className="px-4 py-2.5">Work Order</th>
                  <th className="px-4 py-2.5 text-right">SAC</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.clients.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-2.5 font-mono text-xs font-bold text-slate-800">{c.factoryCode || '—'}</td>
                    <td className="px-4 py-2.5 font-medium text-slate-900">{c.name}</td>
                    <td className="px-4 py-2.5 text-slate-600">{c.principalEmployer}</td>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-700">{c.gstin}</td>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-600">{c.workOrderNo}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-600">{c.sacCode}</td>
                    <td className="px-4 py-2.5 text-right">
                      {state.clients.length > 1 && (
                        <button
                          onClick={() => deleteClient(c.id)}
                          className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700"
                          title="Delete site"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <form onSubmit={handleAddClient} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <input
              placeholder="Factory Code (e.g. AMX-P3)"
              value={newClient.factoryCode || ''}
              onChange={(e) => setNewClient({ ...newClient, factoryCode: e.target.value.toUpperCase() })}
              className="rounded-md border border-slate-300 px-3 py-2 font-mono text-sm uppercase focus:border-blue-900 focus:outline-none"
            />
            <input
              placeholder="Site name"
              value={newClient.name}
              onChange={(e) => setNewClient({ ...newClient, name: e.target.value })}
              className="rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-900 focus:outline-none"
            />
            <input
              placeholder="Principal employer name"
              value={newClient.principalEmployer}
              onChange={(e) =>
                setNewClient({ ...newClient, principalEmployer: e.target.value })
              }
              className="rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-900 focus:outline-none"
            />
            <input
              placeholder="Client GSTIN"
              value={newClient.gstin}
              onChange={(e) => setNewClient({ ...newClient, gstin: e.target.value })}
              className="rounded-md border border-slate-300 px-3 py-2 font-mono text-sm uppercase focus:border-blue-900 focus:outline-none"
            />
            <input
              placeholder="Work Order No."
              value={newClient.workOrderNo}
              onChange={(e) =>
                setNewClient({ ...newClient, workOrderNo: e.target.value })
              }
              className="rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-900 focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 transition-colors"
            >
              <Plus className="h-4 w-4" /> Add Site
            </button>
          </form>
        </section>

        {/* Danger / Reset Zone */}
        <section className="rounded-lg border border-slate-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900">
              {isSampleEligible ? 'Reset Sample Workspace' : 'Clear Workspace Data'}
            </h3>
            <p className="text-xs text-slate-500">
              {isSampleEligible
                ? 'Reloads the original 16 Haryana sample employees for this demo account.'
                : 'Removes Principal Parties, Factories, and Employees from your private workspace while keeping your company profile.'}
            </p>
          </div>
          {!showResetConfirm ? (
            <button
              onClick={() => setShowResetConfirm(true)}
              className="inline-flex items-center gap-2 rounded-md border border-red-300 bg-white px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 transition-colors shrink-0"
            >
              <RotateCcw className="h-4 w-4" />
              {isSampleEligible ? 'Reset to Sample Data' : 'Clear My Workspace'}
            </button>
          ) : (
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => setShowResetConfirm(false)}
                className="rounded-md border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  resetToSample();
                  setShowResetConfirm(false);
                }}
                className="rounded-md bg-red-700 px-3 py-2 text-xs font-semibold text-white hover:bg-red-800"
              >
                Confirm Reset
              </button>
            </div>
          )}
        </section>
      </div>
      {showHeadersModal && <PayrollHeadersModal onClose={() => setShowHeadersModal(false)} />}
    </div>
  );
};
