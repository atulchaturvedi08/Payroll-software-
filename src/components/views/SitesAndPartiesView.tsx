import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Factory,
  Plus,
  Search,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { usePayroll } from '../../context/PayrollContext';
import type { ClientSite, PrincipalParty } from '../../types/payroll';
import type { SupervisorAccount } from '../../types/saas';
import { apiFetch } from '../../utils/api';
import { PageHeader } from '../ui/PageHeader';

const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;

export const SitesAndPartiesView: React.FC = () => {
  const {
    state,
    workspaceMode,
    targetClientId,
    upsertPrincipalParty,
    deletePrincipalParty,
    upsertClient,
    deleteClient,
    selectSiteAndEnter,
    setRoute,
    notify,
  } = usePayroll();

  const [selectedPartyId, setSelectedPartyId] = useState<string>(
    state.principalParties[0]?.id || ''
  );
  const [siteSearch, setSiteSearch] = useState('');
  const [showAddParty, setShowAddParty] = useState(false);
  const [showAddSite, setShowAddSite] = useState(false);
  const [partyError, setPartyError] = useState<string | null>(null);

  // Supervisors linked to this client's factories
  const [supervisors, setSupervisors] = useState<SupervisorAccount[]>([]);
  const [supFormSiteId, setSupFormSiteId] = useState<string>('');
  const [supForm, setSupForm] = useState({ name: '', email: '', mobile: '' });
  const [supBusy, setSupBusy] = useState(false);
  const [supError, setSupError] = useState<string | null>(null);

  const loadSupervisors = useCallback(async () => {
    try {
      const qs =
        workspaceMode === 'super_admin'
          ? `?clientId=${encodeURIComponent(targetClientId)}`
          : '';
      const res = await apiFetch<{ supervisors: SupervisorAccount[] }>(`/api/supervisors${qs}`);
      setSupervisors(res.supervisors || []);
    } catch {
      // ignore if offline briefly
    }
  }, [workspaceMode, targetClientId]);

  useEffect(() => {
    loadSupervisors();
  }, [loadSupervisors]);

  const handleCreateSupervisor = async (e: React.FormEvent) => {
    e.preventDefault();
    setSupError(null);
    const site = state.clients.find((c) => c.id === supFormSiteId);
    if (!site || !site.principalPartyId) {
      setSupError('Select a factory linked to a Principal Party.');
      return;
    }
    setSupBusy(true);
    try {
      const res = await apiFetch<{ supervisor: SupervisorAccount }>('/api/supervisors', {
        method: 'POST',
        body: JSON.stringify({
          clientId: targetClientId,
          principalPartyId: site.principalPartyId,
          clientSiteId: site.id,
          name: supForm.name.trim(),
          email: supForm.email.trim().toLowerCase(),
          mobile: supForm.mobile.trim(),
        }),
      });
      setSupervisors((prev) => [res.supervisor, ...prev]);
      setSupForm({ name: '', email: '', mobile: '' });
      setSupFormSiteId('');
      notify(`Supervisor ${res.supervisor.name} added! They can sign in with Email OTP using ${res.supervisor.email}.`);
    } catch (err) {
      setSupError(err instanceof Error ? err.message : 'Failed to create supervisor.');
    } finally {
      setSupBusy(false);
    }
  };

  const handleToggleSupervisor = async (sup: SupervisorAccount) => {
    try {
      const res = await apiFetch<{ supervisor: SupervisorAccount }>(`/api/supervisors/${encodeURIComponent(sup.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ active: !sup.active }),
      });
      setSupervisors((prev) => prev.map((s) => (s.id === sup.id ? res.supervisor : s)));
      notify(`${sup.name} ${res.supervisor.active ? 'activated' : 'deactivated'}.`, 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not update supervisor.', 'error');
    }
  };

  const handleDeleteSupervisor = async (sup: SupervisorAccount) => {
    try {
      await apiFetch(`/api/supervisors/${encodeURIComponent(sup.id)}`, { method: 'DELETE' });
      setSupervisors((prev) => prev.filter((s) => s.id !== sup.id));
      notify(`Removed supervisor ${sup.name}.`, 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not remove supervisor.', 'error');
    }
  };

  // Add Principal Party Form
  const [partyForm, setPartyForm] = useState<PrincipalParty>({
    id: '',
    name: '',
    code: '',
    gstin: '',
    pan: '',
    contactPerson: '',
    phone: '',
    email: '',
    address: '',
    city: 'Gurugram',
    state: 'Haryana',
  });

  // Add Site / Factory Form
  const [siteForm, setSiteForm] = useState<ClientSite>({
    id: '',
    principalPartyId: '',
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

  const selectedParty = useMemo(
    () =>
      state.principalParties.find((p) => p.id === selectedPartyId) ||
      state.principalParties[0],
    [state.principalParties, selectedPartyId]
  );

  // Live duplicate PAN detection while typing
  const normalizedPanInput = partyForm.pan.trim().toUpperCase();
  const duplicatePanParty = useMemo(() => {
    if (!normalizedPanInput) return undefined;
    return state.principalParties.find(
      (p) => (p.pan || '').trim().toUpperCase() === normalizedPanInput
    );
  }, [state.principalParties, normalizedPanInput]);

  const matchingSites = useMemo(() => {
    const q = siteSearch.trim().toLowerCase();
    return state.clients.filter((site) => {
      if (q) {
        return (
          site.name.toLowerCase().includes(q) ||
          (site.factoryCode || '').toLowerCase().includes(q) ||
          site.principalEmployer.toLowerCase().includes(q) ||
          (site.city || '').toLowerCase().includes(q)
        );
      }
      if (!selectedParty) return true;
      return site.principalPartyId === selectedParty.id;
    });
  }, [state.clients, selectedParty, siteSearch]);

  const handleSaveParty = (e: React.FormEvent) => {
    e.preventDefault();
    setPartyError(null);
    if (!partyForm.name.trim()) {
      setPartyError('Enter Principal Party name.');
      return;
    }
    if (!PAN_REGEX.test(normalizedPanInput)) {
      setPartyError('Enter a valid 10-character PAN number (format: ABCDE1234F).');
      return;
    }
    if (duplicatePanParty) {
      setPartyError(
        `PAN ${normalizedPanInput} is already used by "${duplicatePanParty.name}". Same PAN se multiple Principal Party create nahi ho sakti.`
      );
      return;
    }

    const newId = `party-${Date.now()}`;
    const result = upsertPrincipalParty({
      ...partyForm,
      id: newId,
      name: partyForm.name.trim(),
      pan: normalizedPanInput,
      code:
        partyForm.code.trim().toUpperCase() ||
        partyForm.name
          .trim()
          .replace(/[^A-Za-z0-9]/g, '')
          .slice(0, 4)
          .toUpperCase(),
      gstin: partyForm.gstin.trim().toUpperCase(),
    });

    if (!result.ok) {
      setPartyError(result.error || 'Could not save Principal Party.');
      return;
    }

    setSelectedPartyId(newId);
    setShowAddParty(false);
    setPartyError(null);
    setPartyForm({
      id: '',
      name: '',
      code: '',
      gstin: '',
      pan: '',
      contactPerson: '',
      phone: '',
      email: '',
      address: '',
      city: 'Gurugram',
      state: 'Haryana',
    });
  };

  const handleSaveSite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedParty) {
      notify('Add or select a Principal Party first.', 'error');
      return;
    }
    if (!siteForm.name.trim() || !(siteForm.factoryCode || '').trim()) {
      notify('Enter both Factory Name and unique Factory Code.', 'error');
      return;
    }
    const normalizedCode = (siteForm.factoryCode || '').trim().toUpperCase();
    const duplicate = state.clients.some(
      (c) => (c.factoryCode || '').toUpperCase() === normalizedCode
    );
    if (duplicate) {
      notify(`Factory code "${normalizedCode}" already exists. Use a unique code.`, 'error');
      return;
    }
    const newSite: ClientSite = {
      ...siteForm,
      id: `site-${Date.now()}`,
      principalPartyId: selectedParty.id,
      principalEmployer: selectedParty.name,
      factoryCode: normalizedCode,
      name: siteForm.name.trim(),
      gstin: (siteForm.gstin || selectedParty.gstin || '').toUpperCase(),
      address: siteForm.address.trim() || selectedParty.address,
      city: siteForm.city.trim() || selectedParty.city,
      state: siteForm.state.trim() || selectedParty.state,
    };
    upsertClient(newSite);
    setShowAddSite(false);
    setSiteForm({
      ...siteForm,
      id: '',
      factoryCode: '',
      name: '',
      address: '',
      workOrderNo: '',
      gstin: '',
    });
  };

  return (
    <div>
      <PageHeader
        title="Parties & Factories Setup"
        meta="Step 1: Create Principal Party (Unique PAN required) · Step 2: Create Factory / Site inside that Party · Step 3: Go to Dashboard or Employee Master"
        actions={
          <button
            type="button"
            onClick={() => setRoute('dashboard')}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Go to Dashboard
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        }
      />

      {/* Quick search by Factory Name OR Factory Code */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3">
        <div className="relative flex-1 min-w-[260px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            value={siteSearch}
            onChange={(e) => setSiteSearch(e.target.value)}
            placeholder="Search factory by Code (e.g. AMX-P2) or Name..."
            className="w-full rounded-md border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-blue-900 focus:outline-none"
          />
        </div>
        <div className="text-xs text-slate-500">
          {state.principalParties.length} Principal Part{state.principalParties.length === 1 ? 'y' : 'ies'} ·{' '}
          {state.clients.length} Factor{state.clients.length === 1 ? 'y' : 'ies'}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* STEP 1: PRINCIPAL PARTIES */}
        <section className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                1. Principal Parties ({state.principalParties.length})
              </h2>
              <p className="text-xs text-slate-500">Unique PAN number is strictly enforced per party</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowAddParty((v) => !v);
                setPartyError(null);
              }}
              className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Party
            </button>
          </div>

          {showAddParty && (
            <form
              onSubmit={handleSaveParty}
              className="rounded-lg border border-blue-200 bg-blue-50/40 p-4 space-y-2.5"
            >
              <div className="text-xs font-bold text-blue-950">Create Principal Party</div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <input
                  required
                  placeholder="Principal Party Name *"
                  value={partyForm.name}
                  onChange={(e) => setPartyForm({ ...partyForm, name: e.target.value })}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs sm:col-span-2 focus:border-blue-900 focus:outline-none"
                />
                <div className="sm:col-span-2">
                  <input
                    required
                    maxLength={10}
                    placeholder="PAN Number (Unique, e.g. ABCDE1234F) *"
                    value={partyForm.pan}
                    onChange={(e) => {
                      setPartyForm({ ...partyForm, pan: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') });
                      setPartyError(null);
                    }}
                    className={`w-full rounded-md border bg-white px-2.5 py-1.5 font-mono text-xs uppercase focus:outline-none ${
                      duplicatePanParty
                        ? 'border-red-500 focus:border-red-600'
                        : 'border-slate-300 focus:border-blue-900'
                    }`}
                  />
                  {duplicatePanParty && (
                    <div className="mt-1 flex items-center gap-1 text-[11px] font-medium text-red-700">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      Already exists for "{duplicatePanParty.name}"
                    </div>
                  )}
                </div>
                <input
                  placeholder="Short Code (e.g. AMX)"
                  value={partyForm.code}
                  onChange={(e) => setPartyForm({ ...partyForm, code: e.target.value.toUpperCase() })}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs uppercase focus:border-blue-900 focus:outline-none"
                />
                <input
                  placeholder="GSTIN"
                  value={partyForm.gstin}
                  onChange={(e) => setPartyForm({ ...partyForm, gstin: e.target.value.toUpperCase() })}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs uppercase focus:border-blue-900 focus:outline-none"
                />
                <input
                  placeholder="Contact Person"
                  value={partyForm.contactPerson}
                  onChange={(e) => setPartyForm({ ...partyForm, contactPerson: e.target.value })}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-blue-900 focus:outline-none"
                />
                <input
                  placeholder="Phone"
                  value={partyForm.phone}
                  onChange={(e) => setPartyForm({ ...partyForm, phone: e.target.value })}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-blue-900 focus:outline-none"
                />
                <input
                  placeholder="City"
                  value={partyForm.city}
                  onChange={(e) => setPartyForm({ ...partyForm, city: e.target.value })}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-blue-900 focus:outline-none"
                />
                <input
                  placeholder="State"
                  value={partyForm.state}
                  onChange={(e) => setPartyForm({ ...partyForm, state: e.target.value })}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-blue-900 focus:outline-none"
                />
              </div>

              {partyError && (
                <div className="rounded-md border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs text-red-700">
                  {partyError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddParty(false);
                    setPartyError(null);
                  }}
                  className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={Boolean(duplicatePanParty)}
                  className="rounded-md bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  Save Principal Party
                </button>
              </div>
            </form>
          )}

          <div className="space-y-2.5">
            {state.principalParties.map((party) => {
              const siteCount = state.clients.filter((c) => c.principalPartyId === party.id).length;
              const isSelected = selectedParty?.id === party.id && !siteSearch.trim();
              return (
                <div
                  key={party.id}
                  onClick={() => {
                    setSelectedPartyId(party.id);
                    setSiteSearch('');
                  }}
                  className={`cursor-pointer rounded-lg border p-4 transition-colors ${
                    isSelected
                      ? 'border-blue-900 bg-blue-50/40 ring-1 ring-blue-900'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <Building2 className={`mt-0.5 h-4.5 w-4.5 shrink-0 ${isSelected ? 'text-blue-900' : 'text-slate-400'}`} />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-slate-900">{party.name}</div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono text-[11px] text-slate-600">
                          <span>Code: {party.code}</span>
                          <span className="font-semibold text-blue-900">• PAN: {party.pan || '—'}</span>
                        </div>
                        <div className="mt-1 text-xs text-slate-500">
                          {siteCount} factor{siteCount === 1 ? 'y' : 'ies'} • {party.city}, {party.state}
                        </div>
                      </div>
                    </div>
                    {state.principalParties.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          deletePrincipalParty(party.id);
                        }}
                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700"
                        title="Remove Principal Party"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* STEP 2: FACTORIES / SITES UNDER SELECTED PARTY */}
        <section className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {siteSearch.trim()
                  ? `Search Results (${matchingSites.length})`
                  : `2. Factories under ${selectedParty?.name || '—'} (${matchingSites.length})`}
              </h2>
              <p className="text-xs text-slate-500">
                Add factories with unique Factory Code inside the selected Principal Party
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddSite((v) => !v)}
              className="inline-flex items-center gap-1 rounded-md bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Factory
            </button>
          </div>

          {showAddSite && selectedParty && (
            <form
              onSubmit={handleSaveSite}
              className="rounded-lg border border-blue-200 bg-blue-50/40 p-4 space-y-2.5"
            >
              <div className="text-xs font-bold text-blue-950">
                New Factory inside {selectedParty.name} (PAN: {selectedParty.pan})
              </div>
              <div className="grid gap-2.5 sm:grid-cols-3">
                <input
                  required
                  placeholder="Factory Code (e.g. AMX-P3) *"
                  value={siteForm.factoryCode || ''}
                  onChange={(e) =>
                    setSiteForm({ ...siteForm, factoryCode: e.target.value.toUpperCase() })
                  }
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs uppercase focus:border-blue-900 focus:outline-none"
                />
                <input
                  required
                  placeholder="Factory / Site Name *"
                  value={siteForm.name}
                  onChange={(e) => setSiteForm({ ...siteForm, name: e.target.value })}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs sm:col-span-2 focus:border-blue-900 focus:outline-none"
                />
                <input
                  placeholder="Work Order / PO No."
                  value={siteForm.workOrderNo}
                  onChange={(e) => setSiteForm({ ...siteForm, workOrderNo: e.target.value })}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs focus:border-blue-900 focus:outline-none"
                />
                <input
                  placeholder="Factory City"
                  value={siteForm.city}
                  onChange={(e) => setSiteForm({ ...siteForm, city: e.target.value })}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-blue-900 focus:outline-none"
                />
                <input
                  placeholder="GSTIN (optional)"
                  value={siteForm.gstin}
                  onChange={(e) => setSiteForm({ ...siteForm, gstin: e.target.value.toUpperCase() })}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs uppercase focus:border-blue-900 focus:outline-none"
                />
                <input
                  placeholder="Factory Address"
                  value={siteForm.address}
                  onChange={(e) => setSiteForm({ ...siteForm, address: e.target.value })}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs sm:col-span-2 focus:border-blue-900 focus:outline-none"
                />
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  placeholder="Service Charge %"
                  value={siteForm.serviceChargePercent}
                  onChange={(e) =>
                    setSiteForm({ ...siteForm, serviceChargePercent: Number(e.target.value) || 0 })
                  }
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs focus:border-blue-900 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowAddSite(false)}
                  className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-md bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  Save Factory
                </button>
              </div>
            </form>
          )}

          {matchingSites.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center">
              <Factory className="mx-auto h-7 w-7 text-slate-400" />
              <div className="mt-2 text-sm font-semibold text-slate-800">No factories created yet</div>
              <p className="mt-1 text-xs text-slate-500">
                Click "Add Factory" above to add a site/factory under {selectedParty?.name || 'this party'}.
              </p>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {matchingSites.map((site) => {
                const empCount = state.employees.filter((e) => e.clientSiteId === site.id).length;
                const isActive = state.selectedClientId === site.id;
                return (
                  <div
                    key={site.id}
                    className={`flex flex-col justify-between rounded-lg border bg-white p-4 ${
                      isActive ? 'border-emerald-600 ring-1 ring-emerald-600' : 'border-slate-200'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-800">
                          {site.factoryCode || 'NO-CODE'}
                        </span>
                        <div className="flex items-center gap-1">
                          {isActive && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
                          {state.clients.length > 1 && (
                            <button
                              type="button"
                              onClick={() => deleteClient(site.id)}
                              className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700"
                              title="Remove factory"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <h3 className="mt-2 text-sm font-bold text-slate-900">{site.name}</h3>
                      <p className="mt-0.5 text-xs text-slate-500 truncate">{site.principalEmployer}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1 font-medium tabular-nums">
                          <Users className="h-3.5 w-3.5 text-slate-400" />
                          {empCount} staff
                        </span>
                        <span className="inline-flex items-center gap-1 font-medium tabular-nums">
                          <UserCheck className="h-3.5 w-3.5 text-blue-900" />
                          {supervisors.filter((s) => s.clientSiteId === site.id && s.active).length} sup.
                        </span>
                        <span>{site.city}, {site.state}</span>
                      </div>
                    </div>

                    <div className="mt-4 flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSupFormSiteId(site.id);
                          setSupError(null);
                        }}
                        className="inline-flex items-center justify-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        title="Assign a supervisor to this factory"
                      >
                        <Plus className="h-3.5 w-3.5" /> Sup.
                      </button>
                      <button
                        type="button"
                        onClick={() => selectSiteAndEnter(site.id)}
                        className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold ${
                          isActive
                            ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                            : 'bg-blue-900 text-white hover:bg-blue-800'
                        }`}
                      >
                        Open in Employee Master
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* STEP 3: FACTORY SUPERVISORS */}
          <div className="mt-6 rounded-lg border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  3. Factory Supervisors ({supervisors.filter((s) => !selectedParty || s.principalPartyId === selectedParty.id).length})
                </h3>
                <p className="text-xs text-slate-500">
                  Supervisors sign in via Email OTP and can add, rejoin, or unrejoin employees strictly inside their assigned factory.
                </p>
              </div>
              {state.clients.length > 0 && !supFormSiteId && (
                <button
                  type="button"
                  onClick={() => {
                    const fallback = matchingSites[0] || state.clients[0];
                    if (fallback) setSupFormSiteId(fallback.id);
                    setSupError(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-blue-900 bg-white px-3 py-1.5 text-xs font-semibold text-blue-900 hover:bg-blue-50"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Supervisor
                </button>
              )}
            </div>

            {supFormSiteId && (
              <form
                onSubmit={handleCreateSupervisor}
                className="rounded-md border border-blue-200 bg-blue-50/40 p-3.5 space-y-2.5"
              >
                <div className="text-xs font-bold text-blue-950">
                  Assign Supervisor to Factory
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <select
                    required
                    value={supFormSiteId}
                    onChange={(e) => setSupFormSiteId(e.target.value)}
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs sm:col-span-2 focus:border-blue-900 focus:outline-none"
                  >
                    {state.clients.map((c) => {
                      const p = state.principalParties.find((x) => x.id === c.principalPartyId);
                      return (
                        <option key={c.id} value={c.id}>
                          {p ? `${p.name} → ` : ''}{c.factoryCode ? `[${c.factoryCode}] ` : ''}{c.name}
                        </option>
                      );
                    })}
                  </select>
                  <input
                    required
                    placeholder="Supervisor Full Name *"
                    value={supForm.name}
                    onChange={(e) => setSupForm({ ...supForm, name: e.target.value })}
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-blue-900 focus:outline-none"
                  />
                  <input
                    required
                    type="email"
                    placeholder="Login Email (for OTP / Google) *"
                    value={supForm.email}
                    onChange={(e) => setSupForm({ ...supForm, email: e.target.value })}
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-blue-900 focus:outline-none"
                  />
                  <input
                    placeholder="Mobile Number"
                    value={supForm.mobile}
                    onChange={(e) => setSupForm({ ...supForm, mobile: e.target.value })}
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs focus:border-blue-900 focus:outline-none"
                  />
                </div>
                {supError && (
                  <div className="rounded border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs text-red-700">
                    {supError}
                  </div>
                )}
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSupFormSiteId('');
                      setSupError(null);
                    }}
                    className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={supBusy}
                    className="rounded-md bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                  >
                    {supBusy ? 'Saving...' : 'Save Supervisor'}
                  </button>
                </div>
              </form>
            )}

            {supervisors.filter((s) => !selectedParty || s.principalPartyId === selectedParty.id).length === 0 ? (
              <div className="py-4 text-center text-xs text-slate-400">
                No supervisors assigned yet. Click "+ Sup." on any factory card above.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 rounded-md border border-slate-200">
                {supervisors
                  .filter((s) => !selectedParty || s.principalPartyId === selectedParty.id)
                  .map((sup) => {
                    const site = state.clients.find((c) => c.id === sup.clientSiteId);
                    return (
                      <div key={sup.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-xs">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-900">{sup.name}</span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                sup.active
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-slate-100 text-slate-500'
                              }`}
                            >
                              {sup.active ? 'Active' : 'Inactive'}
                            </span>
                          </div>
                          <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                            {sup.email} {sup.mobile ? `· ${sup.mobile}` : ''} · Factory: {site?.factoryCode ? `[${site.factoryCode}] ` : ''}{site?.name || sup.clientSiteId}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleSupervisor(sup)}
                            className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            {sup.active ? 'Disable' : 'Enable'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSupervisor(sup)}
                            className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700"
                            title="Delete supervisor"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
