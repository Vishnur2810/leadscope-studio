import React, { useState } from 'react';
import { CheckCircle2, FileSpreadsheet, Upload, X } from 'lucide-react';
import { api } from '../services/api';
import { CsvImportResult } from '../types';

interface Props {
  open: boolean;
  onClose: () => void;
  onImported: () => void;
}

const SAMPLE_CSV = `businessName,websiteUrl,industry,location,sourceName,sourceUrl,researchDate,publicContactEmail,serviceCategories
Aurora MedTech Systems,https://auroramedtech.example.org,Healthcare Tech,Bengaluru India,India HealthTech Index,https://healthtech.example.org/aurora,2026-12-08,info@auroramedtech.example.org,Software Development;UI/UX Design
Coastal Freight Solutions,https://coastalfreight.example.org,Logistics,Chennai India,Port Trade Directory,https://porttrade.example.org/coastal,2026-12-08,enquiries@coastalfreight.example.org,Website Development;AI Solutions`;

export function CsvImportModal({ open, onClose, onImported }: Props) {
  const [csvText, setCsvText] = useState('');
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<CsvImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setCsvText(text);
    setResult(null);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!csvText.trim()) {
      setError('Upload a CSV file or paste CSV rows first.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await api.importCsv(csvText, skipDuplicates);
      setResult(res);
      if (res.summary.createdCount > 0) {
        onImported();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CSV import failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#20253b]/70 p-4 backdrop-blur-sm">
      <div className="bureau-panel max-h-[90vh] w-full max-w-2xl overflow-y-auto">
        <div className="flex items-center justify-between border-b border-[#333b59] bg-[#20253b] px-6 py-4 text-[#f7f8fb]">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="h-5 w-5 text-[#a6bcff]" />
            <div>
              <p className="font-sans text-xs uppercase tracking-[0.18em] text-[#a6bcff]">
                BATCH INGESTION
              </p>
              <h2 className="font-display text-lg font-bold">Safe CSV Import</h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#283965] p-1.5 text-[#d9dce5] hover:border-[#263fda] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="bureau-btn-secondary inline-flex cursor-pointer items-center gap-2 px-3.5 py-2 font-sans text-xs font-semibold uppercase">
              <Upload className="h-4 w-4 text-[#274cb9]" />
              Load .CSV File
              <input type="file" accept=".csv,text/csv" onChange={handleFileChange} className="hidden" />
            </label>
            <button
              type="button"
              onClick={() => {
                setCsvText(SAMPLE_CSV);
                setResult(null);
              }}
              className="font-sans text-xs font-semibold uppercase text-[#274cb9] hover:underline"
            >
              Load Sample Template
            </button>
          </div>

          <textarea
            rows={7}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder="Required headers: businessName, industry, location, sourceName, sourceUrl, researchDate"
            className="bureau-input w-full p-3 font-sans text-xs"
          />

          <label className="flex cursor-pointer items-center gap-2 font-sans text-xs font-medium text-[#424960]">
            <input
              type="checkbox"
              checked={skipDuplicates}
              onChange={(e) => setSkipDuplicates(e.target.checked)}
              className="h-4 w-4 accent-[#274cb9]"
            />
            Skip and flag rows matching active or archived leads
          </label>

          {error && (
            <div className="rounded-lg border border-[#b23d49] bg-[#b23d49]/12 px-4 py-2.5 font-sans text-xs text-[#9e333c]">
              {error}
            </div>
          )}

          {result && (
            <div className="bureau-panel-steel space-y-3 p-4 text-xs">
              <div className="flex items-center gap-2 font-sans font-semibold text-[#35564A]">
                <CheckCircle2 className="h-4 w-4" />
                IMPORT SUMMARY: {result.summary.createdCount} CREATED /{' '}
                {result.summary.skippedDuplicatesCount} DUPLICATES /{' '}
                {result.summary.errorCount} ERRORS
              </div>

              {result.duplicates.length > 0 && (
                <div>
                  <p className="font-sans font-semibold text-[#2037b5]">FLAGGED DUPLICATES:</p>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-[#424960]">
                    {result.duplicates.map((d) => (
                      <li key={d.rowNumber}>
                        Row {d.rowNumber} ({d.businessName}): matched{' '}
                        {d.matches.map((m) => `${m.businessName}${m.isArchived ? ' [Archived]' : ''}`).join(', ')}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {result.errors.length > 0 && (
                <div>
                  <p className="font-sans font-semibold text-[#9e333c]">VALIDATION ERRORS:</p>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-[#9e333c]">
                    {result.errors.map((err) => (
                      <li key={err.rowNumber}>
                        Row {err.rowNumber}: {err.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end gap-3 border-t border-[#d9dce5] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="bureau-btn-secondary px-4 py-2 font-sans text-xs font-semibold uppercase"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="bureau-btn-primary px-5 py-2 font-sans text-xs font-semibold uppercase disabled:opacity-50"
            >
              {submitting ? 'Importing...' : 'Execute Import'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
