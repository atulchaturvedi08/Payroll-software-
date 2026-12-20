import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, Eye, Upload } from 'lucide-react';
import { apiFetch } from '../../utils/api';
import type { ClientAccount, KycDocType, PlanDef } from '../../types/saas';
import { DocumentPreviewModal } from './DocumentPreviewModal';

interface ClientAccountPanelProps {
  client: ClientAccount;
  plans: PlanDef[];
  onClientUpdated: (client: ClientAccount) => void;
  onBackToPayroll?: () => void;
  onLogout: () => void;
}

const DOC_META: { type: KycDocType; label: string }[] = [
  { type: 'gst', label: 'GST Certificate' },
  { type: 'pan', label: 'PAN Card' },
  { type: 'aadhaar', label: 'Aadhaar Card' },
  { type: 'udyam', label: 'Udyam Certificate' },
];

const formatInr = (val: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(val);

export const ClientAccountPanel: React.FC<ClientAccountPanelProps> = ({
  client,
  plans,
  onClientUpdated,
  onBackToPayroll,
  onLogout,
}) => {
  const [selectedPlan, setSelectedPlan] = useState<PlanDef['id']>(client.planId);
  const [uploadingDoc, setUploadingDoc] = useState<KycDocType | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{
    docType: KycDocType;
    originalName?: string;
  } | null>(null);

  const isActive = client.subscriptionStatus === 'active';

  const handleRequestActivation = async () => {
    setSubmitting(true);
    setMessage(null);
    setError(null);
    try {
      const res = await apiFetch<{ ok: boolean; client: ClientAccount }>(
        '/api/client/request-activation',
        {
          method: 'POST',
          body: JSON.stringify({ planId: selectedPlan }),
        }
      );
      onClientUpdated(res.client);
      setMessage('Activation / upgrade request sent to Super Admin.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReupload = async (docType: KycDocType, file: File | null) => {
    if (!file) return;
    setUploadingDoc(docType);
    setMessage(null);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiFetch<{ ok: boolean; client: ClientAccount }>(
        `/api/client/documents/${docType}`,
        { method: 'POST', body: fd }
      );
      onClientUpdated(res.client);
      setMessage(`${docType.toUpperCase()} document updated and queued for Super Admin review.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploadingDoc(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            {isActive && onBackToPayroll && (
              <button
                type="button"
                onClick={onBackToPayroll}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Payroll Workspace
              </button>
            )}
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-slate-900">{client.companyName}</div>
              <div className="truncate text-xs text-slate-500">{client.clientType} • {client.email}</div>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Logout
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-6">
        {!isActive && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <div className="font-semibold">
              Subscription Status: <span className="capitalize">{client.subscriptionStatus}</span>
            </div>
            <p className="mt-1 text-xs text-amber-800">
              Your full PaySetu Payroll & Compliance workspace unlocks automatically once Super Admin verifies your KYC and activates your subscription.
            </p>
          </div>
        )}

        {message && (
          <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {message}
          </div>
        )}
        {error && (
          <div className="rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
            {error}
          </div>
        )}

        {/* Subscription Card */}
        <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Subscription & Plan</h2>
              <p className="text-xs text-slate-500">
                Current plan: <span className="font-semibold capitalize">{client.planId}</span> • Limit: {client.maxEmployees} employees
              </p>
            </div>
            <div className="text-right">
              <div className="font-mono text-xl font-bold tabular-nums text-slate-900">
                {formatInr(client.subscriptionPrice)}<span className="text-xs font-normal text-slate-500">/mo</span>
              </div>
              <div className="font-mono text-xs text-slate-500">
                {client.subscriptionEndDate ? `Valid till ${client.subscriptionEndDate}` : 'Awaiting activation'}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[200px]">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Request Activation or Upgrade Plan
              </label>
              <select
                value={selectedPlan}
                onChange={(e) => setSelectedPlan(e.target.value as PlanDef['id'])}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-900 focus:outline-none"
              >
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {formatInr(p.priceMonthly)}/mo ({p.maxEmployees} employees)
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={handleRequestActivation}
              className="rounded-md bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              {submitting ? 'Sending...' : 'Send Request to Super Admin'}
            </button>
          </div>
        </section>

        {/* KYC Documents Section */}
        <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">KYC Documents</h2>
              <p className="text-xs text-slate-500">
                Overall KYC Status: <span className="font-semibold capitalize">{client.kycStatus}</span>
                {client.kycRemarks ? ` — ${client.kycRemarks}` : ''}
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {DOC_META.map(({ type, label }) => {
              const doc = client.documents[type];
              return (
                <div key={type} className="rounded-md border border-slate-200 bg-slate-50 p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-900">{label}</span>
                    <span className="text-xs font-medium capitalize text-slate-600">
                      {doc ? doc.status : 'Missing'}
                    </span>
                  </div>
                  <div className="truncate font-mono text-xs text-slate-500">
                    {doc ? doc.originalName : 'No file uploaded'}
                  </div>
                  <div className="flex items-center gap-2">
                    {doc && (
                      <button
                        type="button"
                        onClick={() => setPreviewDoc({ docType: type, originalName: doc.originalName })}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View
                      </button>
                    )}
                    <label className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-blue-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800">
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingDoc === type ? 'Uploading...' : doc ? 'Replace' : 'Upload'}
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                        className="sr-only"
                        disabled={uploadingDoc === type}
                        onChange={(e) => handleReupload(type, e.target.files?.[0] || null)}
                      />
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {previewDoc && (
        <DocumentPreviewModal
          clientId={client.id}
          companyName={client.companyName}
          docType={previewDoc.docType}
          originalName={previewDoc.originalName}
          onClose={() => setPreviewDoc(null)}
        />
      )}
    </div>
  );
};
