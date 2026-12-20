import type { DriveScopeMode, NoteRecord } from './luna';

export const GOOGLE_CLIENT_ID =
  '907873530674-60umvae2ii8nk3odibcvfhgoidqh000k.apps.googleusercontent.com';

export const GOOGLE_APP_ID = '907873530674';

export const DRIVE_FOLDER_NAME = 'LunaMD';

export const DRIVE_SCOPES: Record<DriveScopeMode, string> = {
  'drive.file': 'https://www.googleapis.com/auth/drive.file',
  drive: 'https://www.googleapis.com/auth/drive',
};

export interface DriveFolderMeta {
  id: string;
  name: string;
}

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

interface PickerDoc {
  id: string;
  name: string;
}

interface PickerResponse {
  action: string;
  docs?: PickerDoc[];
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: GoogleOAuth2Api;
      };
      picker?: {
        Action: { PICKED: string; CANCEL: string };
        ViewId: { FOLDERS: string };
        DocsView: new (viewId: string) => {
          setIncludeFolders: (v: boolean) => unknown;
          setSelectFolderEnabled: (v: boolean) => unknown;
          setMimeTypes: (v: string) => unknown;
        };
        PickerBuilder: new () => {
          addView: (view: unknown) => ReturnType<Window['google'] extends { picker?: { PickerBuilder: new () => infer B } } ? never : never> | unknown;
          setOAuthToken: (token: string) => unknown;
          setAppId: (appId: string) => unknown;
          setTitle: (title: string) => unknown;
          setCallback: (cb: (data: PickerResponse) => void) => unknown;
          build: () => { setVisible: (v: boolean) => void };
        };
      };
    };
    gapi?: {
      load: (name: string, options: { callback: () => void; onerror?: () => void }) => void;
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

  const scope = DRIVE_SCOPES[scopeMode] || DRIVE_SCOPES.drive;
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

  client.requestAccessToken({ prompt: 'consent' });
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
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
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

export async function listDriveFoldersApi(
  token: string,
  onUnauthorized?: () => void
): Promise<DriveFolderMeta[]> {
  const q = "mimeType = 'application/vnd.google-apps.folder' and trashed = false";
  const params = new URLSearchParams({
    q,
    fields: 'files(id, name)',
    pageSize: '100',
    orderBy: 'name',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
  });
  const res = await driveFetch(
    token,
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    {},
    onUnauthorized
  );
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody?.error?.message || `Erreur liste dossiers (${res.status})`);
  }
  const data = (await res.json()) as { files?: DriveFolderMeta[] };
  return Array.isArray(data.files) ? data.files : [];
}

export function openDriveFolderPicker(
  token: string,
  onPick: (folder: DriveFolderMeta) => void,
  onError: (message: string) => void
): void {
  if (!window.gapi) {
    onError('Google Picker non disponible (vérifiez votre connexion).');
    return;
  }

  const showPicker = () => {
    const pickerApi = window.google?.picker;
    if (!pickerApi) {
      onError('Google Picker API indisponible.');
      return;
    }
    try {
      const view = new pickerApi.DocsView(pickerApi.ViewId.FOLDERS);
      view.setIncludeFolders(true);
      view.setSelectFolderEnabled(true);
      view.setMimeTypes('application/vnd.google-apps.folder');

      const builder = new pickerApi.PickerBuilder() as {
        addView: (v: unknown) => typeof builder;
        setOAuthToken: (t: string) => typeof builder;
        setAppId: (id: string) => typeof builder;
        setTitle: (title: string) => typeof builder;
        setCallback: (cb: (data: PickerResponse) => void) => typeof builder;
        build: () => { setVisible: (v: boolean) => void };
      };

      const picker = builder
        .setTitle('Choisir un dossier Google Drive')
        .setOAuthToken(token)
        .setAppId(GOOGLE_APP_ID)
        .addView(view)
        .setCallback((data: PickerResponse) => {
          if (data.action === pickerApi.Action.PICKED && data.docs && data.docs.length > 0) {
            onPick({ id: data.docs[0].id, name: data.docs[0].name });
          }
        })
        .build();
      picker.setVisible(true);
    } catch {
      onError('Impossible d’ouvrir le sélecteur Google Drive (activez Google Picker API).');
    }
  };

  if (window.google?.picker) {
    showPicker();
  } else {
    window.gapi.load('picker', {
      callback: showPicker,
      onerror: () => onError('Chargement de Google Picker échoué.'),
    });
  }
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
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`,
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
