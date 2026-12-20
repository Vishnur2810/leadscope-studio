import {
  CsvImportResult,
  DashboardData,
  DuplicateMatch,
  Lead,
  LeadsResponse,
  LeadStatus,
  ReportPreviewResponse,
  ResearchNote,
  Role,
  ServiceCategory,
  SourceType,
  User,
  VerificationStatus,
} from '../types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
const TOKEN_KEY = 'leadscope_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  status: number;
  code: string;
  payload: unknown;

  constructor(status: number, message: string, code = 'API_ERROR', payload?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.payload = payload;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(
      res.status,
      data.error || `Request failed with status ${res.status}`,
      data.code || 'API_ERROR',
      data
    );
  }
  return data as T;
}

export interface LeadPayload {
  businessName: string;
  websiteUrl?: string | null;
  industry: string;
  location: string;
  description?: string;
  publicContactEmail?: string | null;
  publicPhone?: string | null;
  contactPageUrl?: string | null;
  publicSocialUrl?: string | null;
  sourceType: SourceType;
  sourceName: string;
  sourceUrl: string;
  researchDate: string;
  status?: LeadStatus;
  verificationStatus?: 'UNVERIFIED' | 'PENDING_REVIEW';
  serviceCategoryIds?: string[];
  suitabilityReason?: string;
  verificationNeeded?: string;
  confirmDuplicate?: boolean;
}

export const api = {
  login: (email: string, password: string) =>
    request<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  me: () => request<{ user: User }>('/api/auth/me'),

  getDashboard: () => request<DashboardData>('/api/dashboard'),

  getCategories: () => request<{ categories: ServiceCategory[] }>('/api/categories'),

  createCategory: (payload: { name: string; description: string }) =>
    request<{ category: ServiceCategory }>('/api/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteCategory: (id: string) =>
    request<void>(`/api/categories/${id}`, { method: 'DELETE' }),

  getUsers: () => request<{ users: User[] }>('/api/users'),

  registerUser: (payload: { name: string; email: string; password: string; role: Role }) =>
    request<{ user: User }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateUser: (id: string, payload: { role?: Role; isActive?: boolean }) =>
    request<{ user: User }>(`/api/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getLeads: (params: Record<string, string | number | boolean | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '' && v !== false) {
        qs.set(k, String(v));
      }
    });
    return request<LeadsResponse>(`/api/leads?${qs.toString()}`);
  },

  getLead: (id: string) => request<{ lead: Lead }>(`/api/leads/${id}`),

  checkDuplicates: (payload: {
    businessName: string;
    websiteUrl?: string | null;
    excludeId?: string;
  }) =>
    request<{ hasDuplicates: boolean; matches: DuplicateMatch[] }>(
      '/api/leads/check-duplicates',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  createLead: (payload: LeadPayload) =>
    request<{ lead: Lead }>('/api/leads', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateLead: (id: string, payload: Partial<LeadPayload>) =>
    request<{ lead: Lead }>(`/api/leads/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  verifyLead: (
    id: string,
    payload: {
      verificationStatus: Exclude<VerificationStatus, 'UNVERIFIED'>;
      comment?: string;
    }
  ) =>
    request<{ lead: Lead }>(`/api/leads/${id}/verify`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  archiveLead: (id: string, isArchived: boolean) =>
    request<{ lead: Lead }>(`/api/leads/${id}/archive`, {
      method: 'PATCH',
      body: JSON.stringify({ isArchived }),
    }),

  addNote: (id: string, payload: { suitabilityReason: string; verificationNeeded: string }) =>
    request<{ note: ResearchNote }>(`/api/leads/${id}/notes`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  importCsv: (csvText: string, skipDuplicates = true) =>
    request<CsvImportResult>('/api/leads/import', {
      method: 'POST',
      body: JSON.stringify({ csvText, skipDuplicates }),
    }),

  previewReport: (payload: { leadIds?: string[]; filters?: Record<string, string | undefined> }) =>
    request<ReportPreviewResponse>('/api/reports/preview', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  downloadReport: async (
    format: 'csv' | 'pdf',
    payload: { leadIds?: string[]; filters?: Record<string, string | undefined> }
  ) => {
    const token = getStoredToken();
    const res = await fetch(`${API_BASE}/api/reports/export/${format}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new ApiError(res.status, err.error || 'Report export failed', err.code);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `leadscope-report-${new Date().toISOString().slice(0, 10)}.${format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
