import type { Player } from './types';
import { pairKey } from './engine';
import {
  state,
  subscribe,
  activePlayers,
  playerById,
  addPlayers,
  togglePlayer,
  removePlayer,
  reshuffle,
  recordResult,
  undo,
  newSession,
  clearAll,
} from './store';

type Tab = 'match' | 'players' | 'stats';

let currentTab: Tab = state.players.length ? 'match' : 'players';
let root: HTMLElement;

export function mount(el: HTMLElement): void {
  root = el;
  root.addEventListener('click', onClick);
  root.addEventListener('submit', onSubmit);
  subscribe(render);
  render();
}

// --- Zdarzenia -------------------------------------------------------------

function onClick(e: MouseEvent): void {
  const target = e.target as HTMLElement;

  const tabBtn = target.closest<HTMLElement>('[data-tab]');
  if (tabBtn) {
    currentTab = tabBtn.dataset.tab as Tab;
    render();
    return;
  }

  const el = target.closest<HTMLElement>('[data-action]');
  if (!el) return;
  const action = el.dataset.action;
  const id = el.dataset.id;

  switch (action) {
    case 'draw':
    case 'reshuffle':
      reshuffle();
      break;
    case 'win-a':
      recordResult('A');
      break;
    case 'win-b':
      recordResult('B');
      break;
    case 'skip':
      recordResult(null);
      break;
    case 'undo':
      undo();
      break;
    case 'toggle':
      if (id) togglePlayer(id);
      break;
    case 'remove':
      if (id) {
        const p = playerById(id);
        if (p && confirm(`Usunąć gracza "${p.name}"?`)) removePlayer(id);
      }
      break;
    case 'new-session':
      if (confirm('Wyzerować wyniki i historię? Lista graczy zostanie.')) newSession();
      break;
    case 'clear-all':
      if (confirm('Usunąć wszystko, łącznie z listą graczy?')) clearAll();
      break;
  }
}

function onSubmit(e: SubmitEvent): void {
  const form = e.target as HTMLFormElement;
  if (form.id !== 'add-form') return;
  e.preventDefault();
  const input = form.querySelector<HTMLInputElement>('#add-input');
  if (!input) return;
  addPlayers(input.value);
  // render już się przerysował — ustawiamy fokus na nowe pole dla szybkiego dopisywania
  root.querySelector<HTMLInputElement>('#add-input')?.focus();
}

// --- Render ----------------------------------------------------------------

function render(): void {
  root.innerHTML = `
    <header class="topbar"><h1>⚽ TeamDrawer</h1></header>
    <main id="view">${viewHtml()}</main>
    <nav class="tabs">
      ${tabBtn('match', '⚽', 'Mecz')}
      ${tabBtn('players', '👥', 'Gracze')}
      ${tabBtn('stats', '📊', 'Statystyki')}
    </nav>
  `;
}

function tabBtn(id: Tab, icon: string, label: string): string {
  return `<button data-tab="${id}" class="tabs__btn ${currentTab === id ? 'is-active' : ''}">
    <span class="tabs__icon">${icon}</span><span class="tabs__label">${label}</span>
  </button>`;
}

function viewHtml(): string {
  if (currentTab === 'players') return playersView();
  if (currentTab === 'stats') return statsView();
  return matchView();
}

function matchView(): string {
  const active = activePlayers();

  if (active.length < 4) {
    return card(`<div class="empty">
      <div class="empty__icon">⚽</div>
      <p>Potrzeba min. <b>4 aktywnych graczy</b>, żeby wylosować mecz.</p>
      <p class="muted">Masz teraz: <b>${active.length}</b>. Dodaj graczy w zakładce <b>Gracze</b>.</p>
    </div>`);
  }

  if (!state.current) {
    return `<div class="cta">
      <button class="btn btn--big btn--accent" data-action="draw">🎲 Losuj mecz</button>
    </div>`;
  }

  const m = state.current;
  const playing = new Set([...m.teamA, ...m.teamB]);
  const bench = active.filter((p) => !playing.has(p.id));
  const benchHtml = bench.length
    ? `<p class="bench">⏸️ Pauzują: ${bench.map((p) => esc(p.name)).join(', ')}</p>`
    : '';

  return `
    <div class="matchnum">Mecz #${state.history.length + 1}</div>
    <div class="teams">
      ${teamCard('a', 'Drużyna A', m.teamA, 'win-a')}
      <div class="vs">VS</div>
      ${teamCard('b', 'Drużyna B', m.teamB, 'win-b')}
    </div>
    ${benchHtml}
    <div class="rowbtns">
      <button class="btn btn--ghost" data-action="skip">Bez wyniku →</button>
      <button class="btn btn--ghost" data-action="reshuffle">🎲 Przelosuj</button>
      <button class="btn btn--ghost" data-action="undo" ${state.history.length ? '' : 'disabled'}>↩︎ Cofnij</button>
    </div>
  `;
}

function teamCard(side: 'a' | 'b', label: string, ids: [string, string], winAction: string): string {
  const name = (id: string) => `<span>${esc(playerById(id)?.name ?? '?')}</span>`;
  return `<div class="team team--${side}">
    <div class="team__tag">${label}</div>
    <div class="team__names">${name(ids[0])}${name(ids[1])}</div>
    <button class="btn team__win" data-action="${winAction}">Wygrali 🏆</button>
  </div>`;
}

function playersView(): string {
  const players = state.players;
  const activeCount = players.filter((p) => p.active).length;
  const paused = players.length - activeCount;

  const rows = players.length
    ? players
        .map(
          (p) => `<li class="player ${p.active ? '' : 'player--off'}">
            <button class="player__main" data-action="toggle" data-id="${p.id}">
              <span class="player__name">${esc(p.name)}</span>
              <span class="player__meta">${p.active ? `${p.games} mecz.` : 'pauza'}</span>
            </button>
            <button class="player__x" data-action="remove" data-id="${p.id}" aria-label="Usuń">✕</button>
          </li>`,
        )
        .join('')
    : `<li class="muted pad">Brak graczy — dodaj powyżej 👆</li>`;

  return `
    <form id="add-form" class="add" autocomplete="off">
      <input id="add-input" class="add__input" placeholder="Imię (lub kilka po przecinku)"
             enterkeyhint="done" autocapitalize="words" />
      <button class="btn btn--accent add__btn" type="submit">Dodaj</button>
    </form>
    <p class="hint">Tapnij gracza → pauza / powrót.&nbsp; ✕ usuwa.&nbsp; Aktywni: <b>${activeCount}</b>${paused ? ` · Pauza: ${paused}` : ''}</p>
    <ul class="players">${rows}</ul>
  `;
}

function statsView(): string {
  const players = state.players;
  if (!players.length) {
    return card(`<p class="muted">Brak danych. Dodaj graczy i rozegraj kilka meczów.</p>`);
  }

  const active = players.filter((p) => p.active);
  const games = active.map((p) => p.games);
  const spread = games.length ? `${Math.min(...games)}–${Math.max(...games)}` : '–';
  const even = games.length && Math.max(...games) - Math.min(...games) <= 1 ? '✅' : '';

  const winrate = (p: Player) => (p.wins + p.losses ? p.wins / (p.wins + p.losses) : 0);
  const ranked = [...players].sort(
    (a, b) => b.wins - a.wins || winrate(b) - winrate(a) || a.games - b.games || a.name.localeCompare(b.name),
  );

  const rows = ranked
    .map((p, i) => {
      const decided = p.wins + p.losses;
      const wr = decided ? `${Math.round((100 * p.wins) / decided)}%` : '–';
      return `<tr class="${p.active ? '' : 'is-off'}">
        <td class="rank">${i + 1}</td>
        <td class="nm">${esc(p.name)}${p.active ? '' : ' <span class="muted">(pauza)</span>'}</td>
        <td>${p.games}</td>
        <td class="w">${p.wins}</td>
        <td class="l">${p.losses}</td>
        <td>${wr}</td>
      </tr>`;
    })
    .join('');

  const details = players.map(pairingDetail).join('');

  return `
    <div class="fair">Równość meczów (aktywni): <b>${spread}</b> ${even}</div>
    <div class="tablewrap">
      <table class="rank-table">
        <thead>
          <tr><th>#</th><th>Gracz</th><th>Mecze</th><th>W</th><th>P</th><th>%</th></tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>

    <h2 class="subhead">Z kim grał kto</h2>
    <p class="hint">🤝 razem w drużynie · ⚔️ przeciwko sobie</p>
    ${details}

    <div class="danger-zone">
      <button class="btn btn--ghost" data-action="new-session">Nowa sesja (zeruj wyniki)</button>
      <button class="btn btn--danger" data-action="clear-all">Wyczyść wszystko</button>
    </div>
  `;
}

function pairingDetail(p: Player): string {
  const items = state.players
    .filter((o) => o.id !== p.id)
    .map((o) => {
      const pw = state.partnered[pairKey(p.id, o.id)] ?? 0;
      const op = state.opposed[pairKey(p.id, o.id)] ?? 0;
      if (!pw && !op) return null;
      return { name: o.name, pw, op, total: pw + op };
    })
    .filter((x): x is { name: string; pw: number; op: number; total: number } => x !== null)
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));

  const body = items.length
    ? `<ul class="pairs">${items
        .map(
          (x) =>
            `<li><span>${esc(x.name)}</span><span class="tags"><span class="tag tag--p">🤝 ${x.pw}</span><span class="tag tag--o">⚔️ ${x.op}</span></span></li>`,
        )
        .join('')}</ul>`
    : `<p class="muted pad">Jeszcze nie grał.</p>`;

  return `<details class="pd"><summary>${esc(p.name)} <span class="muted">· ${p.games} mecz.</span></summary>${body}</details>`;
}

// --- Pomocnicze ------------------------------------------------------------

function card(inner: string): string {
  return `<div class="card">${inner}</div>`;
}

function esc(s: string): string {
  return s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string,
  );
}
