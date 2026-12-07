# SQL Queries & Live MySQL Outputs (`esports_db`)

Generated automatically by executing `sql/03_queries.sql` against MySQL on 2026-12-07T18:57:59.090Z.

## Q01 [Basic SELECT]: List all games with their required team size and platform

```sql
SELECT game_id, title, publisher, release_year, team_size_required, platform
FROM games;
```

| game_id | title | publisher | release_year | team_size_required | platform |
| --- | --- | --- | --- | --- | --- |
| 1 | Valorant | Riot Games | 2020 | 5 | PC |
| 2 | League of Legends | Riot Games | 2009 | 5 | PC |
| 3 | Street Fighter 6 | Capcom | 2023 | 1 | PC / Console |
| 4 | StarCraft II | Blizzard Entertainment | 2010 | 1 | PC |
| 5 | Counter-Strike 2 | Valve | 2023 | 5 | PC |
| 6 | Apex Legends | Electronic Arts | 2019 | 3 | PC / Console |

## Q02 [WHERE + ORDER BY]: Active players with skill_rating >= 2300, highest first

```sql
SELECT player_id, gamertag, full_name, country, primary_role, skill_rating
FROM players
WHERE account_status = 'ACTIVE'
  AND skill_rating >= 2300
ORDER BY skill_rating DESC, gamertag ASC;
```

| player_id | gamertag | full_name | country | primary_role | skill_rating |
| --- | --- | --- | --- | --- | --- |
| 4 | ApexNova | Noah Bennett | Canada | Flex / Strategist | 2520 |
| 9 | MinjiPark | Min-ji Park | South Korea | Mid Laner | 2495 |
| 1 | VortexGG | Liam Carter | USA | IGL / Tactician | 2480 |
| 6 | SoraK | Sora Takahashi | Japan | Duelist | 2445 |
| 12 | KenjiSato | Kenji Sato | Japan | Rushdown Fighter | 2430 |
| 2 | KairoFPS | Lucas Meyer | Germany | Sniper / Duelist | 2410 |
| 8 | AaravK | Aarav Kulkarni | India | Carry / Marksman | 2390 |
| 3 | MarcoV | Marco Rossi | Italy | Mid Laner | 2360 |

## Q03 [DISTINCT]: Distinct countries represented by active players

```sql
SELECT DISTINCT country
FROM players
WHERE account_status = 'ACTIVE'
ORDER BY country ASC;
```

| country |
| --- |
| Canada |
| France |
| Germany |
| India |
| Italy |
| Japan |
| Netherlands |
| South Korea |
| Sweden |
| UK |
| USA |

## Q04 [Aggregate Functions - COUNT, SUM, AVG, MIN, MAX]: — Overall tournament financial & participation capacity summary

```sql
SELECT
  COUNT(*)                     AS total_tournaments,
  SUM(total_prize_pool)        AS combined_prize_pools,
  ROUND(AVG(total_prize_pool), 2) AS avg_prize_pool,
  MIN(entry_fee)               AS lowest_entry_fee,
  MAX(total_prize_pool)        AS largest_prize_pool
FROM tournaments
WHERE status <> 'CANCELLED';
```

| total_tournaments | combined_prize_pools | avg_prize_pool | lowest_entry_fee | largest_prize_pool |
| --- | --- | --- | --- | --- |
| 5 | 98000.00 | 19600.00 | 25.00 | 40000.00 |

## Q05 [GROUP BY + HAVING]: — Teams that have participated in 2 or more tournaments (confirmed entries)

```sql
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
```

| team_id | team_name | team_tag | tournaments_entered |
| --- | --- | --- | --- |
| 1 | Apex Syndicate | APX | 2 |
| 3 | Vanguard Prime | VGP | 2 |

## Q06 [INNER JOIN]: — Active team roster listing with team name, tag, player gamertag, and role

```sql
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
```

| team_tag | team_name | gamertag | country | member_role | joined_on | skill_rating |
| --- | --- | --- | --- | --- | --- | --- |
| APX | Apex Syndicate | VortexGG | USA | Captain / IGL | 2023-01-19 18:30:00 | 2480 |
| APX | Apex Syndicate | BlazeR | UK | Entry Fragger | 2023-05-14 18:30:00 | 2240 |
| APX | Apex Syndicate | TobyM | Sweden | Support | 2023-06-24 18:30:00 | 2110 |
| APX | Apex Syndicate | TheoB | Netherlands | Sentinel | 2024-01-31 18:30:00 | 2040 |
| CRE | Crimson Echo | SoraK | Japan | Captain / Duelist | 2023-03-04 18:30:00 | 2445 |
| MBT | Mumbai Titans | AaravK | India | Captain / Carry | 2023-04-19 18:30:00 | 2390 |
| MBT | Mumbai Titans | RohanM | India | Entry Fragger | 2023-10-21 18:30:00 | 2275 |
| NDP | Nordic Pulse | KairoFPS | Germany | Captain / AWPer | 2023-02-14 18:30:00 | 2410 |
| NDP | Nordic Pulse | ZoeH | France | Controller | 2023-08-19 18:30:00 | 2185 |
| NDP | Nordic Pulse | EleanorW | UK | Support | 2023-09-09 18:30:00 | 2150 |
| ORB | Seoul Orbit | MinjiPark | South Korea | Captain / Mid | 2023-01-04 18:30:00 | 2495 |
| ORB | Seoul Orbit | KenjiSato | Japan | Flex Duelist | 2023-02-28 18:30:00 | 2430 |
| VGP | Vanguard Prime | ApexNova | Canada | Captain / Flex | 2022-11-30 18:30:00 | 2520 |
| VGP | Vanguard Prime | MarcoV | Italy | Mid Laner | 2023-03-24 18:30:00 | 2360 |
| VGP | Vanguard Prime | KaelenD | Germany | Bruiser | 2023-07-11 18:30:00 | 2290 |

## Q07 [LEFT JOIN]: — All games (including those with zero tournaments yet) and total prize pool

```sql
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
```

| game_id | game_title | category_name | tournament_count | total_prize_offered |
| --- | --- | --- | --- | --- |
| 2 | League of Legends | MOBA | 1 | 40000.00 |
| 1 | Valorant | Tactical FPS | 1 | 25000.00 |
| 5 | Counter-Strike 2 | Tactical FPS | 1 | 15000.00 |
| 3 | Street Fighter 6 | Fighting & Duel | 1 | 10000.00 |
| 4 | StarCraft II | Real-Time Strategy | 1 | 8000.00 |
| 6 | Apex Legends | Battle Royale | 0 | 0.00 |

## Q08 [Multi-Table JOIN (5+ tables)]: — Complete Head-to-Head Match Scoreboard across all completed matches

```sql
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
```

| match_id | tournament_name | game_title | round_name | side_a_participant | side_a_score | side_b_score | side_b_participant | match_winner | scheduled_time |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Valorant Champions Open 2026 | Valorant | Semifinal A | Apex Syndicate | 13 | 9 | Mumbai Titans | Apex Syndicate | 2026-09-10 10:30:00 |
| 2 | Valorant Champions Open 2026 | Valorant | Semifinal B | Nordic Pulse | 11 | 13 | Vanguard Prime | Vanguard Prime | 2026-09-10 13:00:00 |
| 3 | Valorant Champions Open 2026 | Valorant | Grand Final | Apex Syndicate | 2 | 1 | Vanguard Prime | Apex Syndicate | 2026-09-12 13:30:00 |
| 4 | SF6 World Clash Cup | Street Fighter 6 | Semifinal A | ApexNova | 3 | 2 | MinjiPark | ApexNova | 2026-10-02 10:30:00 |
| 5 | SF6 World Clash Cup | Street Fighter 6 | Semifinal B | KenjiSato | 3 | 1 | SoraK | KenjiSato | 2026-10-02 12:00:00 |
| 6 | SF6 World Clash Cup | Street Fighter 6 | Grand Final | ApexNova | 4 | 3 | KenjiSato | ApexNova | 2026-10-03 13:30:00 |
| 7 | Global Rift Masters 2026 | League of Legends | Round Robin 1 | Apex Syndicate | 1 | 0 | Crimson Echo | Apex Syndicate | 2026-12-04 11:30:00 |
| 8 | Global Rift Masters 2026 | League of Legends | Round Robin 1 | Vanguard Prime | 0 | 1 | Seoul Orbit | Seoul Orbit | 2026-12-04 13:30:00 |

## Q09 [Scalar Subquery in WHERE]: — Players whose skill_rating is strictly above the global active average

```sql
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
```

| player_id | gamertag | country | primary_role | skill_rating | rating_above_avg |
| --- | --- | --- | --- | --- | --- |
| 4 | ApexNova | Canada | Flex / Strategist | 2520 | 198.7 |
| 9 | MinjiPark | South Korea | Mid Laner | 2495 | 173.7 |
| 1 | VortexGG | USA | IGL / Tactician | 2480 | 158.7 |
| 6 | SoraK | Japan | Duelist | 2445 | 123.7 |
| 12 | KenjiSato | Japan | Rushdown Fighter | 2430 | 108.7 |
| 2 | KairoFPS | Germany | Sniper / Duelist | 2410 | 88.7 |
| 8 | AaravK | India | Carry / Marksman | 2390 | 68.7 |
| 3 | MarcoV | Italy | Mid Laner | 2360 | 38.7 |

## Q10 [Correlated Subquery]: — Highest single-match performance_rating achieved inside each tournament

```sql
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
```

| tournament_name | round_name | top_performer | performance_rating | score |
| --- | --- | --- | --- | --- |
| SF6 World Clash Cup | Grand Final | ApexNova | 95.80 | 4 |
| Valorant Champions Open 2026 | Grand Final | Apex Syndicate | 92.40 | 2 |
| Global Rift Masters 2026 | Round Robin 1 | Seoul Orbit | 91.70 | 1 |

## Q11 [NOT EXISTS Subquery]: — Active teams NOT yet registered in the ongoing 'Global Rift Masters 2026'

```sql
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
```

| team_id | team_name | team_tag | region |
| --- | --- | --- | --- |
| 5 | Mumbai Titans | MBT | APAC |
| 2 | Nordic Pulse | NDP | EU-West |

## Q12 [GROUP BY + HAVING + Aggregate Stats]: — Match-level kill/point efficiency per participant (minimum 2 matches played)

```sql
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
```

| participant | mode | matches_played | wins | avg_rating | peak_points_or_kills |
| --- | --- | --- | --- | --- | --- |
| Apex Syndicate | TEAM | 3 | 3 | 90.10 | 118 |
| ApexNova | SOLO | 2 | 2 | 93.40 | 3420 |
| KenjiSato | SOLO | 2 | 1 | 91.90 | 3190 |
| Vanguard Prime | TEAM | 3 | 1 | 81.25 | 94 |

## Q13 [Analytical View Query]: — Global Team Leaderboard with rank, win rate, and total prize earnings

```sql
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
```

| team_rank | team_tag | team_name | captain_gamertag | tournaments_entered | matches_played | matches_won | win_rate_pct | avg_performance_rating | total_prize_won |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | APX | Apex Syndicate | VortexGG | 2 | 3 | 3 | 100.00 | 90.10 | 15000.00 |
| 2 | VGP | Vanguard Prime | ApexNova | 2 | 3 | 1 | 33.33 | 81.25 | 7000.00 |
| 3 | ORB | Seoul Orbit | MinjiPark | 1 | 1 | 1 | 100.00 | 91.70 | 0.00 |
| 4 | NDP | Nordic Pulse | KairoFPS | 1 | 1 | 0 | 0.00 | 80.10 | 3000.00 |
| 5 | MBT | Mumbai Titans | AaravK | 1 | 1 | 0 | 0.00 | 74.20 | 0.00 |
| 6 | CRE | Crimson Echo | SoraK | 1 | 1 | 0 | 0.00 | 68.50 | 0.00 |

## Q14 [Analytical View Query]: — Global Player Leaderboard (top 10 players by rating and solo achievements)

```sql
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
```

| global_rank | gamertag | country | primary_role | skill_rating | solo_tournaments_entered | solo_wins | avg_performance_rating | total_solo_prizes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | ApexNova | Canada | Flex / Strategist | 2520 | 1 | 2 | 93.40 | 6000.00 |
| 2 | MinjiPark | South Korea | Mid Laner | 2495 | 1 | 0 | 86.40 | 1500.00 |
| 3 | VortexGG | USA | IGL / Tactician | 2480 | 1 | 0 | 0.00 | 0.00 |
| 4 | SoraK | Japan | Duelist | 2445 | 1 | 0 | 77.80 | 0.00 |
| 5 | KenjiSato | Japan | Rushdown Fighter | 2430 | 1 | 1 | 91.90 | 2500.00 |
| 6 | KairoFPS | Germany | Sniper / Duelist | 2410 | 1 | 0 | 0.00 | 0.00 |
| 7 | AaravK | India | Carry / Marksman | 2390 | 1 | 0 | 0.00 | 0.00 |
| 8 | MarcoV | Italy | Mid Laner | 2360 | 0 | 0 | 0.00 | 0.00 |
| 9 | KaelenD | Germany | Top / Bruiser | 2290 | 0 | 0 | 0.00 | 0.00 |
| 10 | RohanM | India | Entry Fragger | 2275 | 1 | 0 | 0.00 | 0.00 |

## Q15 [Chronological Schedule Query]: — Upcoming / Scheduled matches with tournament and game context

```sql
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
```

| match_id | tournament_name | game_title | round_number | round_name | scheduled_time | match_status | stream_url |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 9 | Global Rift Masters 2026 | League of Legends | 2 | Round Robin 2 | 2026-12-07 12:30:00 | SCHEDULED | https://stream.arenadb.gg/grm-r2a |
| 10 | Global Rift Masters 2026 | League of Legends | 2 | Round Robin 2 | 2026-12-07 14:30:00 | SCHEDULED | https://stream.arenadb.gg/grm-r2b |

## Q16 [Prize Pool & Winner Ledger]: — All prize tiers joined with tournament and awarded recipient details

```sql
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
```

| tournament_name | placement_rank | placement_label | reward_title | prize_amount | payout_status | recipient | awarded_at |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Valorant Champions Open 2026 | 1 | 1st Place | Champions Trophy & Gold Purse | 15000.00 | AWARDED | Apex Syndicate | 2026-09-12 16:00:00 |
| Valorant Champions Open 2026 | 2 | 2nd Place | Finalist Silver Medal | 7000.00 | AWARDED | Vanguard Prime | 2026-09-12 16:05:00 |
| Valorant Champions Open 2026 | 3 | 3rd Place | Semifinalist Bronze Award | 3000.00 | AWARDED | Nordic Pulse | 2026-09-12 16:10:00 |
| SF6 World Clash Cup | 1 | 1st Place | World Clash Championship Belt | 6000.00 | AWARDED | ApexNova | 2026-10-03 15:00:00 |
| SF6 World Clash Cup | 2 | 2nd Place | Runner-Up Challenger Cup | 2500.00 | AWARDED | KenjiSato | 2026-10-03 15:02:00 |
| SF6 World Clash Cup | 3 | 3rd Place | Top-4 Contender Medal | 1500.00 | AWARDED | MinjiPark | 2026-10-03 15:05:00 |
| Global Rift Masters 2026 | 1 | 1st Place | Global Rift Masters Trophy | 24000.00 | UNAWARDED | Pending Winner | NULL |
| Global Rift Masters 2026 | 2 | 2nd Place | Grand Finalist Prize | 11000.00 | UNAWARDED | Pending Winner | NULL |
| Global Rift Masters 2026 | 3 | 3rd Place | Third Place Payout | 5000.00 | UNAWARDED | Pending Winner | NULL |
| StarCraft Autumn Ladder Open | 1 | 1st Place | Ladder Open Champion Award | 5000.00 | UNAWARDED | Pending Winner | NULL |
| StarCraft Autumn Ladder Open | 2 | 2nd Place | Ladder Open Runner-Up Prize | 3000.00 | UNAWARDED | Pending Winner | NULL |

## Q17 [Roster Transfer / Membership History]: — Players who have held multiple team memberships (active or historical)

```sql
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
```

| gamertag | team_name | member_role | joined_on | left_on | roster_state |
| --- | --- | --- | --- | --- | --- |
| TheoB | Nordic Pulse | Substitute | 2024-01-11 18:30:00 | 2024-01-30 18:30:00 | FORMER |
| TheoB | Apex Syndicate | Sentinel | 2024-01-31 18:30:00 | NULL | ACTIVE |

## Q18 [Category & Revenue Analysis]: — Entry fee revenue vs prize pool commitment per game category

```sql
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
```

| category_name | tournaments_hosted | paid_registrations | collected_entry_fees | total_prize_pools |
| --- | --- | --- | --- | --- |
| MOBA | 1 | 4 | 800.00 | 40000.00 |
| Tactical FPS | 2 | 4 | 600.00 | 40000.00 |
| Fighting & Duel | 1 | 4 | 160.00 | 10000.00 |
| Real-Time Strategy | 1 | 4 | 100.00 | 8000.00 |
| Battle Royale | 0 | 0 | 0.00 | 0.00 |

## Q19 [INSERT + UPDATE Operation]: — Register player 13 ('EleanorW') as PENDING in Tournament 4, then confirm payment & seed

```sql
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
```

**Execution:** Executed 2 statement(s) (2 total row(s) affected) + verification SELECT.

| registration_id | tournament_id | player_id | seed_number | registration_status | payment_status |
| --- | --- | --- | --- | --- | --- |
| 19 | 4 | 13 | 5 | CONFIRMED | PAID |

## Q20 [DELETE Operation]: — Cleanly delete the temporary test registration created in Q19

```sql
DELETE FROM registrations
WHERE tournament_id = 4
  AND player_id = 13
  AND seed_number = 5;

SELECT COUNT(*) AS remaining_t4_registrations
FROM registrations
WHERE tournament_id = 4;
```

**Execution:** Executed 1 statement(s) (1 total row(s) affected) + verification SELECT.

| remaining_t4_registrations |
| --- |
| 5 |

## Q21 [View Query - Performance History]: — Chronological performance log for Apex Syndicate across tournaments

```sql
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
```

| scheduled_time | tournament_name | game_title | round_name | slot_side | score | kills_or_points | is_winner | performance_rating |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-09-10 10:30:00 | Valorant Champions Open 2026 | Valorant | Semifinal A | SIDE_A | 13 | 84 | 1 | 88.50 |
| 2026-09-12 13:30:00 | Valorant Champions Open 2026 | Valorant | Grand Final | SIDE_A | 2 | 118 | 1 | 92.40 |
| 2026-12-04 11:30:00 | Global Rift Masters 2026 | League of Legends | Round Robin 1 | SIDE_A | 1 | 24 | 1 | 89.40 |

## Q22 [Meaningful ACID Transaction]: — Atomically record the outcome of Match #9 (Global Rift Masters 2026 RR2: Apex Syndicate [reg 9] vs Seoul Orbit [reg 11]), mark match COMPLETED, and boost the winning captain's skill_rating inside one transaction.

```sql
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

SELECT m.match_id, m.round_name, m.match_status,
       COALESCE(t.team_name, p.gamertag) AS participant,
       mr.slot_side, mr.score, mr.is_winner, mr.performance_rating
FROM matches m
JOIN match_results mr ON mr.match_id = m.match_id
JOIN registrations r ON mr.registration_id = r.registration_id
LEFT JOIN teams t ON r.team_id = t.team_id
LEFT JOIN players p ON r.player_id = p.player_id
WHERE m.match_id = 9;
```

**Execution:** Executed 5 statement(s) (4 total row(s) affected) + verification SELECT.

| match_id | round_name | match_status | participant | slot_side | score | is_winner | performance_rating |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 9 | Round Robin 2 | COMPLETED | Apex Syndicate | SIDE_A | 1 | 1 | 87.90 |
| 9 | Round Robin 2 | COMPLETED | Seoul Orbit | SIDE_B | 0 | 0 | 76.40 |
