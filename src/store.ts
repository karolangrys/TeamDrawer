import type { AppState, Player } from './types';
import { load, save, emptyState } from './storage';
import { generateMatch, pairKey } from './engine';

type Listener = () => void;

export const state: AppState = load() ?? emptyState();

const listeners: Listener[] = [];

export function subscribe(fn: Listener): void {
  listeners.push(fn);
}

function emit(): void {
  save(state);
  for (const fn of listeners) fn();
}

function nextId(): string {
  return String(state.seq++);
}

export function activePlayers(): Player[] {
  return state.players.filter((p) => p.active);
}

export function playerById(id: string): Player | undefined {
  return state.players.find((p) => p.id === id);
}

// --- Zarządzanie graczami --------------------------------------------------

/** Dodaje jednego lub kilku graczy (rozdzielonych przecinkiem lub nową linią). */
export function addPlayers(raw: string): void {
  const names = raw
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!names.length) return;

  // Spóźnialski dołącza "na równi" z najmniej granym — nie musi nadrabiać dziesiątek gier.
  const active = activePlayers();
  const base = active.length ? Math.min(...active.map((p) => p.games)) : 0;

  for (const name of names) {
    state.players.push({ id: nextId(), name, active: true, games: base, wins: 0, losses: 0 });
  }
  emit();
}

export function togglePlayer(id: string): void {
  const p = playerById(id);
  if (!p) return;
  p.active = !p.active;
  invalidateCurrentIfNeeded();
  emit();
}

export function removePlayer(id: string): void {
  state.players = state.players.filter((p) => p.id !== id);
  invalidateCurrentIfNeeded();
  emit();
}

/** Jeśli ktoś z bieżącego meczu odpadł z puli — przelosuj. */
function invalidateCurrentIfNeeded(): void {
  if (!state.current) return;
  const ids = [...state.current.teamA, ...state.current.teamB];
  const stillValid = ids.every((id) => playerById(id)?.active);
  if (!stillValid) state.current = generateMatch(state);
}

// --- Przebieg meczów -------------------------------------------------------

/** Losuje nowy mecz (albo pierwszy, albo "przelosuj" bieżący). */
export function reshuffle(): void {
  state.current = generateMatch(state);
  emit();
}

/** Zapisuje wynik bieżącego meczu, aktualizuje statystyki i losuje kolejny. */
export function recordResult(winner: 'A' | 'B' | null): void {
  const m = state.current;
  if (!m) return;

  const [a1, a2] = m.teamA;
  const [b1, b2] = m.teamB;

  for (const id of [a1, a2, b1, b2]) {
    const p = playerById(id);
    if (p) p.games++;
  }
  bump(state.partnered, a1, a2);
  bump(state.partnered, b1, b2);
  bump(state.opposed, a1, b1);
  bump(state.opposed, a1, b2);
  bump(state.opposed, a2, b1);
  bump(state.opposed, a2, b2);

  if (winner === 'A') {
    addWin(a1); addWin(a2); addLoss(b1); addLoss(b2);
  } else if (winner === 'B') {
    addWin(b1); addWin(b2); addLoss(a1); addLoss(a2);
  }

  state.history.push({
    id: nextId(),
    teamA: m.teamA,
    teamB: m.teamB,
    winner,
    index: state.history.length + 1,
  });

  state.current = generateMatch(state);
  emit();
}

/** Cofa ostatni zapisany mecz i przywraca go jako bieżący. */
export function undo(): void {
  const m = state.history.pop();
  if (!m) return;

  const [a1, a2] = m.teamA;
  const [b1, b2] = m.teamB;

  for (const id of [a1, a2, b1, b2]) {
    const p = playerById(id);
    if (p && p.games > 0) p.games--;
  }
  drop(state.partnered, a1, a2);
  drop(state.partnered, b1, b2);
  drop(state.opposed, a1, b1);
  drop(state.opposed, a1, b2);
  drop(state.opposed, a2, b1);
  drop(state.opposed, a2, b2);

  if (m.winner === 'A') {
    unWin(a1); unWin(a2); unLoss(b1); unLoss(b2);
  } else if (m.winner === 'B') {
    unWin(b1); unWin(b2); unLoss(a1); unLoss(a2);
  }

  state.current = { teamA: m.teamA, teamB: m.teamB };
  emit();
}

// --- Reset -----------------------------------------------------------------

/** Nowa sesja: zeruje statystyki i historię, zachowuje listę graczy. */
export function newSession(): void {
  for (const p of state.players) {
    p.games = 0;
    p.wins = 0;
    p.losses = 0;
  }
  state.partnered = {};
  state.opposed = {};
  state.history = [];
  state.current = null;
  emit();
}

/** Czyści wszystko łącznie z graczami. */
export function clearAll(): void {
  const fresh = emptyState();
  Object.assign(state, fresh);
  emit();
}

// --- Pomocnicze ------------------------------------------------------------

function bump(map: Record<string, number>, a: string, b: string): void {
  const k = pairKey(a, b);
  map[k] = (map[k] ?? 0) + 1;
}

function drop(map: Record<string, number>, a: string, b: string): void {
  const k = pairKey(a, b);
  if (map[k]) {
    map[k]--;
    if (map[k] <= 0) delete map[k];
  }
}

function addWin(id: string): void { const p = playerById(id); if (p) p.wins++; }
function addLoss(id: string): void { const p = playerById(id); if (p) p.losses++; }
function unWin(id: string): void { const p = playerById(id); if (p && p.wins > 0) p.wins--; }
function unLoss(id: string): void { const p = playerById(id); if (p && p.losses > 0) p.losses--; }
