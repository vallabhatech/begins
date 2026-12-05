import { createWorkbench } from './workbench';
import type { ScrnStoreState } from '../types/scrn';
export type { CaseNormalizedEvidenceBundle } from './workbench';

const local = createWorkbench();
const connected = import.meta.env.VITE_SCRN_API === '1';
let snapshot: ScrnStoreState;

async function request(method: string, args: unknown[]) {
  const response = await fetch('/api/workbench/' + method, {
    method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(args)
  });
  if (!response.ok) throw new Error((await response.json()).detail || 'Workbench request failed');
  return response.json();
}

export async function initializeWorkbench() {
  if (connected) snapshot = await request('getSnapshotSync', []);
}

export const scrnApi: typeof local = connected ? new Proxy(local, {
  get(_, method: keyof typeof local) {
    if (method === 'getSnapshotSync') return () => snapshot;
    return async (...args: unknown[]) => {
      const result = await request(method, args);
      if (method === 'runDemoScenario') snapshot = result.store;
      if (method === 'resetDemoState') snapshot = result;
      return result;
    };
  },
}) : local;
