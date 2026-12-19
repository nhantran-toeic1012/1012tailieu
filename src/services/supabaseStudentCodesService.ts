import {
  DOCUMENTS_BUCKET,
  isSupabaseConfigured,
  supabase,
} from '../lib/supabase';
import {
  FolderItem,
  MaterialMetadataOverride,
  StudentAccessCode,
} from '../types/portal';

export const STUDENT_CODES_TABLE = 'student_codes';
const STUDENT_CODES_STORAGE_PATH = '_system/student_codes.json';
const PORTAL_CONFIG_STORAGE_PATH = '_system/portal_config.json';

export interface SyncedPortalConfig {
  lockDownloads: boolean;
  requireStudentCodeOnEntry: boolean;
  teacherKey: string;
  folders?: FolderItem[];
  metadataById?: Record<string, MaterialMetadataOverride>;
  updatedAt: string;
}

export type SyncBackendMode = 'table' | 'bucket' | 'local';

export interface StudentCodesSyncResult {
  codes: StudentAccessCode[];
  backend: SyncBackendMode;
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const code = error.code ?? '';
  const msg = (error.message ?? '').toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('could not find the table') ||
    msg.includes('does not exist')
  );
}

async function readJsonFromBucket<T>(path: string): Promise<T | null> {
  if (!isSupabaseConfigured || !supabase) return null;

  const { data: publicData } = supabase.storage
    .from(DOCUMENTS_BUCKET)
    .getPublicUrl(path);

  try {
    const cacheBusted = `${publicData.publicUrl}?t=${Date.now()}`;
    const res = await fetch(cacheBusted, { cache: 'no-store' });
    if (res.ok) {
      return (await res.json()) as T;
    }
    if (res.status === 404) {
      return null;
    }
  } catch {
    // Fall back to SDK download
  }

  const { data, error } = await supabase.storage.from(DOCUMENTS_BUCKET).download(path);
  if (error || !data) return null;

  try {
    const text = await data.text();
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

async function writeJsonToBucket(path: string, payload: unknown): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Chưa cấu hình Supabase để đồng bộ dữ liệu.');
  }

  const blob = new Blob([JSON.stringify(payload)], {
    type: 'application/json',
  });

  const { error: upsertError } = await supabase.storage
    .from(DOCUMENTS_BUCKET)
    .upload(path, blob, {
      cacheControl: '0',
      upsert: true,
      contentType: 'application/json',
    });

  if (!upsertError) return;

  // Fallback for storage RLS policies allowing INSERT + DELETE without UPDATE
  await supabase.storage.from(DOCUMENTS_BUCKET).remove([path]).catch(() => {});
  const { error: retryError } = await supabase.storage
    .from(DOCUMENTS_BUCKET)
    .upload(path, blob, {
      cacheControl: '0',
      upsert: false,
      contentType: 'application/json',
    });

  if (retryError) {
    throw new Error(
      `Không thể đồng bộ dữ liệu lên Supabase Storage: ${retryError.message}`,
    );
  }
}

export async function fetchSyncedStudentCodes(): Promise<StudentCodesSyncResult> {
  if (!isSupabaseConfigured || !supabase) {
    return { codes: [], backend: 'local' };
  }

  // 1. Prefer dedicated `student_codes` Postgres table if present
  const { data, error } = await supabase
    .from(STUDENT_CODES_TABLE)
    .select('*')
    .order('created_at', { ascending: false });

  if (!error && Array.isArray(data)) {
    const normalized: StudentAccessCode[] = data.map((row: Record<string, unknown>) => ({
      id: String(row.id ?? `sc_${Date.now()}`),
      code: String(row.code ?? '').trim().toUpperCase(),
      label: String(row.label ?? 'Học viên TOEIC 1012'),
      note: row.note ? String(row.note) : undefined,
      createdAt: String(row.created_at ?? row.createdAt ?? new Date().toISOString()),
      active: row.active === undefined ? true : Boolean(row.active),
    }));
    return { codes: normalized.filter((c) => Boolean(c.code)), backend: 'table' };
  }

  // 2. If `student_codes` table does not exist yet, seamlessly sync via bucket `documents`
  if (isMissingTableError(error)) {
    const manifest = await readJsonFromBucket<{ codes?: StudentAccessCode[] }>(
      STUDENT_CODES_STORAGE_PATH,
    );
    const bucketCodes = Array.isArray(manifest?.codes) ? manifest.codes : [];
    return { codes: bucketCodes, backend: 'bucket' };
  }

  // 3. Other transient error — try bucket fallback before failing
  const fallback = await readJsonFromBucket<{ codes?: StudentAccessCode[] }>(
    STUDENT_CODES_STORAGE_PATH,
  );
  if (fallback && Array.isArray(fallback.codes)) {
    return { codes: fallback.codes, backend: 'bucket' };
  }

  throw new Error(
    `Không thể tải danh sách mã học viên từ Supabase: ${error?.message ?? 'Lỗi kết nối'}`,
  );
}

export async function syncStudentCodesToDatabase(
  nextCodes: StudentAccessCode[],
  previousCodes: StudentAccessCode[] = [],
): Promise<SyncBackendMode> {
  if (!isSupabaseConfigured || !supabase) {
    return 'local';
  }

  // Probe/sync via dedicated `student_codes` table first
  const { error: probeError } = await supabase
    .from(STUDENT_CODES_TABLE)
    .select('id')
    .limit(1);

  if (!probeError) {
    const nextIds = new Set(nextCodes.map((c) => c.id));
    const removedIds = previousCodes
      .filter((c) => !nextIds.has(c.id))
      .map((c) => c.id);

    if (removedIds.length > 0) {
      const { error: delError } = await supabase
        .from(STUDENT_CODES_TABLE)
        .delete()
        .in('id', removedIds);
      if (delError) {
        throw new Error(`Không thể xóa mã học viên trên database: ${delError.message}`);
      }
    }

    if (nextCodes.length > 0) {
      const rows = nextCodes.map((c) => ({
        id: c.id,
        code: c.code.trim().toUpperCase(),
        label: c.label,
        note: c.note ?? null,
        active: c.active,
        created_at: c.createdAt,
      }));
      const { error: upsertError } = await supabase
        .from(STUDENT_CODES_TABLE)
        .upsert(rows, { onConflict: 'id' });
      if (upsertError) {
        throw new Error(
          `Không thể lưu mã học viên lên database: ${upsertError.message}`,
        );
      }
    }

    return 'table';
  }

  if (isMissingTableError(probeError)) {
    await writeJsonToBucket(STUDENT_CODES_STORAGE_PATH, {
      updatedAt: new Date().toISOString(),
      codes: nextCodes,
    });
    return 'bucket';
  }

  throw new Error(
    `Không thể đồng bộ mã học viên lên database: ${probeError.message}`,
  );
}

export async function fetchSyncedPortalConfig(): Promise<SyncedPortalConfig | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  return readJsonFromBucket<SyncedPortalConfig>(PORTAL_CONFIG_STORAGE_PATH);
}

export async function syncPortalConfigToDatabase(
  config: SyncedPortalConfig,
): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  await writeJsonToBucket(PORTAL_CONFIG_STORAGE_PATH, config);
}
