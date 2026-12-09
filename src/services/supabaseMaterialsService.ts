import {
  DOCUMENTS_BUCKET,
  isSupabaseConfigured,
  MATERIALS_TABLE,
  supabase,
} from '../lib/supabase';
import { SupabaseMaterialRecord } from '../types/portal';
import {
  buildSafeStoragePath,
  extractStoragePathFromPublicUrl,
} from '../utils/portalLogic';

function requireSupabase() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Chưa cấu hình Supabase (VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY).',
    );
  }
  return supabase;
}

export async function fetchMaterials(): Promise<SupabaseMaterialRecord[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from(MATERIALS_TABLE)
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`Không thể tải danh sách tài liệu: ${error.message}`);
  }

  return (data ?? []) as SupabaseMaterialRecord[];
}

export interface UploadMaterialInput {
  title: string;
  category: string;
  file: File;
}

export async function uploadMaterialToSupabase(
  input: UploadMaterialInput,
): Promise<SupabaseMaterialRecord> {
  const client = requireSupabase();
  const title = input.title.trim();
  const category = input.category.trim() || 'Smart Listening';

  if (!title) {
    throw new Error('Vui lòng nhập Tiêu đề tài liệu.');
  }

  const storagePath = buildSafeStoragePath(input.file.name);

  const { error: uploadError } = await client.storage
    .from(DOCUMENTS_BUCKET)
    .upload(storagePath, input.file, {
      cacheControl: '3600',
      upsert: false,
      contentType: input.file.type || undefined,
    });

  if (uploadError) {
    throw new Error(
      `Không thể tải file lên bucket "${DOCUMENTS_BUCKET}": ${uploadError.message}`,
    );
  }

  const { data: publicUrlData } = client.storage
    .from(DOCUMENTS_BUCKET)
    .getPublicUrl(storagePath);

  const fileUrl = publicUrlData.publicUrl;

  const { data: inserted, error: insertError } = await client
    .from(MATERIALS_TABLE)
    .insert([
      {
        title,
        category,
        file_url: fileUrl,
        file_name: input.file.name,
      },
    ])
    .select()
    .single();

  if (insertError) {
    await client.storage.from(DOCUMENTS_BUCKET).remove([storagePath]).catch(() => {});
    throw new Error(
      `Không thể lưu thông tin tài liệu vào bảng "${MATERIALS_TABLE}": ${insertError.message}`,
    );
  }

  return inserted as SupabaseMaterialRecord;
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

    if (storagePath) {
      const { error: storageError } = await client.storage
        .from(DOCUMENTS_BUCKET)
        .remove([storagePath]);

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
  if (isSupabaseConfigured && supabase) {
    const storagePath = `material_covers/${buildSafeStoragePath(file.name)}`;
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

  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Không thể đọc tệp hình ảnh.'));
      }
    };
    reader.onerror = () => reject(new Error('Không thể đọc tệp hình ảnh.'));
    reader.readAsDataURL(file);
  });
}
