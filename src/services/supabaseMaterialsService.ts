import {
  DOCUMENTS_BUCKET,
  isSupabaseConfigured,
  MATERIALS_TABLE,
  supabase,
  supabaseAnonKey,
  supabaseUrl,
} from '../lib/supabase';
import { SupabaseMaterialRecord } from '../types/portal';
import {
  buildSafeStoragePath,
  CHUNKED_MANIFEST_SUFFIX,
  extractStoragePathFromPublicUrl,
  formatUploadErrorMessage,
  isChunkedManifestUrl,
  runWithConcurrency,
  SUPABASE_CHUNK_SIZE_BYTES,
  SUPABASE_SAFE_SINGLE_FILE_BYTES,
} from '../utils/portalLogic';
import { fileToCompactDataUrl, optimizeImageForUpload } from '../utils/imageOptimizer';

export interface ChunkedFileManifest {
  __toeicChunked: true;
  version: 1;
  fileName: string;
  mimeType: string;
  totalSize: number;
  parts: {
    path: string;
    url: string;
    size: number;
  }[];
}

class ObjectSizeLimitError extends Error {
  constructor(rawMessage: string) {
    super(formatUploadErrorMessage(rawMessage, DOCUMENTS_BUCKET));
    this.name = 'ObjectSizeLimitError';
  }
}

function isSizeLimitMessage(msg: string): boolean {
  const lower = msg.toLowerCase();
  return (
    lower.includes('exceeded the maximum allowed size') ||
    lower.includes('payload too large') ||
    lower.includes('http 413')
  );
}

const STORAGE_UPLOAD_TIMEOUT_MS = 60_000;
const DB_REQUEST_TIMEOUT_MS = 20_000;

export interface BatchUploadProgressEvent {
  localId?: string;
  stage: 'uploading' | 'saving' | 'done' | 'error';
  percent: number;
  error?: string;
}

function requireSupabase() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Chưa cấu hình Supabase (VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY).',
    );
  }
  return supabase;
}

function buildEncodedStorageObjectUrl(storagePath: string): string {
  const base = supabaseUrl.replace(/\/+$/, '');
  const encodedPath = storagePath
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  return `${base}/storage/v1/object/${encodeURIComponent(DOCUMENTS_BUCKET)}/${encodedPath}`;
}

async function resolveAuthToken(): Promise<string> {
  if (!supabase) return supabaseAnonKey;
  try {
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || supabaseAnonKey;
  } catch {
    return supabaseAnonKey;
  }
}

async function uploadToBucketFast(
  storagePath: string,
  file: File,
  options: {
    upsert?: boolean;
    onProgress?: (percent: number) => void;
    signal?: AbortSignal;
    timeoutMs?: number;
  } = {},
): Promise<void> {
  const client = requireSupabase();
  const {
    upsert = false,
    onProgress,
    signal,
    timeoutMs = STORAGE_UPLOAD_TIMEOUT_MS,
  } = options;

  if (signal?.aborted) {
    throw new Error('Đã hủy quá trình tải lên.');
  }

  // Use XMLHttpRequest when available for real byte-by-byte progress & stall detection
  if (typeof XMLHttpRequest !== 'undefined' && supabaseUrl && supabaseAnonKey) {
    const token = await resolveAuthToken();
    const targetUrl = buildEncodedStorageObjectUrl(storagePath);

    await new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      let settled = false;
      let stallTimer: ReturnType<typeof setTimeout> | null = null;

      const clearTimers = () => {
        if (stallTimer) {
          clearTimeout(stallTimer);
          stallTimer = null;
        }
        signal?.removeEventListener('abort', handleAbort);
      };

      const resetStallTimer = () => {
        if (stallTimer) clearTimeout(stallTimer);
        stallTimer = setTimeout(() => {
          if (!settled) {
            settled = true;
            xhr.abort();
            clearTimers();
            reject(
              new Error(
                `Tải tệp "${file.name}" quá thời gian chờ (${Math.round(
                  timeoutMs / 1000,
                )} giây). Vui lòng kiểm tra kết nối mạng hoặc thử lại.`,
              ),
            );
          }
        }, timeoutMs);
      };

      const handleAbort = () => {
        if (!settled) {
          settled = true;
          xhr.abort();
          clearTimers();
          reject(new Error('Đã hủy quá trình tải lên.'));
        }
      };

      signal?.addEventListener('abort', handleAbort, { once: true });
      xhr.open('POST', targetUrl, true);
      xhr.setRequestHeader('apikey', supabaseAnonKey);
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      xhr.setRequestHeader('x-upsert', String(upsert));

      xhr.upload.onprogress = (ev) => {
        resetStallTimer();
        if (ev.lengthComputable && ev.total > 0) {
          const pct = Math.min(98, Math.max(1, Math.round((ev.loaded / ev.total) * 98)));
          onProgress?.(pct);
        }
      };

      xhr.onload = () => {
        if (settled) return;
        settled = true;
        clearTimers();
        if (xhr.status >= 200 && xhr.status < 300) {
          onProgress?.(99);
          resolve();
          return;
        }
        let message = `HTTP ${xhr.status}`;
        try {
          const parsed = JSON.parse(xhr.responseText) as {
            message?: string;
            error?: string;
          };
          message = parsed.message || parsed.error || message;
        } catch {
          // Keep HTTP status message
        }
        if (xhr.status === 413 || isSizeLimitMessage(message)) {
          reject(new ObjectSizeLimitError(message));
          return;
        }
        reject(new Error(formatUploadErrorMessage(message, DOCUMENTS_BUCKET)));
      };

      xhr.onerror = () => {
        if (settled) return;
        settled = true;
        clearTimers();
        reject(
          new Error(
            `Lỗi kết nối mạng khi tải tệp "${file.name}" lên bucket "${DOCUMENTS_BUCKET}".`,
          ),
        );
      };

      const formData = new FormData();
      formData.append('cacheControl', '3600');
      formData.append('', file);

      resetStallTimer();
      onProgress?.(5);
      xhr.send(formData);
    });
    return;
  }

  onProgress?.(15);
  const { error: uploadError } = await client.storage
    .from(DOCUMENTS_BUCKET)
    .upload(storagePath, file, {
      cacheControl: '3600',
      upsert,
      contentType: file.type || undefined,
    });

  if (uploadError) {
    if (isSizeLimitMessage(uploadError.message)) {
      throw new ObjectSizeLimitError(uploadError.message);
    }
    throw new Error(formatUploadErrorMessage(uploadError.message, DOCUMENTS_BUCKET));
  }
  onProgress?.(99);
}

async function uploadChunkedToBucket(
  file: File,
  chunkSizeBytes: number,
  suffix: string,
  options: {
    signal?: AbortSignal;
    onProgress?: (percent: number) => void;
  } = {},
): Promise<{ publicUrl: string; storagePaths: string[] }> {
  const client = requireSupabase();
  const totalChunks = Math.ceil(file.size / chunkSizeBytes);
  const baseStoragePath = buildSafeStoragePath(file.name, Date.now(), suffix);
  const manifestPath = `chunks/${baseStoragePath}${CHUNKED_MANIFEST_SUFFIX}`;
  const chunkItems = Array.from({ length: totalChunks }, (_, chunkIndex) => {
    const start = chunkIndex * chunkSizeBytes;
    const end = Math.min(file.size, start + chunkSizeBytes);
    const slice = file.slice(start, end, file.type || 'application/octet-stream');
    const chunkFile = new File([slice], `${file.name}.part${chunkIndex}`, {
      type: file.type || 'application/octet-stream',
    });
    return {
      chunkIndex,
      path: `chunks/${baseStoragePath}.part${chunkIndex}`,
      chunkFile,
      size: end - start,
    };
  });

  const chunkProgress = new Array<number>(totalChunks).fill(0);
  const uploadedChunkPaths: string[] = [];

  try {
    const uploadedParts = await runWithConcurrency(
      chunkItems,
      3,
      async (chunk) => {
        await uploadToBucketFast(chunk.path, chunk.chunkFile, {
          upsert: true,
          signal: options.signal,
          onProgress: (pct) => {
            chunkProgress[chunk.chunkIndex] = pct;
            const totalLoadedWeight = chunkItems.reduce(
              (sum, c, idx) => sum + (c.size * chunkProgress[idx]) / 100,
              0,
            );
            const overallPct = Math.min(
              96,
              Math.max(2, Math.round((totalLoadedWeight / Math.max(1, file.size)) * 96)),
            );
            options.onProgress?.(overallPct);
          },
        });
        uploadedChunkPaths.push(chunk.path);

        const { data: partUrlData } = client.storage
          .from(DOCUMENTS_BUCKET)
          .getPublicUrl(chunk.path);

        return {
          path: chunk.path,
          url: partUrlData.publicUrl,
          size: chunk.size,
        };
      },
      options.signal,
    );

    const manifest: ChunkedFileManifest = {
      __toeicChunked: true,
      version: 1,
      fileName: file.name,
      mimeType: file.type || 'application/octet-stream',
      totalSize: file.size,
      parts: uploadedParts,
    };

    const manifestFile = new File(
      [JSON.stringify(manifest)],
      `${baseStoragePath}${CHUNKED_MANIFEST_SUFFIX}`,
      { type: 'application/json' },
    );

    await uploadToBucketFast(manifestPath, manifestFile, {
      upsert: true,
      signal: options.signal,
    });
    uploadedChunkPaths.push(manifestPath);

    const { data: manifestUrlData } = client.storage
      .from(DOCUMENTS_BUCKET)
      .getPublicUrl(manifestPath);

    options.onProgress?.(99);
    return {
      publicUrl: manifestUrlData.publicUrl,
      storagePaths: uploadedChunkPaths,
    };
  } catch (err) {
    if (uploadedChunkPaths.length > 0) {
      await client.storage.from(DOCUMENTS_BUCKET).remove(uploadedChunkPaths).catch(() => {});
    }
    throw err;
  }
}

export async function fetchMaterials(): Promise<SupabaseMaterialRecord[]> {
  const client = requireSupabase();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DB_REQUEST_TIMEOUT_MS);

  try {
    const { data, error } = await client
      .from(MATERIALS_TABLE)
      .select('*')
      .order('created_at', { ascending: false })
      .abortSignal(controller.signal);

    if (error) {
      throw new Error(`Không thể tải danh sách tài liệu: ${error.message}`);
    }

    return (data ?? []) as SupabaseMaterialRecord[];
  } catch (err) {
    if (controller.signal.aborted) {
      throw new Error('Kết nối Supabase quá chậm. Vui lòng thử đồng bộ lại.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export interface UploadMaterialInput {
  localId?: string;
  title: string;
  category: string;
  file: File;
}

export interface BatchUploadedMaterialEntry {
  input: UploadMaterialInput;
  record: SupabaseMaterialRecord;
}

export async function uploadMaterialToSupabase(
  input: UploadMaterialInput,
): Promise<SupabaseMaterialRecord> {
  const results = await uploadMaterialsBatchToSupabase([input], { concurrency: 1 });
  return results[0].record;
}

export async function uploadMaterialsBatchToSupabase(
  inputs: UploadMaterialInput[],
  options: {
    concurrency?: number;
    signal?: AbortSignal;
    onItemProgress?: (localId: string, event: BatchUploadProgressEvent) => void;
  } = {},
): Promise<BatchUploadedMaterialEntry[]> {
  const client = requireSupabase();
  if (inputs.length === 0) return [];

  const { concurrency = 4, signal, onItemProgress } = options;

  for (const item of inputs) {
    if (!item.title.trim()) {
      throw new Error(`Vui lòng nhập Tiêu đề cho tệp "${item.file.name}".`);
    }
  }

  // Step 1: Upload all files concurrently (splitting >40 MB files into parallel <28 MB chunks automatically)
  const uploadedPayloads = await runWithConcurrency(
    inputs,
    concurrency,
    async (item, index) => {
      const localId = item.localId || `${index}`;
      const suffix = `${index}_${Math.random().toString(36).slice(2, 6)}`;

      onItemProgress?.(localId, { stage: 'uploading', percent: 2 });

      try {
        let publicUrl = '';
        let storagePaths: string[] = [];

        if (item.file.size > SUPABASE_SAFE_SINGLE_FILE_BYTES) {
          const chunkRes = await uploadChunkedToBucket(
            item.file,
            SUPABASE_CHUNK_SIZE_BYTES,
            suffix,
            {
              signal,
              onProgress: (pct) =>
                onItemProgress?.(localId, { stage: 'uploading', percent: pct }),
            },
          );
          publicUrl = chunkRes.publicUrl;
          storagePaths = chunkRes.storagePaths;
        } else {
          const singlePath = buildSafeStoragePath(item.file.name, Date.now(), suffix);
          try {
            await uploadToBucketFast(singlePath, item.file, {
              upsert: false,
              signal,
              onProgress: (pct) => {
                onItemProgress?.(localId, { stage: 'uploading', percent: pct });
              },
            });
            const { data: publicUrlData } = client.storage
              .from(DOCUMENTS_BUCKET)
              .getPublicUrl(singlePath);
            publicUrl = publicUrlData.publicUrl;
            storagePaths = [singlePath];
          } catch (singleErr) {
            if (singleErr instanceof ObjectSizeLimitError && item.file.size > 6 * 1024 * 1024) {
              const fallbackChunkRes = await uploadChunkedToBucket(
                item.file,
                12 * 1024 * 1024,
                `${suffix}r`,
                {
                  signal,
                  onProgress: (pct) =>
                    onItemProgress?.(localId, { stage: 'uploading', percent: pct }),
                },
              );
              publicUrl = fallbackChunkRes.publicUrl;
              storagePaths = fallbackChunkRes.storagePaths;
            } else {
              throw singleErr;
            }
          }
        }

        onItemProgress?.(localId, { stage: 'saving', percent: 99 });

        return {
          localId,
          input: item,
          storagePaths,
          rowPayload: {
            title: item.title.trim(),
            category: item.category.trim() || 'Smart Listening',
            file_url: publicUrl,
            file_name: item.file.name,
          },
        };
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Không thể tải tệp lên Supabase.';
        onItemProgress?.(localId, { stage: 'error', percent: 0, error: msg });
        throw err;
      }
    },
    signal,
  );

  // Step 2: Single batch DB insert into `materials` table (1 roundtrip instead of N)
  const { data: insertedRows, error: batchError } = await client
    .from(MATERIALS_TABLE)
    .insert(uploadedPayloads.map((p) => p.rowPayload))
    .select();

  if (batchError || !Array.isArray(insertedRows) || insertedRows.length !== uploadedPayloads.length) {
    const pathsToCleanup = uploadedPayloads.flatMap((p) => p.storagePaths);
    await client.storage.from(DOCUMENTS_BUCKET).remove(pathsToCleanup).catch(() => {});
    throw new Error(
      `Không thể lưu thông tin tài liệu vào bảng "${MATERIALS_TABLE}": ${
        batchError?.message ?? 'Dữ liệu trả về không đầy đủ'
      }`,
    );
  }

  return uploadedPayloads.map((payload, idx) => {
    onItemProgress?.(payload.localId, { stage: 'done', percent: 100 });
    return {
      input: payload.input,
      record: insertedRows[idx] as SupabaseMaterialRecord,
    };
  });
}

export interface AddExternalLinkInput {
  title: string;
  category: string;
  url: string;
  fileName?: string;
}

export async function addExternalLinkToSupabase(
  input: AddExternalLinkInput,
): Promise<SupabaseMaterialRecord> {
  const client = requireSupabase();
  const title = input.title.trim();
  const category = input.category.trim() || 'Smart Listening';
  const url = input.url.trim();

  if (!title) {
    throw new Error('Vui lòng nhập Tiêu đề tài liệu.');
  }
  if (!url) {
    throw new Error('Vui lòng nhập đường link tài liệu (URL).');
  }

  const { data: inserted, error: insertError } = await client
    .from(MATERIALS_TABLE)
    .insert([
      {
        title,
        category,
        file_url: url,
        file_name: input.fileName?.trim() || 'external-link.url',
      },
    ])
    .select()
    .single();

  if (insertError) {
    throw new Error(
      `Không thể lưu đường link vào bảng "${MATERIALS_TABLE}": ${insertError.message}`,
    );
  }

  return inserted as SupabaseMaterialRecord;
}

export async function updateMaterialInSupabase(
  id: string | number,
  updates: { title: string; category: string },
): Promise<SupabaseMaterialRecord> {
  const client = requireSupabase();
  const { data, error } = await client
    .from(MATERIALS_TABLE)
    .update({
      title: updates.title.trim(),
      category: updates.category.trim(),
    })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    throw new Error(`Không thể cập nhật tài liệu: ${error.message}`);
  }

  return data as SupabaseMaterialRecord;
}

export async function resolveMaterialBlob(
  fileUrl: string,
  fallbackMimeType = 'application/octet-stream',
): Promise<Blob> {
  if (!isChunkedManifestUrl(fileUrl)) {
    const res = await fetch(fileUrl);
    if (!res.ok) {
      throw new Error(`Không thể tải nội dung tệp (HTTP ${res.status}).`);
    }
    return res.blob();
  }

  const manifestRes = await fetch(fileUrl);
  if (!manifestRes.ok) {
    throw new Error(`Không thể đọc dữ liệu tệp phân mảnh (HTTP ${manifestRes.status}).`);
  }
  const manifest = (await manifestRes.json()) as ChunkedFileManifest;
  if (!manifest?.__toeicChunked || !Array.isArray(manifest.parts) || manifest.parts.length === 0) {
    throw new Error('Cấu trúc tệp phân mảnh không hợp lệ.');
  }

  const partBuffers = await runWithConcurrency(manifest.parts, 4, async (part) => {
    const partRes = await fetch(part.url);
    if (!partRes.ok) {
      throw new Error(`Không thể tải phần dữ liệu "${part.path}".`);
    }
    return partRes.arrayBuffer();
  });

  return new Blob(partBuffers, {
    type: manifest.mimeType || fallbackMimeType,
  });
}

export async function deleteMaterialFromSupabase(
  record: SupabaseMaterialRecord,
): Promise<void> {
  const client = requireSupabase();

  const isBucketPublicUrl = record.file_url?.includes(
    `/storage/v1/object/public/${DOCUMENTS_BUCKET}/`,
  );

  if (isBucketPublicUrl) {
    const storagePath = extractStoragePathFromPublicUrl(
      record.file_url,
      DOCUMENTS_BUCKET,
      record.file_name,
    );

    const pathsToRemove: string[] = [];
    if (storagePath) {
      pathsToRemove.push(storagePath);
    }

    if (isChunkedManifestUrl(record.file_url)) {
      try {
        const res = await fetch(record.file_url);
        if (res.ok) {
          const manifest = (await res.json()) as ChunkedFileManifest;
          if (Array.isArray(manifest.parts)) {
            for (const part of manifest.parts) {
              if (part.path) pathsToRemove.push(part.path);
            }
          }
        }
      } catch {
        // Proceed deleting manifest path & DB record even if manifest JSON was already removed
      }
    }

    if (pathsToRemove.length > 0) {
      const { error: storageError } = await client.storage
        .from(DOCUMENTS_BUCKET)
        .remove(Array.from(new Set(pathsToRemove)));

      if (storageError) {
        throw new Error(
          `Không thể xóa tệp trong bucket "${DOCUMENTS_BUCKET}": ${storageError.message}`,
        );
      }
    }
  }

  const { error: dbError } = await client
    .from(MATERIALS_TABLE)
    .delete()
    .eq('id', record.id);

  if (dbError) {
    throw new Error(
      `Không thể xóa dòng tài liệu trong bảng "${MATERIALS_TABLE}": ${dbError.message}`,
    );
  }
}

export async function uploadMaterialImageToSupabase(file: File): Promise<string> {
  const optimized = await optimizeImageForUpload(file, {
    maxDimension: 1200,
    quality: 0.82,
    minBytesToCompress: 160 * 1024,
  });

  if (isSupabaseConfigured && supabase) {
    const suffix = Math.random().toString(36).slice(2, 6);
    const storagePath = `material_covers/${buildSafeStoragePath(
      optimized.name,
      Date.now(),
      suffix,
    )}`;
    const { error } = await supabase.storage
      .from(DOCUMENTS_BUCKET)
      .upload(storagePath, optimized, {
        cacheControl: '3600',
        upsert: true,
        contentType: optimized.type || 'image/jpeg',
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

  return fileToCompactDataUrl(optimized, 720);
}
