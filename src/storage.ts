import type { AppState } from './types';

const KEY = 'teamdrawer.state';
const VERSION = 1;

export function load(): AppState | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as AppState;
    if (!s || s.version !== VERSION || !Array.isArray(s.players)) return null;
    return s;
  } catch {
    return null;
  }
}

export function save(state: AppState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // brak miejsca / tryb prywatny — ignorujemy, apka działa dalej w pamięci
  }
}

export function emptyState(): AppState {
  return {
    version: VERSION,
    players: [],
    partnered: {},
    opposed: {},
    history: [],
    current: null,
    seq: 1,
  };
}
