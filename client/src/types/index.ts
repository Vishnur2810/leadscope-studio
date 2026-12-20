export type Role = 'RESEARCHER' | 'REVIEWER' | 'ADMIN';

export type SourceType = 'MANUAL_RESEARCH' | 'DIRECTORY' | 'CSV_IMPORT' | 'REFERRAL';

export type VerificationStatus =
  | 'UNVERIFIED'
  | 'PENDING_REVIEW'
  | 'VERIFIED'
  | 'NEEDS_CORRECTION';

export type LeadStatus =
  | 'NEW'
  | 'RESEARCHING'
  | 'REVIEWED'
  | 'CONTACTED'
  | 'FOLLOW_UP_REQUIRED'
  | 'CONVERTED'
  | 'NOT_RELEVANT';

export const LEAD_STATUS_OPTIONS: Array<{ value: LeadStatus; label: string }> = [
  { value: 'NEW', label: 'New' },
  { value: 'RESEARCHING', label: 'Researching' },
  { value: 'REVIEWED', label: 'Reviewed' },
  { value: 'CONTACTED', label: 'Contacted' },
  { value: 'FOLLOW_UP_REQUIRED', label: 'Follow-up Required' },
  { value: 'CONVERTED', label: 'Converted' },
  { value: 'NOT_RELEVANT', label: 'Not Relevant' },
];

export const VERIFICATION_STATUS_OPTIONS: Array<{
  value: VerificationStatus;
  label: string;
}> = [
  { value: 'UNVERIFIED', label: 'Unverified' },
  { value: 'PENDING_REVIEW', label: 'Pending Review' },
  { value: 'VERIFIED', label: 'Verified' },
  { value: 'NEEDS_CORRECTION', label: 'Needs Correction' },
];

export const SOURCE_TYPE_OPTIONS: Array<{ value: SourceType; label: string }> = [
  { value: 'MANUAL_RESEARCH', label: 'Manual Research' },
  { value: 'DIRECTORY', label: 'Public Directory' },
  { value: 'REFERRAL', label: 'Referral' },
  { value: 'CSV_IMPORT', label: 'CSV Import' },
];

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  createdAt?: string;
}

export interface ServiceCategory {
  id: string;
  name: string;
  description: string;
  leadCount?: number;
}

export interface ResearchNote {
  id: string;
  leadId: string;
  authorId: string;
  suitabilityReason: string;
  verificationNeeded: string;
  createdAt: string;
  updatedAt: string;
  author: Pick<User, 'id' | 'name' | 'email' | 'role'>;
}

export interface LeadActivityLog {
  id: string;
  leadId: string;
  actorId: string;
  action: string;
  details: Record<string, unknown> | null;
  createdAt: string;
  actor: Pick<User, 'id' | 'name' | 'role'>;
  lead?: { id: string; businessName: string; isArchived: boolean };
}

export interface LeadServiceNeed {
  id: string;
  leadId: string;
  serviceCategoryId: string;
  priorityNote: string | null;
  serviceCategory: { id: string; name: string };
}

export interface Lead {
  id: string;
  businessName: string;
  normalizedName: string;
  websiteUrl: string | null;
  normalizedDomain: string | null;
  industry: string;
  location: string;
  description: string;
  publicContactEmail: string | null;
  publicPhone: string | null;
  contactPageUrl: string | null;
  publicSocialUrl: string | null;
  sourceType: SourceType;
  sourceName: string;
  sourceUrl: string;
  researchDate: string;
  verificationStatus: VerificationStatus;
  verifiedById: string | null;
  verifiedBy: Pick<User, 'id' | 'name' | 'email' | 'role'> | null;
  verifiedAt: string | null;
  status: LeadStatus;
  isArchived: boolean;
  archivedAt: string | null;
  isSampleData: boolean;
  createdById: string;
  createdBy: Pick<User, 'id' | 'name' | 'email' | 'role'>;
  createdAt: string;
  updatedAt: string;
  serviceNeeds: LeadServiceNeed[];
  _count?: { researchNotes: number };
  researchNotes?: ResearchNote[];
  activityLogs?: LeadActivityLog[];
}

export interface DuplicateMatch {
  id: string;
  businessName: string;
  websiteUrl: string | null;
  industry: string;
  location: string;
  status: LeadStatus;
  verificationStatus: VerificationStatus;
  isArchived: boolean;
  matchReason: string;
  similarityScore: number;
  confidence: 'HIGH' | 'MEDIUM';
}

export interface LeadsResponse {
  items: Lead[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  facets: {
    industries: string[];
    locations: string[];
  };
}

export interface CsvImportResult {
  summary: {
    totalRows: number;
    createdCount: number;
    skippedDuplicatesCount: number;
    errorCount: number;
  };
  created: Array<{ rowNumber: number; id: string; businessName: string }>;
  duplicates: Array<{
    rowNumber: number;
    businessName: string;
    matches: Array<{ id: string; businessName: string; isArchived: boolean; matchReason: string }>;
  }>;
  errors: Array<{ rowNumber: number; businessName?: string; message: string }>;
}

export interface DashboardData {
  generatedAt: string;
  kpis: {
    totalActiveLeads: number;
    verifiedLeads: number;
    pendingReviewLeads: number;
    needsCorrectionLeads: number;
    convertedLeads: number;
    archivedLeads: number;
  };
  byServiceCategory: Array<{ categoryId: string; name: string; count: number }>;
  byStatus: Array<{ status: LeadStatus; count: number }>;
  recentActivity: LeadActivityLog[];
}

export interface ReportPreviewResponse {
  summary: {
    totalSelected: number;
    verifiedCount: number;
    archivedCount: number;
    statusCounts: Record<string, number>;
    categoryCounts: Record<string, number>;
    verificationCounts: Record<string, number>;
  };
  leads: Lead[];
}
