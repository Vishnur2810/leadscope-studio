import { AlertTriangle, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DuplicateMatch } from '../types';
import { ArchivedBadge, LeadStatusBadge, VerificationBadge } from './Badges';

interface Props {
  matches: DuplicateMatch[];
  confirmDuplicate: boolean;
  onConfirmChange: (checked: boolean) => void;
  showConfirmCheckbox?: boolean;
}

export function DuplicateWarningBanner({
  matches,
  confirmDuplicate,
  onConfirmChange,
  showConfirmCheckbox = true,
}: Props) {
  if (matches.length === 0) return null;

  return (
    <div className="rounded-lg border-2 border-[#263fda] bg-[#263fda]/10 p-4 text-[#20253b]">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#263fda]" />
        <div className="min-w-0 flex-1">
          <p className="font-sans text-xs font-bold uppercase tracking-wider text-[#2037b5]">
            TIMELINE VARIANCE // {matches.length} POSSIBLE DUPLICATE{matches.length > 1 ? 'S' : ''}
          </p>
          <p className="mt-0.5 text-xs text-[#424960]">
            Confirm this business is not already logged (including archived leads) before saving.
          </p>

          <ul className="mt-3 space-y-2">
            {matches.map((m) => (
              <li
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#d8dde5] bg-[#f7f8fb] px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/leads/${m.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#274cb9] underline hover:text-[#20253b]"
                    >
                      {m.businessName}
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                    <LeadStatusBadge status={m.status} />
                    <VerificationBadge status={m.verificationStatus} />
                    {m.isArchived && <ArchivedBadge />}
                  </div>
                  <p className="mt-1 font-sans text-xs text-[#646879]">
                    {m.matchReason} / {m.industry} / {m.location}
                  </p>
                </div>
                <span
                  className={`rounded border px-2 py-0.5 font-sans text-xs font-semibold ${
                    m.confidence === 'HIGH'
                      ? 'border-[#b23d49] bg-[#b23d49]/15 text-[#9e333c]'
                      : 'border-[#263fda] bg-[#263fda]/15 text-[#2037b5]'
                  }`}
                >
                  {m.confidence} {Math.round(m.similarityScore * 100)}%
                </span>
              </li>
            ))}
          </ul>

          {showConfirmCheckbox && (
            <label className="mt-3 flex cursor-pointer items-center gap-2 font-sans text-xs font-semibold text-[#2037b5]">
              <input
                type="checkbox"
                checked={confirmDuplicate}
                onChange={(e) => onConfirmChange(e.target.checked)}
                className="h-4 w-4 accent-[#274cb9]"
              />
              Confirm distinct branch or intentional entry.
            </label>
          )}
        </div>
      </div>
    </div>
  );
}
