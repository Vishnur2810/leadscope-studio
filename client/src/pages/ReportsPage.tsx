import { useCallback, useEffect, useState } from 'react';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import {
  ArchivedBadge,
  LeadStatusBadge,
  SampleDataBadge,
  VerificationBadge,
} from '../components/Badges';
import { api } from '../services/api';
import { LEAD_STATUS_OPTIONS, ReportPreviewResponse } from '../types';

export function ReportsPage() {
  const [searchParams] = useSearchParams();
  const initialIdsParam = searchParams.get('ids');

  const [preview, setPreview] = useState<ReportPreviewResponse | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>(
    initialIdsParam ? initialIdsParam.split(',').filter(Boolean) : []
  );
  const [statusFilter, setStatusFilter] = useState('');
  const [archivedFilter, setArchivedFilter] = useState<'active' | 'archived' | 'all'>('active');
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState<'csv' | 'pdf' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadPreview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.previewReport({
        filters: {
          status: statusFilter || undefined,
          archived: archivedFilter,
        },
      });
      setPreview(res);
      if (initialIdsParam) {
        const validSet = new Set(res.leads.map((l) => l.id));
        setSelectedIds((prev) => prev.filter((id) => validSet.has(id)));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load report preview.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, archivedFilter, initialIdsParam]);

  useEffect(() => {
    loadPreview();
  }, [loadPreview]);

  const toggleId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectAll = () => {
    if (!preview) return;
    if (selectedIds.length === preview.leads.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(preview.leads.map((l) => l.id));
    }
  };

  const effectivePayload =
    selectedIds.length > 0
      ? { leadIds: selectedIds }
      : {
          filters: {
            status: statusFilter || undefined,
            archived: archivedFilter,
          },
        };

  const handleExport = async (format: 'csv' | 'pdf') => {
    setExporting(format);
    setError(null);
    try {
      await api.downloadReport(format, effectivePayload);
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to export ${format.toUpperCase()}.`);
    } finally {
      setExporting(null);
    }
  };

  const selectedLeads =
    preview && selectedIds.length > 0
      ? preview.leads.filter((l) => selectedIds.includes(l.id))
      : preview?.leads ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#d8dde5] pb-4">
        <div>
          <p className="inline-flex items-center gap-1.5 font-sans text-xs font-semibold uppercase tracking-[0.18em] text-[#4B7465]">
            <FileText className="h-3.5 w-3.5" />
            03 // BRIEFING EXPORTS
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-[#20253b]">
            Reports &amp; Briefings
          </h1>
          <p className="mt-1 font-sans text-xs text-[#646879]">
            Select specific leads or filter a subset, preview counts, and export RFC 4180 CSV or PDF.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={exporting !== null || selectedLeads.length === 0}
            onClick={() => handleExport('csv')}
            className="bureau-btn-secondary inline-flex items-center gap-2 px-4 py-2 font-sans text-xs font-semibold uppercase disabled:opacity-40"
          >
            <FileSpreadsheet className="h-4 w-4 text-[#4B7465]" />
            {exporting === 'csv' ? 'Exporting...' : `Export CSV (${selectedLeads.length})`}
          </button>
          <button
            type="button"
            disabled={exporting !== null || selectedLeads.length === 0}
            onClick={() => handleExport('pdf')}
            className="bureau-btn-primary inline-flex items-center gap-2 px-4 py-2 font-sans text-xs font-bold uppercase disabled:opacity-40"
          >
            <Download className="h-4 w-4" />
            {exporting === 'pdf' ? 'Generating...' : `Export PDF (${selectedLeads.length})`}
          </button>
        </div>
      </div>

      {/* Filter & Selection Summary */}
      <div className="bureau-panel grid grid-cols-1 gap-4 p-5 md:grid-cols-3">
        <div>
          <label className="block font-sans text-xs font-semibold uppercase tracking-wider text-[#646879]">
            Pipeline Stage Filter
          </label>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setSelectedIds([]);
            }}
            className="bureau-input mt-1.5 w-full px-3 py-2 font-sans text-xs"
          >
            <option value="">All 7 Stages</option>
            {LEAD_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-sans text-xs font-semibold uppercase tracking-wider text-[#646879]">
            Archive Scope
          </label>
          <select
            value={archivedFilter}
            onChange={(e) => {
              setArchivedFilter(e.target.value as 'active' | 'archived' | 'all');
              setSelectedIds([]);
            }}
            className="bureau-input mt-1.5 w-full px-3 py-2 font-sans text-xs"
          >
            <option value="active">Active Leads Only</option>
            <option value="archived">Archived Vault Only</option>
            <option value="all">All Leads</option>
          </select>
        </div>

        <div className="bureau-panel-steel flex items-center gap-3 px-4 py-3 text-xs">
          <FileText className="h-5 w-5 text-[#274cb9]" />
          <div>
            <p className="font-sans font-semibold text-[#20253b]">
              {selectedIds.length > 0
                ? `${selectedIds.length} MANUALLY SELECTED`
                : `${preview?.leads.length ?? 0} MATCHING FILTER`}
            </p>
            <p className="font-sans text-xs text-[#35564A]">
              {selectedLeads.filter((l) => l.verificationStatus === 'VERIFIED').length} verified in selection
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-[#b23d49] bg-[#b23d49]/12 px-4 py-3 font-sans text-xs text-[#9e333c]">
          {error}
        </div>
      )}

      {/* Selectable Preview Table */}
      <div className="bureau-panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-[#d9dce5] text-left text-xs">
            <thead className="bg-[#20253b] font-sans text-xs uppercase tracking-[0.15em] text-[#a6bcff]">
              <tr>
                <th className="w-10 px-4 py-3.5">
                  <input
                    type="checkbox"
                    checked={
                      Boolean(preview?.leads.length) &&
                      selectedIds.length === preview?.leads.length
                    }
                    onChange={selectAll}
                    aria-label="Select all report rows"
                    className="h-4 w-4 accent-[#274cb9]"
                  />
                </th>
                <th className="px-4 py-3.5">Business Entity</th>
                <th className="px-4 py-3.5">Service Categories</th>
                <th className="px-4 py-3.5">Pipeline Stage</th>
                <th className="px-4 py-3.5">Audit Stamp</th>
                <th className="px-4 py-3.5">Source Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#d8dde5] bg-[#f7f8fb]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center font-sans text-xs text-[#646879]">
                    LOADING SELECTABLE LEADS...
                  </td>
                </tr>
              ) : preview && preview.leads.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center font-sans text-xs text-[#646879]">
                    NO LEADS MATCH THIS FILTER.
                  </td>
                </tr>
              ) : (
                preview?.leads.map((lead) => (
                  <tr key={lead.id} className="transition hover:bg-[#f5f7fb]/70">
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(lead.id)}
                        onChange={() => toggleId(lead.id)}
                        aria-label={`Include ${lead.businessName}`}
                        className="h-4 w-4 accent-[#274cb9]"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-sm font-bold text-[#20253b]">
                          {lead.businessName}
                        </span>
                        {lead.isSampleData && <SampleDataBadge />}
                        {lead.isArchived && <ArchivedBadge />}
                      </div>
                      <p className="font-sans text-xs text-[#646879]">
                        {lead.industry} / {lead.location}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-sans text-xs text-[#20253b]">
                      {lead.serviceNeeds.map((sn) => sn.serviceCategory.name).join(', ') || 'None'}
                    </td>
                    <td className="px-4 py-3">
                      <LeadStatusBadge status={lead.status} />
                    </td>
                    <td className="px-4 py-3">
                      <VerificationBadge status={lead.verificationStatus} />
                    </td>
                    <td className="px-4 py-3 font-sans text-[#646879]">
                      {lead.researchDate.slice(0, 10)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
