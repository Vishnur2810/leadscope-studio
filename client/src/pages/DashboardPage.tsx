import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ExternalLink,
  Filter,
  Globe,
  Mail,
  Orbit,
  Phone,
  Share2,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { DashboardData, Lead, LEAD_STATUS_OPTIONS } from '../types';

type QueueTab = 'ALL' | 'PENDING' | 'FLAGGED' | 'RESOLVED';

const STAGE_SHORT: Record<string, string> = {
  NEW: 'NEW',
  RESEARCHING: 'RESEARCH',
  REVIEWED: 'REVIEWED',
  CONTACTED: 'CONTACTED',
  FOLLOW_UP_REQUIRED: 'FOLLOW-UP',
  CONVERTED: 'CONVERTED',
  NOT_RELEVANT: 'ARCHIVED',
};

function computeCompleteness(lead: Lead): number {
  let score = 45;
  if (lead.websiteUrl) score += 12;
  if (lead.publicContactEmail) score += 12;
  if (lead.publicPhone) score += 10;
  if (lead.contactPageUrl) score += 8;
  if (lead.publicSocialUrl) score += 5;
  if (lead.serviceNeeds.length > 0) score += 8;
  return Math.min(score, 100);
}

export function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [queueTab, setQueueTab] = useState<QueueTab>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.getDashboard(), api.getLeads({ limit: 15 })])
      .then(([dash, leadsRes]) => {
        setData(dash);
        setLeads(leadsRes.items);
        if (leadsRes.items.length > 0) {
          setSelectedId(leadsRes.items[0].id);
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load dashboard.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="py-16 text-center font-sans text-xs uppercase tracking-widest text-[#51576c]">
        Loading analytics…
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-lg border border-[#b23d49] bg-[#b23d49]/12 p-4 font-sans text-xs text-[#9e333c]">
        {error || 'Telemetry unavailable.'}
      </div>
    );
  }

  const pendingCount = leads.filter(
    (l) => l.verificationStatus === 'UNVERIFIED' || l.verificationStatus === 'PENDING_REVIEW'
  ).length;
  const flaggedCount = leads.filter(
    (l) => l.verificationStatus === 'NEEDS_CORRECTION'
  ).length;
  const resolvedCount = leads.filter((l) => l.verificationStatus === 'VERIFIED').length;

  const filteredLeads = leads.filter((l) => {
    if (queueTab === 'PENDING') {
      return l.verificationStatus === 'UNVERIFIED' || l.verificationStatus === 'PENDING_REVIEW';
    }
    if (queueTab === 'FLAGGED') {
      return l.verificationStatus === 'NEEDS_CORRECTION';
    }
    if (queueTab === 'RESOLVED') {
      return l.verificationStatus === 'VERIFIED';
    }
    return true;
  });

  const activeLead =
    filteredLeads.find((l) => l.id === selectedId) ?? filteredLeads[0] ?? leads[0] ?? null;

  const totalActive = Math.max(data.kpis.totalActiveLeads, 1);
  const stageNodes = data.byStatus.map((item, idx) => ({
    status: item.status,
    code: `0${idx + 1}`,
    label:
      STAGE_SHORT[item.status] ??
      LEAD_STATUS_OPTIONS.find((s) => s.value === item.status)?.label ??
      item.status,
    count: item.count,
    pct: Math.round((item.count / totalActive) * 100),
  }));

  const nowStamp = new Date()
    .toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
    .toUpperCase();

  return (
    <div className="space-y-4">
      {/* LS Pipeline Console Header */}
      <section className="bureau-console tva-scanline animate-tva-fade-up relative px-5 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#333b59] pb-2">
          <div className="flex items-center gap-2.5">
            <Orbit className="h-4 w-4 animate-tva-spin text-[#a6bcff]" />
            <p className="font-sans text-xs font-semibold uppercase tracking-[0.18em] text-[#a6bcff]">
              Pipeline analytics
            </p>
            <span className="hidden rounded border border-[#333b59] bg-[#192341] px-2 py-0.5 font-sans text-xs text-[#84755E] xl:inline">
              LeadScope
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-sans text-xs uppercase tracking-wider text-[#A89E8E]">
            <span className="rounded border border-[#333b59] bg-[#192341] px-2 py-0.5">
              ACTIVE: <strong className="text-[#ffffff]">{data.kpis.totalActiveLeads}</strong>
            </span>
            <span className="rounded border border-[#333b59] bg-[#192341] px-2 py-0.5">
              VERIFIED: <strong className="text-[#9EC1B3]">{data.kpis.verifiedLeads}</strong>
            </span>
            <span className="rounded border border-[#333b59] bg-[#192341] px-2 py-0.5">
              PENDING: <strong className="text-[#a6bcff]">{data.kpis.pendingReviewLeads}</strong>
            </span>
            <span className="hidden sm:inline text-[#a6bcff]">Updated {nowStamp}</span>
          </div>
        </div>

        {/* Unobstructed Branching SVG Pipeline Ribbon */}
        <div className="mt-2.5 space-y-2">
          <div className="hidden lg:block">
            <svg
              aria-hidden="true"
              viewBox="0 0 1000 32"
              preserveAspectRatio="none"
              className="h-6 w-full"
            >
              <path d="M 55 16 L 945 16" stroke="#283965" strokeWidth="2.5" fill="none" />
              <path
                d="M 355 16 C 395 16, 420 5, 480 5 L 640 5 C 700 5, 725 16, 765 16"
                stroke="#263fda"
                strokeWidth="1.6"
                strokeDasharray="5 4"
                fill="none"
              />
              <path
                d="M 355 16 C 405 16, 435 27, 500 27 L 700 27 C 755 27, 785 16, 835 16"
                stroke="#789162"
                strokeWidth="1.6"
                strokeDasharray="4 4"
                fill="none"
              />
              <path
                d="M 55 16 L 945 16"
                stroke="#a6bcff"
                strokeWidth="2"
                strokeDasharray="18 28"
                fill="none"
                className="tva-svg-flow"
              />
              {[70, 213, 356, 500, 643, 786, 929].map((cx) => (
                <g key={cx}>
                  <circle cx={cx} cy={16} r={5} fill="#20253b" stroke="#a6bcff" strokeWidth="1.8" />
                  <circle cx={cx} cy={16} r={2} fill="#a6bcff" />
                </g>
              ))}
            </svg>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
            {stageNodes.map((node, idx) => (
              <Link
                key={node.status}
                to={`/leads?status=${node.status}`}
                style={{ animationDelay: `${idx * 40}ms` }}
                className="animate-tva-fade-up group relative z-10 flex flex-col items-start rounded-lg border border-[#333b59] bg-[#192341]/95 px-2.5 py-1.5 transition-all duration-150 hover:-translate-y-0.5 hover:border-[#a6bcff] hover:bg-[#283965]"
              >
                <div className="flex w-full items-center justify-between">
                  <span className="font-sans text-xs font-bold text-[#A89E8E]">{node.code}</span>
                  <span className="relative flex h-2 w-2 items-center justify-center">
                    {node.count > 0 && (
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#a6bcff] opacity-45" />
                    )}
                    <span className="relative h-2 w-2 rounded-full border border-[#a6bcff] bg-[#20253b] group-hover:bg-[#a6bcff]" />
                  </span>
                </div>
                <p className="mt-0.5 font-sans text-xs font-bold uppercase tracking-wider text-[#ffffff] group-hover:text-[#a6bcff]">
                  {node.label}
                </p>
                <div className="mt-1 flex w-full items-center justify-between gap-1">
                  <span className="rounded border border-[#283965] bg-[#20253b] px-1.5 py-0.5 font-sans text-xs text-[#d9dce5]">
                    {node.count} {node.count === 1 ? 'REC' : 'RECS'}
                  </span>
                  <span className="font-sans text-xs text-[#84755E]">{node.pct}%</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Two Physical Die-Cut Manila Folders (Matching Reference File Design) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* LEFT MANILA FOLDER: VERIFICATION QUEUE */}
        <section className="animate-tva-fade-up relative pt-7 lg:col-span-5">
          {/* Kraft Backing Sheet + Stepped Back Tabs */}
          <div
            aria-hidden="true"
            className="hidden absolute inset-x-0 bottom-0 top-2 rounded-xl border border-[#d8dde5] bg-[#d8dde5] shadow-sm"
          />
          <div
            aria-hidden="true"
            className="hidden absolute right-14 top-0.5 h-4 w-20 rounded-t-md border border-[#d8dde5] bg-[#d8dde5]"
          />
          <div
            aria-hidden="true"
            className="hidden absolute right-3 top-0.5 h-4 w-12 rounded-t-md border border-[#d8dde5] bg-[#d8dde5]"
          />

          {/* Die-Cut Front Folder Tab (Seamless with Front Sheet) */}
          <div className="relative z-20 -mb-[1px] inline-flex items-center whitespace-nowrap rounded-t-xl border border-b-0 border-[#d8dde5] bg-[#ffffff] px-4 py-1.5 font-sans text-xs font-bold uppercase tracking-[0.12em] text-[#20253b]">
            Verification queue
          </div>

          {/* Front Manila Folder Body */}
          <div className="relative z-10 flex flex-col rounded-b-xl rounded-tr-xl border border-[#d8dde5] bg-[#ffffff] p-3.5 shadow-[0_4px_0_#d8dde5]">
            {/* Connected Trapezoid Sub-Tabs */}
            <div className="flex flex-wrap items-end gap-1 border-b border-[#d8dde5] pb-0 font-sans text-xs font-bold uppercase">
              {(
                [
                  { id: 'ALL', label: `ALL BATCHES (${leads.length})` },
                  { id: 'PENDING', label: `PENDING (${pendingCount})` },
                  { id: 'FLAGGED', label: `FLAGGED (${flaggedCount})` },
                  { id: 'RESOLVED', label: `VERIFIED (${resolvedCount})` },
                ] as { id: QueueTab; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setQueueTab(tab.id)}
                  className={`-mb-[1px] rounded-t-lg border px-2.5 py-1.5 transition ${
                    queueTab === tab.id
                      ? 'border-[#d8dde5] border-b-[#ffffff] bg-[#ffffff] text-[#20253b]'
                      : 'border-[#dce0e9] bg-[#e4eaff] text-[#51576c] hover:bg-[#e4eaff]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Queue Cards with Angled Rubber Stamps */}
            <div className="mt-3 max-h-[410px] space-y-2 overflow-y-auto pr-1">
              {filteredLeads.length === 0 ? (
                <div className="rounded-lg border border-[#dce0e9] bg-[#f5f7fb] p-6 text-center font-sans text-xs text-[#51576c]">
                  No leads in this view.
                </div>
              ) : (
                filteredLeads.map((lead) => {
                  const isSelected = activeLead?.id === lead.id;
                  const score = computeCompleteness(lead);
                  const refCode = `LS-${lead.id.slice(0, 6).toUpperCase()}`;

                  const stampCfg =
                    lead.verificationStatus === 'VERIFIED'
                      ? {
                          label: 'VERIFIED',
                          cls: 'border-[#227252] text-[#3F4D32] bg-[#227252]/10',
                        }
                      : lead.verificationStatus === 'NEEDS_CORRECTION'
                      ? {
                          label: 'NEEDS CORRECTION',
                          cls: 'border-[#b23d49] text-[#9e333c] bg-[#b23d49]/10',
                        }
                      : lead.isSampleData && lead.verificationStatus === 'UNVERIFIED'
                      ? {
                          label: 'SAMPLE DATA',
                          cls: 'border-[#263fda] text-[#2037b5] bg-[#263fda]/10',
                        }
                      : {
                          label: 'PENDING AUDIT',
                          cls: 'border-[#263fda] text-[#2037b5] bg-[#263fda]/10',
                        };

                  return (
                    <button
                      key={lead.id}
                      type="button"
                      onClick={() => setSelectedId(lead.id)}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-left transition ${
                        isSelected
                          ? 'border-[#263fda] bg-[#e4eaff] ring-1 ring-[#263fda]'
                          : 'border-[#dce0e9] bg-[#ffffff] hover:border-[#2037b5] hover:bg-[#f5f7fb]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-display text-sm font-bold text-[#20253b]">
                          {lead.businessName}
                        </p>
                        <span className="mt-1 inline-block rounded border border-[#dce0e9] bg-[#f5f7fb] px-1.5 py-0.5 font-sans text-xs font-semibold uppercase text-[#51576c]">
                          {lead.industry}
                        </span>
                      </div>

                      <span
                        className={`shrink-0 -rotate-6 rounded border-2 px-2 py-0.5 font-sans text-xs font-extrabold uppercase tracking-wider ${stampCfg.cls}`}
                      >
                        {stampCfg.label}
                      </span>

                      <div className="shrink-0 text-right font-sans">
                        <div className="inline-flex items-center gap-1 text-xs font-bold text-[#20253b]">
                          {lead.verificationStatus === 'NEEDS_CORRECTION' ? (
                            <AlertTriangle className="h-3.5 w-3.5 text-[#b23d49]" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5 text-[#227252]" />
                          )}
                          <span>{score}%</span>
                        </div>
                        <p className="text-xs uppercase text-[#575e73]">RECORD: {refCode}</p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Bottom Manila Pagination & Filter Bar */}
            <div className="mt-3 flex items-center justify-between border-t border-[#dce0e9] pt-2.5 font-sans text-xs">
              <div className="flex items-center gap-1">
                <span className="rounded border border-[#d8dde5] bg-[#eef1fb] px-2 py-1 font-bold text-[#20253b]">
                  1
                </span>
                <span className="px-1.5 text-[#575e73]">
                  {filteredLeads.length} / {leads.length} RECORDS
                </span>
              </div>

              <Link
                to="/leads"
                className="inline-flex items-center gap-1.5 rounded border border-[#d8dde5] bg-[#f5f7fb] px-2.5 py-1 font-semibold uppercase text-[#20253b] hover:bg-[#e4eaff]"
              >
                <Filter className="h-3 w-3 text-[#2037b5]" />
                FILTER &amp; DIRECTORY
              </Link>
            </div>
          </div>
        </section>

        {/* RIGHT MANILA FOLDER: CASE LEAD */}
        <section className="animate-tva-fade-up relative pt-7 lg:col-span-7">
          {/* Kraft Backing Sheet + Stepped Back Tabs */}
          <div
            aria-hidden="true"
            className="hidden absolute inset-x-0 bottom-0 top-2 rounded-xl border border-[#d8dde5] bg-[#d8dde5] shadow-sm"
          />
          <div
            aria-hidden="true"
            className="hidden absolute right-20 top-0.5 h-4 w-24 rounded-t-md border border-[#d8dde5] bg-[#d8dde5]"
          />
          <div
            aria-hidden="true"
            className="hidden absolute right-4 top-0.5 h-4 w-16 rounded-t-md border border-[#d8dde5] bg-[#d8dde5]"
          />

          {/* Die-Cut Front Folder Tab */}
          <div className="relative z-20 -mb-[1px] inline-flex items-center whitespace-nowrap rounded-t-xl border border-b-0 border-[#d8dde5] bg-[#ffffff] px-4 py-1.5 font-sans text-xs font-bold uppercase tracking-[0.12em] text-[#20253b]">
            Lead details · {activeLead ? activeLead.businessName : 'NONE SELECTED'}
          </div>

          {/* Front Manila Folder Body */}
          <div
            key={activeLead?.id ?? 'empty'}
            className="relative z-10 rounded-b-xl rounded-tr-xl border border-[#d8dde5] bg-[#ffffff] p-4 shadow-[0_4px_0_#d8dde5]"
          >
            {!activeLead ? (
              <div className="py-16 text-center font-sans text-xs text-[#51576c]">
                Select a lead from the Verification Queue to inspect.
              </div>
            ) : (
              <div className="space-y-3.5">
                {/* Ref & Status Strip */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#dce0e9] pb-2 font-sans text-xs font-bold uppercase text-[#20253b]">
                  <span>REF: LS-LS-{activeLead.id.slice(0, 8).toUpperCase()}</span>
                  <span>
                    STATUS: {activeLead.status} / {activeLead.verificationStatus}
                  </span>
                </div>

                {/* Entity & Source URL Box */}
                <div className="rounded-lg border border-[#dce0e9] bg-[#f5f7fb] p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-0.5 text-xs">
                      <p>
                        <span className="font-sans text-xs font-semibold text-[#51576c]">
                          Entity:{' '}
                        </span>
                        <strong className="font-display text-sm text-[#20253b]">
                          {activeLead.businessName}
                        </strong>
                      </p>
                      <p>
                        <span className="font-sans text-xs font-semibold text-[#51576c]">
                          Industry:{' '}
                        </span>
                        <span className="font-medium text-[#20253b]">{activeLead.industry}</span>
                      </p>
                    </div>

                    {activeLead.sourceUrl && (
                      <a
                        href={activeLead.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded border border-[#d8dde5] bg-[#eef1fb] px-2.5 py-1 font-sans text-xs font-semibold text-[#20253b] hover:border-[#20253b]"
                      >
                        <Globe className="h-3 w-3 text-[#2037b5]" />
                        SOURCE URL: {activeLead.sourceName}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>

                  <div className="mt-2.5 flex flex-wrap gap-3 border-t border-[#dce0e9] pt-2 font-sans text-xs uppercase text-[#4A3F32]">
                    <span>LOCATION: {activeLead.location}</span>
                    <span>//</span>
                    <span>RESEARCHED: {activeLead.researchDate.slice(0, 10)}</span>
                    <span>//</span>
                    <span>TYPE: {activeLead.sourceType}</span>
                    {activeLead.isSampleData && (
                      <>
                        <span>//</span>
                        <span className="font-bold text-[#2037b5]">SAMPLE DATA</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Public Business Channels & Registry Verification */}
                <div>
                  <p className="mb-1.5 font-sans text-xs font-bold uppercase tracking-[0.14em] text-[#20253b]">
                    PUBLIC BUSINESS CHANNELS &amp; REGISTRY VERIFICATION
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className="flex items-center gap-2.5 rounded-lg border border-[#dce0e9] bg-[#f5f7fb] px-3 py-2">
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-[#dce0e9] bg-[#eef1fb]">
                        <Mail className="h-3.5 w-3.5 text-[#51576c]" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-display text-xs font-bold text-[#20253b]">
                          Public Contact Email
                        </p>
                        <p className="truncate font-sans text-xs text-[#51576c]">
                          ({activeLead.publicContactEmail || 'Not listed'})
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 rounded-lg border border-[#dce0e9] bg-[#f5f7fb] px-3 py-2">
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-[#dce0e9] bg-[#eef1fb]">
                        <Phone className="h-3.5 w-3.5 text-[#51576c]" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-display text-xs font-bold text-[#20253b]">
                          Public Business Phone
                        </p>
                        <p className="truncate font-sans text-xs text-[#51576c]">
                          ({activeLead.publicPhone || 'Not listed'})
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 rounded-lg border border-[#dce0e9] bg-[#f5f7fb] px-3 py-2">
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-[#dce0e9] bg-[#eef1fb]">
                        <Building2 className="h-3.5 w-3.5 text-[#51576c]" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-display text-xs font-bold text-[#20253b]">
                          Official Contact Page
                        </p>
                        <p className="truncate font-sans text-xs text-[#51576c]">
                          ({activeLead.contactPageUrl || 'Not listed'})
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 rounded-lg border border-[#dce0e9] bg-[#f5f7fb] px-3 py-2">
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-[#dce0e9] bg-[#eef1fb]">
                        <Share2 className="h-3.5 w-3.5 text-[#51576c]" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-display text-xs font-bold text-[#20253b]">
                          Public Social Channel
                        </p>
                        <p className="truncate font-sans text-xs text-[#51576c]">
                          ({activeLead.publicSocialUrl || 'Not listed'})
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Research Notes & Timeline Analysis — Divided 2-Column Ledger */}
                <div>
                  <p className="mb-1.5 font-sans text-xs font-bold uppercase tracking-[0.14em] text-[#20253b]">
                    RESEARCH NOTES &amp; TIMELINE ANALYSIS
                  </p>
                  <div className="grid grid-cols-1 divide-y divide-[#dce0e9] rounded-lg border border-[#dce0e9] bg-[#f5f7fb] sm:grid-cols-2 sm:divide-x sm:divide-y-0">
                    <div className="p-3">
                      <p className="border-b border-[#dce0e9] pb-1 font-sans text-xs font-bold uppercase text-[#20253b]">
                        PART I: SERVICE NEEDS &amp; OVERVIEW
                      </p>
                      <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[#283965]">
                        {activeLead.description || 'No operational summary recorded yet.'}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {activeLead.serviceNeeds.map((sn) => (
                          <span
                            key={sn.id}
                            className="rounded border border-[#d8dde5] bg-[#ffffff] px-1.5 py-0.5 font-sans text-xs font-semibold text-[#20253b]"
                          >
                            {sn.serviceCategory.name}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="p-3">
                      <p className="border-b border-[#dce0e9] pb-1 font-sans text-xs font-bold uppercase text-[#20253b]">
                        PART II: SOURCE &amp; VERIFICATION AUDIT
                      </p>
                      <p className="mt-2 text-xs leading-relaxed text-[#283965]">
                        Attributed via <strong>{activeLead.sourceName}</strong> (
                        {activeLead.sourceType}). Current audit stamp:{' '}
                        <strong>{activeLead.verificationStatus}</strong>.
                      </p>
                      <p className="mt-1.5 font-sans text-xs text-[#51576c]">
                        Recorded {activeLead._count?.researchNotes ?? 0} structured research note(s).
                      </p>
                    </div>
                  </div>
                </div>

                {/* Bottom Bracketed LS Action Bar + Angled Double-Border Stamp */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap gap-2">
                    <Link
                      to={`/leads/${activeLead.id}`}
                      className="rounded border border-[#d8dde5] bg-[#eef1fb] px-2.5 py-1.5 font-sans text-xs font-bold uppercase text-[#20253b] transition hover:bg-[#d8dde5]"
                    >
                      [ INSPECT LEAD ]
                    </Link>
                    <Link
                      to="/leads?pendingReview=true"
                      className="rounded border border-[#d8dde5] bg-[#eef1fb] px-2.5 py-1.5 font-sans text-xs font-bold uppercase text-[#20253b] transition hover:bg-[#d8dde5]"
                    >
                      [ RE-AUDIT QUEUE ]
                    </Link>
                    <Link
                      to="/reports"
                      className="rounded border border-[#d8dde5] bg-[#eef1fb] px-2.5 py-1.5 font-sans text-xs font-bold uppercase text-[#20253b] transition hover:bg-[#d8dde5]"
                    >
                      [ EXPORT LEAD ]
                    </Link>
                  </div>

                  <div
                    className={`animate-tva-stamp rounded border-2 px-3 py-1 text-center font-sans leading-tight ${
                      activeLead.verificationStatus === 'VERIFIED'
                        ? 'border-[#227252] bg-[#227252]/10 text-[#3F4D32]'
                        : 'border-[#263fda] bg-[#263fda]/10 text-[#2037b5]'
                    }`}
                  >
                    <p className="text-xs font-extrabold uppercase tracking-widest">
                      {activeLead.verificationStatus === 'VERIFIED' ? 'VERIFIED' : 'PENDING'}
                    </p>
                    <p className="text-[8px] font-bold uppercase tracking-wider">
                      
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
