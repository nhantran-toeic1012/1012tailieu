import {
  DOCUMENTS_BUCKET,
  isSupabaseConfigured,
  supabase,
} from '../lib/supabase';
import {
  CoursePromoConfig,
  CourseRegistrationRecord,
} from '../types/portal';
import { buildSafeStoragePath } from '../utils/portalLogic';
import {
  createDefaultCoursePromoConfig,
  sanitizeImportedPromoConfig,
} from '../utils/coursePromoLogic';
import { SyncBackendMode } from './supabaseStudentCodesService';

const PROMO_CONFIG_LOCAL_KEY = 'toeic1012_course_promo_config_v1';
const PROMO_REGISTRATIONS_LOCAL_KEY = 'toeic1012_course_registrations_v1';

const PROMO_CONFIG_BUCKET_PATH = '_system/course_promo_config.json';
const PROMO_REGISTRATIONS_BUCKET_PATH = '_system/course_registrations.json';

async function readBucketJson<T>(path: string): Promise<T | null> {
  if (!isSupabaseConfigured || !supabase) return null;

  const { data: publicData } = supabase.storage
    .from(DOCUMENTS_BUCKET)
    .getPublicUrl(path);

  try {
    const res = await fetch(`${publicData.publicUrl}?t=${Date.now()}`, {
      cache: 'no-store',
    });
    if (res.ok) {
      return (await res.json()) as T;
    }
  } catch {
    // Fall back to authenticated storage download
  }

  const { data, error } = await supabase.storage
    .from(DOCUMENTS_BUCKET)
    .download(path);
  if (error || !data) return null;

  try {
    return JSON.parse(await data.text()) as T;
  } catch {
    return null;
  }
}

async function writeBucketJson(path: string, payload: unknown): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Chưa kết nối Supabase để đồng bộ dữ liệu.');
  }

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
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
      `Không thể đồng bộ dữ liệu quảng cáo lên Supabase Storage: ${retryError.message}`,
    );
  }
}

export const coursePromoService = {
  getLocalPromoConfig(): CoursePromoConfig {
    try {
      const raw = localStorage.getItem(PROMO_CONFIG_LOCAL_KEY);
      if (!raw) return createDefaultCoursePromoConfig();
      const parsed = sanitizeImportedPromoConfig(JSON.parse(raw));
      return parsed ?? createDefaultCoursePromoConfig();
    } catch {
      return createDefaultCoursePromoConfig();
    }
  },

  saveLocalPromoConfig(config: CoursePromoConfig): void {
    try {
      localStorage.setItem(PROMO_CONFIG_LOCAL_KEY, JSON.stringify(config));
    } catch {
      // Ignore storage quota errors
    }
  },

  getLocalRegistrations(): CourseRegistrationRecord[] {
    try {
      const raw = localStorage.getItem(PROMO_REGISTRATIONS_LOCAL_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as CourseRegistrationRecord[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },

  saveLocalRegistrations(records: CourseRegistrationRecord[]): void {
    try {
      localStorage.setItem(PROMO_REGISTRATIONS_LOCAL_KEY, JSON.stringify(records));
    } catch {
      // Ignore storage quota errors
    }
  },

  async fetchSyncedPromoConfig(): Promise<{
    config: CoursePromoConfig;
    backend: SyncBackendMode;
  }> {
    const localConfig = this.getLocalPromoConfig();
    if (!isSupabaseConfigured) {
      return { config: localConfig, backend: 'local' };
    }

    const remote = await readBucketJson<unknown>(PROMO_CONFIG_BUCKET_PATH);
    if (remote) {
      const sanitized = sanitizeImportedPromoConfig(remote);
      if (sanitized) {
        this.saveLocalPromoConfig(sanitized);
        return { config: sanitized, backend: 'bucket' };
      }
    }

    return { config: localConfig, backend: 'bucket' };
  },

  async savePromoConfig(config: CoursePromoConfig): Promise<SyncBackendMode> {
    const stamped: CoursePromoConfig = {
      ...config,
      updatedAt: new Date().toISOString(),
    };
    this.saveLocalPromoConfig(stamped);

    if (!isSupabaseConfigured) {
      return 'local';
    }

    await writeBucketJson(PROMO_CONFIG_BUCKET_PATH, stamped);
    return 'bucket';
  },

  async fetchSyncedRegistrations(): Promise<{
    records: CourseRegistrationRecord[];
    backend: SyncBackendMode;
  }> {
    const localRecords = this.getLocalRegistrations();
    if (!isSupabaseConfigured) {
      return { records: localRecords, backend: 'local' };
    }

    const remote = await readBucketJson<{ records?: CourseRegistrationRecord[] }>(
      PROMO_REGISTRATIONS_BUCKET_PATH,
    );
    if (remote && Array.isArray(remote.records)) {
      const mergedMap = new Map<string, CourseRegistrationRecord>();
      for (const r of [...remote.records, ...localRecords]) {
        if (r && r.id && !mergedMap.has(r.id)) {
          mergedMap.set(r.id, r);
        }
      }
      const merged = Array.from(mergedMap.values()).sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
      this.saveLocalRegistrations(merged);
      return { records: merged, backend: 'bucket' };
    }

    return { records: localRecords, backend: 'bucket' };
  },

  async appendRegistration(
    record: CourseRegistrationRecord,
  ): Promise<{ records: CourseRegistrationRecord[]; backend: SyncBackendMode }> {
    const localCurrent = this.getLocalRegistrations();
    let baseList = localCurrent;

    if (isSupabaseConfigured) {
      try {
        const remote = await readBucketJson<{ records?: CourseRegistrationRecord[] }>(
          PROMO_REGISTRATIONS_BUCKET_PATH,
        );
        if (remote && Array.isArray(remote.records)) {
          const map = new Map<string, CourseRegistrationRecord>();
          for (const item of [...remote.records, ...localCurrent]) {
            if (item?.id && !map.has(item.id)) map.set(item.id, item);
          }
          baseList = Array.from(map.values());
        }
      } catch {
        // Keep local list as base
      }
    }

    const next = [record, ...baseList.filter((item) => item.id !== record.id)].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    this.saveLocalRegistrations(next);

    if (!isSupabaseConfigured) {
      return { records: next, backend: 'local' };
    }

    try {
      await writeBucketJson(PROMO_REGISTRATIONS_BUCKET_PATH, {
        updatedAt: new Date().toISOString(),
        records: next,
      });
      return { records: next, backend: 'bucket' };
    } catch {
      return { records: next, backend: 'local' };
    }
  },

  async saveAllRegistrations(
    records: CourseRegistrationRecord[],
  ): Promise<SyncBackendMode> {
    this.saveLocalRegistrations(records);
    if (!isSupabaseConfigured) {
      return 'local';
    }
    await writeBucketJson(PROMO_REGISTRATIONS_BUCKET_PATH, {
      updatedAt: new Date().toISOString(),
      records,
    });
    return 'bucket';
  },

  async uploadBannerImage(file: File): Promise<string> {
    if (isSupabaseConfigured && supabase) {
      const storagePath = `promo_banners/${buildSafeStoragePath(file.name)}`;
      const { error } = await supabase.storage
        .from(DOCUMENTS_BUCKET)
        .upload(storagePath, file, {
          cacheControl: '3600',
          upsert: true,
          contentType: file.type || 'image/jpeg',
        });

      if (!error) {
        const { data } = supabase.storage
          .from(DOCUMENTS_BUCKET)
          .getPublicUrl(storagePath);
        if (data?.publicUrl) {
          return data.publicUrl;
        }
      }
    }

    // Fallback to local Data URL
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          resolve(reader.result);
        } else {
          reject(new Error('Không thể đọc tệp ảnh banner.'));
        }
      };
      reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh banner.'));
      reader.readAsDataURL(file);
    });
  },
};
