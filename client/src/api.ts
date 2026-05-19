import type { Template, Connection } from './types';

async function req<T>(url: string, opts?: RequestInit): Promise<T> {
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...opts });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error ?? res.statusText);
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

export const api = {
  getConnections: () => req<Connection[]>('/api/connections'),
  listTemplates: () => req<Omit<Template, 'cells'>[]>('/api/templates'),
  getTemplate: (id: string) => req<Template>(`/api/templates/${id}`),
  createTemplate: (t: Omit<Template, 'id' | 'createdAt' | 'updatedAt'>) =>
    req<Template>('/api/templates', { method: 'POST', body: JSON.stringify(t) }),
  updateTemplate: (id: string, t: Partial<Template>) =>
    req<Template>(`/api/templates/${id}`, { method: 'PUT', body: JSON.stringify(t) }),
  deleteTemplate: (id: string) =>
    req<void>(`/api/templates/${id}`, { method: 'DELETE' }),
  execute: (body: Record<string, unknown>) =>
    req<Record<string, unknown>>('/api/execute', { method: 'POST', body: JSON.stringify(body) }),
};
