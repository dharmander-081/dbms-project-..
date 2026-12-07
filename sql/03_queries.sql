-- ============================================================================
-- eSports Tournament Management System (esports_db)
-- Step 3: 22 Meaningful SQL Queries + ACID Transaction Demonstration
-- Execute after 01_schema.sql and 02_seed_data.sql
-- ============================================================================

USE esports_db;

-- ============================================================================
-- Q01 [Basic SELECT]: List all games with their required team size and platform
-- ============================================================================
SELECT game_id, title, publisher, release_year, team_size_required, platform
FROM games;

-- ============================================================================
-- Q02 [WHERE + ORDER BY]: Active players with skill_rating >= 2300, highest first
-- ============================================================================
SELECT player_id, gamertag, full_name, country, primary_role, skill_rating
FROM players
WHERE account_status = 'ACTIVE'
  AND skill_rating >= 2300
ORDER BY skill_rating DESC, gamertag ASC;

-- ============================================================================
-- Q03 [DISTINCT]: Distinct countries represented by active players
-- ============================================================================
SELECT DISTINCT country
FROM players
WHERE account_status = 'ACTIVE'
ORDER BY country ASC;

-- ============================================================================
-- Q04 [Aggregate Functions - COUNT, SUM, AVG, MIN, MAX]:
-- Overall tournament financial & participation capacity summary
-- ============================================================================
SELECT
  COUNT(*)                     AS total_tournaments,
  SUM(total_prize_pool)        AS combined_prize_pools,
  ROUND(AVG(total_prize_pool), 2) AS avg_prize_pool,
  MIN(entry_fee)               AS lowest_entry_fee,
  MAX(total_prize_pool)        AS largest_prize_pool
FROM tournaments
WHERE status <> 'CANCELLED';

-- ============================================================================
-- Q05 [GROUP BY + HAVING]:
-- Teams that have participated in 2 or more tournaments (confirmed entries)
-- ============================================================================
SELECT
  t.team_id,
  t.team_name,
  t.team_tag,
  COUNT(DISTINCT r.tournament_id) AS tournaments_entered
FROM teams t
INNER JOIN registrations r ON r.team_id = t.team_id
WHERE r.registration_status = 'CONFIRMED'
GROUP BY t.team_id, t.team_name, t.team_tag
HAVING COUNT(DISTINCT r.tournament_id) >= 2
ORDER BY tournaments_entered DESC, t.team_name ASC;

-- ============================================================================
-- Q06 [INNER JOIN]:
-- Active team roster listing with team name, tag, player gamertag, and role
-- ============================================================================
SELECT
  t.team_tag,
  t.team_name,
  p.gamertag,
  p.country,
  tm.member_role,
  tm.joined_on,
  p.skill_rating
FROM team_members tm
INNER JOIN teams t ON tm.team_id = t.team_id
INNER JOIN players p ON tm.player_id = p.player_id
WHERE tm.is_active = TRUE
ORDER BY t.team_name ASC, p.skill_rating DESC;

-- ============================================================================
-- Q07 [LEFT JOIN]:
-- All games (including those with zero tournaments yet) and total prize pool
-- ============================================================================
SELECT
  g.game_id,
  g.title AS game_title,
  gc.category_name,
  COUNT(tr.tournament_id) AS tournament_count,
  COALESCE(SUM(tr.total_prize_pool), 0.00) AS total_prize_offered
FROM games g
INNER JOIN game_categories gc ON g.category_id = gc.category_id
LEFT JOIN tournaments tr ON tr.game_id = g.game_id
GROUP BY g.game_id, g.title, gc.category_name
ORDER BY total_prize_offered DESC, g.title ASC;

-- ============================================================================
-- Q08 [Multi-Table JOIN (5+ tables)]:
-- Complete Head-to-Head Match Scoreboard across all completed matches
-- ============================================================================
SELECT
  m.match_id,
  tr.tournament_name,
  g.title AS game_title,
  m.round_name,
  COALESCE(ta.team_name, pa.gamertag) AS side_a_participant,
  mra.score AS side_a_score,
  mrb.score AS side_b_score,
  COALESCE(tb.team_name, pb.gamertag) AS side_b_participant,
  CASE
    WHEN mra.is_winner = TRUE THEN COALESCE(ta.team_name, pa.gamertag)
    WHEN mrb.is_winner = TRUE THEN COALESCE(tb.team_name, pb.gamertag)
    ELSE 'TBD'
  END AS match_winner,
  m.scheduled_time
FROM matches m
INNER JOIN tournaments tr ON m.tournament_id = tr.tournament_id
INNER JOIN games g ON tr.game_id = g.game_id
INNER JOIN match_results mra ON mra.match_id = m.match_id AND mra.slot_side = 'SIDE_A'
INNER JOIN registrations ra ON mra.registration_id = ra.registration_id
LEFT JOIN teams ta ON ra.team_id = ta.team_id
LEFT JOIN players pa ON ra.player_id = pa.player_id
INNER JOIN match_results mrb ON mrb.match_id = m.match_id AND mrb.slot_side = 'SIDE_B'
INNER JOIN registrations rb ON mrb.registration_id = rb.registration_id
LEFT JOIN teams tb ON rb.team_id = tb.team_id
LEFT JOIN players pb ON rb.player_id = pb.player_id
WHERE m.match_status = 'COMPLETED'
ORDER BY m.scheduled_time ASC;

-- ============================================================================
-- Q09 [Scalar Subquery in WHERE]:
-- Players whose skill_rating is strictly above the global active average
-- ============================================================================
SELECT
  player_id,
  gamertag,
  country,
  primary_role,
  skill_rating,
  ROUND(skill_rating - (SELECT AVG(skill_rating) FROM players WHERE account_status = 'ACTIVE'), 1) AS rating_above_avg
FROM players
WHERE account_status = 'ACTIVE'
  AND skill_rating > (
    SELECT AVG(skill_rating)
    FROM players
    WHERE account_status = 'ACTIVE'
  )
ORDER BY skill_rating DESC;

-- ============================================================================
-- Q10 [Correlated Subquery]:
-- Highest single-match performance_rating achieved inside each tournament
-- ============================================================================
SELECT
  tr.tournament_name,
  m.round_name,
  COALESCE(t.team_name, p.gamertag) AS top_performer,
  mr.performance_rating,
  mr.score
FROM match_results mr
INNER JOIN matches m ON mr.match_id = m.match_id
INNER JOIN tournaments tr ON m.tournament_id = tr.tournament_id
INNER JOIN registrations r ON mr.registration_id = r.registration_id
LEFT JOIN teams t ON r.team_id = t.team_id
LEFT JOIN players p ON r.player_id = p.player_id
WHERE mr.performance_rating = (
  SELECT MAX(mr2.performance_rating)
  FROM match_results mr2
  INNER JOIN matches m2 ON mr2.match_id = m2.match_id
  WHERE m2.tournament_id = tr.tournament_id
)
ORDER BY mr.performance_rating DESC;

-- ============================================================================
-- Q11 [NOT EXISTS Subquery]:
-- Active teams NOT yet registered in the ongoing 'Global Rift Masters 2026'
-- ============================================================================
SELECT
  t.team_id,
  t.team_name,
  t.team_tag,
  t.region
FROM teams t
WHERE t.team_status = 'ACTIVE'
  AND NOT EXISTS (
    SELECT 1
    FROM registrations r
    INNER JOIN tournaments tr ON r.tournament_id = tr.tournament_id
    WHERE r.team_id = t.team_id
      AND tr.tournament_name = 'Global Rift Masters 2026'
      AND r.registration_status = 'CONFIRMED'
  )
ORDER BY t.team_name ASC;

-- ============================================================================
-- Q12 [GROUP BY + HAVING + Aggregate Stats]:
-- Match-level kill/point efficiency per participant (minimum 2 matches played)
-- ============================================================================
SELECT
  COALESCE(t.team_name, p.gamertag) AS participant,
  CASE WHEN r.team_id IS NOT NULL THEN 'TEAM' ELSE 'SOLO' END AS mode,
  COUNT(mr.result_id) AS matches_played,
  SUM(CASE WHEN mr.is_winner THEN 1 ELSE 0 END) AS wins,
  ROUND(AVG(mr.performance_rating), 2) AS avg_rating,
  MAX(mr.kills_or_points) AS peak_points_or_kills
FROM match_results mr
INNER JOIN registrations r ON mr.registration_id = r.registration_id
LEFT JOIN teams t ON r.team_id = t.team_id
LEFT JOIN players p ON r.player_id = p.player_id
GROUP BY participant, mode
HAVING COUNT(mr.result_id) >= 2
ORDER BY wins DESC, avg_rating DESC;

-- ============================================================================
-- Q13 [Analytical View Query]:
-- Global Team Leaderboard with rank, win rate, and total prize earnings
-- ============================================================================
SELECT
  team_rank,
  team_tag,
  team_name,
  captain_gamertag,
  tournaments_entered,
  matches_played,
  matches_won,
  win_rate_pct,
  avg_performance_rating,
  total_prize_won
FROM vw_team_leaderboard
ORDER BY team_rank ASC, total_prize_won DESC;

-- ============================================================================
-- Q14 [Analytical View Query]:
-- Global Player Leaderboard (top 10 players by rating and solo achievements)
-- ============================================================================
SELECT
  global_rank,
  gamertag,
  country,
  primary_role,
  skill_rating,
  solo_tournaments_entered,
  solo_wins,
  avg_performance_rating,
  total_solo_prizes
FROM vw_player_leaderboard
LIMIT 10;

-- ============================================================================
-- Q15 [Chronological Schedule Query]:
-- Upcoming / Scheduled matches with tournament and game context
-- ============================================================================
SELECT
  m.match_id,
  tr.tournament_name,
  g.title AS game_title,
  m.round_number,
  m.round_name,
  m.scheduled_time,
  m.match_status,
  m.stream_url
FROM matches m
INNER JOIN tournaments tr ON m.tournament_id = tr.tournament_id
INNER JOIN games g ON tr.game_id = g.game_id
WHERE m.match_status IN ('SCHEDULED', 'LIVE')
ORDER BY m.scheduled_time ASC;

-- ============================================================================
-- Q16 [Prize Pool & Winner Ledger]:
-- All prize tiers joined with tournament and awarded recipient details
-- ============================================================================
SELECT
  tr.tournament_name,
  pr.placement_rank,
  pr.placement_label,
  pr.reward_title,
  pr.prize_amount,
  pr.payout_status,
  COALESCE(t.team_name, p.gamertag, 'Pending Winner') AS recipient,
  pr.awarded_at
FROM prize_rewards pr
INNER JOIN tournaments tr ON pr.tournament_id = tr.tournament_id
LEFT JOIN registrations r ON pr.recipient_registration_id = r.registration_id
LEFT JOIN teams t ON r.team_id = t.team_id
LEFT JOIN players p ON r.player_id = p.player_id
ORDER BY tr.tournament_id ASC, pr.placement_rank ASC;

-- ============================================================================
-- Q17 [Roster Transfer / Membership History]:
-- Players who have held multiple team memberships (active or historical)
-- ============================================================================
SELECT
  p.gamertag,
  t.team_name,
  tm.member_role,
  tm.joined_on,
  tm.left_on,
  CASE WHEN tm.is_active THEN 'ACTIVE' ELSE 'FORMER' END AS roster_state
FROM team_members tm
INNER JOIN players p ON tm.player_id = p.player_id
INNER JOIN teams t ON tm.team_id = t.team_id
WHERE tm.player_id IN (
  SELECT player_id
  FROM team_members
  GROUP BY player_id
  HAVING COUNT(*) > 1
)
ORDER BY p.gamertag ASC, tm.joined_on ASC;

-- ============================================================================
-- Q18 [Category & Revenue Analysis]:
-- Entry fee revenue vs prize pool commitment per game category
-- ============================================================================
SELECT
  gc.category_name,
  COUNT(DISTINCT tr.tournament_id) AS tournaments_hosted,
  COALESCE((
    SELECT COUNT(*)
    FROM registrations r2
    JOIN tournaments t2 ON r2.tournament_id = t2.tournament_id
    JOIN games g2 ON t2.game_id = g2.game_id
    WHERE g2.category_id = gc.category_id AND r2.payment_status = 'PAID'
  ), 0) AS paid_registrations,
  COALESCE((
    SELECT SUM(t2.entry_fee)
    FROM registrations r2
    JOIN tournaments t2 ON r2.tournament_id = t2.tournament_id
    JOIN games g2 ON t2.game_id = g2.game_id
    WHERE g2.category_id = gc.category_id AND r2.payment_status = 'PAID'
  ), 0.00) AS collected_entry_fees,
  COALESCE(SUM(tr.total_prize_pool), 0.00) AS total_prize_pools
FROM game_categories gc
LEFT JOIN games g ON g.category_id = gc.category_id
LEFT JOIN tournaments tr ON tr.game_id = g.game_id
GROUP BY gc.category_id, gc.category_name
ORDER BY total_prize_pools DESC;

-- ============================================================================
-- Q19 [INSERT + UPDATE Operation]:
-- Register player 13 ('EleanorW') as PENDING in Tournament 4, then confirm payment & seed
-- ============================================================================
INSERT INTO registrations (tournament_id, team_id, player_id, seed_number, registration_status, payment_status)
VALUES (4, NULL, 13, NULL, 'PENDING', 'UNPAID');

UPDATE registrations
SET registration_status = 'CONFIRMED',
    payment_status      = 'PAID',
    seed_number         = 5
WHERE tournament_id = 4
  AND player_id = 13;

SELECT registration_id, tournament_id, player_id, seed_number, registration_status, payment_status
FROM registrations
WHERE tournament_id = 4 AND player_id = 13;

-- ============================================================================
-- Q20 [DELETE Operation]:
-- Cleanly delete the temporary test registration created in Q19
-- ============================================================================
DELETE FROM registrations
WHERE tournament_id = 4
  AND player_id = 13
  AND seed_number = 5;

SELECT COUNT(*) AS remaining_t4_registrations
FROM registrations
WHERE tournament_id = 4;

-- ============================================================================
-- Q21 [View Query - Performance History]:
-- Chronological performance log for Apex Syndicate across tournaments
-- ============================================================================
SELECT
  scheduled_time,
  tournament_name,
  game_title,
  round_name,
  slot_side,
  score,
  kills_or_points,
  is_winner,
  performance_rating
FROM vw_performance_history
WHERE participant_name = 'Apex Syndicate'
ORDER BY scheduled_time ASC;

-- ============================================================================
-- Q22 [Meaningful ACID Transaction]:
-- Atomically record the outcome of Match #9 (Global Rift Masters 2026 RR2:
-- Apex Syndicate [reg 9] vs Seoul Orbit [reg 11]), mark match
-- COMPLETED, and boost the winning captain's skill_rating inside one transaction.
-- ============================================================================
START TRANSACTION;

INSERT INTO match_results (
  match_id, registration_id, slot_side, score,
  kills_or_points, assists_or_bonuses, deaths_or_penalties,
  is_winner, performance_rating
) VALUES
  (9, 9,  'SIDE_A', 1, 22, 34, 16, TRUE,  87.90),
  (9, 11, 'SIDE_B', 0, 16, 25, 22, FALSE, 76.40);

UPDATE matches
SET match_status      = 'COMPLETED',
    actual_start_time = '2026-12-07 18:02:00',
    actual_end_time   = '2026-12-07 19:08:00'
WHERE match_id = 9;

UPDATE players p
INNER JOIN teams t ON t.captain_id = p.player_id
INNER JOIN registrations r ON r.team_id = t.team_id
SET p.skill_rating = LEAST(5000, p.skill_rating + 25)
WHERE r.registration_id = 9;

COMMIT;

-- Verify transaction outcome
SELECT m.match_id, m.round_name, m.match_status,
       COALESCE(t.team_name, p.gamertag) AS participant,
       mr.slot_side, mr.score, mr.is_winner, mr.performance_rating
FROM matches m
JOIN match_results mr ON mr.match_id = m.match_id
JOIN registrations r ON mr.registration_id = r.registration_id
LEFT JOIN teams t ON r.team_id = t.team_id
LEFT JOIN players p ON r.player_id = p.player_id
WHERE m.match_id = 9;
