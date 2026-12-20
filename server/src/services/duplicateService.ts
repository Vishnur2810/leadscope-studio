import { LeadStatus, VerificationStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { normalizeBusinessName, normalizeDomain } from '../utils/normalize';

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

function bigrams(str: string): string[] {
  const s = str.replace(/\s+/g, ' ').trim();
  if (s.length < 2) return [s];
  const result: string[] = [];
  for (let i = 0; i < s.length - 1; i++) {
    result.push(s.slice(i, i + 2));
  }
  return result;
}

export function diceSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const aBigrams = bigrams(a);
  const bBigrams = bigrams(b);
  const map = new Map<string, number>();
  for (const bg of aBigrams) {
    map.set(bg, (map.get(bg) ?? 0) + 1);
  }
  let intersection = 0;
  for (const bg of bBigrams) {
    const count = map.get(bg) ?? 0;
    if (count > 0) {
      intersection++;
      map.set(bg, count - 1);
    }
  }
  return (2 * intersection) / (aBigrams.length + bBigrams.length);
}

export function levenshteinSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  const maxLen = Math.max(m, n);
  return maxLen === 0 ? 1 : 1 - dp[m][n] / maxLen;
}

export function computeNameSimilarity(a: string, b: string): number {
  return Math.max(diceSimilarity(a, b), levenshteinSimilarity(a, b));
}

export async function findDuplicateLeads(input: {
  businessName: string;
  websiteUrl?: string | null;
  excludeId?: string;
}): Promise<DuplicateMatch[]> {
  const targetName = normalizeBusinessName(input.businessName);
  const targetDomain = normalizeDomain(input.websiteUrl);

  const candidates = await prisma.lead.findMany({
    where: input.excludeId ? { id: { not: input.excludeId } } : undefined,
    select: {
      id: true,
      businessName: true,
      normalizedName: true,
      websiteUrl: true,
      normalizedDomain: true,
      industry: true,
      location: true,
      status: true,
      verificationStatus: true,
      isArchived: true,
    },
  });

  const matches: DuplicateMatch[] = [];

  for (const candidate of candidates) {
    const domainExact =
      Boolean(targetDomain && candidate.normalizedDomain) &&
      targetDomain === candidate.normalizedDomain;

    const nameExact = Boolean(targetName && candidate.normalizedName) && targetName === candidate.normalizedName;

    let nameScore = 0;
    let isSubstringMatch = false;
    if (targetName && candidate.normalizedName) {
      nameScore = computeNameSimilarity(targetName, candidate.normalizedName);
      if (
        targetName.length >= 5 &&
        candidate.normalizedName.length >= 5 &&
        (targetName.includes(candidate.normalizedName) ||
          candidate.normalizedName.includes(targetName))
      ) {
        isSubstringMatch = true;
        nameScore = Math.max(nameScore, 0.85);
      }
    }

    if (domainExact || nameExact || nameScore >= 0.78 || isSubstringMatch) {
      const reasons: string[] = [];
      if (domainExact) reasons.push(`Exact website domain match (${targetDomain})`);
      if (nameExact) {
        reasons.push('Exact normalized business name match');
      } else if (isSubstringMatch || nameScore >= 0.78) {
        reasons.push(`Similar business name (${Math.round(nameScore * 100)}% match)`);
      }

      const confidence: 'HIGH' | 'MEDIUM' =
        domainExact || nameExact || nameScore >= 0.92 ? 'HIGH' : 'MEDIUM';

      matches.push({
        id: candidate.id,
        businessName: candidate.businessName,
        websiteUrl: candidate.websiteUrl,
        industry: candidate.industry,
        location: candidate.location,
        status: candidate.status,
        verificationStatus: candidate.verificationStatus,
        isArchived: candidate.isArchived,
        matchReason: reasons.join(' & '),
        similarityScore: Number((domainExact ? 1 : nameScore).toFixed(2)),
        confidence,
      });
    }
  }

  matches.sort((a, b) => {
    if (a.confidence !== b.confidence) return a.confidence === 'HIGH' ? -1 : 1;
    return b.similarityScore - a.similarityScore;
  });

  return matches;
}
