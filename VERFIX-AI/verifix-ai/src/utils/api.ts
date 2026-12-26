import type { DashboardPayload, InvestigationDetail, InvestigationSummary, NewBugPayload } from '../types';

async function parseJson<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status}). Please try again.`);
  }
  return data;
}

export async function fetchDashboard(): Promise<DashboardPayload> {
  const res = await fetch('/api/dashboard');
  return parseJson<DashboardPayload>(res);
}

export async function fetchInvestigations(): Promise<InvestigationSummary[]> {
  const res = await fetch('/api/investigations');
  const data = await parseJson<{ investigations: InvestigationSummary[] }>(res);
  return data.investigations;
}

export async function fetchInvestigation(id: string): Promise<InvestigationDetail> {
  const res = await fetch(`/api/investigations/${encodeURIComponent(id)}`);
  const data = await parseJson<{ investigation: InvestigationDetail }>(res);
  return data.investigation;
}

export async function submitBugReport(payload: NewBugPayload): Promise<InvestigationDetail> {
  const res = await fetch('/api/investigations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJson<{ investigation: InvestigationDetail }>(res);
  return data.investigation;
}

export async function deleteInvestigation(id: string): Promise<void> {
  const res = await fetch(`/api/investigations/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  await parseJson<{ deleted: boolean }>(res);
}

export async function runAdditionalTests(id: string): Promise<InvestigationDetail> {
  const res = await fetch(`/api/investigations/${encodeURIComponent(id)}/additional-tests`, {
    method: 'POST',
  });
  const data = await parseJson<{ investigation: InvestigationDetail }>(res);
  return data.investigation;
}

export async function approveFix(id: string, note: string): Promise<InvestigationDetail> {
  const res = await fetch(`/api/investigations/${encodeURIComponent(id)}/approve-fix`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ note }),
  });
  const data = await parseJson<{ investigation: InvestigationDetail }>(res);
  return data.investigation;
}

export async function applyRollback(
  id: string,
  snapshotId: string,
  reason: string,
): Promise<InvestigationDetail> {
  const res = await fetch(`/api/investigations/${encodeURIComponent(id)}/rollback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ snapshotId, reason }),
  });
  const data = await parseJson<{ investigation: InvestigationDetail }>(res);
  return data.investigation;
}
