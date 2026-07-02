// Modele danych aplikacji.

export interface Player {
  id: string;
  name: string;
  active: boolean; // czy gracz jest teraz w puli (obecny). Pauza = false.
  games: number; // liczba rozegranych meczów
  wins: number;
  losses: number;
}

/** Propozycja meczu — kto z kim gra. Osoby pauzujące wyliczamy z aktywnej puli. */
export interface MatchProposal {
  teamA: [string, string]; // id graczy
  teamB: [string, string];
}

/** Zapisany, rozegrany mecz. */
export interface MatchRecord extends MatchProposal {
  id: string;
  winner: 'A' | 'B' | null; // null = rozegrany bez zapisanego wyniku
  index: number; // numer meczu (1, 2, 3, ...)
}

export interface AppState {
  version: number;
  players: Player[];
  /** Ile razy dana para grała RAZEM w drużynie. Klucz: pairKey(idA, idB). */
  partnered: Record<string, number>;
  /** Ile razy dana para grała PRZECIW sobie. Klucz: pairKey(idA, idB). */
  opposed: Record<string, number>;
  history: MatchRecord[];
  /** Aktualnie zaproponowany mecz (jeszcze nierozegrany). */
  current: MatchProposal | null;
  /** Licznik do generowania unikalnych id. */
  seq: number;
}
