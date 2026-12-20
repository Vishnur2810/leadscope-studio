import PDFDocument from 'pdfkit';
import { LeadStatus, Prisma, VerificationStatus } from '@prisma/client';

export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  NEW: 'New',
  RESEARCHING: 'Researching',
  REVIEWED: 'Reviewed',
  CONTACTED: 'Contacted',
  FOLLOW_UP_REQUIRED: 'Follow-up Required',
  CONVERTED: 'Converted',
  NOT_RELEVANT: 'Not Relevant',
};

export const VERIFICATION_LABELS: Record<VerificationStatus, string> = {
  UNVERIFIED: 'Unverified',
  PENDING_REVIEW: 'Pending Review',
  VERIFIED: 'Verified',
  NEEDS_CORRECTION: 'Needs Correction',
};

export type ExportableLead = Prisma.LeadGetPayload<{
  include: {
    serviceNeeds: { include: { serviceCategory: { select: { id: true; name: true } } } };
    researchNotes: {
      orderBy: { createdAt: 'desc' };
      take: 1;
      include: { author: { select: { name: true } } };
    };
    createdBy: { select: { name: true } };
    verifiedBy: { select: { name: true } };
  };
}>;

function csvEscape(value: string | null | undefined): string {
  const str = value ?? '';
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function generateLeadsCsv(leads: ExportableLead[]): string {
  const headers = [
    'Business Name',
    'Industry',
    'Location',
    'Website URL',
    'Public Contact Email',
    'Public Phone',
    'Contact Page URL',
    'Public Social URL',
    'Service Categories',
    'Pipeline Status',
    'Verification Status',
    'Source Type',
    'Source Name',
    'Source URL',
    'Research Date',
    'Archived',
    'Sample Data',
    'Latest Suitability Reason',
    'Latest Verification Needed',
  ];

  const rows = leads.map((lead) => {
    const latestNote = lead.researchNotes[0];
    const services = lead.serviceNeeds.map((sn) => sn.serviceCategory.name).join('; ');
    return [
      lead.businessName,
      lead.industry,
      lead.location,
      lead.websiteUrl ?? '',
      lead.publicContactEmail ?? '',
      lead.publicPhone ?? '',
      lead.contactPageUrl ?? '',
      lead.publicSocialUrl ?? '',
      services,
      LEAD_STATUS_LABELS[lead.status],
      VERIFICATION_LABELS[lead.verificationStatus],
      lead.sourceType,
      lead.sourceName,
      lead.sourceUrl,
      lead.researchDate.toISOString().slice(0, 10),
      lead.isArchived ? 'Yes' : 'No',
      lead.isSampleData ? 'Yes' : 'No',
      latestNote?.suitabilityReason ?? '',
      latestNote?.verificationNeeded ?? '',
    ]
      .map(csvEscape)
      .join(',');
  });

  return '\uFEFF' + [headers.map(csvEscape).join(','), ...rows].join('\r\n') + '\r\n';
}

export function computeReportSummary(leads: ExportableLead[]) {
  const statusCounts: Record<string, number> = {};
  const categoryCounts: Record<string, number> = {};
  const verificationCounts: Record<string, number> = {};

  for (const lead of leads) {
    const stLabel = LEAD_STATUS_LABELS[lead.status];
    statusCounts[stLabel] = (statusCounts[stLabel] ?? 0) + 1;

    const verLabel = VERIFICATION_LABELS[lead.verificationStatus];
    verificationCounts[verLabel] = (verificationCounts[verLabel] ?? 0) + 1;

    for (const sn of lead.serviceNeeds) {
      const cat = sn.serviceCategory.name;
      categoryCounts[cat] = (categoryCounts[cat] ?? 0) + 1;
    }
  }

  return {
    totalSelected: leads.length,
    verifiedCount: leads.filter((l) => l.verificationStatus === VerificationStatus.VERIFIED).length,
    archivedCount: leads.filter((l) => l.isArchived).length,
    statusCounts,
    categoryCounts,
    verificationCounts,
  };
}

export function generateLeadsPdfBuffer(
  leads: ExportableLead[],
  filterSummary: string
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 42, bufferPages: true });
    const chunks: Buffer[] = [];

    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const summary = computeReportSummary(leads);

    // Header
    doc
      .fontSize(9)
      .fillColor('#92400E')
      .text('BASIXERA TECH  |  LEADSCOPE INTELLIGENCE REPORT', { align: 'left' });
    doc.moveDown(0.3);
    doc
      .fontSize(20)
      .fillColor('#1C1917')
      .text('Business Lead Discovery & Verification Summary');
    doc
      .fontSize(9.5)
      .fillColor('#57534E')
      .text(`Generated: ${new Date().toISOString().replace('T', ' ').slice(0, 19)} UTC`)
      .text(`Scope: ${filterSummary || 'Selected database records'}`);

    doc.moveDown(0.8);
    doc
      .moveTo(42, doc.y)
      .lineTo(553, doc.y)
      .strokeColor('#E7E5E4')
      .lineWidth(1)
      .stroke();
    doc.moveDown(0.8);

    // Executive metrics
    doc.fontSize(12).fillColor('#1C1917').text('1. Executive Summary');
    doc.moveDown(0.3);
    doc
      .fontSize(10)
      .fillColor('#44403C')
      .text(
        `Total Selected Leads: ${summary.totalSelected}    |    Verified: ${summary.verifiedCount}    |    Archived: ${summary.archivedCount}`
      );
    doc.moveDown(0.5);

    const statusLine = Object.entries(summary.statusCounts)
      .map(([k, v]) => `${k}: ${v}`)
      .join('  •  ');
    if (statusLine) {
      doc.fontSize(9.5).fillColor('#292524').text(`Pipeline Statuses: ${statusLine}`);
      doc.moveDown(0.3);
    }

    const catLine = Object.entries(summary.categoryCounts)
      .map(([k, v]) => `${k}: ${v}`)
      .join('  •  ');
    if (catLine) {
      doc.fontSize(9.5).fillColor('#292524').text(`Service Needs: ${catLine}`);
    }

    doc.moveDown(1);
    doc.fontSize(12).fillColor('#1C1917').text('2. Selected Lead Breakdown');
    doc.moveDown(0.5);

    leads.forEach((lead, idx) => {
      if (doc.y > 690) {
        doc.addPage();
      }

      const startY = doc.y;
      doc
        .fontSize(11)
        .fillColor('#1C1917')
        .text(
          `${idx + 1}. ${lead.businessName}${lead.isSampleData ? ' [Sample Data]' : ''}${
            lead.isArchived ? ' [Archived]' : ''
          }`,
          { continued: false }
        );

      doc
        .fontSize(9)
        .fillColor('#57534E')
        .text(
          `${lead.industry}  |  ${lead.location}  |  Status: ${
            LEAD_STATUS_LABELS[lead.status]
          }  |  Verification: ${VERIFICATION_LABELS[lead.verificationStatus]}`
        );

      const services = lead.serviceNeeds.map((sn) => sn.serviceCategory.name).join(', ') || 'None';
      doc.fontSize(9).fillColor('#44403C').text(`Services: ${services}`);

      const channels = [
        lead.websiteUrl ? `Web: ${lead.websiteUrl}` : null,
        lead.publicContactEmail ? `Email: ${lead.publicContactEmail}` : null,
        lead.publicPhone ? `Phone: ${lead.publicPhone}` : null,
      ]
        .filter(Boolean)
        .join('  |  ');
      if (channels) {
        doc.fontSize(8.5).fillColor('#57534E').text(channels);
      }

      doc
        .fontSize(8.5)
        .fillColor('#57534E')
        .text(
          `Source: ${lead.sourceName} (${lead.sourceUrl}) — Researched ${lead.researchDate
            .toISOString()
            .slice(0, 10)}`
        );

      const latestNote = lead.researchNotes[0];
      if (latestNote) {
        doc
          .fontSize(8.5)
          .fillColor('#292524')
          .text(`Suitability: ${latestNote.suitabilityReason}`)
          .text(`Verification Needed: ${latestNote.verificationNeeded}`);
      }

      doc.moveDown(0.45);
      doc
        .moveTo(42, doc.y)
        .lineTo(553, doc.y)
        .strokeColor('#F5F5F4')
        .lineWidth(0.75)
        .stroke();
      doc.moveDown(0.5);
      void startY;
    });

    doc.end();
  });
}
