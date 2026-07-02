import type { AppState, Player, MatchProposal } from './types';

/** Stabilny klucz dla pary graczy (niezależny od kolejności). */
export function pairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

function count(map: Record<string, number>, a: string, b: string): number {
  return map[pairKey(a, b)] ?? 0;
}

/** Wszystkie kombinacje k-elementowe z tablicy. */
function combinations<T>(arr: T[], k: number): T[][] {
  const result: T[][] = [];
  const combo: T[] = [];
  const helper = (start: number): void => {
    if (combo.length === k) {
      result.push(combo.slice());
      return;
    }
    for (let i = start; i <= arr.length - (k - combo.length); i++) {
      combo.push(arr[i]);
      helper(i + 1);
      combo.pop();
    }
  };
  helper(0);
  return result;
}

interface Split {
  teamA: [Player, Player];
  teamB: [Player, Player];
}

/** 3 możliwe podziały 4 graczy na dwie pary. */
function splitsOfFour(g: Player[]): Split[] {
  const [p, q, r, s] = g;
  return [
    { teamA: [p, q], teamB: [r, s] },
    { teamA: [p, r], teamB: [q, s] },
    { teamA: [p, s], teamB: [q, r] },
  ];
}

/**
 * Ile razy ta czwórka była już razem na boisku (partner + przeciwnik) —
 * niższy wynik = świeższy skład = gramy "z różnymi osobami".
 */
function encounterCost(state: AppState, g: Player[]): number {
  let total = 0;
  for (let i = 0; i < g.length; i++) {
    for (let j = i + 1; j < g.length; j++) {
      total += count(state.partnered, g[i].id, g[j].id) + count(state.opposed, g[i].id, g[j].id);
    }
  }
  return total;
}

function partnerCost(state: AppState, s: Split): number {
  return (
    count(state.partnered, s.teamA[0].id, s.teamA[1].id) +
    count(state.partnered, s.teamB[0].id, s.teamB[1].id)
  );
}

function opponentCost(state: AppState, s: Split): number {
  let total = 0;
  for (const a of s.teamA) {
    for (const b of s.teamB) total += count(state.opposed, a.id, b.id);
  }
  return total;
}

// Koszt porównujemy leksykograficznie:
//   1. encounter  — najpierw dobierz czwórkę, która najmniej razem grała,
//   2. partner    — potem podział minimalizujący powtórki par,
//   3. opponent   — dogrywka: świeżsi przeciwnicy,
//   4. random     — remis rozstrzygamy losowo (zmienność między dniami).
type Cost = [number, number, number, number];

function less(a: Cost, b: Cost): boolean {
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return a[i] < b[i];
  }
  return false;
}

/**
 * Losuje kolejny mecz 2vs2.
 *
 * Twarda zasada (równe mecze): zawsze grają osoby z najmniejszą liczbą rozegranych
 * gier, więc różnica między dowolnymi dwoma graczami nigdy nie przekracza 1.
 * W ramach tej swobody dobieramy skład i drużyny tak, by maksymalnie mieszać
 * partnerów i przeciwników.
 */
export function generateMatch(state: AppState): MatchProposal | null {
  const active = state.players.filter((p) => p.active);
  if (active.length < 4) return null;

  // Kto MUSI grać, a kto jest kandydatem — na podstawie liczby meczów.
  const sorted = [...active].sort((a, b) => a.games - b.games);
  const cutoff = sorted[3].games; // 4. najmniejsza liczba gier
  const mustPlay = active.filter((p) => p.games < cutoff); // ≤ 3 osoby "z tyłu"
  const candidates = active.filter((p) => p.games === cutoff); // remis na granicy
  const needed = 4 - mustPlay.length;

  let bestCost: Cost | null = null;
  let bestSplit: Split | null = null;

  for (const combo of combinations(candidates, needed)) {
    const group = [...mustPlay, ...combo]; // dokładnie 4 osoby
    const enc = encounterCost(state, group);
    for (const split of splitsOfFour(group)) {
      const cost: Cost = [enc, partnerCost(state, split), opponentCost(state, split), Math.random()];
      if (bestCost === null || less(cost, bestCost)) {
        bestCost = cost;
        bestSplit = split;
      }
    }
  }

  if (!bestSplit) return null;

  // Losowo mieszamy, która para jest "A", a która "B" (bez znaczenia dla logiki).
  const swap = Math.random() < 0.5;
  const a = bestSplit.teamA;
  const b = bestSplit.teamB;
  const first = swap ? b : a;
  const second = swap ? a : b;
  return {
    teamA: [first[0].id, first[1].id],
    teamB: [second[0].id, second[1].id],
  };
}
