import type { DriveScopeMode, NoteRecord } from './luna';

export const GOOGLE_CLIENT_ID =
  '907873530674-60umvae2ii8nk3odibcvfhgoidqh000k.apps.googleusercontent.com';

export const DRIVE_FOLDER_NAME = 'LunaMD';

export const DRIVE_SCOPES: Record<DriveScopeMode, string> = {
  'drive.file': 'https://www.googleapis.com/auth/drive.file',
  drive: 'https://www.googleapis.com/auth/drive.file',
};

export interface DriveFileMeta {
  id: string;
  name: string;
  modifiedTime: string;
  mimeType?: string;
}

interface GoogleTokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface GoogleTokenClient {
  requestAccessToken: (opts?: { prompt?: string }) => void;
}

interface GoogleOAuth2Api {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    callback: (resp: GoogleTokenResponse) => void;
    error_callback?: (err: { message?: string }) => void;
  }) => GoogleTokenClient;
  revoke: (token: string, done?: () => void) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: GoogleOAuth2Api;
      };
    };
  }
}

export function isGisAvailable(): boolean {
  return Boolean(window.google?.accounts?.oauth2);
}

export function requestGoogleToken(
  clientId: string,
  scopeMode: DriveScopeMode,
  onSuccess: (token: string, expiresAt: number) => void,
  onError: (message: string) => void
): boolean {
  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) {
    onError('Script Google Identity Services non chargé (vérifiez votre connexion).');
    return false;
  }

  const scope = DRIVE_SCOPES[scopeMode] || DRIVE_SCOPES['drive.file'];
  const client = oauth2.initTokenClient({
    client_id: clientId,
    scope,
    callback: (resp) => {
      if (resp.error || !resp.access_token) {
        onError(resp.error_description || resp.error || 'Connexion Google refusée.');
        return;
      }
      const expiresIn = Number(resp.expires_in) || 3600;
      const expiresAt = Date.now() + Math.max(60, expiresIn - 60) * 1000;
      onSuccess(resp.access_token, expiresAt);
    },
    error_callback: (err) => {
      onError(err?.message || 'Fenêtre de connexion fermée ou bloquée.');
    },
  });

  client.requestAccessToken({ prompt: '' });
  return true;
}

export function revokeGoogleToken(token: string | null): void {
  if (!token) return;
  try {
    window.google?.accounts?.oauth2?.revoke(token, () => {});
  } catch {
    // Ignore revoke errors on disconnect
  }
}

async function driveFetch(
  token: string,
  url: string,
  options: RequestInit = {},
  onUnauthorized?: () => void
): Promise<Response> {
  const headers = new Headers(options.headers || {});
  headers.set('Authorization', `Bearer ${token}`);
  const res = await fetch(url, { ...options, headers });
  if (res.status === 401) {
    onUnauthorized?.();
    throw new Error('Session expirée (401). Reconnectez-vous à Google Drive.');
  }
  return res;
}

export async function createDriveFolderApi(
  token: string,
  folderName: string,
  onUnauthorized?: () => void
): Promise<{ id: string; name: string }> {
  const res = await driveFetch(
    token,
    'https://www.googleapis.com/drive/v3/files?fields=id,name',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: folderName.trim() || DRIVE_FOLDER_NAME,
        mimeType: 'application/vnd.google-apps.folder',
      }),
    },
    onUnauthorized
  );
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody?.error?.message || `Erreur HTTP ${res.status}`);
  }
  return (await res.json()) as { id: string; name: string };
}

export async function findOrCreateDriveFolder(
  token: string,
  folderName: string = DRIVE_FOLDER_NAME,
  onUnauthorized?: () => void
): Promise<{ id: string; name: string }> {
  const targetName = folderName.trim() || DRIVE_FOLDER_NAME;
  const escaped = targetName.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const q = `mimeType = 'application/vnd.google-apps.folder' and name = '${escaped}' and trashed = false`;
  const params = new URLSearchParams({
    q,
    fields: 'files(id, name)',
    pageSize: '1',
    orderBy: 'createdTime',
  });

  const res = await driveFetch(
    token,
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    {},
    onUnauthorized
  );
  if (res.ok) {
    const data = (await res.json()) as { files?: { id: string; name: string }[] };
    if (data.files && data.files.length > 0 && data.files[0].id) {
      return data.files[0];
    }
  }

  return await createDriveFolderApi(token, targetName, onUnauthorized);
}

export async function listDriveMarkdownFiles(
  token: string,
  folderId: string,
  onUnauthorized?: () => void
): Promise<DriveFileMeta[]> {
  const escaped = folderId.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const q = `'${escaped}' in parents and mimeType != 'application/vnd.google-apps.folder' and trashed = false`;
  let files: DriveFileMeta[] = [];
  let pageToken = '';

  do {
    const params = new URLSearchParams({
      q,
      fields: 'nextPageToken, files(id, name, modifiedTime, mimeType)',
      pageSize: '1000',
      supportsAllDrives: 'true',
      includeItemsFromAllDrives: 'true',
    });
    if (pageToken) params.set('pageToken', pageToken);

    const res = await driveFetch(
      token,
      `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
      {},
      onUnauthorized
    );
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody?.error?.message || `Erreur liste Drive (${res.status})`);
    }
    const data = (await res.json()) as { files?: DriveFileMeta[]; nextPageToken?: string };
    if (Array.isArray(data.files)) files = files.concat(data.files);
    pageToken = data.nextPageToken || '';
  } while (pageToken);

  return files;
}

export async function downloadDriveFile(
  token: string,
  fileId: string,
  onUnauthorized?: () => void
): Promise<string> {
  const res = await driveFetch(
    token,
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    {},
    onUnauthorized
  );
  if (!res.ok) {
    throw new Error(`Téléchargement impossible (${res.status})`);
  }
  return await res.text();
}

function buildMultipartBody(
  metadata: { name: string; mimeType: string; parents: string[] },
  content: string
): { boundary: string; body: string } {
  const boundary = `-------lunamd${Math.random().toString(36).slice(2, 12)}`;
  const delimiter = `\r\n--${boundary}\r\n`;
  const closeDelimiter = `\r\n--${boundary}--`;
  const body =
    delimiter +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    JSON.stringify(metadata) +
    delimiter +
    'Content-Type: text/markdown; charset=UTF-8\r\n\r\n' +
    content +
    closeDelimiter;
  return { boundary, body };
}

export async function uploadNoteToDriveApi(
  token: string,
  folderId: string,
  dateKey: string,
  note: NoteRecord,
  onUnauthorized?: () => void
): Promise<DriveFileMeta> {
  let fileId = note.driveFileId;

  if (fileId) {
    const res = await driveFetch(
      token,
      `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(fileId)}?uploadType=media&fields=id,name,modifiedTime`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'text/markdown; charset=UTF-8' },
        body: note.content || '',
      },
      onUnauthorized
    );
    if (res.status === 404) {
      fileId = undefined;
    } else if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody?.error?.message || `Erreur PATCH (${res.status})`);
    } else {
      return (await res.json()) as DriveFileMeta;
    }
  }

  const { boundary, body } = buildMultipartBody(
    { name: `${dateKey}.md`, mimeType: 'text/markdown', parents: [folderId] },
    note.content || ''
  );
  const res = await driveFetch(
    token,
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,modifiedTime',
    {
      method: 'POST',
      headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
      body,
    },
    onUnauthorized
  );
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody?.error?.message || `Erreur création Drive (${res.status})`);
  }
  return (await res.json()) as DriveFileMeta;
}
