import React, { useMemo, useState } from 'react';
import { ArrowRight, Building2, Factory, Plus, Search } from 'lucide-react';
import { usePayroll } from '../../context/PayrollContext';

interface PartyFactoryGateProps {
  targetLabel: string;
}

export const PartyFactoryGate: React.FC<PartyFactoryGateProps> = ({ targetLabel }) => {
  const {
    state,
    setSelectedPrincipalPartyId,
    setSelectedClientId,
    setRoute,
  } = usePayroll();

  const [partyDraftId, setPartyDraftId] = useState(state.selectedPrincipalPartyId || '');
  const [factoryDraftId, setFactoryDraftId] = useState(state.selectedClientId || '');
  const [codeLookup, setCodeLookup] = useState('');

  const factoriesForParty = useMemo(() => {
    if (!partyDraftId) return [];
    return state.clients.filter((c) => c.principalPartyId === partyDraftId);
  }, [state.clients, partyDraftId]);

  const handlePartyChange = (pid: string) => {
    setPartyDraftId(pid);
    setFactoryDraftId('');
  };

  const handleQuickCodeSearch = (val: string) => {
    setCodeLookup(val);
    const q = val.trim().toLowerCase();
    if (!q) return;
    const match = state.clients.find(
      (c) =>
        (c.factoryCode || '').toLowerCase() === q ||
        c.name.toLowerCase() === q
    );
    if (match) {
      setPartyDraftId(match.principalPartyId || '');
      setFactoryDraftId(match.id);
    }
  };

  const handleProceed = (e: React.FormEvent) => {
    e.preventDefault();
    if (!partyDraftId || !factoryDraftId) return;
    setSelectedPrincipalPartyId(partyDraftId);
    setSelectedClientId(factoryDraftId);
  };

  return (
    <div className="mx-auto max-w-2xl py-8">
      <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="border-b border-slate-100 pb-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-blue-900">
            Required Before Working in {targetLabel}
          </div>
          <h1 className="mt-1 text-xl font-bold text-slate-900">
            Select Principal Party &amp; Factory
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            First choose a Principal Party, then select its Factory / Site (by Factory Name or Code) to load its employees and payroll.
          </p>
        </div>

        {state.principalParties.length === 0 ? (
          <div className="mt-6 rounded-md border border-amber-200 bg-amber-50 p-5 text-center">
            <Building2 className="mx-auto h-7 w-7 text-amber-700" />
            <div className="mt-2 text-sm font-semibold text-amber-950">
              No Principal Party created yet
            </div>
            <p className="mt-1 text-xs text-amber-800">
              First create a Principal Party (with unique PAN) and then create a Factory inside it.
            </p>
            <button
              type="button"
              onClick={() => setRoute('sites')}
              className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Create Principal Party &amp; Factory
            </button>
          </div>
        ) : (
          <form onSubmit={handleProceed} className="mt-6 space-y-5">
            {/* Step 1: Principal Party */}
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <Building2 className="h-4 w-4 text-blue-900" />
                Step 1: Select Principal Party *
              </label>
              <select
                required
                value={partyDraftId}
                onChange={(e) => handlePartyChange(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-900 focus:border-blue-900 focus:outline-none"
              >
                <option value="">-- Choose Principal Party --</option>
                {state.principalParties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.code}) — PAN: {p.pan || 'N/A'}
                  </option>
                ))}
              </select>
            </div>

            {/* Step 2: Factory / Site */}
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <Factory className="h-4 w-4 text-blue-900" />
                Step 2: Select Factory / Site *
              </label>
              <select
                required
                disabled={!partyDraftId || factoriesForParty.length === 0}
                value={factoryDraftId}
                onChange={(e) => setFactoryDraftId(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-900 focus:border-blue-900 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
              >
                <option value="">
                  {!partyDraftId
                    ? '-- First select a Principal Party --'
                    : factoriesForParty.length === 0
                      ? '-- No factories under this party (add one first) --'
                      : '-- Choose Factory / Site --'}
                </option>
                {factoriesForParty.map((site) => (
                  <option key={site.id} value={site.id}>
                    {site.factoryCode ? `[${site.factoryCode}] ` : ''}
                    {site.name} ({site.city})
                  </option>
                ))}
              </select>
              {partyDraftId && factoriesForParty.length === 0 && (
                <div className="mt-2 flex items-center justify-between rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  <span>No factory created under this Principal Party yet.</span>
                  <button
                    type="button"
                    onClick={() => setRoute('sites')}
                    className="font-semibold text-blue-900 hover:underline"
                  >
                    + Add Factory
                  </button>
                </div>
              )}
            </div>

            {/* Optional Quick Jump by Exact Factory Code */}
            <div className="border-t border-slate-100 pt-4">
              <label className="mb-1 block text-[11px] font-medium text-slate-500">
                Or jump quickly by typing Factory Code (e.g. AMX-P2, NGL-FBD1)
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  value={codeLookup}
                  onChange={(e) => handleQuickCodeSearch(e.target.value)}
                  placeholder="Enter Factory Code to auto-select..."
                  className="w-full rounded-md border border-slate-300 py-2 pl-8 pr-3 font-mono text-xs uppercase focus:border-blue-900 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setRoute('sites')}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Manage Parties &amp; Factories
              </button>
              <button
                type="submit"
                disabled={!partyDraftId || !factoryDraftId}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                Proceed to {targetLabel}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
