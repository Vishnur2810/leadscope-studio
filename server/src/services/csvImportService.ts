import { z } from 'zod';

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  const cleaned = text.replace(/^\uFEFF/, '');

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field.trim());
        field = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(field.trim());
        if (row.some((cell) => cell !== '')) rows.push(row);
        row = [];
        field = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(field.trim());
        if (row.some((cell) => cell !== '')) rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }

  row.push(field.trim());
  if (row.some((cell) => cell !== '')) rows.push(row);
  return rows;
}

const httpUrlSchema = z
  .string()
  .trim()
  .refine(
    (val) => {
      try {
        const u = new URL(val);
        return u.protocol === 'http:' || u.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'Must be a valid http:// or https:// URL' }
  );

const optionalHttpUrlSchema = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v && v.length > 0 ? v : null))
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const u = new URL(val);
        return u.protocol === 'http:' || u.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'Optional URL must start with http:// or https://' }
  );

export const csvRowSchema = z.object({
  businessName: z.string().trim().min(2, 'businessName is required'),
  industry: z.string().trim().min(2, 'industry is required'),
  location: z.string().trim().min(2, 'location is required'),
  sourceName: z.string().trim().min(2, 'sourceName is required'),
  sourceUrl: httpUrlSchema,
  researchDate: z
    .string()
    .trim()
    .refine((v) => !Number.isNaN(Date.parse(v)), { message: 'Invalid researchDate' }),
  websiteUrl: optionalHttpUrlSchema,
  description: z.string().trim().optional().default(''),
  publicContactEmail: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null))
    .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), {
      message: 'Invalid publicContactEmail format',
    }),
  publicPhone: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  contactPageUrl: optionalHttpUrlSchema,
  publicSocialUrl: optionalHttpUrlSchema,
  serviceCategories: z.string().trim().optional().default(''),
});

const HEADER_ALIASES: Record<string, string> = {
  businessname: 'businessName',
  business_name: 'businessName',
  company: 'businessName',
  companyname: 'businessName',
  websiteurl: 'websiteUrl',
  website_url: 'websiteUrl',
  website: 'websiteUrl',
  industry: 'industry',
  location: 'location',
  description: 'description',
  publiccontactemail: 'publicContactEmail',
  public_contact_email: 'publicContactEmail',
  contactemail: 'publicContactEmail',
  publicphone: 'publicPhone',
  public_phone: 'publicPhone',
  contactpageurl: 'contactPageUrl',
  contact_page_url: 'contactPageUrl',
  publicsocialurl: 'publicSocialUrl',
  public_social_url: 'publicSocialUrl',
  sourcename: 'sourceName',
  source_name: 'sourceName',
  sourceurl: 'sourceUrl',
  source_url: 'sourceUrl',
  researchdate: 'researchDate',
  research_date: 'researchDate',
  servicecategories: 'serviceCategories',
  service_categories: 'serviceCategories',
  services: 'serviceCategories',
};

export function mapCsvRowsToObjects(csvText: string): Record<string, string>[] {
  const matrix = parseCsv(csvText);
  if (matrix.length < 2) return [];
  const rawHeaders = matrix[0];
  const canonicalHeaders = rawHeaders.map((h) => {
    const key = h.toLowerCase().replace(/[\s-]+/g, '');
    return HEADER_ALIASES[key] ?? h;
  });

  return matrix.slice(1).map((cells) => {
    const obj: Record<string, string> = {};
    canonicalHeaders.forEach((header, idx) => {
      obj[header] = cells[idx] ?? '';
    });
    return obj;
  });
}
