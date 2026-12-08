export interface DriveFolderInfo {
  id: string;
  name: string;
}

export interface DriveFileEntry {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  modifiedTime: string;
  webViewLink?: string;
}

export class DriveAuthExpiredError extends Error {
  constructor(message = 'Phiên đăng nhập Google đã hết hạn. Vui lòng đăng nhập lại.') {
    super(message);
    this.name = 'DriveAuthExpiredError';
  }
}

const APP_FOLDER_NAME = 'TOEIC 1012 - Teacher Portal';
const DRIVE_FILES_API = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3/files';

async function driveFetch(
  url: string,
  accessToken: string,
  options: RequestInit = {},
): Promise<Response> {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(options.headers ?? {}),
    },
  });

  if (res.status === 401 || res.status === 403) {
    throw new DriveAuthExpiredError();
  }

  return res;
}

export async function ensureAppFolder(accessToken: string): Promise<DriveFolderInfo> {
  const query = encodeURIComponent(
    `name='${APP_FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`,
  );
  const searchRes = await driveFetch(
    `${DRIVE_FILES_API}?q=${query}&fields=files(id,name)&spaces=drive`,
    accessToken,
  );
  if (!searchRes.ok) {
    throw new Error('Không thể kiểm tra thư mục TOEIC 1012 trên Google Drive.');
  }

  const searchData = (await searchRes.json()) as { files?: DriveFolderInfo[] };
  if (searchData.files && searchData.files.length > 0) {
    return searchData.files[0];
  }

  const createRes = await driveFetch(`${DRIVE_FILES_API}?fields=id,name`, accessToken, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: APP_FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });

  if (!createRes.ok) {
    throw new Error('Không thể tạo thư mục TOEIC 1012 trên Google Drive.');
  }

  return (await createRes.json()) as DriveFolderInfo;
}

export async function listDriveFiles(
  accessToken: string,
  folderId: string,
): Promise<DriveFileEntry[]> {
  const query = encodeURIComponent(`'${folderId}' in parents and trashed=false`);
  const res = await driveFetch(
    `${DRIVE_FILES_API}?q=${query}&fields=files(id,name,mimeType,size,modifiedTime,webViewLink)&orderBy=modifiedTime desc`,
    accessToken,
  );
  if (!res.ok) {
    throw new Error('Không thể tải danh sách tệp từ Google Drive.');
  }
  const data = (await res.json()) as {
    files?: Array<{
      id: string;
      name: string;
      mimeType: string;
      size?: string;
      modifiedTime?: string;
      webViewLink?: string;
    }>;
  };
  return (data.files ?? []).map((f) => ({
    id: f.id,
    name: f.name,
    mimeType: f.mimeType,
    size: Number(f.size ?? 0),
    modifiedTime: f.modifiedTime ?? new Date().toISOString(),
    webViewLink: f.webViewLink,
  }));
}

export async function uploadFileToDrive(
  accessToken: string,
  folderId: string,
  file: File,
): Promise<DriveFileEntry> {
  const metadata = {
    name: file.name,
    parents: [folderId],
  };

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' }),
  );
  form.append('file', file);

  const res = await driveFetch(
    `${DRIVE_UPLOAD_API}?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink`,
    accessToken,
    {
      method: 'POST',
      body: form,
    },
  );

  if (!res.ok) {
    throw new Error(`Tải tệp "${file.name}" lên Google Drive thất bại.`);
  }

  const created = (await res.json()) as {
    id: string;
    name: string;
    mimeType: string;
    size?: string;
    modifiedTime?: string;
    webViewLink?: string;
  };

  return {
    id: created.id,
    name: created.name,
    mimeType: created.mimeType,
    size: Number(created.size ?? file.size),
    modifiedTime: created.modifiedTime ?? new Date().toISOString(),
    webViewLink: created.webViewLink,
  };
}

export async function downloadDriveFileBlob(
  accessToken: string,
  fileId: string,
): Promise<Blob> {
  const res = await driveFetch(`${DRIVE_FILES_API}/${fileId}?alt=media`, accessToken);
  if (!res.ok) {
    throw new Error('Không thể tải tệp từ Google Drive.');
  }
  return res.blob();
}

export async function deleteDriveFile(
  accessToken: string,
  fileId: string,
): Promise<void> {
  const res = await driveFetch(`${DRIVE_FILES_API}/${fileId}`, accessToken, {
    method: 'DELETE',
  });
  if (!res.ok && res.status !== 404) {
    throw new Error('Không thể xóa tệp trên Google Drive.');
  }
}
