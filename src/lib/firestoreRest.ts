import { auth, firebaseConfig } from './firebase';

export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  label: string
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        reject(new Error(`${label} timed out after ${timeoutMs}ms`));
      }, timeoutMs);
    });
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function authHeaders(): Promise<Record<string, string>> {
  try {
    await withTimeout(auth.authStateReady(), 3000, 'Firebase authStateReady');
    const token = await auth.currentUser?.getIdToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

function getFirestoreDocumentsBaseUrl(): string {
  const projectId = encodeURIComponent(firebaseConfig.projectId);
  const dbId = encodeURIComponent(firebaseConfig.firestoreDatabaseId || '(default)');
  return `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${dbId}/documents`;
}

export function decodeFirestoreRestValue(val: any): any {
  if (val === null || val === undefined || typeof val !== 'object') return val;
  if ('nullValue' in val) return null;
  if ('stringValue' in val) return String(val.stringValue);
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('timestampValue' in val) return String(val.timestampValue);
  if ('bytesValue' in val) return String(val.bytesValue);
  if ('referenceValue' in val) return String(val.referenceValue);
  if ('arrayValue' in val) {
    const values = val.arrayValue?.values;
    return Array.isArray(values) ? values.map(decodeFirestoreRestValue) : [];
  }
  if ('mapValue' in val) {
    const fields = val.mapValue?.fields || {};
    const out: Record<string, any> = {};
    for (const key of Object.keys(fields)) {
      out[key] = decodeFirestoreRestValue(fields[key]);
    }
    return out;
  }
  return null;
}

export function decodeFirestoreRestDocument(docObj: {
  name?: string;
  fields?: Record<string, any>;
}): { id: string; data: Record<string, any> } {
  const docId = docObj.name ? docObj.name.split('/').pop() || '' : '';
  const fields = docObj.fields || {};
  const data: Record<string, any> = {};
  for (const key of Object.keys(fields)) {
    data[key] = decodeFirestoreRestValue(fields[key]);
  }
  if (!data.id && docId) {
    data.id = docId;
  }
  return { id: docId || String(data.id || ''), data };
}

function encodeRestFieldValue(value: string | number | boolean): Record<string, any> {
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') {
    return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  }
  return { stringValue: String(value) };
}

export async function restGetDocument(
  collectionPath: string,
  docId: string,
  timeoutMs = 7000,
  maskFieldPaths?: string[]
): Promise<Record<string, any> | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const baseUrl = getFirestoreDocumentsBaseUrl();
    const maskParams =
      maskFieldPaths && maskFieldPaths.length > 0
        ? '&' + maskFieldPaths.map((f) => `mask.fieldPaths=${encodeURIComponent(f)}`).join('&')
        : '';
    const url = `${baseUrl}/${encodeURIComponent(collectionPath)}/${encodeURIComponent(docId)}?key=${encodeURIComponent(firebaseConfig.apiKey)}${maskParams}`;
    const resp = await fetch(url, {
      method: 'GET',
      headers: await authHeaders(),
      signal: controller.signal,
    });
    if (resp.status === 404) return null;
    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      throw new Error(`Firestore REST getDoc(${collectionPath}/${docId}) failed (${resp.status}): ${errText.slice(0, 200)}`);
    }
    const json = (await resp.json()) as { name?: string; fields?: Record<string, any> };
    return decodeFirestoreRestDocument(json).data;
  } finally {
    clearTimeout(timer);
  }
}

export async function restRunQuery(
  collectionId: string,
  options?: {
    whereField?: string;
    whereValue?: string | number | boolean;
    limit?: number;
    filters?: Array<[string, string | number | boolean]>;
    selectFields?: string[];
    timeoutMs?: number;
  }
): Promise<Array<{ id: string; data: Record<string, any> }>> {
  const timeoutMs = options?.timeoutMs ?? 12000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const baseUrl = getFirestoreDocumentsBaseUrl();
    const url = `${baseUrl}:runQuery?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
    const safeLimit = Math.max(1, Math.min(options?.limit ?? 1000, 1000));

    const structuredQuery: Record<string, any> = {
      from: [{ collectionId }],
      limit: safeLimit,
    };

    const filters = [...(options?.filters || [])];
    if (options?.whereField !== undefined && options?.whereValue !== undefined) {
      filters.push([options.whereField, options.whereValue]);
    }
    const fieldFilters = filters.map(([fieldPath, value]) => ({
      fieldFilter: { field: { fieldPath }, op: 'EQUAL', value: encodeRestFieldValue(value) },
    }));
    if (fieldFilters.length === 1) {
      structuredQuery.where = fieldFilters[0];
    } else if (fieldFilters.length > 1) {
      structuredQuery.where = { compositeFilter: { op: 'AND', filters: fieldFilters } };
    }

    if (options?.selectFields && options.selectFields.length > 0) {
      structuredQuery.select = {
        fields: options.selectFields.map((fieldPath) => ({ fieldPath })),
      };
    }

    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
      body: JSON.stringify({ structuredQuery }),
      signal: controller.signal,
    });

    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      throw new Error(`Firestore REST runQuery(${collectionId}) failed (${resp.status}): ${errText.slice(0, 200)}`);
    }

    const rows = (await resp.json()) as Array<{
      document?: { name?: string; fields?: Record<string, any> };
    }>;

    if (!Array.isArray(rows)) return [];
    const results: Array<{ id: string; data: Record<string, any> }> = [];
    for (const row of rows) {
      if (row && row.document) {
        results.push(decodeFirestoreRestDocument(row.document));
      }
    }
    return results;
  } finally {
    clearTimeout(timer);
  }
}
