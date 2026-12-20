import { WorkspaceState } from '../types/payroll';
import { createSeedState } from '../data/seedData';

const STORAGE_KEY = 'paysetu_compliance_state_v1';

export function loadWorkspaceState(): WorkspaceState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedState();
    const parsed = JSON.parse(raw) as Partial<WorkspaceState>;
    if (!parsed || !Array.isArray(parsed.employees) || !parsed.company) {
      return createSeedState();
    }
    const seed = createSeedState();
    return {
      ...seed,
      ...parsed,
      company: { ...seed.company, ...parsed.company },
      invoiceSettings: { ...seed.invoiceSettings, ...parsed.invoiceSettings },
      attendanceByMonth: parsed.attendanceByMonth || seed.attendanceByMonth,
      challanMetaByMonth: parsed.challanMetaByMonth || seed.challanMetaByMonth,
    };
  } catch {
    return createSeedState();
  }
}

export function saveWorkspaceState(state: WorkspaceState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function clearWorkspaceState(): WorkspaceState {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
  return createSeedState();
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
