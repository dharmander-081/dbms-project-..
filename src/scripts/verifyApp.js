const { spawn } = require('child_process');
const path = require('path');

async function runVerification() {
  const serverPath = path.resolve(__dirname, '../server.js');
  const server = spawn(process.execPath, [serverPath], {
    stdio: ['ignore', 'pipe', 'pipe']
  });

  server.stdout.on('data', (d) => process.stdout.write(`[server] ${d}`));
  server.stderr.on('data', (d) => process.stderr.write(`[server-err] ${d}`));

  const waitReady = () =>
    new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Server startup timeout')), 8000);
      const poll = setInterval(async () => {
        try {
          const r = await fetch('http://127.0.0.1:3000/api/health');
          if (r.ok) {
            clearInterval(poll);
            clearTimeout(timeout);
            resolve();
          }
        } catch (_e) {
          // keep waiting
        }
      }, 250);
    });

  const check = async (route, opts) => {
    const r = await fetch(`http://127.0.0.1:3000${route}`, opts);
    const text = await r.text();
    if (!r.ok) throw new Error(`${route} -> ${r.status}: ${text}`);
    return JSON.parse(text);
  };

  try {
    await waitReady();

    const h = await check('/api/health');
    console.log('HEALTH:', h.ok, h.mysqlVersion, h.activeDb, h.objectCount);

    const ov = await check('/api/overview');
    console.log('OVERVIEW:', JSON.stringify(ov.counts));

    // Games CRUD & Category lookup
    const cats = await check('/api/categories');
    const createdGame = await check('/api/games', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        category_id: cats[0].category_id,
        title: 'Temp Arena Test',
        publisher: 'Test Studio',
        release_year: 2025,
        team_size_required: 5,
        platform: 'PC'
      })
    });
    await check(`/api/games/${createdGame.game_id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ platform: 'PC / Console' })
    });
    await check(`/api/games/${createdGame.game_id}`, { method: 'DELETE' });
    console.log('GAMES CRUD:', cats.length, 'categories, game add/edit/delete OK');

    // Players CRUD
    const created = await check('/api/players', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        gamertag: 'TestMaster',
        full_name: 'Test Player',
        email: 'test@guild.nl',
        country: 'Netherlands',
        primary_role: 'Support',
        skill_rating: 2000
      })
    });
    await check(`/api/players/${created.player_id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ skill_rating: 2050 })
    });
    await check(`/api/players/${created.player_id}`, { method: 'DELETE' });
    console.log('PLAYERS CRUD: OK');

    // Teams & Rosters
    const teams = await check('/api/teams');
    const members = await check('/api/teams/1/members');
    console.log('TEAMS & ROSTER:', teams.length, 'teams,', members.length, 'members on team 1');

    // Tournaments & Registrations
    const tours = await check('/api/tournaments');
    const regs = await check('/api/tournaments/1/registrations');
    console.log('TOURNAMENTS & REGS:', tours.length, 'tournaments,', regs.length, 'regs on tour 1');

    // ACID Transaction
    const tx = await check('/api/matches/9/record-result', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        side_a_reg_id: 9,
        side_a_score: 1,
        side_a_points: 20,
        side_a_rating: 88.5,
        side_b_reg_id: 11,
        side_b_score: 0,
        side_b_points: 12,
        side_b_rating: 75.0,
        winner_side: 'SIDE_A'
      })
    });
    console.log('ACID TX:', JSON.stringify(tx));

    // Leaderboards & Views
    const lb = await check('/api/reports/leaderboards');
    console.log(
      'LEADERBOARDS:',
      lb.teamLeaderboard.length,
      'teams,',
      lb.playerLeaderboard.length,
      'players,',
      lb.prizes.length,
      'prizes'
    );

    // Career History Drill-Downs
    const ph = await check('/api/players/1/history');
    const th = await check('/api/teams/1/history');
    console.log('CAREER HISTORIES:', ph.matches.length, 'player matches,', th.matches.length, 'team matches');

    // Lifecycle Status & Prize Awarding
    await check('/api/tournaments/4', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'ONGOING' })
    });
    await check('/api/matches/10', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ match_status: 'LIVE' })
    });
    const newPrize = await check('/api/prizes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tournament_id: 4,
        placement_rank: 3,
        placement_label: '3rd Place',
        prize_amount: 1000,
        reward_title: 'Ladder Bronze Medal'
      })
    });
    await check(`/api/prizes/${newPrize.reward_id}/award`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recipient_registration_id: 14 })
    });
    console.log('LIFECYCLE & PRIZE AWARDING: OK');

    // SQL Inspector (19 curated queries + Rollback Demo)
    const qList = await check('/api/queries');
    const q = await check('/api/queries/q08_scoreboard/run', { method: 'POST' });
    const rb = await check('/api/queries/rollback-demo', { method: 'POST' });
    console.log('SQL INSPECTOR:', qList.length, 'queries, Q08:', q.rowCount, 'rows, ROLLBACK:', rb.rows[0].atomicity_verified);

    // Frontend HTML
    const html = await fetch('http://127.0.0.1:3000/');
    if (!html.ok) throw new Error('Frontend HTML failed');
    console.log('FRONTEND HTML:', html.status);
  } finally {
    server.kill('SIGTERM');
  }
}

runVerification()
  .then(() => {
    console.log('ALL END-TO-END CHECKS PASSED.');
    process.exit(0);
  })
  .catch((err) => {
    console.error('VERIFICATION FAILED:', err.message);
    process.exit(1);
  });
