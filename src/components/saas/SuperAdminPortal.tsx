import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Download,
  Eye,
  FolderOpen,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { apiFetch } from '../../utils/api';
import {
  CLIENT_TYPES,
  type AdminOverviewResponse,
  type AuthUser,
  type ClientAccount,
  type ClientType,
  type KycDocType,
  type KycStatus,
  type OpsMember,
  type PlanDef,
  type SubscriptionStatus,
} from '../../types/saas';
import { DocumentPreviewModal } from './DocumentPreviewModal';
import { downloadTextFile, PYTHON_BACKEND_FILES } from '../../utils/pythonBackendExport';

interface SuperAdminPortalProps {
  user: AuthUser;
  onOpenClientWorkspace: (client: ClientAccount) => void;
  onLogout: () => void;
}

const formatInr = (val: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(val);

const DOC_TYPES: KycDocType[] = ['gst', 'pan', 'aadhaar', 'udyam'];

const SUB_STATUS_STYLES: Record<SubscriptionStatus, string> = {
  active: 'text-emerald-700',
  pending: 'text-amber-700',
  expired: 'text-red-700',
  suspended: 'text-slate-600',
};

const KYC_STATUS_STYLES: Record<KycStatus, string> = {
  verified: 'text-emerald-700',
  pending: 'text-amber-700',
  rejected: 'text-red-700',
};

export const SuperAdminPortal: React.FC<SuperAdminPortalProps> = ({
  user,
  onOpenClientWorkspace,
  onLogout,
}) => {
  const [tab, setTab] = useState<'clients' | 'ops' | 'backend'>('clients');
  const [data, setData] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Preview Modal
  const [previewDoc, setPreviewDoc] = useState<{
    clientId: string;
    companyName: string;
    docType: KycDocType;
    originalName?: string;
  } | null>(null);

  // Add Client Modal
  const [showAddClient, setShowAddClient] = useState(false);
  const [newCompany, setNewCompany] = useState('');
  const [newContact, setNewContact] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newMobile, setNewMobile] = useState('');
  const [newType, setNewType] = useState<ClientType>('Manpower Contractor');
  const [newPlanId, setNewPlanId] = useState<PlanDef['id']>('growth');
  const [newCity, setNewCity] = useState('Gurugram');
  const [newGst, setNewGst] = useState('');
  const [newPan, setNewPan] = useState('');
  const [newActivateNow, setNewActivateNow] = useState(true);

  // Manage Subscription / KYC Modal
  const [selectedClient, setSelectedClient] = useState<ClientAccount | null>(null);
  const [subStatus, setSubStatus] = useState<SubscriptionStatus>('active');
  const [subPlanId, setSubPlanId] = useState<PlanDef['id']>('growth');
  const [subPrice, setSubPrice] = useState<number>(2999);
  const [subMaxEmp, setSubMaxEmp] = useState<number>(250);
  const [subStartDate, setSubStartDate] = useState('');
  const [subEndDate, setSubEndDate] = useState('');
  const [kycRemarks, setKycRemarks] = useState('');
  const [saving, setSaving] = useState(false);

  // Add Ops Modal
  const [showAddOps, setShowAddOps] = useState(false);
  const [opsName, setOpsName] = useState('');
  const [opsEmail, setOpsEmail] = useState('');
  const [opsMobile, setOpsMobile] = useState('');
  const [opsDesignation, setOpsDesignation] = useState('Ops Support Executive');

  // Ops Mapping Edits (keyed by opsId)
  const [mappingDrafts, setMappingDrafts] = useState<Record<string, string[]>>({});

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<AdminOverviewResponse>('/api/admin/overview');
      setData(res);
      const drafts: Record<string, string[]> = {};
      res.opsTeam.forEach((o) => {
        drafts[o.id] = [...o.mappedClientIds];
      });
      setMappingDrafts(drafts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const openManageClient = (client: ClientAccount) => {
    setSelectedClient(client);
    setSubStatus(client.subscriptionStatus);
    setSubPlanId(client.planId);
    setSubPrice(client.subscriptionPrice);
    setSubMaxEmp(client.maxEmployees);
    const today = new Date().toISOString().slice(0, 10);
    const nextMonth = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
    setSubStartDate(client.subscriptionStartDate || today);
    setSubEndDate(client.subscriptionEndDate || nextMonth);
    setKycRemarks(client.kycRemarks || '');
  };

  const handlePlanChangeInModal = (planId: PlanDef['id']) => {
    setSubPlanId(planId);
    const p = data?.plans.find((pl) => pl.id === planId);
    if (p) {
      setSubPrice(p.priceMonthly);
      setSubMaxEmp(p.maxEmployees);
    }
  };

  const handleSaveSubscription = async (overrideStatus?: SubscriptionStatus) => {
    if (!selectedClient) return;
    setSaving(true);
    try {
      await apiFetch(`/api/admin/clients/${encodeURIComponent(selectedClient.id)}/subscription`, {
        method: 'PATCH',
        body: JSON.stringify({
          subscriptionStatus: overrideStatus || subStatus,
          planId: subPlanId,
          subscriptionPrice: subPrice,
          maxEmployees: subMaxEmp,
          subscriptionStartDate: subStartDate,
          subscriptionEndDate: subEndDate,
        }),
      });
      flash(`Subscription updated for ${selectedClient.companyName}.`);
      setSelectedClient(null);
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update subscription.');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateKyc = async (status: KycStatus) => {
    if (!selectedClient) return;
    setSaving(true);
    try {
      await apiFetch(`/api/admin/clients/${encodeURIComponent(selectedClient.id)}/kyc`, {
        method: 'PATCH',
        body: JSON.stringify({
          kycStatus: status,
          remarks: kycRemarks.trim() || (status === 'verified' ? 'All KYC documents verified by Super Admin.' : 'Please re-upload clear documents.'),
        }),
      });
      flash(`KYC marked as ${status} for ${selectedClient.companyName}.`);
      await loadOverview();
      setSelectedClient((prev) =>
        prev ? { ...prev, kycStatus: status, kycRemarks: kycRemarks.trim() } : null
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update KYC.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await apiFetch('/api/admin/clients', {
        method: 'POST',
        body: JSON.stringify({
          companyName: newCompany.trim(),
          contactName: newContact.trim(),
          email: newEmail.trim(),
          mobile: newMobile.trim(),
          clientType: newType,
          planId: newPlanId,
          city: newCity.trim(),
          gstNumber: newGst.trim(),
          panNumber: newPan.trim(),
          activateNow: newActivateNow,
        }),
      });
      setShowAddClient(false);
      setNewCompany('');
      setNewContact('');
      setNewEmail('');
      setNewMobile('');
      setNewGst('');
      setNewPan('');
      flash('New client account created.');
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create client.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateOps = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await apiFetch('/api/admin/ops', {
        method: 'POST',
        body: JSON.stringify({
          name: opsName.trim(),
          email: opsEmail.trim(),
          mobile: opsMobile.trim(),
          designation: opsDesignation.trim(),
        }),
      });
      setShowAddOps(false);
      setOpsName('');
      setOpsEmail('');
      setOpsMobile('');
      flash('Ops Support team member added.');
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add Ops member.');
    } finally {
      setSaving(false);
    }
  };

  const toggleOpsMapping = (opsId: string, clientId: string) => {
    setMappingDrafts((prev) => {
      const current = prev[opsId] || [];
      const next = current.includes(clientId)
        ? current.filter((id) => id !== clientId)
        : [...current, clientId];
      return { ...prev, [opsId]: next };
    });
  };

  const handleSaveOpsMapping = async (ops: OpsMember) => {
    setSaving(true);
    try {
      await apiFetch(`/api/admin/ops/${encodeURIComponent(ops.id)}/mapping`, {
        method: 'PATCH',
        body: JSON.stringify({
          mappedClientIds: mappingDrafts[ops.id] || [],
        }),
      });
      flash(`Client mapping saved for ${ops.name}.`);
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save client mapping.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteOps = async (ops: OpsMember) => {
    setSaving(true);
    try {
      await apiFetch(`/api/admin/ops/${encodeURIComponent(ops.id)}`, {
        method: 'DELETE',
      });
      flash(`${ops.name} removed from Ops Support team.`);
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete Ops member.');
    } finally {
      setSaving(false);
    }
  };

  const filteredClients = (data?.clients || []).filter((c) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      c.companyName.toLowerCase().includes(q) ||
      c.contactName.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      c.gstNumber.toLowerCase().includes(q);
    const matchesType = typeFilter === 'ALL' || c.clientType === typeFilter;
    const matchesStatus = statusFilter === 'ALL' || c.subscriptionStatus === statusFilter;
    return matchesSearch && matchesType && matchesStatus;
  });

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-blue-900 text-xs font-bold text-white">
              SA
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-slate-900">PaySetu Super Admin</div>
              <div className="truncate text-xs text-slate-500">{user.email}</div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={loadOverview}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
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

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        {toast && (
          <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
            {toast}
          </div>
        )}
        {error && (
          <div className="flex items-center justify-between rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
            <span>{error}</span>
            <button type="button" onClick={() => setError(null)} className="ml-2 text-red-500 hover:text-red-800">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* KPI Strip */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[
            { label: 'Total Clients', value: data?.kpis.totalClients ?? 0, icon: Users },
            { label: 'Active Subscriptions', value: data?.kpis.activeSubscriptions ?? 0, icon: CheckCircle2 },
            { label: 'Pending Approvals', value: data?.kpis.pendingApprovals ?? 0, icon: ShieldCheck },
            { label: 'Ops Team Members', value: data?.kpis.opsTeamCount ?? 0, icon: UserPlus },
            { label: 'Est. Monthly Revenue', value: formatInr(data?.kpis.estimatedMrr ?? 0), icon: CreditCard },
          ].map((kpi) => (
            <div key={kpi.label} className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>{kpi.label}</span>
                <kpi.icon className="h-4 w-4 text-slate-400" />
              </div>
              <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
                {kpi.value}
              </div>
            </div>
          ))}
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200">
          <div className="flex items-center gap-6">
            {[
              { id: 'clients', label: `Clients & Subscriptions (${data?.clients.length ?? 0})` },
              { id: 'ops', label: `Ops Team & Mapping (${data?.opsTeam.length ?? 0})` },
              { id: 'backend', label: 'Python + MySQL Pack' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as 'clients' | 'ops' | 'backend')}
                className={`border-b-2 pb-3 text-sm font-semibold whitespace-nowrap ${
                  tab === t.id
                    ? 'border-blue-900 text-blue-900'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="pb-2">
            {tab === 'clients' && (
              <button
                type="button"
                onClick={() => setShowAddClient(true)}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Client
              </button>
            )}
            {tab === 'ops' && (
              <button
                type="button"
                onClick={() => setShowAddOps(true)}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Add Ops Member
              </button>
            )}
          </div>
        </div>

        {/* TAB 1: CLIENTS & SUBSCRIPTIONS */}
        {tab === 'clients' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search company, email, contact, GST..."
                  className="w-full rounded-md border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-blue-900 focus:outline-none"
                />
              </div>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-900 focus:outline-none"
              >
                <option value="ALL">All Client Types</option>
                {CLIENT_TYPES.map((ct) => (
                  <option key={ct} value={ct}>{ct}</option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-900 focus:outline-none"
              >
                <option value="ALL">All Statuses</option>
                <option value="active">Active</option>
                <option value="pending">Pending</option>
                <option value="expired">Expired</option>
                <option value="suspended">Suspended</option>
              </select>
            </div>

            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Client / Organization</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Plan & Price</th>
                      <th className="px-4 py-3">Subscription</th>
                      <th className="px-4 py-3">KYC Status</th>
                      <th className="px-4 py-3">Documents</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredClients.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-500">
                          {loading ? 'Loading clients...' : 'No clients match your current filters.'}
                        </td>
                      </tr>
                    ) : (
                      filteredClients.map((client) => (
                        <tr key={client.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3">
                            <div className="font-semibold text-slate-900">{client.companyName}</div>
                            <div className="text-xs text-slate-500">
                              {client.contactName} • {client.email}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                            {client.clientType}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <div className="font-medium capitalize text-slate-900">{client.planId}</div>
                            <div className="font-mono text-xs tabular-nums text-slate-500">
                              {formatInr(client.subscriptionPrice)}/mo • {client.maxEmployees} emp
                            </div>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <div className={`text-xs font-semibold capitalize ${SUB_STATUS_STYLES[client.subscriptionStatus]}`}>
                              {client.subscriptionStatus}
                            </div>
                            <div className="font-mono text-[11px] tabular-nums text-slate-500">
                              {client.subscriptionEndDate ? `Exp: ${client.subscriptionEndDate}` : 'Not activated'}
                            </div>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span className={`text-xs font-semibold capitalize ${KYC_STATUS_STYLES[client.kycStatus]}`}>
                              {client.kycStatus}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap gap-1.5">
                              {DOC_TYPES.map((dt) => {
                                const doc = client.documents[dt];
                                return doc ? (
                                  <button
                                    key={dt}
                                    type="button"
                                    onClick={() =>
                                      setPreviewDoc({
                                        clientId: client.id,
                                        companyName: client.companyName,
                                        docType: dt,
                                        originalName: doc.originalName,
                                      })
                                    }
                                    className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-0.5 font-mono text-[11px] font-medium uppercase text-slate-700 hover:border-blue-900 hover:text-blue-900"
                                  >
                                    <Eye className="h-3 w-3" />
                                    {dt}
                                  </button>
                                ) : (
                                  <span
                                    key={dt}
                                    className="font-mono text-[11px] uppercase text-slate-400"
                                  >
                                    {dt}—
                                  </span>
                                );
                              })}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => onOpenClientWorkspace(client)}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-900 hover:text-blue-900"
                                title="Open this client's isolated payroll workspace"
                              >
                                <FolderOpen className="h-3.5 w-3.5" />
                                Workspace
                              </button>
                              <button
                                type="button"
                                onClick={() => openManageClient(client)}
                                className="rounded-md bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                              >
                                Manage
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: OPS TEAM & MAPPING */}
        {tab === 'ops' && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Map specific clients to each Ops Support executive. Ops members can only view clients and KYC documents assigned here.
            </p>
            <div className="grid gap-5 lg:grid-cols-2">
              {(data?.opsTeam || []).map((ops) => {
                const draft = mappingDrafts[ops.id] || [];
                return (
                  <div key={ops.id} className="flex flex-col rounded-lg border border-slate-200 bg-white p-5">
                    <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                      <div>
                        <h3 className="text-base font-bold text-slate-900">{ops.name}</h3>
                        <p className="text-xs text-slate-500">
                          {ops.designation} • {ops.email}
                          {ops.mobile ? ` • ${ops.mobile}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteOps(ops)}
                        className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        aria-label={`Remove ${ops.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-3 flex-1">
                      <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Mapped Clients ({draft.length})
                      </div>
                      <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                        {(data?.clients || []).map((c) => {
                          const checked = draft.includes(c.id);
                          return (
                            <label
                              key={c.id}
                              className="flex cursor-pointer items-center justify-between gap-2 rounded-md border border-slate-200 px-3 py-2 text-xs hover:bg-slate-50"
                            >
                              <span className="flex items-center gap-2.5 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleOpsMapping(ops.id, c.id)}
                                  className="h-4 w-4 rounded border-slate-300 text-blue-900 focus:ring-blue-900"
                                />
                                <span className="truncate font-medium text-slate-800">{c.companyName}</span>
                              </span>
                              <span className="shrink-0 text-[11px] text-slate-500">{c.clientType}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    <div className="mt-4 flex justify-end border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleSaveOpsMapping(ops)}
                        className="rounded-md bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                      >
                        Save Mapping
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: PYTHON + MYSQL BACKEND PACK */}
        {tab === 'backend' && (
          <div className="space-y-4">
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h2 className="text-base font-bold text-slate-900">Downloadable Python FastAPI + MySQL Reference Backend</h2>
              <p className="mt-1 text-sm text-slate-600">
                Download these starter files to deploy the same multi-portal Email OTP, KYC upload, and Ops mapping architecture on a standalone Python + MySQL 8 server.
              </p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {PYTHON_BACKEND_FILES.map((file) => (
                  <div
                    key={file.filename}
                    className="flex flex-col justify-between rounded-md border border-slate-200 bg-slate-50 p-4"
                  >
                    <div>
                      <div className="font-mono text-sm font-bold text-slate-900">{file.filename}</div>
                      <div className="text-xs font-semibold text-blue-900">{file.label}</div>
                      <p className="mt-1 text-xs text-slate-600">{file.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => downloadTextFile(file.filename, file.content)}
                      className="mt-3 inline-flex w-fit items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download {file.filename}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* MANAGE CLIENT SUBSCRIPTION & KYC MODAL */}
      {selectedClient && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">{selectedClient.companyName}</h2>
                <p className="text-xs text-slate-500">
                  {selectedClient.clientType} • {selectedClient.email} • {selectedClient.mobile}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedClient(null)}
                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="overflow-y-auto p-5 space-y-6">
              {/* KYC Section */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    1. KYC Verification ({selectedClient.kycStatus})
                  </h3>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {[
                    { type: 'gst' as KycDocType, label: 'GST', num: selectedClient.gstNumber },
                    { type: 'pan' as KycDocType, label: 'PAN', num: selectedClient.panNumber },
                    { type: 'aadhaar' as KycDocType, label: 'Aadhaar', num: selectedClient.aadhaarNumber },
                    { type: 'udyam' as KycDocType, label: 'Udyam', num: selectedClient.udyamNumber },
                  ].map((item) => {
                    const doc = selectedClient.documents[item.type];
                    return (
                      <div key={item.type} className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-800">{item.label}</div>
                          <div className="truncate font-mono text-[11px] text-slate-500">
                            {item.num || 'Not provided'}
                          </div>
                        </div>
                        {doc ? (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewDoc({
                                clientId: selectedClient.id,
                                companyName: selectedClient.companyName,
                                docType: item.type,
                                originalName: doc.originalName,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-blue-900 hover:bg-blue-50"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400">Missing</span>
                        )}
                      </div>
                    );
                  })}
                </div>
                <input
                  value={kycRemarks}
                  onChange={(e) => setKycRemarks(e.target.value)}
                  placeholder="KYC review remarks (optional)"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs focus:border-blue-900 focus:outline-none"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleUpdateKyc('verified')}
                    className="rounded-md bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                  >
                    Approve / Verify KYC
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleUpdateKyc('rejected')}
                    className="rounded-md border border-red-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                  >
                    Reject KYC
                  </button>
                </div>
              </div>

              {/* Subscription Section */}
              <div className="border-t border-slate-200 pt-5 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  2. Subscription Activation & Limits
                </h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">Plan</label>
                    <select
                      value={subPlanId}
                      onChange={(e) => handlePlanChangeInModal(e.target.value as PlanDef['id'])}
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-900 focus:outline-none"
                    >
                      {(data?.plans || []).map((p) => (
                        <option key={p.id} value={p.id}>{p.name} ({formatInr(p.priceMonthly)}/mo)</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">Status</label>
                    <select
                      value={subStatus}
                      onChange={(e) => setSubStatus(e.target.value as SubscriptionStatus)}
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-900 focus:outline-none"
                    >
                      <option value="active">Active</option>
                      <option value="pending">Pending</option>
                      <option value="expired">Expired</option>
                      <option value="suspended">Suspended</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">Monthly Price (₹)</label>
                    <input
                      type="number"
                      min={0}
                      value={subPrice}
                      onChange={(e) => setSubPrice(Number(e.target.value))}
                      className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-900 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">Max Employees</label>
                    <input
                      type="number"
                      min={1}
                      value={subMaxEmp}
                      onChange={(e) => setSubMaxEmp(Number(e.target.value))}
                      className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-900 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">Start Date</label>
                    <input
                      type="date"
                      value={subStartDate}
                      onChange={(e) => setSubStartDate(e.target.value)}
                      className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-900 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">End / Expiry Date</label>
                    <input
                      type="date"
                      value={subEndDate}
                      onChange={(e) => setSubEndDate(e.target.value)}
                      className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-900 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap justify-between gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      const target = selectedClient;
                      setSelectedClient(null);
                      onOpenClientWorkspace(target);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md border border-blue-900 bg-white px-3.5 py-2 text-xs font-semibold text-blue-900 hover:bg-blue-50"
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    Open Client Workspace
                  </button>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleSaveSubscription('active')}
                      className="rounded-md bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                    >
                      Activate Subscription
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleSaveSubscription()}
                      className="rounded-md bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                    >
                      Save Changes
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ADD CLIENT MODAL */}
      {showAddClient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[2px]" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-bold text-slate-900">Add Client Directly</h2>
              <button type="button" onClick={() => setShowAddClient(false)} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateClient} className="p-5 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <input required placeholder="Company Name *" value={newCompany} onChange={(e) => setNewCompany(e.target.value)} className="rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-900 focus:outline-none sm:col-span-2" />
                <input required placeholder="Contact Person *" value={newContact} onChange={(e) => setNewContact(e.target.value)} className="rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-900 focus:outline-none" />
                <input required type="email" placeholder="Official Email *" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} className="rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-900 focus:outline-none" />
                <input placeholder="Mobile" value={newMobile} onChange={(e) => setNewMobile(e.target.value)} className="rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-900 focus:outline-none" />
                <input placeholder="City" value={newCity} onChange={(e) => setNewCity(e.target.value)} className="rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-900 focus:outline-none" />
                <select value={newType} onChange={(e) => setNewType(e.target.value as ClientType)} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-900 focus:outline-none">
                  {CLIENT_TYPES.map((ct) => <option key={ct} value={ct}>{ct}</option>)}
                </select>
                <select value={newPlanId} onChange={(e) => setNewPlanId(e.target.value as PlanDef['id'])} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-900 focus:outline-none">
                  {(data?.plans || []).map((p) => <option key={p.id} value={p.id}>{p.name} ({formatInr(p.priceMonthly)})</option>)}
                </select>
                <input placeholder="GST Number" value={newGst} onChange={(e) => setNewGst(e.target.value)} className="rounded-md border border-slate-300 px-3 py-2 font-mono text-xs focus:border-blue-900 focus:outline-none" />
                <input placeholder="PAN Number" value={newPan} onChange={(e) => setNewPan(e.target.value)} className="rounded-md border border-slate-300 px-3 py-2 font-mono text-xs focus:border-blue-900 focus:outline-none" />
              </div>
              <label className="flex items-center gap-2 pt-1 text-xs font-medium text-slate-700">
                <input type="checkbox" checked={newActivateNow} onChange={(e) => setNewActivateNow(e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-blue-900" />
                Activate subscription immediately (30 days)
              </label>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setShowAddClient(false)} className="rounded-md border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700">Cancel</button>
                <button type="submit" disabled={saving} className="rounded-md bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60">Create Client</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD OPS MEMBER MODAL */}
      {showAddOps && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[2px]" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-bold text-slate-900">Add Ops Support Member</h2>
              <button type="button" onClick={() => setShowAddOps(false)} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateOps} className="p-5 space-y-3">
              <input required placeholder="Full Name *" value={opsName} onChange={(e) => setOpsName(e.target.value)} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-900 focus:outline-none" />
              <input required type="email" placeholder="Official Email (OTP Login) *" value={opsEmail} onChange={(e) => setOpsEmail(e.target.value)} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-900 focus:outline-none" />
              <input placeholder="Mobile Number" value={opsMobile} onChange={(e) => setOpsMobile(e.target.value)} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-900 focus:outline-none" />
              <input placeholder="Designation" value={opsDesignation} onChange={(e) => setOpsDesignation(e.target.value)} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-900 focus:outline-none" />
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setShowAddOps(false)} className="rounded-md border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700">Cancel</button>
                <button type="submit" disabled={saving} className="rounded-md bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60">Add Member</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {previewDoc && (
        <DocumentPreviewModal
          clientId={previewDoc.clientId}
          companyName={previewDoc.companyName}
          docType={previewDoc.docType}
          originalName={previewDoc.originalName}
          onClose={() => setPreviewDoc(null)}
        />
      )}
    </div>
  );
};
