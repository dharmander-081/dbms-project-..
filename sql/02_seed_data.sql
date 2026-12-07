-- ============================================================================
-- eSports Tournament Management System (esports_db)
-- Step 2: Realistic Sample Data (Modern Competitive eSports League)
-- ============================================================================

USE esports_db;

-- 1. GAME CATEGORIES (IDs 1..5)
INSERT INTO game_categories (category_id, category_name, genre_focus, description) VALUES
  (1, 'MOBA', '5v5 Strategic Arena', 'Team-based multiplayer online battle arenas emphasizing lane control, objectives, and coordinated teamfights.'),
  (2, 'Tactical FPS', '5v5 Precision Shooter', 'Round-based tactical first-person shooters combining economy management, utility, and sharp aim.'),
  (3, 'Fighting & Duel', '1v1 Frame-Perfect Combat', 'Head-to-head competitive martial and tactical duels testing spacing, reactions, and mind games.'),
  (4, 'Real-Time Strategy', '1v1 Macro & Micro Warfare', 'High-APM resource management, army composition, and territorial conquest.'),
  (5, 'Battle Royale', 'Squad Survival Arena', 'Large-scale elimination arenas testing loot routing, positioning, and late-game engagements.');

-- 2. GAMES (IDs 1..6)
INSERT INTO games (game_id, category_id, title, publisher, release_year, team_size_required, platform) VALUES
  (1, 2, 'Valorant', 'Riot Games', 2020, 5, 'PC'),
  (2, 1, 'League of Legends', 'Riot Games', 2009, 5, 'PC'),
  (3, 3, 'Street Fighter 6', 'Capcom', 2023, 1, 'PC / Console'),
  (4, 4, 'StarCraft II', 'Blizzard Entertainment', 2010, 1, 'PC'),
  (5, 2, 'Counter-Strike 2', 'Valve', 2023, 5, 'PC'),
  (6, 5, 'Apex Legends', 'Electronic Arts', 2019, 3, 'PC / Console');

-- 3. PLAYERS (IDs 1..16)
INSERT INTO players (player_id, gamertag, full_name, email, country, primary_role, skill_rating, joined_at, account_status) VALUES
  (1,  'VortexGG',  'Liam Carter',       'liam.carter@arenadb.gg',    'USA',         'IGL / Tactician',  2480, '2023-01-12', 'ACTIVE'),
  (2,  'KairoFPS',  'Lucas Meyer',       'lucas.meyer@arenadb.gg',    'Germany',     'Sniper / Duelist', 2410, '2023-02-04', 'ACTIVE'),
  (3,  'MarcoV',    'Marco Rossi',       'marco.rossi@arenadb.gg',    'Italy',       'Mid Laner',        2360, '2023-03-19', 'ACTIVE'),
  (4,  'ApexNova',  'Noah Bennett',      'noah.bennett@arenadb.gg',   'Canada',      'Flex / Strategist',2520, '2022-11-08', 'ACTIVE'),
  (5,  'BlazeR',    'Samira Patel',      'samira.patel@arenadb.gg',   'UK',          'Entry Fragger',    2240, '2023-05-14', 'ACTIVE'),
  (6,  'SoraK',     'Sora Takahashi',    'sora.t@arenadb.gg',         'Japan',       'Duelist',          2445, '2023-01-27', 'ACTIVE'),
  (7,  'TobyM',     'Tobias Lindqvist',  'tobias.l@arenadb.gg',       'Sweden',      'Support',          2110, '2023-06-22', 'ACTIVE'),
  (8,  'AaravK',    'Aarav Kulkarni',    'aarav.k@arenadb.gg',        'India',       'Carry / Marksman', 2390, '2023-04-10', 'ACTIVE'),
  (9,  'MinjiPark', 'Min-ji Park',       'minji.park@arenadb.gg',     'South Korea', 'Mid Laner',        2495, '2022-12-01', 'ACTIVE'),
  (10, 'KaelenD',   'Lukas Weber',       'lukas.weber@arenadb.gg',    'Germany',     'Top / Bruiser',    2290, '2023-07-09', 'ACTIVE'),
  (11, 'ZoeH',      'Zoe Laurent',       'zoe.laurent@arenadb.gg',    'France',      'Controller',       2185, '2023-08-15', 'ACTIVE'),
  (12, 'KenjiSato', 'Kenji Sato',        'kenji.sato@arenadb.gg',     'Japan',       'Rushdown Fighter', 2430, '2023-02-28', 'ACTIVE'),
  (13, 'EleanorW',  'Eleanor Vance',     'eleanor.v@arenadb.gg',      'UK',          'Support',          2150, '2023-09-03', 'ACTIVE'),
  (14, 'RohanM',    'Rohan Malhotra',    'rohan.m@arenadb.gg',        'India',       'Entry Fragger',    2275, '2023-10-18', 'ACTIVE'),
  (15, 'TheoB',     'Theo Bakker',       'theo.bakker@arenadb.gg',    'Netherlands', 'Sentinel',         2040, '2024-01-11', 'ACTIVE'),
  (16, 'RexOld',    'Carlos Mendez',     'carlos.m@arenadb.gg',       'Spain',       'Support',          1890, '2022-06-15', 'RETIRED');

-- 4. TEAMS (IDs 1..6)
INSERT INTO teams (team_id, team_name, team_tag, captain_id, region, founded_date, team_status) VALUES
  (1, 'Apex Syndicate', 'APX', 1, 'NA-East', '2023-01-20', 'ACTIVE'),
  (2, 'Nordic Pulse',   'NDP', 2, 'EU-West', '2023-02-15', 'ACTIVE'),
  (3, 'Vanguard Prime', 'VGP', 4, 'NA-West', '2022-12-01', 'ACTIVE'),
  (4, 'Crimson Echo',   'CRE', 6, 'APAC',    '2023-03-05', 'ACTIVE'),
  (5, 'Mumbai Titans',  'MBT', 8, 'APAC',    '2023-04-20', 'ACTIVE'),
  (6, 'Seoul Orbit',    'ORB', 9, 'APAC',    '2023-01-05', 'ACTIVE');

-- 5. TEAM_MEMBERS (Active rosters + historical transfers)
INSERT INTO team_members (team_id, player_id, member_role, joined_on, left_on, is_active) VALUES
  -- Apex Syndicate (Team 1)
  (1, 1,  'Captain / IGL',  '2023-01-20', NULL, TRUE),
  (1, 5,  'Entry Fragger',  '2023-05-15', NULL, TRUE),
  (1, 7,  'Support',        '2023-06-25', NULL, TRUE),
  (1, 15, 'Sentinel',       '2024-02-01', NULL, TRUE),
  -- Historical transfer: TheoB played for Nordic Pulse before joining Apex Syndicate
  (2, 15, 'Substitute',     '2024-01-12', '2024-01-31', FALSE),
  -- Nordic Pulse (Team 2)
  (2, 2,  'Captain / AWPer','2023-02-15', NULL, TRUE),
  (2, 11, 'Controller',     '2023-08-20', NULL, TRUE),
  (2, 13, 'Support',        '2023-09-10', NULL, TRUE),
  -- Vanguard Prime (Team 3)
  (3, 4,  'Captain / Flex', '2022-12-01', NULL, TRUE),
  (3, 3,  'Mid Laner',      '2023-03-25', NULL, TRUE),
  (3, 10, 'Bruiser',        '2023-07-12', NULL, TRUE),
  -- Crimson Echo (Team 4)
  (4, 6,  'Captain / Duelist','2023-03-05', NULL, TRUE),
  (4, 16, 'Veteran Support','2023-03-05', '2024-05-01', FALSE),
  -- Mumbai Titans (Team 5)
  (5, 8,  'Captain / Carry', '2023-04-20', NULL, TRUE),
  (5, 14, 'Entry Fragger',   '2023-10-22', NULL, TRUE),
  -- Seoul Orbit (Team 6)
  (6, 9,  'Captain / Mid',   '2023-01-05', NULL, TRUE),
  (6, 12, 'Flex Duelist',    '2023-03-01', NULL, TRUE);

-- 6. TOURNAMENTS (IDs 1..5)
INSERT INTO tournaments (
  tournament_id, game_id, tournament_name, format_type, bracket_type,
  venue_or_region, start_date, end_date, max_participants, entry_fee, total_prize_pool, status
) VALUES
  (1, 1, 'Valorant Champions Open 2026', 'TEAM', 'SINGLE_ELIMINATION',
   'Berlin Arena / EU', '2026-09-10 14:00:00', '2026-09-12 22:00:00', 8, 150.00, 25000.00, 'COMPLETED'),
  (2, 3, 'SF6 World Clash Cup', 'SOLO', 'SINGLE_ELIMINATION',
   'Tokyo Esports Stage / Global', '2026-10-02 15:00:00', '2026-10-03 21:00:00', 16, 40.00, 10000.00, 'COMPLETED'),
  (3, 2, 'Global Rift Masters 2026', 'TEAM', 'ROUND_ROBIN',
   'London Studio / Global', '2026-12-04 16:00:00', '2026-12-10 22:00:00', 8, 200.00, 40000.00, 'ONGOING'),
  (4, 4, 'StarCraft Autumn Ladder Open', 'SOLO', 'SWISS',
   'Online / Global', '2026-12-18 17:00:00', '2026-12-20 22:00:00', 16, 25.00, 8000.00, 'REGISTRATION_OPEN'),
  (5, 5, 'CS2 Winter Major Qualifier', 'TEAM', 'SINGLE_ELIMINATION',
   'Stockholm / EU-West', '2027-01-15 14:00:00', '2027-01-17 22:00:00', 8, 100.00, 15000.00, 'UPCOMING');

-- 7. REGISTRATIONS (IDs 1..18)
-- Tournament 1 (TEAM, COMPLETED): 4 Teams (IDs 1..4)
INSERT INTO registrations (registration_id, tournament_id, team_id, player_id, registered_at, seed_number, registration_status, payment_status) VALUES
  (1,  1, 1, NULL, '2026-09-01 10:00:00', 1, 'CONFIRMED', 'PAID'),
  (2,  1, 2, NULL, '2026-09-01 11:30:00', 2, 'CONFIRMED', 'PAID'),
  (3,  1, 3, NULL, '2026-09-02 09:15:00', 3, 'CONFIRMED', 'PAID'),
  (4,  1, 5, NULL, '2026-09-02 14:40:00', 4, 'CONFIRMED', 'PAID'),
-- Tournament 2 (SOLO, COMPLETED): 4 Solo Players (IDs 5..8)
  (5,  2, NULL, 4,  '2026-09-20 12:00:00', 1, 'CONFIRMED', 'PAID'),
  (6,  2, NULL, 12, '2026-09-20 13:10:00', 2, 'CONFIRMED', 'PAID'),
  (7,  2, NULL, 6,  '2026-09-21 09:45:00', 3, 'CONFIRMED', 'PAID'),
  (8,  2, NULL, 9,  '2026-09-21 16:20:00', 4, 'CONFIRMED', 'PAID'),
-- Tournament 3 (TEAM, ONGOING): 5 Teams (1 withdrawn, 4 confirmed -> IDs 9..13)
  (9,  3, 1, NULL, '2026-11-20 10:00:00', 1, 'CONFIRMED', 'PAID'),
  (10, 3, 3, NULL, '2026-11-20 11:00:00', 2, 'CONFIRMED', 'PAID'),
  (11, 3, 6, NULL, '2026-11-21 15:00:00', 3, 'CONFIRMED', 'PAID'),
  (12, 3, 4, NULL, '2026-11-22 18:00:00', 4, 'CONFIRMED', 'PAID'),
  (13, 3, 2, NULL, '2026-11-23 09:00:00', NULL, 'WITHDRAWN', 'WAIVED'),
-- Tournament 4 (SOLO, REGISTRATION_OPEN): 5 Solo Players (IDs 14..18)
  (14, 4, NULL, 1,  '2026-12-01 10:15:00', 1, 'CONFIRMED', 'PAID'),
  (15, 4, NULL, 2,  '2026-12-01 11:45:00', 2, 'CONFIRMED', 'PAID'),
  (16, 4, NULL, 8,  '2026-12-02 14:20:00', 3, 'CONFIRMED', 'PAID'),
  (17, 4, NULL, 10, '2026-12-03 16:00:00', NULL, 'PENDING', 'UNPAID'),
  (18, 4, NULL, 14, '2026-12-04 19:30:00', 4, 'CONFIRMED', 'PAID');

-- 8. MATCHES (IDs 1..10)
INSERT INTO matches (
  match_id, tournament_id, round_number, round_name, match_order,
  scheduled_time, actual_start_time, actual_end_time, stream_url, match_status
) VALUES
  -- Tournament 1 (Valorant Champions Open 2026 - COMPLETED)
  (1, 1, 1, 'Semifinal A', 1, '2026-09-10 16:00:00', '2026-09-10 16:05:00', '2026-09-10 17:12:00', 'https://stream.arenadb.gg/vco-sf1', 'COMPLETED'),
  (2, 1, 1, 'Semifinal B', 2, '2026-09-10 18:30:00', '2026-09-10 18:34:00', '2026-09-10 19:45:00', 'https://stream.arenadb.gg/vco-sf2', 'COMPLETED'),
  (3, 1, 2, 'Grand Final', 1, '2026-09-12 19:00:00', '2026-09-12 19:08:00', '2026-09-12 20:55:00', 'https://stream.arenadb.gg/vco-gf',  'COMPLETED'),
  -- Tournament 2 (SF6 World Clash Cup - COMPLETED)
  (4, 2, 1, 'Semifinal A', 1, '2026-10-02 16:00:00', '2026-10-02 16:02:00', '2026-10-02 16:38:00', 'https://stream.arenadb.gg/sf6-sf1', 'COMPLETED'),
  (5, 2, 1, 'Semifinal B', 2, '2026-10-02 17:30:00', '2026-10-02 17:33:00', '2026-10-02 18:15:00', 'https://stream.arenadb.gg/sf6-sf2', 'COMPLETED'),
  (6, 2, 2, 'Grand Final', 1, '2026-10-03 19:00:00', '2026-10-03 19:04:00', '2026-10-03 19:52:00', 'https://stream.arenadb.gg/sf6-gf',  'COMPLETED'),
  -- Tournament 3 (Global Rift Masters 2026 - ONGOING)
  (7,  3, 1, 'Round Robin 1', 1, '2026-12-04 17:00:00', '2026-12-04 17:02:00', '2026-12-04 18:10:00', 'https://stream.arenadb.gg/grm-r1a', 'COMPLETED'),
  (8,  3, 1, 'Round Robin 1', 2, '2026-12-04 19:00:00', '2026-12-04 19:05:00', '2026-12-04 20:18:00', 'https://stream.arenadb.gg/grm-r1b', 'COMPLETED'),
  (9,  3, 2, 'Round Robin 2', 1, '2026-12-07 18:00:00', NULL, NULL, 'https://stream.arenadb.gg/grm-r2a', 'SCHEDULED'),
  (10, 3, 2, 'Round Robin 2', 2, '2026-12-07 20:00:00', NULL, NULL, 'https://stream.arenadb.gg/grm-r2b', 'SCHEDULED');

-- 9. MATCH_RESULTS (Pairs of SIDE_A & SIDE_B for completed matches 1..8)
INSERT INTO match_results (
  match_id, registration_id, slot_side, score, kills_or_points, assists_or_bonuses, deaths_or_penalties, is_winner, performance_rating
) VALUES
  -- Match 1: Apex Syndicate (reg 1) vs Mumbai Titans (reg 4) -> Apex wins 13-9
  (1, 1, 'SIDE_A', 13, 84, 32, 61, TRUE,  88.50),
  (1, 4, 'SIDE_B', 9,  61, 24, 84, FALSE, 74.20),
  -- Match 2: Nordic Pulse (reg 2) vs Vanguard Prime (reg 3) -> Vanguard wins 13-11
  (2, 2, 'SIDE_A', 11, 79, 29, 82, FALSE, 80.10),
  (2, 3, 'SIDE_B', 13, 82, 35, 79, TRUE,  85.75),
  -- Match 3 (Grand Final): Apex Syndicate (reg 1) vs Vanguard Prime (reg 3) -> Apex wins 2-1
  (3, 1, 'SIDE_A', 2, 118, 46, 94, TRUE,  92.40),
  (3, 3, 'SIDE_B', 1, 94,  38, 118, FALSE, 84.90),

  -- Match 4 (Solo SF A): ApexNova (reg 5) vs MinjiPark (reg 8) -> ApexNova wins 3-2
  (4, 5, 'SIDE_A', 3, 2450, 12, 8, TRUE,  91.00),
  (4, 8, 'SIDE_B', 2, 2290, 10, 9, FALSE, 86.40),
  -- Match 5 (Solo SF B): KenjiSato (reg 6) vs SoraK (reg 7) -> KenjiSato wins 3-1
  (5, 6, 'SIDE_A', 3, 2510, 14, 6, TRUE,  93.20),
  (5, 7, 'SIDE_B', 1, 1980, 7,  11, FALSE, 77.80),
  -- Match 6 (Solo Grand Final): ApexNova (reg 5) vs KenjiSato (reg 6) -> ApexNova wins 4-3
  (6, 5, 'SIDE_A', 4, 3420, 18, 10, TRUE,  95.80),
  (6, 6, 'SIDE_B', 3, 3190, 15, 12, FALSE, 90.60),

  -- Match 7 (Tournament 3 RR1): Apex Syndicate (reg 9) vs Crimson Echo (reg 12) -> Apex wins 1-0
  (7, 9,  'SIDE_A', 1, 24, 38, 11, TRUE,  89.40),
  (7, 12, 'SIDE_B', 0, 11, 19, 24, FALSE, 68.50),
  -- Match 8 (Tournament 3 RR1): Vanguard Prime (reg 10) vs Seoul Orbit (reg 11) -> Seoul wins 1-0
  (8, 10, 'SIDE_A', 0, 15, 22, 27, FALSE, 73.10),
  (8, 11, 'SIDE_B', 1, 27, 41, 15, TRUE,  91.70);

-- 10. PRIZE_REWARDS
INSERT INTO prize_rewards (
  tournament_id, placement_rank, placement_label, prize_amount, reward_title, recipient_registration_id, payout_status, awarded_at
) VALUES
  -- Tournament 1 (Total 25,000)
  (1, 1, '1st Place', 15000.00, 'Champions Trophy & Gold Purse',     1, 'AWARDED', '2026-09-12 21:30:00'),
  (1, 2, '2nd Place',  7000.00, 'Finalist Silver Medal',             3, 'AWARDED', '2026-09-12 21:35:00'),
  (1, 3, '3rd Place',  3000.00, 'Semifinalist Bronze Award',         2, 'AWARDED', '2026-09-12 21:40:00'),
  -- Tournament 2 (Total 10,000)
  (2, 1, '1st Place',  6000.00, 'World Clash Championship Belt',     5, 'AWARDED', '2026-10-03 20:30:00'),
  (2, 2, '2nd Place',  2500.00, 'Runner-Up Challenger Cup',          6, 'AWARDED', '2026-10-03 20:32:00'),
  (2, 3, '3rd Place',  1500.00, 'Top-4 Contender Medal',             8, 'AWARDED', '2026-10-03 20:35:00'),
  -- Tournament 3 (ONGOING - Total 40,000, unawarded)
  (3, 1, '1st Place', 24000.00, 'Global Rift Masters Trophy',        NULL, 'UNAWARDED', NULL),
  (3, 2, '2nd Place', 11000.00, 'Grand Finalist Prize',              NULL, 'UNAWARDED', NULL),
  (3, 3, '3rd Place',  5000.00, 'Third Place Payout',                NULL, 'UNAWARDED', NULL),
  -- Tournament 4 (REGISTRATION_OPEN - Total 8,000)
  (4, 1, '1st Place',  5000.00, 'Ladder Open Champion Award',        NULL, 'UNAWARDED', NULL),
  (4, 2, '2nd Place',  3000.00, 'Ladder Open Runner-Up Prize',       NULL, 'UNAWARDED', NULL);
