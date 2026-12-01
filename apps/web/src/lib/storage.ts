const HOST_KEY = 'biliksantai_host_session';
const PLAYER_KEY = 'biliksantai_player_session';
const SFX_KEY = 'biliksantai_sfx_enabled';

export interface HostSession {
  code: string;
  hostToken: string;
}

export interface PlayerSession {
  code: string;
  playerId: string;
  playerToken: string;
  name: string;
}

export function saveHostSession(session: HostSession) {
  try {
    sessionStorage.setItem(HOST_KEY, JSON.stringify(session));
  } catch {
    // ignore storage quota errors
  }
}

export function loadHostSession(): HostSession | null {
  try {
    const raw = sessionStorage.getItem(HOST_KEY);
    return raw ? (JSON.parse(raw) as HostSession) : null;
  } catch {
    return null;
  }
}

export function clearHostSession() {
  try {
    sessionStorage.removeItem(HOST_KEY);
  } catch {
    // ignore
  }
}

export function savePlayerSession(session: PlayerSession) {
  try {
    sessionStorage.setItem(PLAYER_KEY, JSON.stringify(session));
  } catch {
    // ignore
  }
}

export function loadPlayerSession(): PlayerSession | null {
  try {
    const raw = sessionStorage.getItem(PLAYER_KEY);
    return raw ? (JSON.parse(raw) as PlayerSession) : null;
  } catch {
    return null;
  }
}

export function clearPlayerSession() {
  try {
    sessionStorage.removeItem(PLAYER_KEY);
  } catch {
    // ignore
  }
}

export function loadSfxEnabled(): boolean {
  try {
    const raw = localStorage.getItem(SFX_KEY);
    return raw === null ? true : raw === '1';
  } catch {
    return true;
  }
}

export function saveSfxEnabled(enabled: boolean) {
  try {
    localStorage.setItem(SFX_KEY, enabled ? '1' : '0');
  } catch {
    // ignore
  }
}
