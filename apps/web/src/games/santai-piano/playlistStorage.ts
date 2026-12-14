import type { PianoDifficulty } from '@bilik-santai/shared';

export interface PlaylistTrackItem {
  uid: string;
  source: 'builtin' | 'audio' | 'midi';
  builtinId?: string;
  title: string;
  artist: string;
  difficulty: PianoDifficulty;
  accent: string;
  /** Stored only for user-uploaded .MP3/.WAV/.MID tracks */
  customBlob?: Blob;
  customFileName?: string;
}

export interface SavedPianoPlaylist {
  id: string;
  name: string;
  updatedAt: number;
  tracks: PlaylistTrackItem[];
}

const DB_NAME = 'bilik-santai-piano-db';
const DB_VERSION = 1;
const STORE_PLAYLISTS = 'playlists';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PLAYLISTS)) {
        db.createObjectStore(STORE_PLAYLISTS, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadSavedPlaylists(): Promise<SavedPianoPlaylist[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PLAYLISTS, 'readonly');
      const req = tx.objectStore(STORE_PLAYLISTS).getAll();
      req.onsuccess = () => {
        const list = (req.result as SavedPianoPlaylist[]) || [];
        list.sort((a, b) => b.updatedAt - a.updatedAt);
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function savePlaylistToDb(
  playlist: SavedPianoPlaylist,
): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_PLAYLISTS, 'readwrite');
    tx.objectStore(STORE_PLAYLISTS).put(playlist);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deletePlaylistFromDb(id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_PLAYLISTS, 'readwrite');
    tx.objectStore(STORE_PLAYLISTS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
