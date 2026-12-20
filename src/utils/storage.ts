import { WorkspaceState } from '../types/payroll';
import { createSeedState, DEFAULT_PAYROLL_HEADERS } from '../data/seedData';

const LEGACY_STORAGE_KEY = 'paysetu_compliance_state_v1';

/**
 * Safely clears any legacy shared browser storage key so clients never
 * inherit another client's cached workspace on a shared device.
 */
export function purgeLegacySharedWorkspaceCache(): void {
  try {
    localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
}

export function normalizeWorkspaceState(
  raw: Partial<WorkspaceState>,
  fallbackCompany?: WorkspaceState['company']
): WorkspaceState {
  const seed = createSeedState();
  const baseCompany = fallbackCompany || seed.company;
  const principalParties = Array.isArray(raw.principalParties)
    ? raw.principalParties
    : [];

  const clients = (Array.isArray(raw.clients) ? raw.clients : []).map((c, idx) => ({
    ...c,
    principalPartyId:
      c.principalPartyId ||
      principalParties.find((p) => p.name === c.principalEmployer)?.id ||
      principalParties[0]?.id ||
      '',
    factoryCode: c.factoryCode || `FAC-${String(idx + 1).padStart(2, '0')}`,
  }));

  const rawSelectedClient =
    raw.selectedClientId === 'ALL' ? '' : (raw.selectedClientId || '');
  const matchedSite = clients.find((c) => c.id === rawSelectedClient);
  const selectedPrincipalPartyId =
    raw.selectedPrincipalPartyId &&
    principalParties.some((p) => p.id === raw.selectedPrincipalPartyId)
      ? raw.selectedPrincipalPartyId
      : (matchedSite?.principalPartyId || '');

  return {
    version: 1,
    selectedMonth: raw.selectedMonth || seed.selectedMonth,
    selectedPrincipalPartyId,
    selectedClientId: matchedSite ? matchedSite.id : '',
    company: { ...baseCompany, ...(raw.company || {}) },
    payrollHeaders: {
      ...DEFAULT_PAYROLL_HEADERS,
      ...(raw.payrollHeaders || {}),
      customColumns: Array.isArray(raw.payrollHeaders?.customColumns)
        ? raw.payrollHeaders.customColumns
        : [],
      hiddenHeads: Array.isArray(raw.payrollHeaders?.hiddenHeads)
        ? raw.payrollHeaders.hiddenHeads
        : [],
    },
    principalParties,
    clients,
    employees: Array.isArray(raw.employees) ? raw.employees : [],
    attendanceByMonth: raw.attendanceByMonth || {},
    challanMetaByMonth: raw.challanMetaByMonth || {},
    invoiceSettings: { ...seed.invoiceSettings, ...(raw.invoiceSettings || {}) },
  };
}

export function exportBackupJson(state: WorkspaceState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `PaySetu_Backup_${state.selectedMonth}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function validateBackupJson(text: string): WorkspaceState {
  const parsed = JSON.parse(text) as WorkspaceState;
  if (
    !parsed ||
    typeof parsed !== 'object' ||
    !parsed.company ||
    !Array.isArray(parsed.employees) ||
    !Array.isArray(parsed.clients)
  ) {
    throw new Error('Invalid backup file format. Missing company, clients, or employees.');
  }
  return parsed;
}
