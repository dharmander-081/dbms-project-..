const express = require('express');
const path = require('path');
const { pool } = require('./db');

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(express.json());
app.use(express.static(path.resolve(__dirname, '../public')));

// Helper to handle common MySQL constraint errors cleanly
function handleDbError(res, err) {
  console.error('MySQL Error:', err.code || err.message);
  if (err.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({ error: `Duplicate record violates UNIQUE constraint: ${err.sqlMessage}` });
  }
  if (err.code === 'ER_ROW_IS_REFERENCED_2' || err.code === 'ER_NO_REFERENCED_ROW_2') {
    return res.status(409).json({
      error: 'Referential integrity constraint: record is referenced by or missing a related parent/child record.'
    });
  }
  if (err.code === 'ER_CHECK_CONSTRAINT_VIOLATED') {
    return res.status(400).json({ error: `CHECK constraint violated: ${err.sqlMessage}` });
  }
  return res.status(500).json({ error: err.message || 'Database error' });
}

// ----------------------------------------------------------------------------
// Health & Overview
// ----------------------------------------------------------------------------
app.get('/api/health', async (_req, res) => {
  try {
    const [[ver]] = await pool.query('SELECT VERSION() AS mysqlVersion, DATABASE() AS activeDb');
    const [tables] = await pool.query('SHOW FULL TABLES');
    res.json({ ok: true, ...ver, objectCount: tables.length });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get('/api/overview', async (_req, res) => {
  try {
    const [[counts]] = await pool.query(`
      SELECT
        (SELECT COUNT(*) FROM players WHERE account_status = 'ACTIVE') AS activePlayers,
        (SELECT COUNT(*) FROM teams WHERE team_status = 'ACTIVE') AS activeTeams,
        (SELECT COUNT(*) FROM games) AS totalGames,
        (SELECT COUNT(*) FROM tournaments) AS totalTournaments,
        (SELECT COUNT(*) FROM matches WHERE match_status = 'COMPLETED') AS completedMatches,
        (SELECT COUNT(*) FROM matches WHERE match_status = 'SCHEDULED') AS scheduledMatches,
        (SELECT COALESCE(SUM(total_prize_pool), 0) FROM tournaments WHERE status <> 'CANCELLED') AS combinedPrizePool
    `);

    const [upcomingMatches] = await pool.query(`
      SELECT m.match_id, tr.tournament_name, g.title AS game_title, m.round_name,
             m.scheduled_time, m.match_status
      FROM matches m
      JOIN tournaments tr ON m.tournament_id = tr.tournament_id
      JOIN games g ON tr.game_id = g.game_id
      WHERE m.match_status IN ('SCHEDULED', 'LIVE')
      ORDER BY m.scheduled_time ASC
      LIMIT 6
    `);

    const [recentWinners] = await pool.query(`
      SELECT tr.tournament_name, pr.placement_label, pr.reward_title, pr.prize_amount,
             COALESCE(t.team_name, p.gamertag) AS winner_name, pr.awarded_at
      FROM prize_rewards pr
      JOIN tournaments tr ON pr.tournament_id = tr.tournament_id
      JOIN registrations r ON pr.recipient_registration_id = r.registration_id
      LEFT JOIN teams t ON r.team_id = t.team_id
      LEFT JOIN players p ON r.player_id = p.player_id
      WHERE pr.payout_status = 'AWARDED'
      ORDER BY pr.awarded_at DESC, pr.placement_rank ASC
      LIMIT 6
    `);

    res.json({ counts, upcomingMatches, recentWinners });
  } catch (err) {
    handleDbError(res, err);
  }
});

// ----------------------------------------------------------------------------
// Categories & Games
// ----------------------------------------------------------------------------
app.get('/api/categories', async (_req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM game_categories ORDER BY category_name ASC');
    res.json(rows);
  } catch (err) {
    handleDbError(res, err);
  }
});

app.post('/api/categories', async (req, res) => {
  const { category_name, genre_focus, description } = req.body;
  if (!category_name || !genre_focus || !description) {
    return res.status(400).json({ error: 'Category name, genre focus, and description are required.' });
  }
  try {
    const [result] = await pool.query(
      'INSERT INTO game_categories (category_name, genre_focus, description) VALUES (?, ?, ?)',
      [category_name.trim(), genre_focus.trim(), description.trim()]
    );
    res.status(201).json({ category_id: result.insertId });
  } catch (err) {
    handleDbError(res, err);
  }
});

app.get('/api/games', async (req, res) => {
  const { search = '', category_id = '' } = req.query;
  const conditions = [];
  const params = [];

  if (search.trim()) {
    conditions.push('(g.title LIKE ? OR g.publisher LIKE ? OR g.platform LIKE ?)');
    const like = `%${search.trim()}%`;
    params.push(like, like, like);
  }
  if (category_id.trim()) {
    conditions.push('g.category_id = ?');
    params.push(Number(category_id));
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  try {
    const [rows] = await pool.query(
      `SELECT g.*, gc.category_name, gc.genre_focus,
              COUNT(tr.tournament_id) AS tournament_count
       FROM games g
       JOIN game_categories gc ON g.category_id = gc.category_id
       LEFT JOIN tournaments tr ON tr.game_id = g.game_id
       ${whereClause}
       GROUP BY g.game_id, g.category_id, g.title, g.publisher, g.release_year,
                g.team_size_required, g.platform, gc.category_name, gc.genre_focus
       ORDER BY g.title ASC`,
      params
    );
    res.json(rows);
  } catch (err) {
    handleDbError(res, err);
  }
});

app.post('/api/games', async (req, res) => {
  const { category_id, title, publisher, release_year, team_size_required, platform } = req.body;
  if (!category_id || !title || !publisher || !release_year || !team_size_required) {
    return res.status(400).json({ error: 'All game fields are required.' });
  }
  try {
    const [result] = await pool.query(
      `INSERT INTO games (category_id, title, publisher, release_year, team_size_required, platform)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [Number(category_id), title.trim(), publisher.trim(), Number(release_year), Number(team_size_required), (platform || 'PC').trim()]
    );
    res.status(201).json({ game_id: result.insertId });
  } catch (err) {
    handleDbError(res, err);
  }
});

app.put('/api/games/:id', async (req, res) => {
  const { title, publisher, release_year, team_size_required, platform, category_id } = req.body;
  try {
    const [result] = await pool.query(
      `UPDATE games
       SET title = COALESCE(?, title),
           publisher = COALESCE(?, publisher),
           release_year = COALESCE(?, release_year),
           team_size_required = COALESCE(?, team_size_required),
           platform = COALESCE(?, platform),
           category_id = COALESCE(?, category_id)
       WHERE game_id = ?`,
      [
        title ? title.trim() : null,
        publisher ? publisher.trim() : null,
        release_year ? Number(release_year) : null,
        team_size_required ? Number(team_size_required) : null,
        platform ? platform.trim() : null,
        category_id ? Number(category_id) : null,
        Number(req.params.id)
      ]
    );
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Game not found.' });
    res.json({ updated: true });
  } catch (err) {
    handleDbError(res, err);
  }
});

app.delete('/api/games/:id', async (req, res) => {
  try {
    const [result] = await pool.query('DELETE FROM games WHERE game_id = ?', [Number(req.params.id)]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Game not found.' });
    res.json({ deleted: true });
  } catch (err) {
    handleDbError(res, err);
  }
});

// ----------------------------------------------------------------------------
// Players CRUD + Search/Filter
// ----------------------------------------------------------------------------
app.get('/api/players', async (req, res) => {
  const { search = '', country = '', status = '' } = req.query;
  const conditions = [];
  const params = [];

  if (search.trim()) {
    conditions.push('(p.gamertag LIKE ? OR p.full_name LIKE ? OR p.primary_role LIKE ?)');
    const like = `%${search.trim()}%`;
    params.push(like, like, like);
  }
  if (country.trim()) {
    conditions.push('p.country = ?');
    params.push(country.trim());
  }
  if (status.trim()) {
    conditions.push('p.account_status = ?');
    params.push(status.trim());
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  try {
    const [rows] = await pool.query(
      `SELECT p.*,
              (SELECT t.team_name FROM team_members tm JOIN teams t ON tm.team_id = t.team_id
               WHERE tm.player_id = p.player_id AND tm.is_active = TRUE LIMIT 1) AS active_team
       FROM players p
       ${whereClause}
       ORDER BY p.skill_rating DESC, p.gamertag ASC`,
      params
    );
    res.json(rows);
  } catch (err) {
    handleDbError(res, err);
  }
});

app.post('/api/players', async (req, res) => {
  const { gamertag, full_name, email, country, primary_role, skill_rating, joined_at } = req.body;
  if (!gamertag || !full_name || !email || !country || !primary_role) {
    return res.status(400).json({ error: 'Gamertag, full name, email, country, and primary role are required.' });
  }
  try {
    const [result] = await pool.query(
      `INSERT INTO players (gamertag, full_name, email, country, primary_role, skill_rating, joined_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        gamertag.trim(),
        full_name.trim(),
        email.trim(),
        country.trim(),
        primary_role.trim(),
        Number(skill_rating || 1200),
        joined_at || new Date().toISOString().slice(0, 10)
      ]
    );
    res.status(201).json({ player_id: result.insertId });
  } catch (err) {
    handleDbError(res, err);
  }
});

app.put('/api/players/:id', async (req, res) => {
  const { primary_role, skill_rating, account_status, country } = req.body;
  try {
    const [result] = await pool.query(
      `UPDATE players
       SET primary_role = COALESCE(?, primary_role),
           skill_rating = COALESCE(?, skill_rating),
           account_status = COALESCE(?, account_status),
           country = COALESCE(?, country)
       WHERE player_id = ?`,
      [
        primary_role ? primary_role.trim() : null,
        skill_rating !== undefined && skill_rating !== '' ? Number(skill_rating) : null,
        account_status || null,
        country ? country.trim() : null,
        Number(req.params.id)
      ]
    );
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Player not found.' });
    res.json({ updated: true });
  } catch (err) {
    handleDbError(res, err);
  }
});

app.delete('/api/players/:id', async (req, res) => {
  try {
    const [result] = await pool.query('DELETE FROM players WHERE player_id = ?', [Number(req.params.id)]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Player not found.' });
    res.json({ deleted: true });
  } catch (err) {
    handleDbError(res, err);
  }
});

app.get('/api/players/:id/history', async (req, res) => {
  const playerId = Number(req.params.id);
  try {
    const [[player]] = await pool.query('SELECT * FROM players WHERE player_id = ?', [playerId]);
    if (!player) return res.status(404).json({ error: 'Player not found.' });

    const [memberships] = await pool.query(
      `SELECT tm.*, t.team_name, t.team_tag
       FROM team_members tm
       JOIN teams t ON tm.team_id = t.team_id
       WHERE tm.player_id = ?
       ORDER BY tm.is_active DESC, tm.joined_on DESC`,
      [playerId]
    );

    const [matches] = await pool.query(
      `SELECT DISTINCT vh.*
       FROM vw_performance_history vh
       JOIN registrations r ON vh.registration_id = r.registration_id
       LEFT JOIN team_members tm ON tm.team_id = r.team_id AND tm.player_id = ?
       WHERE r.player_id = ?
          OR (tm.player_id = ? AND DATE(vh.scheduled_time) >= tm.joined_on AND (tm.left_on IS NULL OR DATE(vh.scheduled_time) <= tm.left_on))
       ORDER BY vh.scheduled_time DESC`,
      [playerId, playerId, playerId]
    );

    const [prizes] = await pool.query(
      `SELECT pr.*, tr.tournament_name
       FROM prize_rewards pr
       JOIN tournaments tr ON pr.tournament_id = tr.tournament_id
       JOIN registrations r ON pr.recipient_registration_id = r.registration_id
       WHERE r.player_id = ? AND pr.payout_status = 'AWARDED'
       ORDER BY pr.awarded_at DESC`,
      [playerId]
    );

    res.json({ player, memberships, matches, prizes });
  } catch (err) {
    handleDbError(res, err);
  }
});

// ----------------------------------------------------------------------------
// Teams & Roster Memberships
// ----------------------------------------------------------------------------
app.get('/api/teams', async (_req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT t.*, cap.gamertag AS captain_gamertag,
             COUNT(CASE WHEN tm.is_active = TRUE THEN 1 END) AS active_member_count
      FROM teams t
      JOIN players cap ON t.captain_id = cap.player_id
      LEFT JOIN team_members tm ON tm.team_id = t.team_id
      GROUP BY t.team_id, t.team_name, t.team_tag, t.captain_id, t.region,
               t.founded_date, t.team_status, cap.gamertag
      ORDER BY t.team_name ASC
    `);
    res.json(rows);
  } catch (err) {
    handleDbError(res, err);
  }
});

app.get('/api/teams/:id/members', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT tm.*, p.gamertag, p.full_name, p.country, p.skill_rating
       FROM team_members tm
       JOIN players p ON tm.player_id = p.player_id
       WHERE tm.team_id = ?
       ORDER BY tm.is_active DESC, tm.joined_on ASC`,
      [Number(req.params.id)]
    );
    res.json(rows);
  } catch (err) {
    handleDbError(res, err);
  }
});

app.get('/api/teams/:id/history', async (req, res) => {
  const teamId = Number(req.params.id);
  try {
    const [[team]] = await pool.query(
      `SELECT t.*, p.gamertag AS captain_gamertag
       FROM teams t JOIN players p ON t.captain_id = p.player_id
       WHERE t.team_id = ?`,
      [teamId]
    );
    if (!team) return res.status(404).json({ error: 'Team not found.' });

    const [matches] = await pool.query(
      `SELECT vh.*
       FROM vw_performance_history vh
       JOIN registrations r ON vh.registration_id = r.registration_id
       WHERE r.team_id = ?
       ORDER BY vh.scheduled_time DESC`,
      [teamId]
    );

    const [prizes] = await pool.query(
      `SELECT pr.*, tr.tournament_name
       FROM prize_rewards pr
       JOIN tournaments tr ON pr.tournament_id = tr.tournament_id
       JOIN registrations r ON pr.recipient_registration_id = r.registration_id
       WHERE r.team_id = ? AND pr.payout_status = 'AWARDED'
       ORDER BY pr.awarded_at DESC`,
      [teamId]
    );

    res.json({ team, matches, prizes });
  } catch (err) {
    handleDbError(res, err);
  }
});

app.post('/api/teams', async (req, res) => {
  const { team_name, team_tag, captain_id, region, founded_date } = req.body;
  if (!team_name || !team_tag || !captain_id || !region) {
    return res.status(400).json({ error: 'Team name, tag, captain, and region are required.' });
  }
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const joinDate = founded_date || new Date().toISOString().slice(0, 10);
    const [teamResult] = await conn.query(
      `INSERT INTO teams (team_name, team_tag, captain_id, region, founded_date)
       VALUES (?, ?, ?, ?, ?)`,
      [team_name.trim(), team_tag.trim().toUpperCase(), Number(captain_id), region.trim(), joinDate]
    );
    await conn.query(
      `INSERT INTO team_members (team_id, player_id, member_role, joined_on, is_active)
       VALUES (?, ?, 'Captain', ?, TRUE)`,
      [teamResult.insertId, Number(captain_id), joinDate]
    );
    await conn.commit();
    res.status(201).json({ team_id: teamResult.insertId });
  } catch (err) {
    await conn.rollback();
    handleDbError(res, err);
  } finally {
    conn.release();
  }
});

app.post('/api/teams/:id/members', async (req, res) => {
  const { player_id, member_role, joined_on } = req.body;
  if (!player_id || !member_role) {
    return res.status(400).json({ error: 'Player and member role are required.' });
  }
  try {
    const [result] = await pool.query(
      `INSERT INTO team_members (team_id, player_id, member_role, joined_on, is_active)
       VALUES (?, ?, ?, ?, TRUE)`,
      [Number(req.params.id), Number(player_id), member_role.trim(), joined_on || new Date().toISOString().slice(0, 10)]
    );
    res.status(201).json({ membership_id: result.insertId });
  } catch (err) {
    handleDbError(res, err);
  }
});

app.put('/api/team-members/:membershipId/deactivate', async (req, res) => {
  try {
    const [result] = await pool.query(
      `UPDATE team_members
       SET is_active = FALSE, left_on = CURDATE()
       WHERE membership_id = ? AND is_active = TRUE`,
      [Number(req.params.membershipId)]
    );
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Active membership not found.' });
    res.json({ updated: true });
  } catch (err) {
    handleDbError(res, err);
  }
});

// ----------------------------------------------------------------------------
// Tournaments & Registrations
// ----------------------------------------------------------------------------
app.get('/api/tournaments', async (req, res) => {
  const { status = '', format = '', game_id = '' } = req.query;
  const conditions = [];
  const params = [];

  if (status.trim()) {
    conditions.push('tr.status = ?');
    params.push(status.trim());
  }
  if (format.trim()) {
    conditions.push('tr.format_type = ?');
    params.push(format.trim());
  }
  if (game_id.trim()) {
    conditions.push('tr.game_id = ?');
    params.push(Number(game_id));
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  try {
    const [rows] = await pool.query(
      `SELECT tr.*, g.title AS game_title, gc.category_name,
              COUNT(DISTINCT CASE WHEN r.registration_status = 'CONFIRMED' THEN r.registration_id END) AS confirmed_entries
       FROM tournaments tr
       JOIN games g ON tr.game_id = g.game_id
       JOIN game_categories gc ON g.category_id = gc.category_id
       LEFT JOIN registrations r ON r.tournament_id = tr.tournament_id
       ${whereClause}
       GROUP BY tr.tournament_id, tr.game_id, tr.tournament_name, tr.format_type, tr.bracket_type,
                tr.venue_or_region, tr.start_date, tr.end_date, tr.max_participants, tr.entry_fee,
                tr.total_prize_pool, tr.status, g.title, gc.category_name
       ORDER BY tr.start_date DESC`,
      params
    );
    res.json(rows);
  } catch (err) {
    handleDbError(res, err);
  }
});

app.post('/api/tournaments', async (req, res) => {
  const {
    game_id, tournament_name, format_type, bracket_type,
    venue_or_region, start_date, end_date, max_participants, entry_fee, total_prize_pool, status
  } = req.body;
  if (!game_id || !tournament_name || !format_type || !venue_or_region || !start_date || !end_date) {
    return res.status(400).json({ error: 'Missing required tournament fields.' });
  }
  try {
    const [result] = await pool.query(
      `INSERT INTO tournaments
        (game_id, tournament_name, format_type, bracket_type, venue_or_region,
         start_date, end_date, max_participants, entry_fee, total_prize_pool, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        Number(game_id), tournament_name.trim(), format_type, bracket_type || 'SINGLE_ELIMINATION',
        venue_or_region.trim(), start_date, end_date, Number(max_participants || 8),
        Number(entry_fee || 0), Number(total_prize_pool || 0), status || 'REGISTRATION_OPEN'
      ]
    );
    res.status(201).json({ tournament_id: result.insertId });
  } catch (err) {
    handleDbError(res, err);
  }
});

app.put('/api/tournaments/:id', async (req, res) => {
  const { status } = req.body;
  const allowed = ['UPCOMING', 'REGISTRATION_OPEN', 'ONGOING', 'COMPLETED', 'CANCELLED'];
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: 'Invalid tournament status.' });
  }
  try {
    const [result] = await pool.query('UPDATE tournaments SET status = ? WHERE tournament_id = ?', [
      status,
      Number(req.params.id)
    ]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Tournament not found.' });
    res.json({ updated: true, status });
  } catch (err) {
    handleDbError(res, err);
  }
});

app.get('/api/tournaments/:id/registrations', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT r.*, t.team_name, t.team_tag, p.gamertag, p.skill_rating,
              COALESCE(t.team_name, p.gamertag) AS participant_name
       FROM registrations r
       LEFT JOIN teams t ON r.team_id = t.team_id
       LEFT JOIN players p ON r.player_id = p.player_id
       WHERE r.tournament_id = ?
       ORDER BY COALESCE(r.seed_number, 999) ASC, r.registered_at ASC`,
      [Number(req.params.id)]
    );
    res.json(rows);
  } catch (err) {
    handleDbError(res, err);
  }
});

app.post('/api/tournaments/:id/registrations', async (req, res) => {
  const tournamentId = Number(req.params.id);
  const { team_id, player_id, seed_number, payment_status } = req.body;
  try {
    const [[tour]] = await pool.query('SELECT format_type, max_participants FROM tournaments WHERE tournament_id = ?', [tournamentId]);
    if (!tour) return res.status(404).json({ error: 'Tournament not found.' });

    if (tour.format_type === 'TEAM' && (!team_id || player_id)) {
      return res.status(400).json({ error: 'This is a TEAM tournament: provide team_id only.' });
    }
    if (tour.format_type === 'SOLO' && (!player_id || team_id)) {
      return res.status(400).json({ error: 'This is a SOLO tournament: provide player_id only.' });
    }

    const [result] = await pool.query(
      `INSERT INTO registrations (tournament_id, team_id, player_id, seed_number, registration_status, payment_status)
       VALUES (?, ?, ?, ?, 'CONFIRMED', ?)`,
      [
        tournamentId,
        team_id ? Number(team_id) : null,
        player_id ? Number(player_id) : null,
        seed_number ? Number(seed_number) : null,
        payment_status || 'PAID'
      ]
    );
    res.status(201).json({ registration_id: result.insertId });
  } catch (err) {
    handleDbError(res, err);
  }
});

app.put('/api/registrations/:id', async (req, res) => {
  const { registration_status, payment_status, seed_number } = req.body;
  try {
    const [result] = await pool.query(
      `UPDATE registrations
       SET registration_status = COALESCE(?, registration_status),
           payment_status = COALESCE(?, payment_status),
           seed_number = COALESCE(?, seed_number)
       WHERE registration_id = ?`,
      [
        registration_status || null,
        payment_status || null,
        seed_number !== undefined && seed_number !== '' ? Number(seed_number) : null,
        Number(req.params.id)
      ]
    );
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Registration not found.' });
    res.json({ updated: true });
  } catch (err) {
    handleDbError(res, err);
  }
});

app.delete('/api/registrations/:id', async (req, res) => {
  try {
    const [result] = await pool.query('DELETE FROM registrations WHERE registration_id = ?', [Number(req.params.id)]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Registration not found.' });
    res.json({ deleted: true });
  } catch (err) {
    handleDbError(res, err);
  }
});

// ----------------------------------------------------------------------------
// Matches, Schedules & ACID Transaction Result Recording
// ----------------------------------------------------------------------------
app.get('/api/matches', async (req, res) => {
  const { tournament_id = '', status = '' } = req.query;
  const conditions = [];
  const params = [];
  if (tournament_id.trim()) {
    conditions.push('m.tournament_id = ?');
    params.push(Number(tournament_id));
  }
  if (status.trim()) {
    conditions.push('m.match_status = ?');
    params.push(status.trim());
  }
  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  try {
    const [rows] = await pool.query(
      `SELECT m.*, tr.tournament_name, tr.format_type, g.title AS game_title,
              MAX(CASE WHEN mr.slot_side = 'SIDE_A' THEN COALESCE(t.team_name, p.gamertag) END) AS side_a_name,
              MAX(CASE WHEN mr.slot_side = 'SIDE_A' THEN mr.score END) AS side_a_score,
              MAX(CASE WHEN mr.slot_side = 'SIDE_A' THEN mr.is_winner END) AS side_a_winner,
              MAX(CASE WHEN mr.slot_side = 'SIDE_B' THEN COALESCE(t.team_name, p.gamertag) END) AS side_b_name,
              MAX(CASE WHEN mr.slot_side = 'SIDE_B' THEN mr.score END) AS side_b_score,
              MAX(CASE WHEN mr.slot_side = 'SIDE_B' THEN mr.is_winner END) AS side_b_winner
       FROM matches m
       JOIN tournaments tr ON m.tournament_id = tr.tournament_id
       JOIN games g ON tr.game_id = g.game_id
       LEFT JOIN match_results mr ON mr.match_id = m.match_id
       LEFT JOIN registrations r ON mr.registration_id = r.registration_id
       LEFT JOIN teams t ON r.team_id = t.team_id
       LEFT JOIN players p ON r.player_id = p.player_id
       ${whereClause}
       GROUP BY m.match_id, m.tournament_id, m.round_number, m.round_name, m.match_order,
                m.scheduled_time, m.actual_start_time, m.actual_end_time, m.stream_url,
                m.match_status, tr.tournament_name, tr.format_type, g.title
       ORDER BY m.scheduled_time DESC, m.match_id DESC`,
      params
    );
    res.json(rows);
  } catch (err) {
    handleDbError(res, err);
  }
});

app.post('/api/matches', async (req, res) => {
  const { tournament_id, round_number, round_name, match_order, scheduled_time, stream_url } = req.body;
  if (!tournament_id || !round_number || !round_name || !match_order || !scheduled_time) {
    return res.status(400).json({ error: 'Tournament, round, match order, and scheduled time are required.' });
  }
  try {
    const [result] = await pool.query(
      `INSERT INTO matches (tournament_id, round_number, round_name, match_order, scheduled_time, stream_url, match_status)
       VALUES (?, ?, ?, ?, ?, ?, 'SCHEDULED')`,
      [Number(tournament_id), Number(round_number), round_name.trim(), Number(match_order), scheduled_time, stream_url || null]
    );
    res.status(201).json({ match_id: result.insertId });
  } catch (err) {
    handleDbError(res, err);
  }
});

app.put('/api/matches/:id', async (req, res) => {
  const { match_status } = req.body;
  const allowed = ['SCHEDULED', 'LIVE', 'FORFEIT', 'CANCELLED'];
  if (!allowed.includes(match_status)) {
    return res.status(400).json({ error: 'Invalid match status update.' });
  }
  try {
    const [result] = await pool.query(
      `UPDATE matches
       SET match_status = ?,
           actual_start_time = CASE WHEN ? = 'LIVE' AND actual_start_time IS NULL THEN NOW() ELSE actual_start_time END
       WHERE match_id = ? AND match_status <> 'COMPLETED'`,
      [match_status, match_status, Number(req.params.id)]
    );
    if (result.affectedRows === 0) return res.status(409).json({ error: 'Match not found or already completed.' });
    res.json({ updated: true, match_status });
  } catch (err) {
    handleDbError(res, err);
  }
});

app.delete('/api/matches/:id', async (req, res) => {
  try {
    const [[m]] = await pool.query('SELECT match_status FROM matches WHERE match_id = ?', [Number(req.params.id)]);
    if (!m) return res.status(404).json({ error: 'Match not found.' });
    if (m.match_status === 'COMPLETED') {
      return res.status(409).json({ error: 'Cannot delete a completed match with recorded results.' });
    }
    await pool.query('DELETE FROM matches WHERE match_id = ?', [Number(req.params.id)]);
    res.json({ deleted: true });
  } catch (err) {
    handleDbError(res, err);
  }
});

// ACID Transaction: Record Side A & Side B results, complete match, and update winner skill rating
app.post('/api/matches/:id/record-result', async (req, res) => {
  const matchId = Number(req.params.id);
  const {
    side_a_reg_id, side_a_score, side_a_points, side_a_rating,
    side_b_reg_id, side_b_score, side_b_points, side_b_rating,
    winner_side
  } = req.body;

  if (!side_a_reg_id || !side_b_reg_id || side_a_reg_id === side_b_reg_id) {
    return res.status(400).json({ error: 'Two distinct confirmed registrations are required.' });
  }
  if (!['SIDE_A', 'SIDE_B'].includes(winner_side)) {
    return res.status(400).json({ error: 'winner_side must be SIDE_A or SIDE_B.' });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [[matchRow]] = await conn.query(
      'SELECT match_id, tournament_id, match_status FROM matches WHERE match_id = ? FOR UPDATE',
      [matchId]
    );
    if (!matchRow) {
      await conn.rollback();
      return res.status(404).json({ error: 'Match not found.' });
    }
    if (matchRow.match_status === 'COMPLETED') {
      await conn.rollback();
      return res.status(409).json({ error: 'Match is already completed.' });
    }

    await conn.query(
      `INSERT INTO match_results
        (match_id, registration_id, slot_side, score, kills_or_points, assists_or_bonuses, deaths_or_penalties, is_winner, performance_rating)
       VALUES
        (?, ?, 'SIDE_A', ?, ?, 0, 0, ?, ?),
        (?, ?, 'SIDE_B', ?, ?, 0, 0, ?, ?)`,
      [
        matchId, Number(side_a_reg_id), Number(side_a_score || 0), Number(side_a_points || 0),
        winner_side === 'SIDE_A', Number(side_a_rating || 80),
        matchId, Number(side_b_reg_id), Number(side_b_score || 0), Number(side_b_points || 0),
        winner_side === 'SIDE_B', Number(side_b_rating || 75)
      ]
    );

    await conn.query(
      `UPDATE matches
       SET match_status = 'COMPLETED',
           actual_start_time = COALESCE(actual_start_time, LEAST(scheduled_time, NOW())),
           actual_end_time = GREATEST(NOW(), COALESCE(actual_start_time, LEAST(scheduled_time, NOW())))
       WHERE match_id = ?`,
      [matchId]
    );

    const winnerRegId = winner_side === 'SIDE_A' ? Number(side_a_reg_id) : Number(side_b_reg_id);
    const [[winReg]] = await conn.query('SELECT team_id, player_id FROM registrations WHERE registration_id = ?', [winnerRegId]);
    if (winReg && winReg.player_id) {
      await conn.query('UPDATE players SET skill_rating = LEAST(5000, skill_rating + 25) WHERE player_id = ?', [winReg.player_id]);
    } else if (winReg && winReg.team_id) {
      await conn.query(
        `UPDATE players p
         JOIN team_members tm ON tm.player_id = p.player_id
         SET p.skill_rating = LEAST(5000, p.skill_rating + 15)
         WHERE tm.team_id = ? AND tm.is_active = TRUE`,
        [winReg.team_id]
      );
    }

    await conn.commit();
    res.json({ committed: true, match_id: matchId, winner_reg_id: winnerRegId });
  } catch (err) {
    await conn.rollback();
    handleDbError(res, err);
  } finally {
    conn.release();
  }
});

// ----------------------------------------------------------------------------
// Leaderboards, Standings, Performance History & Prizes
// ----------------------------------------------------------------------------
app.get('/api/reports/leaderboards', async (req, res) => {
  const { tournament_id = '' } = req.query;
  try {
    const [playerLeaderboard] = await pool.query('SELECT * FROM vw_player_leaderboard ORDER BY global_rank ASC');
    const [teamLeaderboard] = await pool.query('SELECT * FROM vw_team_leaderboard ORDER BY team_rank ASC');
    const [standings] = await pool.query(
      tournament_id
        ? 'SELECT * FROM vw_tournament_standings WHERE tournament_id = ? ORDER BY wins DESC, cumulative_score DESC'
        : 'SELECT * FROM vw_tournament_standings ORDER BY tournament_id ASC, wins DESC, cumulative_score DESC',
      tournament_id ? [Number(tournament_id)] : []
    );
    const [history] = await pool.query('SELECT * FROM vw_performance_history ORDER BY scheduled_time DESC LIMIT 30');
    const [prizes] = await pool.query(`
      SELECT pr.*, tr.tournament_name,
             COALESCE(t.team_name, p.gamertag) AS recipient_name
      FROM prize_rewards pr
      JOIN tournaments tr ON pr.tournament_id = tr.tournament_id
      LEFT JOIN registrations r ON pr.recipient_registration_id = r.registration_id
      LEFT JOIN teams t ON r.team_id = t.team_id
      LEFT JOIN players p ON r.player_id = p.player_id
      ORDER BY pr.tournament_id ASC, pr.placement_rank ASC
    `);

    res.json({ playerLeaderboard, teamLeaderboard, standings, history, prizes });
  } catch (err) {
    handleDbError(res, err);
  }
});

app.post('/api/prizes', async (req, res) => {
  const { tournament_id, placement_rank, placement_label, prize_amount, reward_title } = req.body;
  if (!tournament_id || !placement_rank || !placement_label || prize_amount === undefined || !reward_title) {
    return res.status(400).json({ error: 'All prize tier fields are required.' });
  }
  try {
    const [result] = await pool.query(
      `INSERT INTO prize_rewards (tournament_id, placement_rank, placement_label, prize_amount, reward_title, payout_status)
       VALUES (?, ?, ?, ?, ?, 'UNAWARDED')`,
      [
        Number(tournament_id),
        Number(placement_rank),
        placement_label.trim(),
        Number(prize_amount),
        reward_title.trim()
      ]
    );
    res.status(201).json({ reward_id: result.insertId });
  } catch (err) {
    handleDbError(res, err);
  }
});

app.post('/api/prizes/:rewardId/award', async (req, res) => {
  const { recipient_registration_id } = req.body;
  if (!recipient_registration_id) {
    return res.status(400).json({ error: 'recipient_registration_id is required.' });
  }
  try {
    const [[reward]] = await pool.query('SELECT tournament_id FROM prize_rewards WHERE reward_id = ?', [Number(req.params.rewardId)]);
    if (!reward) return res.status(404).json({ error: 'Prize reward tier not found.' });

    const [[reg]] = await pool.query(
      `SELECT registration_id FROM registrations
       WHERE registration_id = ? AND tournament_id = ? AND registration_status = 'CONFIRMED'`,
      [Number(recipient_registration_id), reward.tournament_id]
    );
    if (!reg) {
      return res.status(400).json({ error: 'Selected registration must be CONFIRMED in the same tournament.' });
    }

    await pool.query(
      `UPDATE prize_rewards
       SET recipient_registration_id = ?, payout_status = 'AWARDED', awarded_at = NOW()
       WHERE reward_id = ?`,
      [Number(recipient_registration_id), Number(req.params.rewardId)]
    );
    res.json({ awarded: true });
  } catch (err) {
    handleDbError(res, err);
  }
});

// ----------------------------------------------------------------------------
// Curated Live SQL Query Inspector (Safe Server-Side Catalog)
// ----------------------------------------------------------------------------
const CURATED_QUERIES = {
  q01_games_list: {
    label: 'Q01: Basic SELECT — All Hosted Games',
    sql: `SELECT game_id, title, publisher, release_year, team_size_required, platform
FROM games;`
  },
  q02_high_rated: {
    label: 'Q02: WHERE + ORDER BY — Active Players Rated >= 2300',
    sql: `SELECT player_id, gamertag, full_name, country, primary_role, skill_rating
FROM players
WHERE account_status = 'ACTIVE' AND skill_rating >= 2300
ORDER BY skill_rating DESC, gamertag ASC;`
  },
  q03_distinct_countries: {
    label: 'Q03: DISTINCT — Player Countries Represented',
    sql: `SELECT DISTINCT country
FROM players
WHERE account_status = 'ACTIVE'
ORDER BY country ASC;`
  },
  q04_aggregates: {
    label: 'Q04: Aggregates (COUNT, SUM, AVG, MIN, MAX) — Tournament Financials',
    sql: `SELECT COUNT(*) AS total_tournaments, SUM(total_prize_pool) AS combined_prize_pools,
       ROUND(AVG(total_prize_pool), 2) AS avg_prize_pool,
       MIN(entry_fee) AS lowest_entry_fee, MAX(total_prize_pool) AS largest_prize_pool
FROM tournaments WHERE status <> 'CANCELLED';`
  },
  q05_group_having: {
    label: 'Q05: GROUP BY + HAVING — Teams in >= 2 Tournaments',
    sql: `SELECT t.team_id, t.team_name, t.team_tag, COUNT(DISTINCT r.tournament_id) AS tournaments_entered
FROM teams t
INNER JOIN registrations r ON r.team_id = t.team_id
WHERE r.registration_status = 'CONFIRMED'
GROUP BY t.team_id, t.team_name, t.team_tag
HAVING COUNT(DISTINCT r.tournament_id) >= 2
ORDER BY tournaments_entered DESC;`
  },
  q06_active_rosters: {
    label: 'Q06: INNER JOIN — Active Team Rosters',
    sql: `SELECT t.team_tag, t.team_name, p.gamertag, p.country, tm.member_role, tm.joined_on, p.skill_rating
FROM team_members tm
INNER JOIN teams t ON tm.team_id = t.team_id
INNER JOIN players p ON tm.player_id = p.player_id
WHERE tm.is_active = TRUE
ORDER BY t.team_name ASC, p.skill_rating DESC;`
  },
  q07_games_left_join: {
    label: 'Q07: LEFT JOIN — Games Including 0-Tournament Titles',
    sql: `SELECT g.game_id, g.title AS game_title, gc.category_name,
       COUNT(tr.tournament_id) AS tournament_count,
       COALESCE(SUM(tr.total_prize_pool), 0.00) AS total_prize_offered
FROM games g
INNER JOIN game_categories gc ON g.category_id = gc.category_id
LEFT JOIN tournaments tr ON tr.game_id = g.game_id
GROUP BY g.game_id, g.title, gc.category_name
ORDER BY total_prize_offered DESC, g.title ASC;`
  },
  q08_scoreboard: {
    label: 'Q08: Multi-Table JOIN (5+ tables) — Completed Match Scoreboard',
    sql: `SELECT m.match_id, tr.tournament_name, g.title AS game_title, m.round_name,
       COALESCE(ta.team_name, pa.gamertag) AS side_a, mra.score AS score_a,
       mrb.score AS score_b, COALESCE(tb.team_name, pb.gamertag) AS side_b,
       CASE WHEN mra.is_winner THEN COALESCE(ta.team_name, pa.gamertag) ELSE COALESCE(tb.team_name, pb.gamertag) END AS winner
FROM matches m
JOIN tournaments tr ON m.tournament_id = tr.tournament_id
JOIN games g ON tr.game_id = g.game_id
JOIN match_results mra ON mra.match_id = m.match_id AND mra.slot_side = 'SIDE_A'
JOIN registrations ra ON mra.registration_id = ra.registration_id
LEFT JOIN teams ta ON ra.team_id = ta.team_id LEFT JOIN players pa ON ra.player_id = pa.player_id
JOIN match_results mrb ON mrb.match_id = m.match_id AND mrb.slot_side = 'SIDE_B'
JOIN registrations rb ON mrb.registration_id = rb.registration_id
LEFT JOIN teams tb ON rb.team_id = tb.team_id LEFT JOIN players pb ON rb.player_id = pb.player_id
WHERE m.match_status = 'COMPLETED'
ORDER BY m.scheduled_time ASC;`
  },
  q09_subquery_avg: {
    label: 'Q09: Scalar Subquery — Players Above Global Active Average Rating',
    sql: `SELECT player_id, gamertag, country, primary_role, skill_rating,
       ROUND(skill_rating - (SELECT AVG(skill_rating) FROM players WHERE account_status = 'ACTIVE'), 1) AS delta_above_avg
FROM players
WHERE account_status = 'ACTIVE'
  AND skill_rating > (SELECT AVG(skill_rating) FROM players WHERE account_status = 'ACTIVE')
ORDER BY skill_rating DESC;`
  },
  q10_correlated: {
    label: 'Q10: Correlated Subquery — Peak Performance Rating per Tournament',
    sql: `SELECT tr.tournament_name, m.round_name, COALESCE(t.team_name, p.gamertag) AS top_performer,
       mr.performance_rating, mr.score
FROM match_results mr
JOIN matches m ON mr.match_id = m.match_id
JOIN tournaments tr ON m.tournament_id = tr.tournament_id
JOIN registrations r ON mr.registration_id = r.registration_id
LEFT JOIN teams t ON r.team_id = t.team_id LEFT JOIN players p ON r.player_id = p.player_id
WHERE mr.performance_rating = (
  SELECT MAX(mr2.performance_rating)
  FROM match_results mr2 JOIN matches m2 ON mr2.match_id = m2.match_id
  WHERE m2.tournament_id = tr.tournament_id
)
ORDER BY mr.performance_rating DESC;`
  },
  q11_not_exists: {
    label: 'Q11: NOT EXISTS Subquery — Teams Not Yet in Global Rift Masters 2026',
    sql: `SELECT t.team_id, t.team_name, t.team_tag, t.region
FROM teams t
WHERE t.team_status = 'ACTIVE'
  AND NOT EXISTS (
    SELECT 1 FROM registrations r
    JOIN tournaments tr ON r.tournament_id = tr.tournament_id
    WHERE r.team_id = t.team_id AND tr.tournament_name = 'Global Rift Masters 2026'
      AND r.registration_status = 'CONFIRMED'
  )
ORDER BY t.team_name ASC;`
  },
  q12_match_efficiency: {
    label: 'Q12: GROUP BY + HAVING — Participant Efficiency (>= 2 Matches)',
    sql: `SELECT COALESCE(t.team_name, p.gamertag) AS participant,
       CASE WHEN r.team_id IS NOT NULL THEN 'TEAM' ELSE 'SOLO' END AS mode,
       COUNT(mr.result_id) AS matches_played,
       SUM(CASE WHEN mr.is_winner THEN 1 ELSE 0 END) AS wins,
       ROUND(AVG(mr.performance_rating), 2) AS avg_rating,
       MAX(mr.kills_or_points) AS peak_points_or_kills
FROM match_results mr
JOIN registrations r ON mr.registration_id = r.registration_id
LEFT JOIN teams t ON r.team_id = t.team_id LEFT JOIN players p ON r.player_id = p.player_id
GROUP BY participant, mode
HAVING COUNT(mr.result_id) >= 2
ORDER BY wins DESC, avg_rating DESC;`
  },
  q13_team_leaderboard: {
    label: 'Q13: View — Global Team Leaderboard',
    sql: `SELECT team_rank, team_tag, team_name, captain_gamertag, tournaments_entered,
       matches_played, matches_won, win_rate_pct, avg_performance_rating, total_prize_won
FROM vw_team_leaderboard
ORDER BY team_rank ASC, total_prize_won DESC;`
  },
  q14_player_leaderboard: {
    label: 'Q14: View — Top 10 Player Leaderboard',
    sql: `SELECT global_rank, gamertag, country, primary_role, skill_rating,
       solo_tournaments_entered, solo_wins, avg_performance_rating, total_solo_prizes
FROM vw_player_leaderboard
LIMIT 10;`
  },
  q15_upcoming_schedule: {
    label: 'Q15: Schedule — Upcoming / Live Matches',
    sql: `SELECT m.match_id, tr.tournament_name, g.title AS game_title,
       m.round_number, m.round_name, m.scheduled_time, m.match_status
FROM matches m
JOIN tournaments tr ON m.tournament_id = tr.tournament_id
JOIN games g ON tr.game_id = g.game_id
WHERE m.match_status IN ('SCHEDULED', 'LIVE')
ORDER BY m.scheduled_time ASC;`
  },
  q16_prize_ledger: {
    label: 'Q16: Prize Ledger — Tiers & Awarded Winners',
    sql: `SELECT tr.tournament_name, pr.placement_rank, pr.placement_label, pr.reward_title,
       pr.prize_amount, pr.payout_status, COALESCE(t.team_name, p.gamertag, 'Pending Winner') AS recipient
FROM prize_rewards pr
JOIN tournaments tr ON pr.tournament_id = tr.tournament_id
LEFT JOIN registrations r ON pr.recipient_registration_id = r.registration_id
LEFT JOIN teams t ON r.team_id = t.team_id LEFT JOIN players p ON r.player_id = p.player_id
ORDER BY tr.tournament_id ASC, pr.placement_rank ASC;`
  },
  q17_roster_history: {
    label: 'Q17: Roster Transfer History — Multi-Team Players',
    sql: `SELECT p.gamertag, t.team_name, tm.member_role, tm.joined_on, tm.left_on,
       CASE WHEN tm.is_active THEN 'ACTIVE' ELSE 'FORMER' END AS roster_state
FROM team_members tm
JOIN players p ON tm.player_id = p.player_id
JOIN teams t ON tm.team_id = t.team_id
WHERE tm.player_id IN (SELECT player_id FROM team_members GROUP BY player_id HAVING COUNT(*) > 1)
ORDER BY p.gamertag ASC, tm.joined_on ASC;`
  },
  q18_category_revenue: {
    label: 'Q18: Category Revenue vs Prize Pools',
    sql: `SELECT gc.category_name, COUNT(DISTINCT tr.tournament_id) AS tournaments_hosted,
       COALESCE((SELECT COUNT(*) FROM registrations r2 JOIN tournaments t2 ON r2.tournament_id = t2.tournament_id
                 JOIN games g2 ON t2.game_id = g2.game_id WHERE g2.category_id = gc.category_id AND r2.payment_status = 'PAID'), 0) AS paid_entries,
       COALESCE(SUM(tr.total_prize_pool), 0.00) AS total_prize_pools
FROM game_categories gc
LEFT JOIN games g ON g.category_id = gc.category_id
LEFT JOIN tournaments tr ON tr.game_id = g.game_id
GROUP BY gc.category_id, gc.category_name
ORDER BY total_prize_pools DESC;`
  },
  q21_apex_history: {
    label: 'Q21: View — Apex Syndicate Performance Log',
    sql: `SELECT scheduled_time, tournament_name, game_title, round_name, slot_side,
       score, kills_or_points, is_winner, performance_rating
FROM vw_performance_history
WHERE participant_name = 'Apex Syndicate'
ORDER BY scheduled_time ASC;`
  }
};

app.get('/api/queries', (_req, res) => {
  const list = Object.entries(CURATED_QUERIES).map(([key, item]) => ({
    key,
    label: item.label,
    sql: item.sql
  }));
  res.json(list);
});

app.post('/api/queries/rollback-demo', async (_req, res) => {
  const conn = await pool.getConnection();
  try {
    const [[before]] = await conn.query('SELECT COUNT(*) AS playerCount FROM players');
    await conn.beginTransaction();
    await conn.query(
      `INSERT INTO players (gamertag, full_name, email, country, primary_role, skill_rating, joined_at)
       VALUES ('RollbackProbe', 'Temporary Probe', 'probe@arenadb.gg', 'USA', 'Support', 1500, CURDATE())`
    );
    const [[during]] = await conn.query('SELECT COUNT(*) AS playerCount FROM players');
    await conn.rollback();
    const [[after]] = await conn.query('SELECT COUNT(*) AS playerCount FROM players');

    res.json({
      label: 'ACID Rollback Verification Demo',
      sql: `START TRANSACTION;\nINSERT INTO players (...) VALUES ('RollbackProbe', ...);\nSELECT COUNT(*) FROM players; -- during\nROLLBACK;\nSELECT COUNT(*) FROM players; -- after`,
      durationMs: 1,
      rowCount: 1,
      rows: [
        {
          players_before: before.playerCount,
          players_inside_uncommitted_tx: during.playerCount,
          players_after_rollback: after.playerCount,
          atomicity_verified: before.playerCount === after.playerCount ? 'PASS (0 rows leaked)' : 'FAIL'
        }
      ]
    });
  } catch (err) {
    await conn.rollback().catch(() => {});
    handleDbError(res, err);
  } finally {
    conn.release();
  }
});

app.post('/api/queries/:key/run', async (req, res) => {
  const entry = CURATED_QUERIES[req.params.key];
  if (!entry) return res.status(404).json({ error: 'Unknown query key.' });
  try {
    const start = Date.now();
    const [rows] = await pool.query(entry.sql);
    res.json({
      key: req.params.key,
      label: entry.label,
      sql: entry.sql,
      durationMs: Date.now() - start,
      rowCount: rows.length,
      rows
    });
  } catch (err) {
    handleDbError(res, err);
  }
});

// Fallback to SPA index.html
app.get('*', (_req, res) => {
  res.sendFile(path.resolve(__dirname, '../public/index.html'));
});

app.listen(PORT, () => {
  console.log(`eSports DBMS & Gallery Ledger running at http://localhost:${PORT}`);
});
