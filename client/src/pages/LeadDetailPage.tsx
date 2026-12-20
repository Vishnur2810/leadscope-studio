import React, { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Edit3,
  ExternalLink,
  FileText,
  Globe,
  Mail,
  MessageSquarePlus,
  Phone,
  Share2,
  ShieldAlert,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import {
  ArchivedBadge,
  LeadStatusBadge,
  SampleDataBadge,
  VerificationBadge,
} from '../components/Badges';
import { LeadFormModal } from '../components/LeadFormModal';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import {
  LEAD_STATUS_OPTIONS,
  Lead,
  LeadStatus,
  ServiceCategory,
  VerificationStatus,
} from '../types';

export function LeadDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();

  const [lead, setLead] = useState<Lead | null>(null);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [suitabilityReason, setSuitabilityReason] = useState('');
  const [verificationNeeded, setVerificationNeeded] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const canReview = user?.role === 'REVIEWER' || user?.role === 'ADMIN';
  const canEdit =
    Boolean(lead) &&
    (canReview ||
      (user?.role === 'RESEARCHER' &&
        lead!.createdById === user.id &&
        lead!.verificationStatus !== 'VERIFIED'));
  const canArchive =
    Boolean(lead) && (canReview || (user?.role === 'RESEARCHER' && lead!.createdById === user.id));

  const fetchDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [leadRes, catRes] = await Promise.all([api.getLead(id), api.getCategories()]);
      setLead(leadRes.lead);
      setCategories(catRes.categories);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load lead details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  const handleStatusChange = async (nextStatus: LeadStatus) => {
    if (!lead) return;
    setError(null);
    setActionMessage(null);
    try {
      await api.updateLead(lead.id, { status: nextStatus });
      setActionMessage(`Pipeline status updated to ${nextStatus}.`);
      await fetchDetail();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status.');
    }
  };

  const handleVerify = async (verificationStatus: Exclude<VerificationStatus, 'UNVERIFIED'>) => {
    if (!lead) return;
    setError(null);
    setActionMessage(null);
    try {
      await api.verifyLead(lead.id, { verificationStatus });
      setActionMessage(`Verification stamp updated to ${verificationStatus}.`);
      await fetchDetail();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification update failed.');
    }
  };

  const handleArchiveToggle = async () => {
    if (!lead) return;
    setError(null);
    setActionMessage(null);
    try {
      await api.archiveLead(lead.id, !lead.isArchived);
      setActionMessage(lead.isArchived ? 'Lead restored to active pipeline.' : 'Lead archived to vault.');
      await fetchDetail();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Archive action failed.');
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lead) return;
    setSavingNote(true);
    setError(null);
    try {
      await api.addNote(lead.id, { suitabilityReason, verificationNeeded });
      setSuitabilityReason('');
      setVerificationNeeded('');
      setActionMessage('Structured research note added.');
      await fetchDetail();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add research note.');
    } finally {
      setSavingNote(false);
    }
  };

  if (loading) {
    return (
      <div className="py-12 text-center font-sans text-xs uppercase tracking-widest text-[#51576c]">
        Loading lead…
      </div>
    );
  }

  if (!lead) {
    return (
      <div className="rounded-lg border border-[#b23d49] bg-[#b23d49]/12 p-6 font-sans text-xs text-[#9e333c]">
        {error || 'Lead not found.'}
      </div>
    );
  }

  const stageIndex = Math.max(
    LEAD_STATUS_OPTIONS.findIndex((s) => s.value === lead.status),
    0
  );

  return (
    <div className="space-y-5">
      {/* Top Breadcrumb + Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/leads"
          className="inline-flex items-center gap-1.5 font-sans text-xs font-semibold uppercase text-[#51576c] hover:text-[#2037b5]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Lead Directory
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {canEdit && (
            <button
              type="button"
              onClick={() => setEditOpen(true)}
              className="bureau-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 font-sans text-xs font-semibold uppercase"
            >
              <Edit3 className="h-3.5 w-3.5 text-[#2037b5]" />
              [ Edit Lead ]
            </button>
          )}
          {canArchive && (
            <button
              type="button"
              onClick={handleArchiveToggle}
              className="bureau-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 font-sans text-xs font-semibold uppercase"
            >
              {lead.isArchived ? (
                <>
                  <ArchiveRestore className="h-3.5 w-3.5 text-[#227252]" />
                  [ Restore ]
                </>
              ) : (
                <>
                  <Archive className="h-3.5 w-3.5 text-[#2037b5]" />
                  [ Archive ]
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-[#b23d49] bg-[#b23d49]/12 px-4 py-3 font-sans text-xs text-[#9e333c]">
          {error}
        </div>
      )}
      {actionMessage && (
        <div className="rounded-lg border border-[#227252] bg-[#227252]/12 px-4 py-3 font-sans text-xs text-[#3F4D32]">
          {actionMessage}
        </div>
      )}

      {/* Loki LS Manila File Folder Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Main Manila Case Lead Folder */}
        <div className="animate-tva-fade-up flex flex-col lg:col-span-8">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div className="inline-flex items-center gap-2 rounded-t-xl border border-b-0 border-[#dedfe5] bg-[#e4eaff] px-4 py-2 font-sans text-xs font-bold uppercase tracking-[0.14em] text-[#20253b]">
              <FileText className="h-3.5 w-3.5 text-[#2037b5]" />
              Lead details · {lead.businessName}
            </div>
            <div className="flex flex-wrap items-center gap-2 pb-1">
              <span className="font-sans text-xs uppercase tracking-wider text-[#575e73]">
                REF: LS-{lead.id.slice(0, 8).toUpperCase()}
              </span>
              {lead.isSampleData && <SampleDataBadge />}
              {lead.isArchived && <ArchivedBadge />}
            </div>
          </div>

          <div className="bureau-panel space-y-5 rounded-tl-none p-6">
            {/* Folder Reference Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4e4e0] pb-3 font-sans text-xs">
              <span className="text-[#51576c]">
                SOURCE: <strong className="text-[#20253b]">{lead.sourceName}</strong>
              </span>
              <div className="flex items-center gap-2">
                <LeadStatusBadge status={lead.status} />
                <VerificationBadge status={lead.verificationStatus} />
              </div>
            </div>

            {/* 7-Stage Pipeline Progress Strip */}
            <div className="rounded-lg border border-[#e4e4e0] bg-[#f7f6ef]/60 px-3.5 py-2.5">
              <div className="flex items-center justify-between font-sans text-xs uppercase tracking-wider text-[#51576c]">
                <span>SACRED TIMELINE PROGRESSION</span>
                <span>
                  STAGE {stageIndex + 1} / {LEAD_STATUS_OPTIONS.length}
                </span>
              </div>
              <div className="mt-1.5 grid grid-cols-7 gap-1.5">
                {LEAD_STATUS_OPTIONS.map((opt, idx) => (
                  <div
                    key={opt.value}
                    title={opt.label}
                    className={`h-1.5 rounded-full transition-all ${
                      idx <= stageIndex ? 'bg-[#263fda]' : 'bg-[#e4e4e0]'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Entity & Source URL Card */}
            <div className="rounded-xl border border-[#e4e4e0] bg-[#f7f6ef]/75 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-sans text-xs font-semibold uppercase tracking-wider text-[#51576c]">
                    ENTITY &amp; SECTOR
                  </p>
                  <h1 className="mt-0.5 font-display text-2xl font-bold text-[#20253b]">
                    {lead.businessName}
                  </h1>
                  <p className="mt-0.5 font-sans text-xs text-[#424960]">
                    {lead.industry} // {lead.location}
                  </p>
                </div>

                {lead.websiteUrl && (
                  <a
                    href={lead.websiteUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#dedfe5] bg-[#ffffff] px-3 py-1.5 font-sans text-xs font-semibold text-[#2037b5] hover:border-[#2037b5]"
                  >
                    <Globe className="h-3.5 w-3.5" />
                    WEBSITE
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>

              <p className="mt-3 text-sm leading-relaxed text-[#20253b]">
                {lead.description || 'No business description recorded yet.'}
              </p>

              <div className="mt-3 flex flex-wrap gap-2 border-t border-[#e4e4e0] pt-3">
                {lead.serviceNeeds.map((sn) => (
                  <span
                    key={sn.id}
                    className="rounded border border-[#dedfe5] bg-[#ffffff] px-2.5 py-1 font-sans text-xs font-semibold uppercase text-[#20253b]"
                  >
                    {sn.serviceCategory.name}
                  </span>
                ))}
              </div>
            </div>

            {/* Public Business Channels 2x2 Grid */}
            <div>
              <p className="mb-2 font-sans text-xs font-bold uppercase tracking-[0.16em] text-[#51576c]">
                PUBLIC BUSINESS CHANNELS &amp; REGISTRY VERIFICATION (NON-PII)
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex items-start gap-2.5 rounded-lg border border-[#e4e4e0] bg-[#ffffff] p-3">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#2037b5]" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-sans text-xs uppercase text-[#51576c]">
                        Public Contact Email
                      </p>
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          lead.publicContactEmail ? 'bg-[#227252]' : 'bg-[#dedfe5]'
                        }`}
                      />
                    </div>
                    <p className="truncate font-sans text-xs font-semibold text-[#20253b]">
                      {lead.publicContactEmail || 'Not listed'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 rounded-lg border border-[#e4e4e0] bg-[#ffffff] p-3">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#227252]" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-sans text-xs uppercase text-[#51576c]">
                        Public Business Phone
                      </p>
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          lead.publicPhone ? 'bg-[#227252]' : 'bg-[#dedfe5]'
                        }`}
                      />
                    </div>
                    <p className="truncate font-sans text-xs font-semibold text-[#20253b]">
                      {lead.publicPhone || 'Not listed'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 rounded-lg border border-[#e4e4e0] bg-[#ffffff] p-3">
                  <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-[#263fda]" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-sans text-xs uppercase text-[#51576c]">
                        Official Contact Page
                      </p>
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          lead.contactPageUrl ? 'bg-[#227252]' : 'bg-[#dedfe5]'
                        }`}
                      />
                    </div>
                    {lead.contactPageUrl ? (
                      <a
                        href={lead.contactPageUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="block truncate font-sans text-xs font-semibold text-[#2037b5] hover:underline"
                      >
                        {lead.contactPageUrl}
                      </a>
                    ) : (
                      <p className="font-sans text-xs text-[#575e73]">Not listed</p>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-2.5 rounded-lg border border-[#e4e4e0] bg-[#ffffff] p-3">
                  <Share2 className="mt-0.5 h-4 w-4 shrink-0 text-[#6B5876]" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-sans text-xs uppercase text-[#51576c]">
                        Public Social Channel
                      </p>
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          lead.publicSocialUrl ? 'bg-[#227252]' : 'bg-[#dedfe5]'
                        }`}
                      />
                    </div>
                    {lead.publicSocialUrl ? (
                      <a
                        href={lead.publicSocialUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="block truncate font-sans text-xs font-semibold text-[#2037b5] hover:underline"
                      >
                        {lead.publicSocialUrl}
                      </a>
                    ) : (
                      <p className="font-sans text-xs text-[#575e73]">Not listed</p>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Research Notes & Timeline Analysis */}
            <div className="border-t border-[#e4e4e0] pt-4">
              <div className="flex items-center justify-between">
                <p className="font-sans text-xs font-bold uppercase tracking-[0.16em] text-[#2037b5]">
                  RESEARCH NOTES &amp; TIMELINE ANALYSIS ({lead.researchNotes?.length ?? 0})
                </p>
                <span
                  className={`animate-tva-stamp rounded border-2 px-2.5 py-0.5 font-sans text-xs font-bold uppercase tracking-widest ${
                    lead.verificationStatus === 'VERIFIED'
                      ? 'border-[#227252] bg-[#227252]/10 text-[#3F4D32]'
                      : 'border-[#263fda] bg-[#263fda]/10 text-[#2037b5]'
                  }`}
                >
                  {lead.verificationStatus === 'VERIFIED'
                    ? 'VERIFIED '
                    : 'AWAITING ACCESS'}
                </span>
              </div>

              <div className="mt-3 space-y-3">
                {lead.researchNotes && lead.researchNotes.length > 0 ? (
                  lead.researchNotes.map((note) => (
                    <div
                      key={note.id}
                      className="rounded-lg border border-[#dedfe5] bg-[#ffffff] p-4 text-xs"
                    >
                      <div className="flex items-center justify-between border-b border-[#d8dde5] pb-2 font-sans text-xs text-[#51576c]">
                        <span className="font-semibold text-[#20253b]">
                          {note.author.name} ({note.author.role})
                        </span>
                        <span>{new Date(note.createdAt).toLocaleString()}</span>
                      </div>
                      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="rounded border-l-4 border-[#227252] bg-[#227252]/8 p-2.5">
                          <p className="font-sans text-xs font-semibold uppercase text-[#3F4D32]">
                            PART I: SUITABILITY REASON
                          </p>
                          <p className="mt-1 text-[#20253b]">{note.suitabilityReason}</p>
                        </div>
                        <div className="rounded border-l-4 border-[#263fda] bg-[#263fda]/10 p-2.5">
                          <p className="font-sans text-xs font-semibold uppercase text-[#2037b5]">
                            PART II: VERIFICATION NEEDED
                          </p>
                          <p className="mt-1 text-[#20253b]">{note.verificationNeeded}</p>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="font-sans text-xs text-[#51576c]">No research notes added yet.</p>
                )}
              </div>

              {/* Add Research Note Form */}
              <form onSubmit={handleAddNote} className="bureau-panel-steel mt-4 space-y-3 p-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block font-sans text-xs font-semibold uppercase text-[#3F4D32]">
                      Why Suitable for BASIXERA TECH *
                    </label>
                    <textarea
                      required
                      rows={3}
                      value={suitabilityReason}
                      onChange={(e) => setSuitabilityReason(e.target.value)}
                      placeholder="Specific web, UI/UX, software, or AI opportunity..."
                      className="bureau-input mt-1 w-full p-2.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-sans text-xs font-semibold uppercase text-[#2037b5]">
                      What Needs Verification *
                    </label>
                    <textarea
                      required
                      rows={3}
                      value={verificationNeeded}
                      onChange={(e) => setVerificationNeeded(e.target.value)}
                      placeholder="Open questions or details a Reviewer should verify..."
                      className="bureau-input mt-1 w-full p-2.5 text-xs"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingNote}
                    className="bureau-btn-primary inline-flex items-center gap-1.5 px-4 py-2 font-sans text-xs font-bold uppercase disabled:opacity-50"
                  >
                    <MessageSquarePlus className="h-3.5 w-3.5" />
                    {savingNote ? 'Saving...' : '[ Add Research Note ]'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>

        {/* Right Folder Controls & Provenance */}
        <div className="animate-tva-fade-up space-y-5 lg:col-span-4">
          <section className="bureau-panel p-5">
            <h2 className="font-sans text-xs font-semibold uppercase tracking-[0.16em] text-[#2037b5]">
              7-Stage Pipeline Status
            </h2>
            <select
              value={lead.status}
              onChange={(e) => handleStatusChange(e.target.value as LeadStatus)}
              className="bureau-input mt-3 w-full px-3 py-2 text-sm font-semibold"
            >
              {LEAD_STATUS_OPTIONS.map((opt) => {
                const disabledForResearcher =
                  user?.role === 'RESEARCHER' &&
                  opt.value !== 'NEW' &&
                  opt.value !== 'RESEARCHING';
                return (
                  <option key={opt.value} value={opt.value} disabled={disabledForResearcher}>
                    {opt.label}
                    {disabledForResearcher ? ' (Reviewer+)' : ''}
                  </option>
                );
              })}
            </select>
            {user?.role === 'RESEARCHER' && (
              <p className="mt-2 font-sans text-xs text-[#51576c]">
                Researchers update New &amp; Researching. Reviewers manage Reviewed through Converted.
              </p>
            )}
          </section>

          <section className="bureau-panel p-5">
            <h2 className="font-sans text-xs font-semibold uppercase tracking-[0.16em] text-[#227252]">
              Verification Audit Stamp
            </h2>
            <div className="mt-3 flex items-center gap-2">
              <VerificationBadge status={lead.verificationStatus} />
            </div>
            {lead.verifiedBy && (
              <p className="mt-2 font-sans text-xs text-[#51576c]">
                Verified by <strong className="text-[#20253b]">{lead.verifiedBy.name}</strong> on{' '}
                {lead.verifiedAt ? new Date(lead.verifiedAt).toLocaleDateString() : ''}
              </p>
            )}

            {canReview ? (
              <div className="mt-4 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => handleVerify('VERIFIED')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#3F4D32] bg-[#227252] px-3 py-2 font-sans text-xs font-bold uppercase text-[#ffffff] transition hover:bg-[#4C5C3D]"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  [ Commit Verified ]
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleVerify('PENDING_REVIEW')}
                    className="rounded-lg border border-[#263fda] bg-[#263fda]/12 px-2.5 py-1.5 font-sans text-xs font-semibold uppercase text-[#2037b5] hover:bg-[#263fda]/20"
                  >
                    [ Re-Audit ]
                  </button>
                  <button
                    type="button"
                    onClick={() => handleVerify('NEEDS_CORRECTION')}
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#b23d49] bg-[#b23d49]/12 px-2.5 py-1.5 font-sans text-xs font-semibold uppercase text-[#9e333c] hover:bg-[#b23d49]/20"
                  >
                    <ShieldAlert className="h-3.5 w-3.5" />
                    [ Flag ]
                  </button>
                </div>
              </div>
            ) : (
              <p className="mt-3 font-sans text-xs text-[#51576c]">
                Only Reviewer or Admin roles can mark leads Verified.
              </p>
            )}
          </section>

          <section className="bureau-panel p-5 text-xs">
            <h2 className="border-b border-[#e4e4e0] pb-2 font-sans text-xs font-semibold uppercase tracking-[0.16em] text-[#2037b5]">
              Source Provenance
            </h2>
            <dl className="mt-3 space-y-2.5">
              <div>
                <dt className="font-sans text-xs uppercase text-[#575e73]">Source Type</dt>
                <dd className="font-sans font-semibold text-[#20253b]">{lead.sourceType}</dd>
              </div>
              <div>
                <dt className="font-sans text-xs uppercase text-[#575e73]">Source Name</dt>
                <dd className="font-semibold text-[#20253b]">{lead.sourceName}</dd>
              </div>
              <div>
                <dt className="font-sans text-xs uppercase text-[#575e73]">Source URL</dt>
                <dd>
                  <a
                    href={lead.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 break-all font-sans text-xs text-[#2037b5] hover:underline"
                  >
                    {lead.sourceUrl}
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                </dd>
              </div>
              <div>
                <dt className="font-sans text-xs uppercase text-[#575e73]">Research Date</dt>
                <dd className="font-sans font-medium text-[#20253b]">
                  {lead.researchDate.slice(0, 10)}
                </dd>
              </div>
              <div>
                <dt className="font-sans text-xs uppercase text-[#575e73]">Created By</dt>
                <dd className="font-medium text-[#20253b]">
                  {lead.createdBy.name} ({lead.createdBy.role})
                </dd>
              </div>
            </dl>
          </section>

          <section className="bureau-panel p-5">
            <h2 className="border-b border-[#e4e4e0] pb-2 font-sans text-xs font-semibold uppercase tracking-[0.16em] text-[#6B5876]">
              Chronology Log
            </h2>
            <ul className="mt-3 space-y-2.5 text-xs">
              {lead.activityLogs?.map((log) => (
                <li key={log.id} className="border-l-2 border-[#263fda] pl-3">
                  <p className="font-sans text-xs font-semibold text-[#20253b]">{log.action}</p>
                  <p className="font-sans text-xs text-[#51576c]">
                    {log.actor.name} / {new Date(log.createdAt).toLocaleString()}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      <LeadFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        onSaved={() => fetchDetail()}
        categories={categories}
        initialLead={lead}
      />
    </div>
  );
}
