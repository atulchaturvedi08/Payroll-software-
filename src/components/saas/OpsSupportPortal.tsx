import React, { useCallback, useEffect, useState } from 'react';
import { Eye, LogOut, MessageSquarePlus, RefreshCw, ShieldAlert } from 'lucide-react';
import { apiFetch } from '../../utils/api';
import type { AuthUser, ClientAccount, KycDocType, OpsMember } from '../../types/saas';
import { DocumentPreviewModal } from './DocumentPreviewModal';

interface OpsSupportPortalProps {
  user: AuthUser;
  onLogout: () => void;
}

const DOC_TYPES: KycDocType[] = ['gst', 'pan', 'aadhaar', 'udyam'];

export const OpsSupportPortal: React.FC<OpsSupportPortalProps> = ({ user, onLogout }) => {
  const [opsProfile, setOpsProfile] = useState<OpsMember | null>(null);
  const [clients, setClients] = useState<ClientAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [postingId, setPostingId] = useState<string | null>(null);

  const [previewDoc, setPreviewDoc] = useState<{
    clientId: string;
    companyName: string;
    docType: KycDocType;
    originalName?: string;
  } | null>(null);

  const loadMappedClients = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ opsProfile: OpsMember; clients: ClientAccount[] }>('/api/ops/clients');
      setOpsProfile(res.opsProfile);
      setClients(res.clients || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load mapped clients.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMappedClients();
  }, [loadMappedClients]);

  const handlePostNote = async (clientId: string) => {
    const message = (noteDrafts[clientId] || '').trim();
    if (!message) return;
    setPostingId(clientId);
    setError(null);
    try {
      const res = await apiFetch<{ ok: boolean; client: ClientAccount }>(
        `/api/ops/clients/${encodeURIComponent(clientId)}/notes`,
        {
          method: 'POST',
          body: JSON.stringify({ message }),
        }
      );
      setClients((prev) => prev.map((c) => (c.id === clientId ? res.client : c)));
      setNoteDrafts((prev) => ({ ...prev, [clientId]: '' }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post note.');
    } finally {
      setPostingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-slate-800 text-xs font-bold text-white">
              OP
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-slate-900">
                Ops Support Portal — {opsProfile?.name || user.name}
              </div>
              <div className="truncate text-xs text-slate-500">
                {opsProfile?.designation || 'Ops Support Executive'} • {user.email}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={loadMappedClients}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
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

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Assigned Client Accounts</h1>
            <p className="text-xs text-slate-500">
              Showing strictly the {clients.length} client{clients.length === 1 ? '' : 's'} mapped to your account by Super Admin.
            </p>
          </div>
        </div>

        {error && (
          <div className="rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
            {error}
          </div>
        )}

        {!loading && clients.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-white p-10 text-center">
            <ShieldAlert className="mx-auto h-8 w-8 text-slate-400" />
            <h2 className="mt-3 text-base font-semibold text-slate-900">No clients assigned yet</h2>
            <p className="mt-1 text-sm text-slate-500">
              Ask your Super Admin to map client accounts to {user.email} from the Super Admin portal.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {clients.map((client) => (
              <div key={client.id} className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">{client.companyName}</h2>
                    <p className="text-xs text-slate-500">
                      {client.clientType} • {client.contactName} • {client.email} • {client.mobile}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {client.city}, {client.state}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-semibold capitalize text-slate-800">
                      Plan: {client.planId} ({client.subscriptionStatus})
                    </div>
                    <div className="font-mono text-xs text-slate-500">
                      KYC: <span className="capitalize font-semibold">{client.kycStatus}</span>
                      {client.subscriptionEndDate ? ` • Exp: ${client.subscriptionEndDate}` : ''}
                    </div>
                  </div>
                </div>

                {/* KYC Documents */}
                <div>
                  <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    KYC Documents
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    {DOC_TYPES.map((dt) => {
                      const doc = client.documents[dt];
                      return (
                        <div key={dt} className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
                          <span className="font-mono text-xs font-semibold uppercase text-slate-700">{dt}</span>
                          {doc ? (
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewDoc({
                                  clientId: client.id,
                                  companyName: client.companyName,
                                  docType: dt,
                                  originalName: doc.originalName,
                                })
                              }
                              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-900 hover:underline"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              Inspect
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-400">Missing</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Support Notes Timeline */}
                <div className="border-t border-slate-100 pt-4 space-y-3">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Compliance & Support Notes ({client.notes.length})
                  </div>
                  {client.notes.length > 0 && (
                    <div className="max-h-40 space-y-2 overflow-y-auto pr-1">
                      {client.notes.map((n) => (
                        <div key={n.id} className="rounded-md bg-slate-50 px-3 py-2 text-xs">
                          <div className="flex items-center justify-between text-[11px] text-slate-500">
                            <span className="font-semibold text-slate-700">{n.authorName} ({n.authorRole.replace('_', ' ')})</span>
                            <span className="font-mono">{new Date(n.createdAt).toLocaleString('en-IN')}</span>
                          </div>
                          <p className="mt-1 text-slate-700">{n.message}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="flex gap-2">
                    <input
                      value={noteDrafts[client.id] || ''}
                      onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [client.id]: e.target.value }))}
                      placeholder="Add a compliance or follow-up note for this client..."
                      className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-xs focus:border-blue-900 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={postingId === client.id || !(noteDrafts[client.id] || '').trim()}
                      onClick={() => handlePostNote(client.id)}
                      className="inline-flex items-center gap-1.5 rounded-md bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                    >
                      <MessageSquarePlus className="h-3.5 w-3.5" />
                      Post Note
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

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
