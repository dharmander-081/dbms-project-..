const esc = (v) => {
  if (v === null || v === undefined) return '';
  return String(v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
};

const fmtDate = (v) => {
  if (!v) return '—';
  return String(v).replace('T', ' ').slice(0, 16);
};

const fmtMoney = (v) => `$${Number(v || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function showToast(msg, isError = false) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = `toast${isError ? ' error' : ''}`;
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => el.classList.add('hidden'), 5000);
}

async function api(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

// Centerpiece Hub & Floating Command Dock Navigation
function activateTab(tabName) {
  document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
  document.querySelectorAll('.dock-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tabName));

  const targetPanel = document.getElementById(`tab-${tabName}`);
  if (targetPanel) targetPanel.classList.add('active');

  const backBtn = document.getElementById('backToHubBtn');
  if (backBtn) backBtn.classList.toggle('hidden', tabName === 'overview');

  window.scrollTo({ top: 0, behavior: 'smooth' });

  if (tabName === 'overview') loadOverview();
  if (tabName === 'games') loadGamesSection();
  if (tabName === 'players') loadPlayers();
  if (tabName === 'teams') loadTeamsSection();
  if (tabName === 'tournaments') loadTournamentsSection();
  if (tabName === 'matches') loadMatchesSection();
  if (tabName === 'leaderboards') loadLeaderboards();
  if (tabName === 'sql') loadSqlInspector();
}

let arrowFlightTimer = null;

function launchArrowToTarget(targetEl, tabName) {
  const nexus = document.getElementById('hubNexus');
  const core = document.getElementById('hubCore');
  const arrow = document.getElementById('hubArrow');
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (!nexus || !core || !arrow || reducedMotion || window.innerWidth < 760) {
    activateTab(tabName);
    return;
  }

  clearTimeout(arrowFlightTimer);
  document.querySelectorAll('.hub-node.target-hit').forEach((n) => n.classList.remove('target-hit'));

  const nRect = nexus.getBoundingClientRect();
  const cRect = core.getBoundingClientRect();
  const tRect = targetEl.getBoundingClientRect();

  const startX = cRect.left + cRect.width / 2 - nRect.left;
  const startY = cRect.top + cRect.height / 2 - nRect.top;
  const endX = tRect.left + tRect.width / 2 - nRect.left;
  const endY = tRect.top + tRect.height / 2 - nRect.top;
  const angleDeg = (Math.atan2(endY - startY, endX - startX) * 180) / Math.PI;

  arrow.style.transition = 'none';
  arrow.style.transform = `translate(${startX}px, ${startY}px) rotate(${angleDeg}deg) scale(1.1)`;
  arrow.classList.add('flying');
  void arrow.offsetWidth;

  arrow.style.transition = '';
  arrow.style.transform = `translate(${endX}px, ${endY}px) rotate(${angleDeg}deg) scale(1)`;

  arrowFlightTimer = setTimeout(() => {
    targetEl.classList.add('target-hit');
    setTimeout(() => {
      arrow.classList.remove('flying');
      targetEl.classList.remove('target-hit');
      activateTab(tabName);
    }, 110);
  }, 300);
}

document.querySelectorAll('.nav-trigger').forEach((el) => {
  el.addEventListener('click', () => {
    if (el.classList.contains('hub-node')) {
      launchArrowToTarget(el, el.dataset.tab);
    } else {
      activateTab(el.dataset.tab);
    }
  });
});

// Health Check
async function checkHealth() {
  const badge = document.getElementById('dbStatusBadge');
  const text = document.getElementById('dbStatusText');
  try {
    const h = await api('/api/health');
    badge.className = 'db-badge connected';
    text.textContent = `MySQL ${h.mysqlVersion} · ${h.activeDb} (${h.objectCount} objects)`;
  } catch (err) {
    badge.className = 'db-badge error';
    text.textContent = `MySQL Disconnected: ${err.message}`;
  }
}

// ----------------------------------------------------------------------------
// 1. OVERVIEW & CENTERPIECE HUB TELEMETRY
// ----------------------------------------------------------------------------
async function loadOverview() {
  try {
    const data = await api('/api/overview');
    const c = data.counts;

    const setEl = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };
    setEl('corePlayers', c.activePlayers);
    setEl('coreTeams', c.activeTeams);
    setEl('coreTournaments', c.totalTournaments);
    setEl('corePool', fmtMoney(c.combinedPrizePool));
    setEl('hubStatGames', `${c.totalGames} cataloged titles`);
    setEl('hubStatPlayers', `${c.activePlayers} active profiles`);
    setEl('hubStatTeams', `${c.activeTeams} active squads`);
    setEl('hubStatTours', `${c.totalTournaments} hosted events`);
    setEl('hubStatMatches', `${c.completedMatches} played · ${c.scheduledMatches} scheduled`);
    document.getElementById('kpiGrid').innerHTML = [
      ['Active Players', c.activePlayers],
      ['Active Teams', c.activeTeams],
      ['Cataloged Games', c.totalGames],
      ['Tournaments', c.totalTournaments],
      ['Matches Completed', c.completedMatches],
      ['Combined Prize Pool', fmtMoney(c.combinedPrizePool)]
    ]
      .map(
        ([label, val]) => `
        <div class="kpi-box">
          <div class="kpi-label">${esc(label)}</div>
          <div class="kpi-value">${esc(val)}</div>
        </div>`
      )
      .join('');

    document.getElementById('overviewUpcoming').innerHTML = data.upcomingMatches.length
      ? `<table>
          <thead><tr><th>Tournament</th><th>Game</th><th>Round</th><th>Scheduled</th><th>Status</th></tr></thead>
          <tbody>${data.upcomingMatches
            .map(
              (m) => `<tr>
              <td>${esc(m.tournament_name)}</td>
              <td>${esc(m.game_title)}</td>
              <td>${esc(m.round_name)}</td>
              <td>${esc(fmtDate(m.scheduled_time))}</td>
              <td><span class="pill warn">${esc(m.match_status)}</span></td>
            </tr>`
            )
            .join('')}</tbody>
        </table>`
      : '<p class="muted">No upcoming matches scheduled.</p>';

    document.getElementById('overviewWinners').innerHTML = data.recentWinners.length
      ? `<table>
          <thead><tr><th>Tournament</th><th>Rank</th><th>Recipient</th><th>Reward</th><th>Prize</th></tr></thead>
          <tbody>${data.recentWinners
            .map(
              (w) => `<tr>
              <td>${esc(w.tournament_name)}</td>
              <td><span class="pill ok">${esc(w.placement_label)}</span></td>
              <td><strong>${esc(w.winner_name)}</strong></td>
              <td>${esc(w.reward_title)}</td>
              <td>${esc(fmtMoney(w.prize_amount))}</td>
            </tr>`
            )
            .join('')}</tbody>
        </table>`
      : '<p class="muted">No prizes awarded yet.</p>';
  } catch (err) {
    showToast(err.message, true);
  }
}

// ----------------------------------------------------------------------------
// 1B. GAMES & CATEGORIES CRUD
// ----------------------------------------------------------------------------
async function loadGamesSection() {
  const search = document.getElementById('gameSearch').value;
  const category_id = document.getElementById('gameCategoryFilter').value;
  const qs = new URLSearchParams({ search, category_id }).toString();

  try {
    const [categories, games] = await Promise.all([api('/api/categories'), api(`/api/games?${qs}`)]);

    document.getElementById('gameCategorySelect').innerHTML = categories
      .map((c) => `<option value="${c.category_id}">${esc(c.category_name)} (${esc(c.genre_focus)})</option>`)
      .join('');

    const filterSel = document.getElementById('gameCategoryFilter');
    const prevFilter = filterSel.value;
    filterSel.innerHTML =
      '<option value="">All Categories</option>' +
      categories.map((c) => `<option value="${c.category_id}">${esc(c.category_name)}</option>`).join('');
    filterSel.value = prevFilter;

    document.getElementById('gamesTable').innerHTML = games.length
      ? `<table>
          <thead><tr><th>ID</th><th>Game Title</th><th>Category</th><th>Publisher</th><th>Year</th><th>Team Size</th><th>Platform</th><th>Tournaments</th><th>Actions</th></tr></thead>
          <tbody>${games
            .map(
              (g) => `<tr>
              <td>${g.game_id}</td>
              <td><strong>${esc(g.title)}</strong></td>
              <td><span class="pill">${esc(g.category_name)}</span></td>
              <td>${esc(g.publisher)}</td>
              <td>${g.release_year}</td>
              <td>${g.team_size_required === 1 ? '1 (Solo)' : `${g.team_size_required}v${g.team_size_required}`}</td>
              <td>${esc(g.platform)}</td>
              <td>${g.tournament_count}</td>
              <td>
                <button class="btn-small" onclick="editGame(${g.game_id}, '${esc(g.title)}', ${g.team_size_required}, '${esc(g.platform)}')">Edit</button>
                <button class="btn-small btn-danger" onclick="deleteGame(${g.game_id}, '${esc(g.title)}')">Delete</button>
              </td>
            </tr>`
            )
            .join('')}</tbody>
        </table>`
      : '<p class="muted">No games match the filter.</p>';

    document.getElementById('categoriesTable').innerHTML = `
      <table>
        <thead><tr><th>ID</th><th>Category</th><th>Genre Focus</th><th>Description</th></tr></thead>
        <tbody>${categories
          .map(
            (c) => `<tr>
            <td>${c.category_id}</td>
            <td><strong>${esc(c.category_name)}</strong></td>
            <td>${esc(c.genre_focus)}</td>
            <td>${esc(c.description)}</td>
          </tr>`
          )
          .join('')}</tbody>
      </table>`;
  } catch (err) {
    showToast(err.message, true);
  }
}

document.getElementById('gameFilterBtn').addEventListener('click', loadGamesSection);

document.getElementById('gameForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = Object.fromEntries(new FormData(e.target).entries());
  try {
    await api('/api/games', { method: 'POST', body: JSON.stringify(payload) });
    e.target.reset();
    showToast(`Game "${payload.title}" added to catalog.`);
    loadGamesSection();
  } catch (err) {
    showToast(err.message, true);
  }
});

document.getElementById('categoryForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = Object.fromEntries(new FormData(e.target).entries());
  try {
    await api('/api/categories', { method: 'POST', body: JSON.stringify(payload) });
    e.target.reset();
    showToast(`Category "${payload.category_name}" added.`);
    loadGamesSection();
  } catch (err) {
    showToast(err.message, true);
  }
});

window.editGame = async (id, currentTitle, currentSize, currentPlatform) => {
  const title = prompt('Enter game title:', currentTitle);
  if (title === null) return;
  const team_size_required = prompt('Team size required (1–10):', currentSize);
  if (team_size_required === null) return;
  const platform = prompt('Platform (e.g. PC, Console):', currentPlatform);
  if (platform === null) return;
  try {
    await api(`/api/games/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ title, team_size_required: Number(team_size_required), platform })
    });
    showToast(`Updated game #${id}.`);
    loadGamesSection();
  } catch (err) {
    showToast(err.message, true);
  }
};

window.deleteGame = async (id, title) => {
  if (!confirm(`Delete game "${title}"? MySQL FK constraints block deletion if tournaments exist for this game.`)) return;
  try {
    await api(`/api/games/${id}`, { method: 'DELETE' });
    showToast(`Deleted game "${title}".`);
    loadGamesSection();
  } catch (err) {
    showToast(err.message, true);
  }
};

// ----------------------------------------------------------------------------
// 2. PLAYERS CRUD
// ----------------------------------------------------------------------------
async function loadPlayers() {
  const search = document.getElementById('playerSearch').value;
  const status = document.getElementById('playerStatusFilter').value;
  const qs = new URLSearchParams({ search, status }).toString();
  try {
    const rows = await api(`/api/players?${qs}`);
    document.getElementById('playersTable').innerHTML = `
      <table>
        <thead>
          <tr><th>ID</th><th>Gamertag</th><th>Full Name</th><th>Country</th><th>Role</th><th>Active Team</th><th>Rating</th><th>Status</th><th>Actions</th></tr>
        </thead>
        <tbody>
          ${rows
            .map(
              (p) => `<tr>
              <td>${p.player_id}</td>
              <td><strong>${esc(p.gamertag)}</strong></td>
              <td>${esc(p.full_name)}</td>
              <td>${esc(p.country)}</td>
              <td>${esc(p.primary_role)}</td>
              <td>${esc(p.active_team || 'Free Agent')}</td>
              <td><strong>${p.skill_rating}</strong></td>
              <td><span class="pill ${p.account_status === 'ACTIVE' ? 'ok' : 'warn'}">${esc(p.account_status)}</span></td>
              <td>
                <button class="btn-small" onclick="viewPlayerCareer(${p.player_id})">Career</button>
                <button class="btn-small" onclick="editPlayerRating(${p.player_id}, ${p.skill_rating}, '${esc(p.primary_role)}')">Edit</button>
                <button class="btn-small btn-danger" onclick="deletePlayer(${p.player_id}, '${esc(p.gamertag)}')">Delete</button>
              </td>
            </tr>`
            )
            .join('')}
        </tbody>
      </table>`;
  } catch (err) {
    showToast(err.message, true);
  }
}

document.getElementById('playerFilterBtn').addEventListener('click', loadPlayers);

document.getElementById('playerForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = Object.fromEntries(new FormData(e.target).entries());
  try {
    await api('/api/players', { method: 'POST', body: JSON.stringify(payload) });
    e.target.reset();
    showToast(`Player "${payload.gamertag}" added to MySQL.`);
    loadPlayers();
  } catch (err) {
    showToast(err.message, true);
  }
});

window.editPlayerRating = async (id, currentRating, currentRole) => {
  const nextRating = prompt('Enter new skill rating (100–5000):', currentRating);
  if (nextRating === null) return;
  const nextRole = prompt('Enter primary role:', currentRole);
  if (nextRole === null) return;
  try {
    await api(`/api/players/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ skill_rating: Number(nextRating), primary_role: nextRole })
    });
    showToast(`Updated player #${id}.`);
    loadPlayers();
  } catch (err) {
    showToast(err.message, true);
  }
};

window.deletePlayer = async (id, gamertag) => {
  if (!confirm(`Delete player "${gamertag}"? Note: MySQL FK constraints block deletion if they captain a team or have registrations.`)) return;
  try {
    await api(`/api/players/${id}`, { method: 'DELETE' });
    showToast(`Deleted player "${gamertag}".`);
    loadPlayers();
  } catch (err) {
    showToast(err.message, true);
  }
};

window.viewPlayerCareer = async (playerId) => {
  try {
    const data = await api(`/api/players/${playerId}/history`);
    const p = data.player;
    const wins = data.matches.filter((m) => m.is_winner).length;
    const totalPrize = data.prizes.reduce((s, pr) => s + Number(pr.prize_amount || 0), 0);
    document.getElementById('playerCareerTitle').textContent = `Career History: ${p.gamertag} (${p.full_name})`;
    document.getElementById('playerCareerBody').innerHTML = `
      <div class="career-summary">
        <div class="career-stat"><span>Skill Rating</span><strong>${p.skill_rating}</strong></div>
        <div class="career-stat"><span>Matches Logged</span><strong>${data.matches.length}</strong></div>
        <div class="career-stat"><span>Wins</span><strong>${wins}</strong></div>
        <div class="career-stat"><span>Solo Prizes</span><strong>${fmtMoney(totalPrize)}</strong></div>
      </div>
      <p class="muted" style="margin-bottom:8px;"><strong>Team History:</strong> ${
        data.memberships.length
          ? data.memberships
              .map((m) => `[${esc(m.team_tag)}] ${esc(m.team_name)} (${esc(m.member_role)}, ${m.is_active ? 'Active' : 'Former'})`)
              .join(' · ')
          : 'Free Agent'
      }</p>
      <div class="table-wrap">${
        data.matches.length
          ? `<table>
              <thead><tr><th>Date</th><th>Tournament</th><th>Game</th><th>Round</th><th>Entry</th><th>Score</th><th>Rating</th><th>Result</th></tr></thead>
              <tbody>${data.matches
                .map(
                  (m) => `<tr>
                  <td>${esc(fmtDate(m.scheduled_time))}</td>
                  <td>${esc(m.tournament_name)}</td>
                  <td>${esc(m.game_title)}</td>
                  <td>${esc(m.round_name)}</td>
                  <td>${esc(m.entry_type)} (${esc(m.participant_name)})</td>
                  <td>${m.score}</td>
                  <td>${m.performance_rating}</td>
                  <td><span class="pill ${m.is_winner ? 'ok' : 'bad'}">${m.is_winner ? 'WIN' : 'LOSS'}</span></td>
                </tr>`
                )
                .join('')}</tbody>
            </table>`
          : '<p class="muted" style="padding:10px;">No matches played yet.</p>'
      }</div>`;
    const card = document.getElementById('playerCareerCard');
    card.classList.remove('hidden');
    card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } catch (err) {
    showToast(err.message, true);
  }
};

// ----------------------------------------------------------------------------
// 3. TEAMS & ROSTERS
// ----------------------------------------------------------------------------
async function loadTeamsSection() {
  try {
    const [teams, players] = await Promise.all([api('/api/teams'), api('/api/players?status=ACTIVE')]);

    document.getElementById('teamCaptainSelect').innerHTML = players
      .map((p) => `<option value="${p.player_id}">Captain: ${esc(p.gamertag)} (${p.skill_rating})</option>`)
      .join('');
    document.getElementById('memberPlayerSelect').innerHTML = players
      .map((p) => `<option value="${p.player_id}">${esc(p.gamertag)} (${esc(p.primary_role)})</option>`)
      .join('');
    document.getElementById('memberTeamSelect').innerHTML = teams
      .map((t) => `<option value="${t.team_id}">[${esc(t.team_tag)}] ${esc(t.team_name)}</option>`)
      .join('');

    document.getElementById('teamsTable').innerHTML = `
      <table>
        <thead><tr><th>Tag</th><th>Team Name</th><th>Captain</th><th>Region</th><th>Active</th><th>Roster</th></tr></thead>
        <tbody>
          ${teams
            .map(
              (t) => `<tr>
              <td><span class="pill warn">${esc(t.team_tag)}</span></td>
              <td><strong>${esc(t.team_name)}</strong></td>
              <td>${esc(t.captain_gamertag)}</td>
              <td>${esc(t.region)}</td>
              <td>${t.active_member_count}</td>
              <td>
                <button class="btn-small" onclick="loadTeamRoster(${t.team_id}, '${esc(t.team_name)}')">Roster</button>
                <button class="btn-small" onclick="viewTeamCareer(${t.team_id})">Career</button>
              </td>
            </tr>`
            )
            .join('')}
        </tbody>
      </table>`;
  } catch (err) {
    showToast(err.message, true);
  }
}

window.loadTeamRoster = async (teamId, teamName) => {
  document.getElementById('rosterTitle').textContent = `Roster: ${teamName}`;
  try {
    const members = await api(`/api/teams/${teamId}/members`);
    document.getElementById('rosterTable').innerHTML = members.length
      ? `<table>
          <thead><tr><th>Player</th><th>Role</th><th>Joined</th><th>Left</th><th>State</th><th>Action</th></tr></thead>
          <tbody>${members
            .map(
              (m) => `<tr>
              <td><strong>${esc(m.gamertag)}</strong></td>
              <td>${esc(m.member_role)}</td>
              <td>${esc(fmtDate(m.joined_on).slice(0, 10))}</td>
              <td>${m.left_on ? esc(fmtDate(m.left_on).slice(0, 10)) : '—'}</td>
              <td><span class="pill ${m.is_active ? 'ok' : 'bad'}">${m.is_active ? 'ACTIVE' : 'FORMER'}</span></td>
              <td>${
                m.is_active
                  ? `<button class="btn-small btn-danger" onclick="deactivateMember(${m.membership_id}, ${teamId}, '${esc(teamName)}')">Release</button>`
                  : '—'
              }</td>
            </tr>`
            )
            .join('')}</tbody>
        </table>`
      : '<p class="muted">No members recorded for this team.</p>';
  } catch (err) {
    showToast(err.message, true);
  }
};

window.deactivateMember = async (membershipId, teamId, teamName) => {
  try {
    await api(`/api/team-members/${membershipId}/deactivate`, { method: 'PUT' });
    showToast('Roster member marked as former (history preserved).');
    loadTeamRoster(teamId, teamName);
    loadTeamsSection();
  } catch (err) {
    showToast(err.message, true);
  }
};

window.viewTeamCareer = async (teamId) => {
  try {
    const data = await api(`/api/teams/${teamId}/history`);
    const t = data.team;
    const wins = data.matches.filter((m) => m.is_winner).length;
    const totalPrize = data.prizes.reduce((s, pr) => s + Number(pr.prize_amount || 0), 0);
    document.getElementById('teamCareerTitle').textContent = `Team Career: [${t.team_tag}] ${t.team_name}`;
    document.getElementById('teamCareerBody').innerHTML = `
      <div class="career-summary">
        <div class="career-stat"><span>Captain</span><strong>${esc(t.captain_gamertag)}</strong></div>
        <div class="career-stat"><span>Matches Played</span><strong>${data.matches.length}</strong></div>
        <div class="career-stat"><span>Wins</span><strong>${wins}</strong></div>
        <div class="career-stat"><span>Total Prizes</span><strong>${fmtMoney(totalPrize)}</strong></div>
      </div>
      <div class="table-wrap">${
        data.matches.length
          ? `<table>
              <thead><tr><th>Date</th><th>Tournament</th><th>Game</th><th>Round</th><th>Score</th><th>Pts/Kills</th><th>Rating</th><th>Result</th></tr></thead>
              <tbody>${data.matches
                .map(
                  (m) => `<tr>
                  <td>${esc(fmtDate(m.scheduled_time))}</td>
                  <td>${esc(m.tournament_name)}</td>
                  <td>${esc(m.game_title)}</td>
                  <td>${esc(m.round_name)}</td>
                  <td>${m.score}</td>
                  <td>${m.kills_or_points}</td>
                  <td>${m.performance_rating}</td>
                  <td><span class="pill ${m.is_winner ? 'ok' : 'bad'}">${m.is_winner ? 'WIN' : 'LOSS'}</span></td>
                </tr>`
                )
                .join('')}</tbody>
            </table>`
          : '<p class="muted" style="padding:10px;">No team matches played yet.</p>'
      }</div>`;
    const card = document.getElementById('teamCareerCard');
    card.classList.remove('hidden');
    card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } catch (err) {
    showToast(err.message, true);
  }
};

document.getElementById('teamForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = Object.fromEntries(new FormData(e.target).entries());
  try {
    await api('/api/teams', { method: 'POST', body: JSON.stringify(payload) });
    e.target.reset();
    showToast(`Team "${payload.team_name}" created with captain membership.`);
    loadTeamsSection();
  } catch (err) {
    showToast(err.message, true);
  }
});

document.getElementById('memberForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target).entries());
  try {
    await api(`/api/teams/${data.team_id}/members`, {
      method: 'POST',
      body: JSON.stringify({ player_id: data.player_id, member_role: data.member_role })
    });
    e.target.reset();
    showToast('Player assigned to team roster.');
    loadTeamsSection();
  } catch (err) {
    showToast(err.message, true);
  }
});

// ----------------------------------------------------------------------------
// 4. TOURNAMENTS & REGISTRATIONS
// ----------------------------------------------------------------------------
async function loadTournamentsSection() {
  const status = document.getElementById('tourStatusFilter').value;
  const format = document.getElementById('tourFormatFilter').value;
  const game_id = document.getElementById('tourGameFilter').value;
  const qs = new URLSearchParams({ status, format, game_id }).toString();

  try {
    const [tours, games, teams, players] = await Promise.all([
      api(`/api/tournaments?${qs}`),
      api('/api/games'),
      api('/api/teams'),
      api('/api/players?status=ACTIVE')
    ]);

    const gameFilterSel = document.getElementById('tourGameFilter');
    gameFilterSel.innerHTML =
      '<option value="">All Games</option>' +
      games.map((g) => `<option value="${g.game_id}">${esc(g.title)}</option>`).join('');
    gameFilterSel.value = game_id;

    document.getElementById('tourGameSelect').innerHTML = games
      .map((g) => `<option value="${g.game_id}">${esc(g.title)} (${esc(g.category_name)})</option>`)
      .join('');
    document.getElementById('regTourSelect').innerHTML = tours
      .map((t) => `<option value="${t.tournament_id}">${esc(t.tournament_name)} [${esc(t.format_type)}]</option>`)
      .join('');
    document.getElementById('regTeamSelect').innerHTML =
      '<option value="">-- Team (for TEAM format) --</option>' +
      teams.map((t) => `<option value="${t.team_id}">[${esc(t.team_tag)}] ${esc(t.team_name)}</option>`).join('');
    document.getElementById('regPlayerSelect').innerHTML =
      '<option value="">-- Solo Player (for SOLO format) --</option>' +
      players.map((p) => `<option value="${p.player_id}">${esc(p.gamertag)}</option>`).join('');

    document.getElementById('tournamentsTable').innerHTML = `
      <table>
        <thead><tr><th>Tournament</th><th>Game</th><th>Format</th><th>Bracket</th><th>Start</th><th>Entries</th><th>Prize Pool</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>
          ${tours
            .map(
              (tr) => `<tr>
              <td><strong>${esc(tr.tournament_name)}</strong></td>
              <td>${esc(tr.game_title)}</td>
              <td><span class="pill">${esc(tr.format_type)}</span></td>
              <td>${esc(tr.bracket_type)}</td>
              <td>${esc(fmtDate(tr.start_date))}</td>
              <td>${tr.confirmed_entries} / ${tr.max_participants}</td>
              <td>${fmtMoney(tr.total_prize_pool)}</td>
              <td>
                <select class="btn-small" onchange="updateTournamentStatus(${tr.tournament_id}, this.value)">
                  ${['UPCOMING', 'REGISTRATION_OPEN', 'ONGOING', 'COMPLETED', 'CANCELLED']
                    .map((st) => `<option value="${st}" ${tr.status === st ? 'selected' : ''}>${st}</option>`)
                    .join('')}
                </select>
              </td>
              <td><button class="btn-small" onclick="loadTourRegistrations(${tr.tournament_id}, '${esc(tr.tournament_name)}')">Entries</button></td>
            </tr>`
            )
            .join('')}
        </tbody>
      </table>`;
  } catch (err) {
    showToast(err.message, true);
  }
}

window.updateTournamentStatus = async (tourId, status) => {
  try {
    await api(`/api/tournaments/${tourId}`, { method: 'PUT', body: JSON.stringify({ status }) });
    showToast(`Tournament #${tourId} status updated to ${status}.`);
    loadTournamentsSection();
  } catch (err) {
    showToast(err.message, true);
  }
};

document.getElementById('tourFilterBtn').addEventListener('click', loadTournamentsSection);

document.getElementById('tournamentForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = Object.fromEntries(new FormData(e.target).entries());
  payload.start_date = payload.start_date.replace('T', ' ') + ':00';
  payload.end_date = payload.end_date.replace('T', ' ') + ':00';
  try {
    await api('/api/tournaments', { method: 'POST', body: JSON.stringify(payload) });
    e.target.reset();
    showToast(`Tournament "${payload.tournament_name}" created.`);
    loadTournamentsSection();
  } catch (err) {
    showToast(err.message, true);
  }
});

document.getElementById('regForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(e.target).entries());
  try {
    await api(`/api/tournaments/${d.tournament_id}/registrations`, {
      method: 'POST',
      body: JSON.stringify({
        team_id: d.team_id || null,
        player_id: d.player_id || null,
        seed_number: d.seed_number || null
      })
    });
    showToast('Registration confirmed in MySQL.');
    loadTournamentsSection();
    loadTourRegistrations(d.tournament_id, 'Selected Tournament');
  } catch (err) {
    showToast(err.message, true);
  }
});

window.loadTourRegistrations = async (tournamentId, name) => {
  document.getElementById('regListTitle').textContent = `Registrations: ${name}`;
  try {
    const regs = await api(`/api/tournaments/${tournamentId}/registrations`);
    document.getElementById('registrationsTable').innerHTML = regs.length
      ? `<table>
          <thead><tr><th>Reg ID</th><th>Participant</th><th>Seed</th><th>Status</th><th>Payment</th><th>Actions</th></tr></thead>
          <tbody>${regs
            .map(
              (r) => `<tr>
              <td>#${r.registration_id}</td>
              <td><strong>${esc(r.participant_name)}</strong></td>
              <td>${r.seed_number ?? '—'}</td>
              <td><span class="pill ${r.registration_status === 'CONFIRMED' ? 'ok' : 'warn'}">${esc(r.registration_status)}</span></td>
              <td>${esc(r.payment_status)}</td>
              <td>
                <button class="btn-small" onclick="toggleRegStatus(${r.registration_id}, '${r.registration_status}', ${tournamentId}, '${esc(name)}')">Toggle Status</button>
                <button class="btn-small btn-danger" onclick="deleteRegistration(${r.registration_id}, ${tournamentId}, '${esc(name)}')">Remove</button>
              </td>
            </tr>`
            )
            .join('')}</tbody>
        </table>`
      : '<p class="muted">No registrations yet for this tournament.</p>';
  } catch (err) {
    showToast(err.message, true);
  }
};

window.toggleRegStatus = async (regId, current, tourId, name) => {
  const next = current === 'CONFIRMED' ? 'WITHDRAWN' : 'CONFIRMED';
  try {
    await api(`/api/registrations/${regId}`, { method: 'PUT', body: JSON.stringify({ registration_status: next }) });
    showToast(`Registration #${regId} set to ${next}.`);
    loadTourRegistrations(tourId, name);
  } catch (err) {
    showToast(err.message, true);
  }
};

window.deleteRegistration = async (regId, tourId, name) => {
  try {
    await api(`/api/registrations/${regId}`, { method: 'DELETE' });
    showToast(`Registration #${regId} deleted.`);
    loadTourRegistrations(tourId, name);
    loadTournamentsSection();
  } catch (err) {
    showToast(err.message, true);
  }
};

// ----------------------------------------------------------------------------
// 5. MATCHES & ACID TRANSACTION RESULT RECORDING
// ----------------------------------------------------------------------------
let cachedMatches = [];

async function loadMatchesSection() {
  const status = document.getElementById('matchStatusFilter').value;
  const tournament_id = document.getElementById('matchTourFilter').value;
  const qs = new URLSearchParams({ status, tournament_id }).toString();
  try {
    const [matches, tours] = await Promise.all([api(`/api/matches?${qs}`), api('/api/tournaments')]);
    cachedMatches = matches;

    const matchTourFilter = document.getElementById('matchTourFilter');
    matchTourFilter.innerHTML =
      '<option value="">All Tournaments</option>' +
      tours.map((t) => `<option value="${t.tournament_id}">${esc(t.tournament_name)}</option>`).join('');
    matchTourFilter.value = tournament_id;

    document.getElementById('matchTourSelect').innerHTML = tours
      .map((t) => `<option value="${t.tournament_id}">${esc(t.tournament_name)}</option>`)
      .join('');

    const scheduled = matches.filter((m) => m.match_status !== 'COMPLETED' && m.match_status !== 'CANCELLED');
    document.getElementById('resultMatchSelect').innerHTML = scheduled.length
      ? scheduled.map((m) => `<option value="${m.match_id}" data-tour="${m.tournament_id}">#${m.match_id}: ${esc(m.tournament_name)} — ${esc(m.round_name)}</option>`).join('')
      : '<option value="">No scheduled matches pending</option>';

    if (scheduled.length) {
      await populateMatchRegistrations(scheduled[0].tournament_id);
    } else {
      document.getElementById('sideARegSelect').innerHTML = '<option value="">N/A</option>';
      document.getElementById('sideBRegSelect').innerHTML = '<option value="">N/A</option>';
    }

    document.getElementById('matchesTable').innerHTML = `
      <table>
        <thead><tr><th>ID</th><th>Tournament</th><th>Round</th><th>Side A</th><th>Score</th><th>Side B</th><th>Scheduled</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>
          ${matches
            .map(
              (m) => `<tr>
              <td>#${m.match_id}</td>
              <td>${esc(m.tournament_name)}</td>
              <td>${esc(m.round_name)}</td>
              <td>${m.side_a_winner ? `<strong>${esc(m.side_a_name)} (W)</strong>` : esc(m.side_a_name || 'TBD')}</td>
              <td><strong>${m.side_a_score ?? '—'} : ${m.side_b_score ?? '—'}</strong></td>
              <td>${m.side_b_winner ? `<strong>${esc(m.side_b_name)} (W)</strong>` : esc(m.side_b_name || 'TBD')}</td>
              <td>${esc(fmtDate(m.scheduled_time))}</td>
              <td><span class="pill ${m.match_status === 'COMPLETED' ? 'ok' : m.match_status === 'CANCELLED' ? 'bad' : 'warn'}">${esc(m.match_status)}</span></td>
              <td>${
                m.match_status !== 'COMPLETED'
                  ? `<button class="btn-small" onclick="setMatchStatus(${m.match_id}, 'LIVE')">Live</button>
                     <button class="btn-small" onclick="setMatchStatus(${m.match_id}, 'FORFEIT')">Forfeit</button>
                     <button class="btn-small btn-danger" onclick="deleteMatch(${m.match_id})">Delete</button>`
                  : 'Settled'
              }</td>
            </tr>`
            )
            .join('')}
        </tbody>
      </table>`;
  } catch (err) {
    showToast(err.message, true);
  }
}

window.setMatchStatus = async (matchId, match_status) => {
  try {
    await api(`/api/matches/${matchId}`, { method: 'PUT', body: JSON.stringify({ match_status }) });
    showToast(`Match #${matchId} marked ${match_status}.`);
    loadMatchesSection();
  } catch (err) {
    showToast(err.message, true);
  }
};

window.deleteMatch = async (matchId) => {
  if (!confirm(`Delete unplayed match #${matchId}?`)) return;
  try {
    await api(`/api/matches/${matchId}`, { method: 'DELETE' });
    showToast(`Match #${matchId} deleted.`);
    loadMatchesSection();
  } catch (err) {
    showToast(err.message, true);
  }
};

async function populateMatchRegistrations(tournamentId) {
  try {
    const regs = await api(`/api/tournaments/${tournamentId}/registrations`);
    const confirmed = regs.filter((r) => r.registration_status === 'CONFIRMED');
    const opts = confirmed
      .map((r) => `<option value="${r.registration_id}">Reg #${r.registration_id}: ${esc(r.participant_name)}</option>`)
      .join('');
    document.getElementById('sideARegSelect').innerHTML = opts || '<option value="">No confirmed entries</option>';
    document.getElementById('sideBRegSelect').innerHTML = opts || '<option value="">No confirmed entries</option>';
    if (confirmed.length > 1) {
      document.getElementById('sideBRegSelect').selectedIndex = 1;
    }
  } catch (err) {
    showToast(err.message, true);
  }
}

document.getElementById('resultMatchSelect').addEventListener('change', (e) => {
  const opt = e.target.selectedOptions[0];
  if (opt && opt.dataset.tour) {
    populateMatchRegistrations(opt.dataset.tour);
  }
});

document.getElementById('matchFilterBtn').addEventListener('click', loadMatchesSection);

document.getElementById('matchForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(e.target).entries());
  d.scheduled_time = d.scheduled_time.replace('T', ' ') + ':00';
  try {
    await api('/api/matches', { method: 'POST', body: JSON.stringify(d) });
    e.target.reset();
    showToast('Match scheduled in MySQL.');
    loadMatchesSection();
  } catch (err) {
    showToast(err.message, true);
  }
});

document.getElementById('resultForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(e.target).entries());
  if (!d.match_id) return showToast('No pending match selected.', true);
  try {
    await api(`/api/matches/${d.match_id}/record-result`, {
      method: 'POST',
      body: JSON.stringify(d)
    });
    showToast(`ACID Transaction committed for Match #${d.match_id}! Ratings & standings updated.`);
    loadMatchesSection();
  } catch (err) {
    showToast(err.message, true);
  }
});

let cachedReports = { standings: [], teamLeaderboard: [], playerLeaderboard: [] };

function downloadCsv(rows, filename) {
  if (!rows || !rows.length) {
    return showToast('No rows available to export.', true);
  }
  const cols = Object.keys(rows[0]);
  const escapeCsv = (v) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [cols.join(','), ...rows.map((r) => cols.map((c) => escapeCsv(r[c])).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ----------------------------------------------------------------------------
// 6. LEADERBOARDS, STANDINGS, PRIZES & PERFORMANCE HISTORY
// ----------------------------------------------------------------------------
async function loadLeaderboards() {
  const tourFilterEl = document.getElementById('standingsTourFilter');
  const selectedTourId = tourFilterEl ? tourFilterEl.value : '';
  const qs = selectedTourId ? `?tournament_id=${encodeURIComponent(selectedTourId)}` : '';

  try {
    const [data, tours] = await Promise.all([api(`/api/reports/leaderboards${qs}`), api('/api/tournaments')]);
    cachedReports = data;

    if (tourFilterEl) {
      tourFilterEl.innerHTML =
        '<option value="">All Tournaments</option>' +
        tours.map((t) => `<option value="${t.tournament_id}">${esc(t.tournament_name)}</option>`).join('');
      tourFilterEl.value = selectedTourId;
    }

    const prizeTourSel = document.getElementById('prizeTourSelect');
    if (prizeTourSel) {
      prizeTourSel.innerHTML = tours.map((t) => `<option value="${t.tournament_id}">${esc(t.tournament_name)}</option>`).join('');
    }

    document.getElementById('standingsTable').innerHTML = data.standings.length
      ? `<table>
          <thead><tr><th>Tournament</th><th>Participant</th><th>Tag</th><th>Seed</th><th>Played</th><th>Wins</th><th>Losses</th><th>Score</th><th>Avg Rating</th><th>Prize</th></tr></thead>
          <tbody>${data.standings
            .map(
              (s) => `<tr>
              <td>${esc(s.tournament_name)}</td>
              <td><strong>${esc(s.participant_name)}</strong></td>
              <td><span class="pill">${esc(s.participant_tag)}</span></td>
              <td>${s.seed_number ?? '—'}</td>
              <td>${s.matches_played}</td>
              <td><strong>${s.wins}</strong></td>
              <td>${s.losses}</td>
              <td>${s.cumulative_score}</td>
              <td>${s.avg_rating}</td>
              <td>${s.prize_awarded > 0 ? `<strong>${fmtMoney(s.prize_awarded)}</strong>` : '—'}</td>
            </tr>`
            )
            .join('')}</tbody>
        </table>`
      : '<p class="muted">No standings records found.</p>';

    document.getElementById('teamLeaderboardTable').innerHTML = `
      <table>
        <thead><tr><th>Rank</th><th>Tag</th><th>Team</th><th>Captain</th><th>Events</th><th>Played</th><th>Won</th><th>Win %</th><th>Avg Perf</th><th>Prizes Won</th></tr></thead>
        <tbody>${data.teamLeaderboard
          .map(
            (t) => `<tr>
            <td><strong>#${t.team_rank}</strong></td>
            <td><span class="pill warn">${esc(t.team_tag)}</span></td>
            <td><strong>${esc(t.team_name)}</strong></td>
            <td>${esc(t.captain_gamertag)}</td>
            <td>${t.tournaments_entered}</td>
            <td>${t.matches_played}</td>
            <td>${t.matches_won}</td>
            <td>${t.win_rate_pct}%</td>
            <td>${t.avg_performance_rating}</td>
            <td><strong>${fmtMoney(t.total_prize_won)}</strong></td>
          </tr>`
          )
          .join('')}</tbody>
      </table>`;

    document.getElementById('playerLeaderboardTable').innerHTML = `
      <table>
        <thead><tr><th>Rank</th><th>Gamertag</th><th>Country</th><th>Role</th><th>Skill Rating</th><th>Solo Events</th><th>Solo Wins</th><th>Avg Perf</th><th>Solo Prizes</th></tr></thead>
        <tbody>${data.playerLeaderboard
          .map(
            (p) => `<tr>
            <td><strong>#${p.global_rank}</strong></td>
            <td><strong>${esc(p.gamertag)}</strong></td>
            <td>${esc(p.country)}</td>
            <td>${esc(p.primary_role)}</td>
            <td><strong>${p.skill_rating}</strong></td>
            <td>${p.solo_tournaments_entered}</td>
            <td>${p.solo_wins}</td>
            <td>${p.avg_performance_rating}</td>
            <td>${fmtMoney(p.total_solo_prizes)}</td>
          </tr>`
          )
          .join('')}</tbody>
      </table>`;

    document.getElementById('prizesTable').innerHTML = `
      <table>
        <thead><tr><th>Tournament</th><th>Rank</th><th>Reward Title</th><th>Prize Amount</th><th>Recipient</th><th>Status</th><th>Action</th></tr></thead>
        <tbody>${data.prizes
          .map(
            (pr) => `<tr>
            <td>${esc(pr.tournament_name)}</td>
            <td>${esc(pr.placement_label)}</td>
            <td>${esc(pr.reward_title)}</td>
            <td><strong>${fmtMoney(pr.prize_amount)}</strong></td>
            <td>${esc(pr.recipient_name || 'Pending Winner')}</td>
            <td><span class="pill ${pr.payout_status === 'AWARDED' ? 'ok' : 'warn'}">${esc(pr.payout_status)}</span></td>
            <td>${
              pr.payout_status !== 'AWARDED'
                ? `<button class="btn-small" onclick="promptAwardPrize(${pr.reward_id}, ${pr.tournament_id}, '${esc(pr.placement_label)}')">Award Prize</button>`
                : 'Paid'
            }</td>
          </tr>`
          )
          .join('')}</tbody>
      </table>`;

    document.getElementById('historyTable').innerHTML = `
      <table>
        <thead><tr><th>Date</th><th>Tournament</th><th>Game</th><th>Round</th><th>Mode</th><th>Participant</th><th>Score</th><th>Pts/Kills</th><th>Rating</th><th>Outcome</th></tr></thead>
        <tbody>${data.history
          .map(
            (h) => `<tr>
            <td>${esc(fmtDate(h.scheduled_time))}</td>
            <td>${esc(h.tournament_name)}</td>
            <td>${esc(h.game_title)}</td>
            <td>${esc(h.round_name)}</td>
            <td>${esc(h.entry_type)}</td>
            <td><strong>${esc(h.participant_name)}</strong></td>
            <td>${h.score}</td>
            <td>${h.kills_or_points}</td>
            <td>${h.performance_rating}</td>
            <td><span class="pill ${h.is_winner ? 'ok' : 'bad'}">${h.is_winner ? 'WIN' : 'LOSS'}</span></td>
          </tr>`
          )
          .join('')}</tbody>
      </table>`;
  } catch (err) {
    showToast(err.message, true);
  }
}

document.getElementById('standingsTourFilter').addEventListener('change', loadLeaderboards);

document.getElementById('exportStandingsCsv').addEventListener('click', () => {
  downloadCsv(cachedReports.standings, 'tournament_standings.csv');
});
document.getElementById('exportTeamsCsv').addEventListener('click', () => {
  downloadCsv(cachedReports.teamLeaderboard, 'team_leaderboard.csv');
});
document.getElementById('exportPlayersCsv').addEventListener('click', () => {
  downloadCsv(cachedReports.playerLeaderboard, 'player_leaderboard.csv');
});

document.getElementById('prizeTierForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = Object.fromEntries(new FormData(e.target).entries());
  try {
    await api('/api/prizes', { method: 'POST', body: JSON.stringify(payload) });
    e.target.reset();
    showToast(`Added ${payload.placement_label} prize tier.`);
    loadLeaderboards();
  } catch (err) {
    showToast(err.message, true);
  }
});

window.promptAwardPrize = async (rewardId, tournamentId, label) => {
  try {
    const regs = await api(`/api/tournaments/${tournamentId}/registrations`);
    const confirmed = regs.filter((r) => r.registration_status === 'CONFIRMED');
    if (!confirmed.length) {
      return showToast('No CONFIRMED registrations in this tournament yet.', true);
    }
    const choices = confirmed.map((r) => `${r.registration_id}: ${r.participant_name}`).join('\n');
    const picked = prompt(`Award ${label} — enter Registration ID:\n${choices}`, confirmed[0].registration_id);
    if (picked === null || !picked.trim()) return;
    await api(`/api/prizes/${rewardId}/award`, {
      method: 'POST',
      body: JSON.stringify({ recipient_registration_id: Number(picked) })
    });
    showToast(`Awarded ${label} to Registration #${picked}.`);
    loadLeaderboards();
  } catch (err) {
    showToast(err.message, true);
  }
};

// ----------------------------------------------------------------------------
// 7. SQL QUERY INSPECTOR
// ----------------------------------------------------------------------------
let queriesLoaded = false;

async function loadSqlInspector() {
  if (queriesLoaded) return;
  try {
    const list = await api('/api/queries');
    const container = document.getElementById('sqlButtons');
    container.innerHTML = list
      .map((q) => `<button class="btn-small" data-qkey="${esc(q.key)}">${esc(q.label)}</button>`)
      .join('');

    container.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => runInspectorQuery(btn.dataset.qkey));
    });
    queriesLoaded = true;
    if (list.length) runInspectorQuery(list[0].key);
  } catch (err) {
    showToast(err.message, true);
  }
}

async function runInspectorQuery(key) {
  try {
    const res = await api(`/api/queries/${key}/run`, { method: 'POST' });
    renderSqlOutput(res);
  } catch (err) {
    showToast(err.message, true);
  }
}

function renderSqlOutput(res) {
  document.getElementById('sqlPreview').textContent = res.sql;
  document.getElementById('sqlMeta').textContent = `${res.label} — ${res.rowCount} row(s) returned in ${res.durationMs} ms.`;

  if (!res.rows.length) {
    document.getElementById('sqlResultTable').innerHTML = '<p class="muted">0 rows returned.</p>';
    return;
  }
  const cols = Object.keys(res.rows[0]);
  document.getElementById('sqlResultTable').innerHTML = `
    <table>
      <thead><tr>${cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead>
      <tbody>
        ${res.rows
          .map(
            (row) => `<tr>${cols.map((c) => `<td>${esc(row[c])}</td>`).join('')}</tr>`
          )
          .join('')}
      </tbody>
    </table>`;
}

document.getElementById('rollbackDemoBtn').addEventListener('click', async () => {
  try {
    const res = await api('/api/queries/rollback-demo', { method: 'POST' });
    renderSqlOutput(res);
    showToast('ACID Rollback verified: 0 rows persisted.');
  } catch (err) {
    showToast(err.message, true);
  }
});

// Boot
checkHealth();
loadOverview();
