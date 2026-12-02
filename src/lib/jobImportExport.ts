import * as XLSX from 'xlsx';
import { Job, JobCategory, Location } from '../types';

export interface CanonicalJobColumn {
  key: keyof ExportableJobRecord;
  label: string;
  required: boolean;
  aliases: string[];
}

export interface ExportableJobRecord {
  title: string;
  company_name: string;
  category_id: string;
  category_slug: string;
  category_name: string;
  location_id: string;
  location_slug: string;
  location_name: string;
  employment_type: string;
  workplace_type: string;
  salary_min: string | number;
  salary_max: string | number;
  salary_currency: string;
  salary_visible: string | boolean;
  experience_level: string;
  description: string;
  responsibilities: string;
  requirements: string;
  application_method: string;
  whatsapp_number: string;
  contact_email: string;
  career_url: string;
  external_instructions: string;
  deadline: string;
  featured: string | boolean;
  status: string;
}

export const CANONICAL_JOB_COLUMNS: CanonicalJobColumn[] = [
  {
    key: 'title',
    label: 'Job Title (Required)',
    required: true,
    aliases: ['title', 'job_title', 'job title', 'position', 'vacancy', 'role', 'designation'],
  },
  {
    key: 'company_name',
    label: 'Company Name (Required)',
    required: true,
    aliases: ['company_name', 'company name', 'company', 'employer', 'employer_name', 'organization'],
  },
  {
    key: 'description',
    label: 'Job Description (Required)',
    required: true,
    aliases: ['description', 'job_description', 'job description', 'summary', 'details', 'overview'],
  },
  {
    key: 'category_id',
    label: 'Category ID / Slug / Name',
    required: false,
    aliases: ['category_id', 'category_slug', 'category_name', 'category', 'industry', 'department', 'sector'],
  },
  {
    key: 'location_id',
    label: 'Location / District',
    required: false,
    aliases: ['location_id', 'location_slug', 'location_name', 'location', 'district', 'city', 'town'],
  },
  {
    key: 'employment_type',
    label: 'Employment Type',
    required: false,
    aliases: ['employment_type', 'employment type', 'job_type', 'job type', 'type', 'contract_type'],
  },
  {
    key: 'workplace_type',
    label: 'Workplace Type',
    required: false,
    aliases: ['workplace_type', 'workplace type', 'workplace', 'work_mode', 'remote_status'],
  },
  {
    key: 'salary_min',
    label: 'Minimum Salary (LKR)',
    required: false,
    aliases: ['salary_min', 'min_salary', 'minimum salary', 'salary min', 'salary'],
  },
  {
    key: 'salary_max',
    label: 'Maximum Salary (LKR)',
    required: false,
    aliases: ['salary_max', 'max_salary', 'maximum salary', 'salary max'],
  },
  {
    key: 'salary_currency',
    label: 'Salary Currency',
    required: false,
    aliases: ['salary_currency', 'currency'],
  },
  {
    key: 'salary_visible',
    label: 'Salary Visible (true/false)',
    required: false,
    aliases: ['salary_visible', 'show_salary', 'salary visible'],
  },
  {
    key: 'experience_level',
    label: 'Experience Level',
    required: false,
    aliases: ['experience_level', 'experience', 'experience_required', 'experience level'],
  },
  {
    key: 'responsibilities',
    label: 'Responsibilities',
    required: false,
    aliases: ['responsibilities', 'duties', 'key_responsibilities', 'role_responsibilities'],
  },
  {
    key: 'requirements',
    label: 'Requirements & Qualifications',
    required: false,
    aliases: ['requirements', 'qualifications', 'skills', 'candidate_requirements'],
  },
  {
    key: 'application_method',
    label: 'Application Method',
    required: false,
    aliases: ['application_method', 'apply_method', 'application method'],
  },
  {
    key: 'whatsapp_number',
    label: 'WhatsApp Number',
    required: false,
    aliases: ['whatsapp_number', 'whatsapp', 'phone', 'contact_phone', 'mobile'],
  },
  {
    key: 'contact_email',
    label: 'Contact Email',
    required: false,
    aliases: ['contact_email', 'email', 'apply_email', 'hr_email'],
  },
  {
    key: 'career_url',
    label: 'Career Portal URL',
    required: false,
    aliases: ['career_url', 'application_url', 'apply_url', 'url', 'website', 'link'],
  },
  {
    key: 'external_instructions',
    label: 'External Instructions',
    required: false,
    aliases: ['external_instructions', 'instructions', 'notes', 'how_to_apply'],
  },
  {
    key: 'deadline',
    label: 'Application Deadline (YYYY-MM-DD)',
    required: false,
    aliases: ['deadline', 'application_deadline', 'closing_date', 'expiry_date', 'expires_at'],
  },
  {
    key: 'featured',
    label: 'Featured Vacancy (true/false)',
    required: false,
    aliases: ['featured', 'is_featured'],
  },
];

export interface ParsedSpreadsheetResult {
  headers: string[];
  rawRows: Record<string, any>[];
  suggestedMapping: Record<string, string>; // canonicalKey -> sourceHeader
}

export interface ValidatedImportRow {
  rowNumber: number; // 1-indexed spreadsheet data row (row 2 in Excel)
  isValid: boolean;
  errors: string[];
  warnings: string[];
  isDuplicate: boolean;
  duplicateReason: string | null;
  duplicateMatchJobId: string | null;
  duplicateAction: 'skip' | 'import_draft';
  mappedData: Partial<Job>;
}

function normalizeHeader(h: string): string {
  return String(h || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/(^_|_$)/g, '');
}

function normalizeTextKey(val?: string | null): string {
  return String(val || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export async function parseImportFile(file: File): Promise<ParsedSpreadsheetResult> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('The uploaded file does not contain any worksheets.');
  }
  const sheet = workbook.Sheets[firstSheetName];
  const jsonRows = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, {
    defval: '',
    raw: false,
  });

  if (jsonRows.length === 0) {
    throw new Error('The uploaded file contains no data rows.');
  }

  const headers = Object.keys(jsonRows[0] || {});
  const suggestedMapping: Record<string, string> = {};

  for (const col of CANONICAL_JOB_COLUMNS) {
    const normalizedAliases = col.aliases.map(normalizeHeader);
    const matchedHeader = headers.find((h) => normalizedAliases.includes(normalizeHeader(h)));
    if (matchedHeader) {
      suggestedMapping[col.key] = matchedHeader;
    } else {
      suggestedMapping[col.key] = '';
    }
  }

  return {
    headers,
    rawRows: jsonRows,
    suggestedMapping,
  };
}

export function validateAndAnalyzeImportRows(
  rawRows: Record<string, any>[],
  columnMapping: Record<string, string>,
  existingJobs: Job[],
  categories: JobCategory[],
  locations: Location[],
  defaultDuplicateAction: 'skip' | 'import_draft' = 'skip'
): ValidatedImportRow[] {
  // Build fast lookup sets for existing jobs
  const existingSignatureMap = new Map<string, Job>();
  existingJobs.forEach((j) => {
    const sig = `${normalizeTextKey(j.title)}|${normalizeTextKey(j.company_name)}|${normalizeTextKey(
      j.location_id || j.location_name
    )}`;
    existingSignatureMap.set(sig, j);
    const titleCompanySig = `${normalizeTextKey(j.title)}|${normalizeTextKey(j.company_name)}`;
    if (!existingSignatureMap.has(titleCompanySig)) {
      existingSignatureMap.set(titleCompanySig, j);
    }
  });

  const seenInFileSignatures = new Map<string, number>();

  return rawRows.map((raw, idx) => {
    const rowNumber = idx + 2; // Row 1 is headers
    const errors: string[] = [];
    const warnings: string[] = [];

    const getVal = (key: string): string => {
      const sourceHeader = columnMapping[key];
      if (!sourceHeader) return '';
      const v = raw[sourceHeader];
      return v !== undefined && v !== null ? String(v).trim() : '';
    };

    const title = getVal('title');
    const company_name = getVal('company_name');
    const description = getVal('description');
    const rawCat =
      getVal('category_id') ||
      (raw['category_slug'] ? String(raw['category_slug']).trim() : '') ||
      (raw['category_name'] ? String(raw['category_name']).trim() : '');
    const rawLoc =
      getVal('location_id') ||
      (raw['location_slug'] ? String(raw['location_slug']).trim() : '') ||
      (raw['location_name'] ? String(raw['location_name']).trim() : '');

    if (!title) {
      errors.push('Missing required Job Title.');
    } else if (title.length > 200) {
      errors.push('Job Title exceeds 200 characters.');
    }

    if (!company_name) {
      errors.push('Missing required Company Name.');
    } else if (company_name.length > 200) {
      errors.push('Company Name exceeds 200 characters.');
    }

    if (!description) {
      errors.push('Missing required Job Description.');
    } else if (description.length < 10) {
      errors.push('Job Description is too short (minimum 10 characters).');
    }

    // Resolve Category
    const matchedCat =
      categories.find(
        (c) =>
          c.id.toLowerCase() === rawCat.toLowerCase() ||
          c.slug.toLowerCase() === rawCat.toLowerCase() ||
          c.name.toLowerCase() === rawCat.toLowerCase()
      ) || categories[0];

    if (rawCat && !categories.some(
      (c) =>
        c.id.toLowerCase() === rawCat.toLowerCase() ||
        c.slug.toLowerCase() === rawCat.toLowerCase() ||
        c.name.toLowerCase() === rawCat.toLowerCase()
    )) {
      warnings.push(`Category "${rawCat}" defaulted to "${matchedCat?.name || 'General'}".`);
    }

    // Resolve Location
    const matchedLoc =
      locations.find(
        (l) =>
          l.id.toLowerCase() === rawLoc.toLowerCase() ||
          l.slug.toLowerCase() === rawLoc.toLowerCase() ||
          l.name.toLowerCase() === rawLoc.toLowerCase()
      ) || locations[0];

    if (rawLoc && !locations.some(
      (l) =>
        l.id.toLowerCase() === rawLoc.toLowerCase() ||
        l.slug.toLowerCase() === rawLoc.toLowerCase() ||
        l.name.toLowerCase() === rawLoc.toLowerCase()
    )) {
      warnings.push(`Location "${rawLoc}" defaulted to "${matchedLoc?.name || 'Colombo'}".`);
    }

    // Normalize Employment Type
    const rawEmp = getVal('employment_type');
    const validEmpTypes = ['Full-Time', 'Part-Time', 'Contract', 'Internship', 'Temporary'];
    const matchedEmp =
      validEmpTypes.find((t) => t.toLowerCase() === rawEmp.toLowerCase()) || 'Full-Time';

    // Normalize Workplace Type
    const rawWork = getVal('workplace_type');
    const validWorkplaces = ['On-site', 'Remote', 'Hybrid'];
    const matchedWork =
      validWorkplaces.find((w) => w.toLowerCase() === rawWork.toLowerCase()) || 'On-site';

    // Salary validation
    const rawSalMin = getVal('salary_min').replace(/,/g, '');
    const rawSalMax = getVal('salary_max').replace(/,/g, '');
    let salary_min: number | null = null;
    let salary_max: number | null = null;

    if (rawSalMin) {
      const parsedMin = Number(rawSalMin);
      if (Number.isNaN(parsedMin) || parsedMin < 0) {
        errors.push(`Invalid Minimum Salary "${rawSalMin}".`);
      } else {
        salary_min = parsedMin;
      }
    }
    if (rawSalMax) {
      const parsedMax = Number(rawSalMax);
      if (Number.isNaN(parsedMax) || parsedMax < 0) {
        errors.push(`Invalid Maximum Salary "${rawSalMax}".`);
      } else {
        salary_max = parsedMax;
      }
    }
    if (salary_min !== null && salary_max !== null && salary_max < salary_min) {
      errors.push('Maximum Salary cannot be less than Minimum Salary.');
    }

    // Deadline format normalization
    const rawDeadline = getVal('deadline');
    let deadline: string | null = null;
    if (rawDeadline) {
      const dateCandidate = rawDeadline.split('T')[0];
      if (/^\d{4}-\d{2}-\d{2}$/.test(dateCandidate)) {
        deadline = dateCandidate;
      } else {
        const parsedDate = new Date(rawDeadline);
        if (!Number.isNaN(parsedDate.getTime())) {
          deadline = parsedDate.toISOString().split('T')[0];
        } else {
          errors.push(`Invalid Deadline Date "${rawDeadline}" (expected YYYY-MM-DD).`);
        }
      }
    }

    const rawSalVisible = getVal('salary_visible').toLowerCase();
    const salary_visible =
      rawSalVisible === 'false' || rawSalVisible === '0' || rawSalVisible === 'no' ? false : true;

    const rawFeatured = getVal('featured').toLowerCase();
    const featured =
      rawFeatured === 'true' || rawFeatured === '1' || rawFeatured === 'yes' ? true : false;

    // Duplicate Detection (against Firestore and within uploaded file)
    const fullSig = `${normalizeTextKey(title)}|${normalizeTextKey(company_name)}|${normalizeTextKey(
      matchedLoc?.id || ''
    )}`;
    const titleCompSig = `${normalizeTextKey(title)}|${normalizeTextKey(company_name)}`;

    let isDuplicate = false;
    let duplicateReason: string | null = null;
    let duplicateMatchJobId: string | null = null;

    if (title && company_name) {
      const existingMatch =
        existingSignatureMap.get(fullSig) || existingSignatureMap.get(titleCompSig);
      if (existingMatch) {
        isDuplicate = true;
        duplicateMatchJobId = existingMatch.id;
        duplicateReason = `Matches existing Firestore job "${existingMatch.title}" at "${existingMatch.company_name}" (${existingMatch.status})`;
      } else if (seenInFileSignatures.has(fullSig)) {
        isDuplicate = true;
        duplicateReason = `Duplicate of row #${seenInFileSignatures.get(fullSig)} within this import file`;
      } else {
        seenInFileSignatures.set(fullSig, rowNumber);
      }
    }

    const mappedData: Partial<Job> = {
      title,
      company_name,
      category_id: matchedCat?.id || 'it-software',
      category_name: matchedCat?.name || 'Information Technology',
      category_slug: matchedCat?.slug || 'it-software',
      location_id: matchedLoc?.id || 'colombo',
      location_name: matchedLoc?.name || 'Colombo',
      location_slug: matchedLoc?.slug || 'colombo',
      employment_type: matchedEmp as Job['employment_type'],
      workplace_type: matchedWork as Job['workplace_type'],
      salary_min,
      salary_max,
      salary_currency: getVal('salary_currency') || 'LKR',
      salary_visible,
      experience_level: getVal('experience_level') || 'Mid Level',
      description,
      responsibilities: getVal('responsibilities') || '',
      requirements: getVal('requirements') || '',
      application_method: getVal('application_method') || 'whatsapp',
      whatsapp_number: getVal('whatsapp_number') || null,
      contact_email: getVal('contact_email') || null,
      career_url: getVal('career_url') || null,
      external_instructions: getVal('external_instructions') || null,
      deadline,
      featured,
    };

    return {
      rowNumber,
      isValid: errors.length === 0,
      errors,
      warnings,
      isDuplicate,
      duplicateReason,
      duplicateMatchJobId,
      duplicateAction: defaultDuplicateAction,
      mappedData,
    };
  });
}

export function exportJobsToFile(
  jobs: Job[],
  format: 'csv' | 'xlsx',
  filenamePrefix = 'jobsmart-vacancies-export'
): void {
  const rows: ExportableJobRecord[] = jobs.map((j) => ({
    title: j.title || '',
    company_name: j.company_name || '',
    category_id: j.category_id || '',
    category_slug: j.category_slug || '',
    category_name: j.category_name || '',
    location_id: j.location_id || '',
    location_slug: j.location_slug || '',
    location_name: j.location_name || '',
    employment_type: j.employment_type || 'Full-Time',
    workplace_type: j.workplace_type || 'On-site',
    salary_min: j.salary_min ?? '',
    salary_max: j.salary_max ?? '',
    salary_currency: j.salary_currency || 'LKR',
    salary_visible: Boolean(j.salary_visible),
    experience_level: j.experience_level || '',
    description: j.description || '',
    responsibilities: j.responsibilities || '',
    requirements: j.requirements || '',
    application_method: j.application_method || 'whatsapp',
    whatsapp_number: j.whatsapp_number || '',
    contact_email: j.contact_email || '',
    career_url: j.career_url || '',
    external_instructions: j.external_instructions || '',
    deadline: j.deadline ? j.deadline.split('T')[0] : '',
    featured: Boolean(j.featured),
    status: j.status || 'draft',
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Jobsmart Vacancies');

  const dateStamp = new Date().toISOString().split('T')[0];
  const fullFilename = `${filenamePrefix}-${dateStamp}.${format}`;

  if (format === 'csv') {
    XLSX.writeFile(workbook, fullFilename, { bookType: 'csv' });
  } else {
    XLSX.writeFile(workbook, fullFilename, { bookType: 'xlsx' });
  }
}

export function downloadBlankImportTemplate(format: 'csv' | 'xlsx' = 'xlsx'): void {
  const templateHeadersOnly: ExportableJobRecord[] = [
    {
      title: '',
      company_name: '',
      category_id: 'it-software',
      category_slug: 'it-software',
      category_name: 'IT & Software',
      location_id: 'colombo',
      location_slug: 'colombo',
      location_name: 'Colombo',
      employment_type: 'Full-Time',
      workplace_type: 'On-site',
      salary_min: '',
      salary_max: '',
      salary_currency: 'LKR',
      salary_visible: true,
      experience_level: 'Mid Level (2-4 years)',
      description: '',
      responsibilities: '',
      requirements: '',
      application_method: 'whatsapp',
      whatsapp_number: '+94720312630',
      contact_email: '',
      career_url: '',
      external_instructions: '',
      deadline: '',
      featured: false,
      status: 'draft',
    },
  ];

  const worksheet = XLSX.utils.json_to_sheet(templateHeadersOnly);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Jobsmart Import Template');
  XLSX.writeFile(workbook, `jobsmart-bulk-import-template.${format}`, {
    bookType: format,
  });
}

export function downloadValidationErrorReport(rows: ValidatedImportRow[]): void {
  const problematic = rows.filter((r) => !r.isValid || r.isDuplicate || r.warnings.length > 0);
  const reportData = problematic.map((r) => ({
    row_number: r.rowNumber,
    status: !r.isValid ? 'INVALID' : r.isDuplicate ? 'DUPLICATE' : 'WARNING',
    title: r.mappedData.title || '',
    company_name: r.mappedData.company_name || '',
    validation_errors: r.errors.join(' | '),
    duplicate_notice: r.duplicateReason || '',
    warnings: r.warnings.join(' | '),
  }));

  const worksheet = XLSX.utils.json_to_sheet(reportData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Import Validation Report');
  const dateStamp = new Date().toISOString().split('T')[0];
  XLSX.writeFile(workbook, `jobsmart-import-error-report-${dateStamp}.csv`, {
    bookType: 'csv',
  });
}
