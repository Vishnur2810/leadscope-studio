import { LEAD_STATUS_OPTIONS, LeadStatus, Role, VerificationStatus } from '../types';

const STATUS_STYLES: Record<LeadStatus, string> = {
  NEW: 'bg-[#9A6B2F]/14 text-[#734D1D] border-[#9A6B2F]/45',
  RESEARCHING: 'bg-[#6B5876]/12 text-[#54435E] border-[#6B5876]/40',
  REVIEWED: 'bg-[#227252]/14 text-[#3F4D32] border-[#227252]/45',
  CONTACTED: 'bg-[#263fda]/16 text-[#2037b5] border-[#263fda]/50',
  FOLLOW_UP_REQUIRED: 'bg-[#b23d49]/14 text-[#9e333c] border-[#b23d49]/45',
  CONVERTED: 'bg-[#227252] text-[#ffffff] border-[#3F4D32]',
  NOT_RELEVANT: 'bg-[#e4eaff] text-[#51576c] border-[#cfd3e3]',
};

const VERIFICATION_STYLES: Record<VerificationStatus, { label: string; cls: string }> = {
  UNVERIFIED: {
    label: 'UNVERIFIED',
    cls: 'bg-[#eef1fb] text-[#51576c] border-[#cfd3e3]',
  },
  PENDING_REVIEW: {
    label: 'PENDING AUDIT',
    cls: 'bg-[#263fda]/16 text-[#2037b5] border-[#263fda]',
  },
  VERIFIED: {
    label: 'VERIFIED',
    cls: 'bg-[#227252]/16 text-[#3F4D32] border-[#227252] border-2 font-bold',
  },
  NEEDS_CORRECTION: {
    label: 'NEEDS CORRECTION',
    cls: 'bg-[#b23d49]/15 text-[#9e333c] border-[#b23d49] border-2 font-bold',
  },
};

const ROLE_STYLES: Record<Role, string> = {
  ADMIN: 'bg-[#b23d49]/22 text-[#ffffff] border-[#D97C6A]',
  REVIEWER: 'bg-[#227252]/30 text-[#ffffff] border-[#96AA80]',
  RESEARCHER: 'bg-[#263fda]/25 text-[#ffffff] border-[#a6bcff]',
};

export function LeadStatusBadge({ status }: { status: LeadStatus }) {
  const label = (LEAD_STATUS_OPTIONS.find((s) => s.value === status)?.label ?? status).toUpperCase();
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-sans text-xs font-semibold tracking-wider ${STATUS_STYLES[status]}`}
    >
      {label}
    </span>
  );
}

export function VerificationBadge({ status }: { status: VerificationStatus }) {
  const cfg = VERIFICATION_STYLES[status];
  return (
    <span
      className={`inline-flex shrink-0 whitespace-nowrap items-center rounded border px-2 py-0.5 font-sans text-xs font-semibold uppercase tracking-wider ${cfg.cls}`}
    >
      {cfg.label}
    </span>
  );
}

export function RoleBadge({ role }: { role: Role }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-sans text-xs font-semibold tracking-wider ${ROLE_STYLES[role]}`}
    >
      {role}
    </span>
  );
}

export function SampleDataBadge() {
  return (
    <span className="inline-flex items-center rounded border border-dashed border-[#263fda] bg-[#263fda]/12 px-1.5 py-0.5 font-sans text-xs font-semibold uppercase tracking-wider text-[#2037b5]">
      SAMPLE DATA
    </span>
  );
}

export function ArchivedBadge() {
  return (
    <span className="inline-flex items-center rounded border border-[#575e73] bg-[#e4eaff] px-1.5 py-0.5 font-sans text-xs font-semibold uppercase tracking-wider text-[#4A3F32]">
      ARCHIVED
    </span>
  );
}
